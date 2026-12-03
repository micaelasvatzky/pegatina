"use client";

import { useFormStatus } from "react-dom";

export default function VisibilidadButton({ oculto, nombre }: { oculto: boolean; nombre: string }) {
  const { pending } = useFormStatus();
  const accion = oculto ? "Volver a mostrar" : "Ocultar";

  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={pending ? `Guardando ${nombre}` : `${accion} ${nombre}`}
      className="min-h-11 rounded-full border-2 border-line px-4 font-semibold hover:bg-wash disabled:opacity-60"
    >
      {pending ? "Guardando…" : accion}
    </button>
  );
}
