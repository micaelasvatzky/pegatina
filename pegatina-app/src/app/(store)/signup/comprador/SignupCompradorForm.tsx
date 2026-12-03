"use client";
import PasswordInput from "@/components/PasswordInput";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import ColorBlobs from "@/components/ColorBlobs";

/**
 * Formulario de registro de COMPRADOR.
 * Client component: usa useSearchParams para leer ?redirect.
 * Llama a POST /api/auth/signup con rol="comprador".
 */
export default function SignupCompradorForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");

  const { signup } = useAuth();

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const result = await signup({ nombre, apellido, email, password, rol: "comprador" });

    if (result.error) {
      setError(result.error);
      setSubmitting(false);
      return;
    }

    // Comprador nuevo → directo al catálogo (excepto si venía de un redirect).
    router.push(redirect ?? "/catalogo");
  };

  return (
    <div className="relative overflow-hidden px-5 py-8 sm:px-6 sm:py-12">
      <ColorBlobs />
      <div className="relative z-10 mx-auto flex max-w-md flex-col items-center">
        <div className="w-full min-w-0 rounded-2xl border-2 border-line bg-card p-5 nb-shadow-md sm:p-7">
        <h1 className="mb-2 text-3xl font-bold text-ink">Crear cuenta</h1>
        <p className="mb-5 text-sm text-muted">Comprá arte local original.</p>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="comprador-nombre" className="mb-2 block text-[17px] capitalize text-ink">
              Nombre
            </label>
            <input
              type="text"
              id="comprador-nombre"
              autoComplete="given-name"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full rounded-full border border-line bg-white px-5 py-3 focus:border-primario focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="comprador-apellido" className="mb-2 block text-[17px] capitalize text-ink">
              Apellido
            </label>
            <input
              type="text"
              id="comprador-apellido"
              autoComplete="family-name"
              required
              value={apellido}
              onChange={(e) => setApellido(e.target.value)}
              className="w-full rounded-full border border-line bg-white px-5 py-3 focus:border-primario focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-2 block text-[17px] capitalize text-ink">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-full border border-line bg-white px-5 py-3 focus:border-primario focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="comprador-password" className="mb-2 block text-[17px] capitalize text-ink">
              Contraseña
            </label>
            <PasswordInput
              id="comprador-password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-full border border-line bg-white px-5 py-3 focus:border-primario focus:outline-none"
            />
            <p className="mt-1 text-xs text-muted">
              Mínimo 6 caracteres.
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 w-full rounded-full border-2 border-line bg-primario py-3 text-base font-bold text-white transition-colors hover:bg-ink disabled:opacity-60 nb-shadow-sm nb-lift"
          >
            {submitting ? "Creando..." : "Crear cuenta"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          ¿Ya tenés cuenta?{" "}
          <Link href={`/login${redirect ? `?redirect=${redirect}` : ""}`} className="text-primario underline">
            Iniciá sesión
          </Link>
        </p>
      </div>
      </div>
    </div>
  );
}
