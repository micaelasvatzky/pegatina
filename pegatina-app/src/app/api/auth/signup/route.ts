import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { hashPassword, signSession, setSessionCookie } from "@/lib/auth";
import type { DBUsuario, Role } from "@/lib/types";

/**
 * POST /api/auth/signup
 * Crea un usuario (comprador o ilustrador) y arranca una sesión.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const nombreIngresado = typeof body.nombre === "string" ? body.nombre.trim() : "";
    const apellido = typeof body.apellido === "string" ? body.apellido.trim() : "";
    const email = (body.email ?? "").toString().trim().toLowerCase();
    const password = (body.password ?? "").toString();
    const rol: Role = body.rol === "ilustrador" ? "ilustrador" : "comprador";
    const usuario = (body.usuario ?? "").toString().trim();

    // ---- Validaciones ----
    if (!nombreIngresado || (rol === "ilustrador" && nombreIngresado.length < 2)) {
      return NextResponse.json(
        { error: "Ingresá tu nombre." },
        { status: 400 }
      );
    }
    if (rol === "comprador" && !apellido) {
      return NextResponse.json({ error: "Ingresá tu apellido." }, { status: 400 });
    }
    const nombre = rol === "comprador" ? `${nombreIngresado} ${apellido}` : nombreIngresado;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "El email no es válido." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 6 caracteres." },
        { status: 400 }
      );
    }

    // Handle @usuario: solo para ilustradores (compradores no venden).
    let handle: string | null = null;
    if (rol === "ilustrador") {
      const limpio = usuario.replace(/^@/, "").toLowerCase();
      if (!/^[a-z0-9_]{3,24}$/.test(limpio)) {
        return NextResponse.json(
          {
            error:
              "El @usuario debe tener 3 a 24 caracteres (letras, números o _), sin espacios.",
          },
          { status: 400 }
        );
      }
      handle = `@${limpio}`;
    }

    const db = await getDb();
    // El `_id` lo genera Mongo: el tipo de la colección lo omite para que
    // `insertOne` no pida un ObjectId que todavía no existe.
    const usuarios = db.collection<Omit<DBUsuario, "_id">>("usuarios");

    // Email único
    const existing = await usuarios.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { error: "Ya existe una cuenta con ese email." },
        { status: 409 }
      );
    }

    // Handle único (solo si aplica)
    if (handle) {
      const handleExistente = await usuarios.findOne({ usuario: handle });
      if (handleExistente) {
        return NextResponse.json(
          { error: "Ese @usuario ya está en uso. Elegí otro." },
          { status: 409 }
        );
      }
    }

    const password_hash = await hashPassword(password);
    const now = new Date();

    const doc = {
      nombre,
      email,
      password_hash,
      rol,
      usuario: handle,
      foto: null,
      direccion: null,
      bio: null,
      createdAt: now,
    };

    const result = await usuarios.insertOne(doc);
    const id = result.insertedId.toString();

    await setSessionCookie(
      signSession({ sub: id, nombre, rol })
    );

    return NextResponse.json(
      {
        usuario: { id, nombre, email, rol, usuario: handle, foto: null },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("signup error", err);
    return NextResponse.json(
      { error: "Hubo un error al crear la cuenta." },
      { status: 500 }
    );
  }
}
