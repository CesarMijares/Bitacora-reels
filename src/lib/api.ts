import { timingSafeEqual } from "node:crypto";
import { botUser } from "./socios";

/** Devuelve el usuario bot (Muse) si el encabezado Authorization trae el token correcto. */
export async function botDesdeToken(req: Request) {
  const esperado = process.env.MUSE_API_TOKEN ?? "";
  const dado = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (esperado.length < 24 || dado.length !== esperado.length) return null;
  if (!timingSafeEqual(Buffer.from(dado), Buffer.from(esperado))) return null;
  return botUser();
}

export const json = (data: unknown, status = 200) => Response.json(data, { status });
