import { notFound, redirect } from "next/navigation";
import { getSession, getUsuarioById } from "@/lib/auth";
import { getPedidoSeguimiento } from "@/lib/data";
import SeguimientoPedido from "@/components/SeguimientoPedido";

export const dynamic = "force-dynamic";

export default async function SeguimientoPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ comprado?: string }>;
}) {
  const { id } = await params;
  const { comprado } = await searchParams;
  const session = await getSession();
  if (!session) redirect(`/login?redirect=/pedidos/${id}`);

  const esIlustrador = session.rol === "ilustrador";
  const ilustrador = esIlustrador ? (await getUsuarioById(session.sub))?.usuario : null;
  const acceso = ilustrador
    ? { ilustrador }
    : session.rol === "comprador" ? { compradorId: session.sub } : null;
  if (!acceso) notFound();

  const pedido = await getPedidoSeguimiento(id, acceso);
  if (!pedido) notFound();

  return (
    <SeguimientoPedido
      pedido={pedido}
      confirmarCompra={!esIlustrador && comprado === "1"}
      volver={esIlustrador
        ? { href: "/dashboard/pedidos", texto: "← Volver a pedidos" }
        : { href: "/perfil", texto: "← Volver a mis compras" }}
    />
  );
}