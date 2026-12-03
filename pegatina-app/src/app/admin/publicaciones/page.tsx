import { requireAdmin } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import type { DBSticker } from "@/lib/types";
import { cambiarVisibilidad } from "./actions";
import VisibilidadButton from "./VisibilidadButton";

export default async function PublicacionesAdminPage() {
  await requireAdmin();
  const db = await getDb();
  const stickers = await db.collection<DBSticker>("stickers")
    .find({}, { projection: { nombre: 1, ilustrador: 1, oculto: 1 } })
    .sort({ ilustrador: 1, nombre: 1 })
    .toArray();

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header>
        <h1 className="font-display text-3xl font-extrabold md:text-4xl">Publicaciones</h1>
        <p className="mt-2 text-ink/70">Ocultá stickers de la tienda pública o volvé a mostrarlos.</p>
      </header>
      {stickers.length === 0 && <p>Todavía no hay publicaciones.</p>}
      <ul className="space-y-3">
        {stickers.map((sticker) => {
          const oculto = sticker.oculto === true;
          return (
            <li key={sticker._id.toString()} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-line bg-card p-4 nb-shadow-sm">
              <div className="min-w-0 break-words">
                <p className="font-semibold">{sticker.nombre}</p>
                <p className="text-sm text-ink/70">{sticker.ilustrador}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className={`rounded-full px-3 py-1 font-medium ${oculto ? "bg-wash" : "bg-mint"}`}>
                  {oculto ? "Oculta" : "Visible"}
                </span>
                <form action={cambiarVisibilidad.bind(null, sticker._id.toString(), !oculto)}>
                  <VisibilidadButton oculto={oculto} nombre={sticker.nombre} />
                </form>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
