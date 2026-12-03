"use server";

import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { getDb } from "@/lib/mongodb";
import type { DBSticker } from "@/lib/types";

export async function cambiarVisibilidad(id: string, oculto: boolean) {
  await requireAdmin();
  if (typeof id !== "string" || !ObjectId.isValid(id) || typeof oculto !== "boolean") {
    throw new Error("La publicación no es válida.");
  }

  const db = await getDb();
  const sticker = await db.collection<DBSticker>("stickers").findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { oculto } },
    { projection: { ilustrador: 1 } }
  );

  revalidatePath("/admin/publicaciones");
  if (!sticker) return;
  revalidatePath("/");
  revalidatePath("/catalogo");
  revalidatePath(`/producto/${id}`);
  revalidatePath(`/artista/${encodeURIComponent(sticker.ilustrador.replace(/^@/, ""))}`);
}
