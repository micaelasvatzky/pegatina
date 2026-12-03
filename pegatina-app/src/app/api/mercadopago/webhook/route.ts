import { after, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { MercadoPagoError } from "mercadopago";
import { getDb } from "@/lib/mongodb";
import { mensajeDeError } from "@/lib/errors";
import { sendSalesEmail } from "@/lib/email";
import type { DBUsuario } from "@/lib/types";
import { obtenerOrder, obtenerPayment, validarFirmaWebhook } from "@/lib/mercadopago";

/** Cuerpo de la notificación de MP (solo lo que miramos). */
interface WebhookNotificacion {
  type?: string;
  data?: { id?: string | number };
}

/**
 * POST /api/mercadopago/webhook
 * Webhook (notificaciones) de Mercado Pago para Checkout Pro vía API de Orders.
 *
 * MP nos toca el timbre cada vez que pasa algo con un pago:
 *   - topic/type "payment" → consultamos /v1/payments/{id}
 *   - topic/type "orders"  → consultamos /v1/orders/{id}
 *
 * Verificamos la firma (x-signature) contra MP_NOTIFICATION_SECRET y SIEMPRE
 * revalidamos contra la API de MP antes de marcar el pedido como pagado.
 * Conectamos la notificación a nuestro pedido vía `external_reference`
 * (= id del pedido en la DB).
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: WebhookNotificacion = {};
  try {
    body = (await req.json()) as WebhookNotificacion;
  } catch {
    // MP mandó algo que no es JSON (a veces manda query params nada más).
  }

  const url = new URL(req.url);
  const type = body.type ?? url.searchParams.get("type") ?? "";
  const dataId =
    body.data?.id !== undefined && body.data?.id !== null
      ? String(body.data.id)
      : url.searchParams.get("data.id") ?? "";
  // Mercado Pago firma el data.id de la URL cuando lo incluye.
  const signedDataId = url.searchParams.get("data.id") ?? dataId;

  if (!type || !dataId) {
    return NextResponse.json({ error: "Notificación inválida." }, { status: 400 });
  }
  if (signedDataId.toLowerCase() !== dataId.toLowerCase()) {
    return NextResponse.json({ error: "Identificadores de notificación inconsistentes." }, { status: 400 });
  }

  // Validación de firma (si el secret está configurado en el panel).
  const xSignature = req.headers.get("x-signature") ?? "";
  const xRequestId = req.headers.get("x-request-id") ?? "";
  try {
    if (!validarFirmaWebhook({ xSignature, xRequestId, dataId: signedDataId })) {
      console.warn("[webhook] Firma inválida:", {
        type, dataId, requestId: xRequestId,
        tieneFirma: Boolean(xSignature), tieneRequestId: Boolean(xRequestId),
      });
      return NextResponse.json({ error: "Firma inválida." }, { status: 401 });
    }
  } catch (err) {
    // Sin secret configurado (desarrollo): avisamos y seguimos. La validación
    // contra la API de MP del paso siguiente es la red de seguridad real.
    console.warn(
      "[webhook] MP_NOTIFICATION_SECRET no configurado — salteo validación de firma:",
      mensajeDeError(err)
    );
  }

  try {
    const db = await getDb();

    // 1) Consultar el recurso en MP para verificar que existe y su estado real.
    let extRef: string | undefined;
    let pagoAprobado = false;
    let paymentId: string | undefined;
    let orderId: string | undefined;

    if (type === "payment") {
      const payment = await obtenerPayment(dataId);
      extRef = payment.external_reference;
      paymentId = payment.id?.toString();
      orderId = payment.order?.id?.toString();
      pagoAprobado = payment.status === "approved";
    } else if (type === "orders" || type === "order") {
      const order = await obtenerOrder(dataId);
      extRef = order.external_reference;
      orderId = order.id?.toString();
      const payments = order.transactions?.payments ?? [];
      paymentId = payments[0]?.id?.toString();
      pagoAprobado =
        order.status === "processed" ||
        payments.some((p) => p.status === "approved");
    } else {
      // Otros topics (mp-connect, claims...) — no nos interesan por ahora.
      return NextResponse.json({ ok: true });
    }

    if (!pagoAprobado) {
      // Notificación válida pero el pago no está aprobado (pendiente/rechazado).
      // Si conocemos el pedido, dejamos registro del estado, sino dormimos.
      return NextResponse.json({ ok: true });
    }

    // 2) Encontrar nuestro pedido por external_reference (id de Mongo).
    let pedidoId: string | null = null;
    if (extRef && ObjectId.isValid(extRef)) {
      pedidoId = extRef;
    }
    if (!pedidoId) {
      const porOrder = orderId
        ? await db.collection("pedidos").findOne({ "pago.order_id": orderId })
        : null;
      const porPayment = paymentId
        ? await db.collection("pedidos").findOne({ "pago.payment_id": paymentId })
        : null;
      pedidoId = (porOrder ?? porPayment)?._id?.toString() ?? null;
    }

    if (!pedidoId) {
      console.warn("[webhook] Pago aprobado sin pedido asociado:", { type, dataId, extRef });
      return NextResponse.json({ ok: true });
    }

    // 3) Marcar el pedido como pagado.
    const update: Record<string, unknown> = {
      "pago.estado": "aprobado",
      "pago.payment_id": paymentId,
      "pago.fecha_pago": new Date().toISOString(),
    };
    if (orderId) update["pago.order_id"] = orderId;

    const pedido = await db.collection<{
      _id: ObjectId;
      usuario_id?: string;
      items?: { ilustrador?: string }[];
    }>("pedidos").findOneAndUpdate(
      { _id: new ObjectId(pedidoId), "pago.estado": { $ne: "aprobado" } },
      { $set: update }
    );

    if (pedido) {
      const numeroPedido = pedido._id.toString().slice(-8).toUpperCase();
      const path = `/pedidos/${pedido._id}`;

      after(async () => {
        try {
          if (!pedido.usuario_id || !ObjectId.isValid(pedido.usuario_id)) {
            console.warn("[correo-compras] Pedido sin comprador válido", pedido._id.toString());
            return;
          }
          const comprador = await db.collection<DBUsuario>("usuarios").findOne(
            { _id: new ObjectId(pedido.usuario_id), rol: "comprador" },
            { projection: { email: 1 } }
          );
          if (!comprador?.email) {
            console.warn("[correo-compras] Pedido sin correo del comprador", pedido._id.toString());
            return;
          }
          await sendSalesEmail(comprador.email, {
            subject: `Pegatina | Recibimos tu pago · Pedido #${numeroPedido}`,
            text: [
              "¡Hola!",
              `Recibimos el pago de tu pedido #${numeroPedido}. Pronto se empezará a preparar para el envío.`,
              "Podés ver cómo avanza tu pedido en este enlace de seguimiento:",
            ].join("\n\n"),
            path,
          });
        } catch {
          console.warn("[correo-compras] Falló el aviso de pago recibido", pedido._id.toString());
        }
      });

      after(async () => {
        try {
          const handles = [...new Set((pedido.items ?? []).flatMap((item) =>
            item.ilustrador ? [item.ilustrador] : []
          ))];
          if (!handles.length) return;
          const ilustradores = await db.collection<DBUsuario>("usuarios")
            .find({ rol: "ilustrador", usuario: { $in: handles } })
            .project<Pick<DBUsuario, "email">>({ email: 1 })
            .toArray();
          const avisos = await Promise.allSettled(ilustradores.map((ilustrador) =>
            sendSalesEmail(ilustrador.email, {
              subject: `Pegatina | Nueva venta confirmada · Pedido #${numeroPedido}`,
              text: [
                "¡Hola!",
                `Mercado Pago confirmó el pago del pedido #${numeroPedido}. Ya podés empezar a preparar los stickers.`,
                "En el detalle del pedido vas a encontrar los productos, las cantidades y los datos de envío. Cuando lo despaches, actualizá el estado en tu panel para que el comprador pueda seguirlo.",
                "Abrí el enlace de abajo con tu sesión de ilustrador iniciada para ver el pedido completo.",
                "Gracias por vender en Pegatina.\nEquipo de Pegatina",
              ].join("\n\n"),
              path,
            })
          ));
          if (avisos.some((aviso) => aviso.status === "rejected")) {
            console.warn("[correo-ventas] Falló el envío de un aviso", pedido._id.toString());
          }
        } catch {
          console.warn("[correo-ventas] No se pudo preparar el aviso", pedido._id.toString());
        }
      });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    // El recurso no existe o el ID es inválido en MP (400/404) — pasa cuando
    // el panel "Simula" una notificación con un id de ejemplo que nunca se
    // generó (ej: "123456" → 400 invalid_path_param). No hay nada que
    // actualizar: respondemos ok para que MP NO reintente (si respondiéramos
    // 500, MP reintentaría cada 15 min para siempre).
    if (err instanceof MercadoPagoError && (err.status === 400 || err.status === 404)) {
      console.warn("[webhook] Recurso no existe o inválido en MP (simulación o ejemplo):", { type, dataId, status: err.status });
      return NextResponse.json({ ok: true });
    }
    console.error("[webhook] Error procesando notificación:", mensajeDeError(err));
    // Devolvemos 500 para que MP reintente (retry cada 15 min).
    return NextResponse.json({ error: "Error interno." }, { status: 500 });
  }
}
