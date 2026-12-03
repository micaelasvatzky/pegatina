import Link from "next/link";
import { getUsuarioPorHandle } from "@/lib/auth";
import { getPedidosDelVendedor } from "@/lib/data";
import { ESTADO_LABEL, ESTADO_STYLE, PAGO_LABEL, PAGO_STYLE } from "@/lib/pedidos";

const POR_PAGINA = 30;
const moneda = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" });
const fecha = new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });

export default async function VentasIlustrador({ ilustrador, numeroPagina }: {
  ilustrador: string;
  numeroPagina: number;
}) {
  const pagina = Number.isSafeInteger(numeroPagina) && numeroPagina > 0 && numeroPagina < 1_000_000 ? numeroPagina : 1;
  const [cuenta, pedidos] = await Promise.all([
    getUsuarioPorHandle(ilustrador),
    getPedidosDelVendedor(ilustrador, { offset: (pagina - 1) * POR_PAGINA, limit: POR_PAGINA + 1 }),
  ]);
  const ruta = (pagina: number) => ({ pathname: "/admin/ventas", query: { ilustrador, pagina } });

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <Link href="/admin/ventas" className="text-sm font-semibold text-secundario hover:underline">← Todos los ilustradores</Link>
      <h1 className="font-display text-3xl font-extrabold md:text-4xl">Ventas de {cuenta?.nombre ?? ilustrador}</h1>
      {pedidos.length === 0 && <p>No hay pedidos en esta página.</p>}
      <ul className="space-y-3">
        {pedidos.slice(0, POR_PAGINA).map((pedido) => {
          const pago = pedido.pago?.estado;
          return (
            <li key={pedido.id} className="space-y-3 rounded-2xl border-2 border-line bg-card p-4 nb-shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold">#{pedido.id.slice(-8).toUpperCase()}</p>
                  <p className="text-sm text-ink/70">{pedido.fecha ? fecha.format(new Date(pedido.fecha)) : "Sin fecha"}{pedido.cliente?.nombre && ` · ${pedido.cliente.nombre}`}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={`rounded-full px-3 py-1 ${pago ? PAGO_STYLE[pago] : "bg-wash"}`}>Pago: {pago ? PAGO_LABEL[pago] : "Sin registro"}</span>
                  <span className={`rounded-full px-3 py-1 ${ESTADO_STYLE[pedido.estado]}`}>Envío: {ESTADO_LABEL[pedido.estado]}</span>
                  <span className="font-bold">{moneda.format(pedido.total)}</span>
                </div>
              </div>
              <div className="border-t border-line/20 pt-2 text-sm">
                <Link
                  href={{ pathname: `/admin/pedidos/${pedido.id}`, query: { ilustrador, pagina } }}
                  className="inline-block py-1 font-semibold text-secundario hover:underline"
                >
                  Ver seguimiento del pedido →
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      {(pagina > 1 || pedidos.length > POR_PAGINA) && (
        <nav aria-label="Páginas de ventas" className="flex flex-wrap gap-4 text-sm font-semibold">
          {pagina > 1 && <Link href={ruta(pagina - 1)} className="text-secundario underline">← Anterior</Link>}
          <span>Página {pagina}</span>
          {pedidos.length > POR_PAGINA && <Link href={ruta(pagina + 1)} className="text-secundario underline">Siguiente →</Link>}
        </nav>
      )}
    </section>
  );
}
