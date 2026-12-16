import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  NOMBRE_COOKIE_SESION,
  verificarTokenSesion,
} from "@/app/masbarato/lib/autenticacion";
import { TIENDAS } from "@/app/masbarato/lib/adaptadores/tiendas";

export async function GET(): Promise<NextResponse> {
  // Defensa en profundidad: no depender solo del matcher de proxy.ts.
  const secreto: string | undefined = process.env.FARMACIA_SESSION_SECRET;
  const token: string | undefined = (await cookies()).get(NOMBRE_COOKIE_SESION)?.value;
  if (!secreto || !verificarTokenSesion(token, secreto)) {
    return NextResponse.json({ error: "no autenticado" }, { status: 401 });
  }
  return NextResponse.json({ tiendas: TIENDAS.map((t) => t.tienda) });
}
