import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession, getUsuarioById } from "@/lib/auth";
import { getPedidoSeguimiento } from "@/lib/data";
import {
  ESTADO_LABEL,
  ESTADO_STYLE,
  type PedidoEstado,
} from "@/lib/pedidos";
import ColorBlobs from "@/components/ColorBlobs";
import AutoRefresh from "@/components/AutoRefresh";

interface RouteCtx {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ comprado?: string }>;
}

/**
 * Seguimiento compartido del pedido.
 * Timeline del estado de envío + detalle de items, total y dirección.
 * Visible para el comprador y el ilustrador de la venta.
 */
export const dynamic = "force-dynamic";

const FLUJO: PedidoEstado[] = [
  "pending",
  "in_progress",
  "shipped",
  "delivered",
];

const FLUJO_DESC: Record<PedidoEstado, string> = {
  pending: "Esperando confirmación del artista",
  in_progress: "El artista lo está preparando",
  shipped: "El pedido está en camino",
  delivered: "El pedido llegó a destino",
};

function Timeline({ estado }: { estado: PedidoEstado }) {
  const actual = FLUJO.indexOf(estado);
  return (
    <ol className="flex flex-col gap-0 sm:flex-row sm:items-center">
      {FLUJO.map((paso, i) => {
        const completo = i < actual || (paso === "delivered" && estado === "delivered");
        const activo = i === actual;
        return (
          <li key={paso} className="flex flex-1 flex-col sm:flex-row sm:items-center">
            {/* Burbuja + label */}
            <div className="flex flex-1 items-center gap-3 sm:flex-col sm:gap-2 sm:text-center">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  completo
                    ? "bg-green-100 text-green-700"
                    : activo
                      ? "bg-primario text-white"
                      : "bg-ink/10 text-ink/40"
                }`}
              >
                {completo ? "✓" : i + 1}
              </span>
              <div className="sm:mt-1">
                <p
                  className={`text-sm font-bold ${
                    completo || activo ? "text-ink" : "text-ink/40"
                  }`}
                >
                  {ESTADO_LABEL[paso]}
                </p>
                <p
                  className={`text-xs ${
                    activo ? "text-primario" : "text-muted"
                  }`}
                >
                  {FLUJO_DESC[paso]}
                </p>
              </div>
            </div>
            {/* Conector */}
            {i < FLUJO.length - 1 && (
              <span
                className={`mx-4 hidden h-0.5 flex-1 rounded-full sm:block ${
                  i < actual ? "bg-green-200" : "bg-ink/10"
                }`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default async function SeguimientoPage({ params, searchParams }: RouteCtx) {
  const { id } = await params;
  const { comprado } = await searchParams;
  const session = await getSession();
  if (!session) redirect(`/login?redirect=/pedidos/${id}`);

  const esIlustrador = session.rol === "ilustrador";
  const ilustrador = esIlustrador ? (await getUsuarioById(session.sub))?.usuario : null;
  const acceso = ilustrador
    ? { ilustrador }
    : session.rol === "comprador"
      ? { compradorId: session.sub }
      : null;
  if (!acceso) notFound();
  const pedido = await getPedidoSeguimiento(id, acceso);
  if (!pedido) notFound();

  const fecha = pedido.fecha
    ? new Date(pedido.fecha).toLocaleDateString("es-AR")
    : "";

  return (
    <div>
      {/* Actualiza el estado solo sin recargar (cada 20s mientras la pestaña está visible). */}
      <AutoRefresh />
      {/* Header con color (sistema de la landing) */}
      <section className="relative overflow-hidden border-b-2 border-line bg-primario px-4 py-10 md:px-6">
        <ColorBlobs />
        <div className="relative z-10 mx-auto max-w-3xl">
          <h1 className="font-display text-4xl font-black uppercase leading-none tracking-tight text-white md:text-5xl">
            Tu pedido <span className="text-acento">#{id.slice(-8).toUpperCase()}</span>
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span
              className={`rounded-full px-3 py-1 text-sm font-bold ${
                ESTADO_STYLE[pedido.estado]
              }`}
            >
              {ESTADO_LABEL[pedido.estado]}
            </span>
            <span className="text-sm font-semibold text-white/80">{fecha}</span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 pb-20 pt-10 md:px-6">

      {/* Banner posterior al checkout: oculto cuando el pago ya está aprobado. */}
      {!esIlustrador && comprado === "1" && pedido.pago?.estado !== "aprobado" && (
        <p className="mb-8 flex items-center gap-3 rounded-2xl bg-green-100 px-5 py-4 text-sm font-semibold text-green-800">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
            <path d="M8 12.5L10.8 15.2L16 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {pedido.pago?.proveedor === "mercadopago"
            ? "Recibimos tu pedido. Cuando Mercado Pago confirme el pago, el artista empieza a prepararlo."
            : "¡Compra confirmada! El artista ya recibió tu pedido y te va a pasar sus datos de transferencia. Seguí el avance acá."}
        </p>
      )}

      {/* Timeline */}
      <div className="rounded-2xl border-2 border-line bg-card p-6 nb-shadow md:p-8">
        <Timeline estado={pedido.estado} />
      </div>

      {/* Seguimiento del envío (cuando el artista lo compartió) */}
      {pedido.seguimiento?.numero || pedido.seguimiento?.link ? (
        <div className="mt-6 rounded-2xl border-2 border-line bg-card p-6 nb-shadow">
          <h2 className="mb-1 flex items-center gap-2 text-lg font-bold text-ink">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path
                d="M2 6.5H14V13.5H2V6.5Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M14 9H16.5L18 10.5V13.5H14"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M5 16C5.8 16 6.5 15.3 6.5 14.5C6.5 13.7 5.8 13 5 13C4.2 13 3.5 13.7 3.5 14.5C3.5 15.3 4.2 16 5 16Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M14.5 16C15.3 16 16 15.3 16 14.5C16 13.7 15.3 13 14.5 13C13.7 13 13 13.7 13 14.5C13 15.3 13.7 16 14.5 16Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
            Seguimiento del envío
          </h2>
          <p className="mb-3 text-sm text-muted">
            Datos compartidos por el artista.
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {pedido.seguimiento.numero && (
              <li className="flex items-center justify-between rounded-xl bg-crema px-4 py-3">
                <span className="text-muted">N° de seguimiento</span>
                <span className="font-bold text-ink">{pedido.seguimiento.numero}</span>
              </li>
            )}
            {pedido.seguimiento.link && (
              <li className="flex items-center justify-between rounded-xl bg-crema px-4 py-3">
                <span className="text-muted">Link del correo</span>
                <a
                  href={pedido.seguimiento.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-cobalt underline hover:text-cobalt-dark"
                >
                  Seguir envío
                  <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
                    <path
                      d="M5 15L15 5M15 5H8M15 5V12"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
              </li>
            )}
          </ul>
        </div>
      ) : null}

      {/* Detalle */}
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Items */}
        <div className="rounded-2xl border-2 border-line bg-card p-6 nb-shadow">
          <h2 className="mb-4 text-lg font-bold text-ink">Detalle</h2>
          <ul className="flex flex-col gap-2">
            {pedido.items.map((it, i) => (
              <li key={i} className="flex items-center justify-between text-sm">
                <span className="text-ink">
                  {it.cantidad} × {it.nombre}
                </span>
                <span className="font-semibold text-ink">
                  ${(it.precio * it.cantidad).toLocaleString("es-AR")}
                </span>
              </li>
            ))}
          </ul>
          {pedido.costo_envio > 0 && (
            <div className="mt-4 space-y-2 border-t border-line pt-3 text-sm text-ink">
              <div className="flex justify-between">
                <span>Subtotal de stickers</span>
                <span>${(pedido.total - pedido.costo_envio).toLocaleString("es-AR")}</span>
              </div>
              <div className="flex justify-between">
                <span>Envío</span>
                <span>${pedido.costo_envio.toLocaleString("es-AR")}</span>
              </div>
            </div>
          )}
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
            <span className="font-bold text-ink">Total</span>
            <span className="text-lg font-bold text-ink">
              ${pedido.total.toLocaleString("es-AR")} ARS
            </span>
          </div>
          <p className="mt-3 rounded-xl bg-primario/10 px-4 py-3 text-xs text-muted">
            {pedido.pago?.proveedor === "mercadopago"
              ? pedido.pago.estado === "aprobado"
                ? `Pagado con Mercado Pago — ¡acreditado! (ID ${pedido.pago.payment_id ?? "—"})`
                : "Pago con Mercado Pago — todavía no se acredita. Si ya pagaste, en unos minutos se confirma solo."
              : "Pago por transferencia al artista."}
          </p>
        </div>

        {/* Envío */}
        <div className="rounded-2xl border-2 border-line bg-card p-6 nb-shadow">
          <h2 className="mb-4 text-lg font-bold text-ink">Envío a</h2>
          {pedido.envio ? (
            <div className="flex flex-col gap-1 text-sm text-ink">
              <span className="font-bold">{pedido.envio.nombre}</span>
              <span>{pedido.envio.calle}</span>
              <span>
                {pedido.envio.ciudad}, {pedido.envio.provincia}{" "}
                ({pedido.envio.codigo_postal})
              </span>
              {pedido.envio.notas && (
                <p className="mt-2 rounded-xl bg-crema px-3 py-2 text-xs text-muted">
                  {pedido.envio.notas}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">Sin datos de envío.</p>
          )}
        </div>
      </div>

      <Link
        href={esIlustrador ? "/dashboard/pedidos" : "/perfil"}
        className="mt-8 inline-block text-sm font-semibold text-primario underline hover:text-ink"
      >
        {esIlustrador ? "← Volver a pedidos" : "← Volver a mis compras"}
      </Link>
      </div>
    </div>
  );
}
