/**
 * Cifrado de credenciales que se guardan en la base (AES-256-GCM). La clave sale de AUTH_SECRET,
 * que solo existe en Vercel: quien lea la tabla Credencial no puede usar los tokens.
 * Si AUTH_SECRET cambia, lo cifrado deja de leerse y hay que volver a conectar la cuenta.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

function clave() {
  const secreto = process.env.AUTH_SECRET ?? "";
  if (secreto.length < 16) throw new Error("Falta AUTH_SECRET para cifrar las credenciales.");
  return Buffer.from(hkdfSync("sha256", secreto, "bitacora-reels", "credenciales-v1", 32));
}

const b64 = (b: Buffer) => b.toString("base64url");

export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", clave(), iv);
  const datos = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return `v1.${b64(iv)}.${b64(c.getAuthTag())}.${b64(datos)}`;
}

/** Devuelve el texto original o null si el valor no es nuestro, fue alterado o la clave cambió. */
export function descifrar(valor: string): string | null {
  const [v, iv, tag, datos] = valor.split(".");
  if (v !== "v1" || !iv || !tag || !datos) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", clave(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(datos, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
