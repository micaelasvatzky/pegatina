import { notFound } from "next/navigation";
import SeguimientoPedido from "@/components/SeguimientoPedido";
import { getPedidoSeguimiento } from "@/lib/data";

export default async function SeguimientoAdminPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ilustrador?: string | string[]; pagina?: string | string[] }>;
}) {
  const { id } = await params;
  const { ilustrador, pagina } = await searchParams;
  const pedido = await getPedidoSeguimiento(id, { admin: true });
  if (!pedido) notFound();

  const query: Record<string, string> = {};
  if (typeof ilustrador === "string") query.ilustrador = ilustrador;
  if (typeof pagina === "string") query.pagina = pagina;

  return (
    <SeguimientoPedido
      pedido={pedido}
      titulo="Pedido"
      volver={{ href: { pathname: "/admin/ventas", query }, texto: "← Volver a ventas" }}
    />
  );
}
