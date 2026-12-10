import { requireAdmin } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import type { DBSticker } from "@/lib/types";
import { cambiarVisibilidad } from "./actions";
import VisibilidadButton from "./VisibilidadButton";

export default async function PublicacionesAdminPage() {
  await requireAdmin();
  const db = await getDb();
  const stickers = await db.collection<DBSticker>("stickers")
    .find({}, { projection: { nombre: 1, ilustrador: 1, foto: 1, fotos: 1, oculto: 1 } })
    .sort({ ilustrador: 1, nombre: 1 })
    .toArray();

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <header>
        <h1 className="font-display text-3xl font-extrabold md:text-4xl">Publicaciones</h1>
        <p className="mt-2 text-ink/70">Ocultá stickers de la tienda pública o volvé a mostrarlos.</p>
      </header>
      {stickers.length === 0 && <p>Todavía no hay publicaciones.</p>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {stickers.map((sticker) => {
          const id = sticker._id.toString();
          const foto = sticker.foto || sticker.fotos?.[0];
          const oculto = sticker.oculto === true;
          return (
            <li key={id} className="flex min-w-0 flex-col gap-3 rounded-2xl border-2 border-line bg-card p-4 nb-shadow-sm">
              <div className="relative grid aspect-square place-items-center rounded-xl bg-paper">
                {foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={foto}
                    alt={sticker.nombre}
                    loading="lazy"
                    className="absolute h-full w-full rounded-xl object-contain p-2"
                  />
                ) : (
                  <span className="text-sm text-muted">Sin imagen</span>
                )}
              </div>
              <div className="min-w-0 break-words">
                <h2 className="font-display font-extrabold">{sticker.nombre}</h2>
                <p className="text-sm text-ink/70">{sticker.ilustrador}</p>
              </div>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className={`rounded-full px-3 py-1 font-medium ${oculto ? "bg-wash" : "bg-mint"}`}>
                  {oculto ? "Oculta" : "Visible"}
                </span>
                <form action={cambiarVisibilidad.bind(null, id, !oculto)}>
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
