import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import type { DBSticker, DBUsuario } from "@/lib/types";
import VentasIlustrador from "./VentasIlustrador";

export default async function VentasAdminPage({ searchParams }: {
  searchParams: Promise<{ ilustrador?: string | string[]; pagina?: string | string[] }>;
}) {
  await requireAdmin();
  const { ilustrador, pagina } = await searchParams;
  if (typeof ilustrador === "string" && ilustrador.trim()) {
    return <VentasIlustrador ilustrador={ilustrador} numeroPagina={typeof pagina === "string" ? Number(pagina) : 1} />;
  }

  const db = await getDb();
  const [cuentas, autores, vendedores] = await Promise.all([
    db.collection<DBUsuario>("usuarios")
      .find({ rol: "ilustrador", usuario: { $ne: null } })
      .project<Pick<DBUsuario, "nombre" | "usuario">>({ _id: 0, nombre: 1, usuario: 1 })
      .toArray(),
    db.collection<DBSticker>("stickers").distinct("ilustrador"),
    db.collection("pedidos").distinct<string>("items.ilustrador"),
  ]);
  const ilustradores = new Map<string, string>();
  for (const handle of [...autores, ...vendedores]) {
    if (typeof handle === "string" && handle.trim()) ilustradores.set(handle, handle);
  }
  for (const cuenta of cuentas) {
    if (cuenta.usuario) ilustradores.set(cuenta.usuario, cuenta.nombre);
  }
  const filas = [...ilustradores].sort((a, b) => a[1].localeCompare(b[1], "es-AR"));

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header>
        <h1 className="font-display text-3xl font-extrabold md:text-4xl">Ventas por ilustrador</h1>
        <p className="mt-2 text-ink/70">Elegí un ilustrador para ver sus pedidos y el estado de cada pago y envío.</p>
      </header>
      {filas.length === 0 && <p>Todavía no hay ilustradores.</p>}
      <ul className="grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2">
        {filas.map(([handle, nombre]) => (
          <li key={handle} className="min-w-0">
            <Link href={{ pathname: "/admin/ventas", query: { ilustrador: handle } }} className="flex h-full min-h-20 items-center justify-between gap-3 rounded-2xl border-2 border-line bg-card p-4 nb-shadow-sm hover:bg-wash">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="block font-semibold">{nombre}</span>
                {nombre !== handle && <span className="text-sm text-ink/70">{handle}</span>}
              </span>
              <span className="shrink-0 whitespace-nowrap text-sm font-semibold text-secundario">Ver ventas →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
