import { test } from "node:test";
import assert from "node:assert/strict";
import { cifrar, descifrar } from "./cifrado";

process.env.AUTH_SECRET = "secreto-de-prueba-suficientemente-largo";

test("cifra y descifra; el valor guardado no contiene el token", () => {
  const texto = JSON.stringify({ access_token: "act.abc123", refresh_token: "rft.xyz789" });
  const c = cifrar(texto);
  assert.match(c, /^v1\./);
  assert.ok(!c.includes("act.abc123") && !c.includes("rft.xyz789"));
  assert.equal(descifrar(c), texto);
  assert.notEqual(cifrar(texto), c, "cada cifrado usa un IV distinto");
});

test("devuelve null si el valor fue alterado, no es nuestro o cambió la clave", () => {
  const c = cifrar("hola");
  const p = c.split(".");
  p[3] = Buffer.from("otra cosa").toString("base64url");
  assert.equal(descifrar(p.join(".")), null);
  assert.equal(descifrar("token-en-claro"), null);
  process.env.AUTH_SECRET = "otro-secreto-distinto-y-largo-también";
  assert.equal(descifrar(c), null);
  process.env.AUTH_SECRET = "secreto-de-prueba-suficientemente-largo";
});
