/**
 * TikTok con Login Kit y Content Posting API (Direct Post). Los tokens de la cuenta se guardan cifrados en la
 * tabla Credencial (clave tiktok:<espacio>) cuando un socio pulsa «Conectar TikTok» en un espacio.
 * Usa TIKTOK_CLIENT_KEY y TIKTOK_CLIENT_SECRET de Vercel.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { cifrar, descifrar } from "@/lib/cifrado";
import { claveTiktok } from "@/lib/espacios-datos";
import {
  TT_SCOPES, anotarInicio, estadoTokens, faltanScopes, tokensDeRespuesta, trocear,
  type CreadorTikTok, type RespuestaToken, type TokensTikTok,
} from "./tiktok-logica";

const API = "https://open.tiktokapis.com";
export const TT_AUTORIZAR = "https://www.tiktok.com/v2/auth/authorize/";
const cliente = () => ({ key: process.env.TIKTOK_CLIENT_KEY || "", secreto: process.env.TIKTOK_CLIENT_SECRET || "" });

/** La app ya pasó la auditoría de TikTok (TIKTOK_AUDITADA=1 en Vercel). Sin auditoría solo se publica en «Solo yo». */
export const ttAuditada = () => process.env.TIKTOK_AUDITADA === "1";
/** El dominio ya está verificado en «URL properties» (TIKTOK_DOMINIO_VERIFICADO=1): se publica con PULL_FROM_URL. */
export const ttDominioVerificado = () => process.env.TIKTOK_DOMINIO_VERIFICADO === "1";

export function ttUrlAutorizar(redirect: string, estado: string, desafio: string) {
  const q = new URLSearchParams({
    client_key: cliente().key, scope: TT_SCOPES.join(","), response_type: "code", redirect_uri: redirect, state: estado,
    code_challenge: desafio, code_challenge_method: "S256",
  });
  return `${TT_AUTORIZAR}?${q}`;
}

// ---------- Credencial ----------
export async function ttConectado(espacioId: number) {
  return db.credencial.findUnique({ where: { clave: claveTiktok(espacioId) } });
}

async function guardar(espacioId: number, t: TokensTikTok, detalle?: string) {
  const clave = claveTiktok(espacioId), valor = cifrar(JSON.stringify(t));
  await db.credencial.upsert({ where: { clave }, create: { clave, valor, detalle: detalle ?? "cuenta de TikTok" }, update: { valor, ...(detalle ? { detalle } : {}) } });
}

const desconectar = (espacioId: number) => db.credencial.delete({ where: { clave: claveTiktok(espacioId) } }).catch(() => {});

async function pedirToken(params: Record<string, string>) {
  const c = cliente();
  if (!c.key || !c.secreto) throw new Error("Faltan TIKTOK_CLIENT_KEY o TIKTOK_CLIENT_SECRET en Vercel.");
  const r = await fetch(`${API}/v2/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Cache-Control": "no-cache" },
    body: new URLSearchParams({ client_key: c.key, client_secret: c.secreto, ...params }),
  });
  return (await r.json().catch(() => ({}))) as RespuestaToken;
}

/** Canjea el código de /api/tiktok/callback por los tokens y los guarda cifrados. Devuelve el nombre de la cuenta. */
export async function ttCanjear(code: string, redirect: string, verificador: string, espacioId: number) {
  const j = await pedirToken({ code, grant_type: "authorization_code", redirect_uri: redirect, code_verifier: verificador });
  const t = tokensDeRespuesta(j, Date.now());
  const faltan = faltanScopes(t.scope);
  if (faltan.length) throw new Error(`Faltó aceptar permisos en TikTok (${faltan.join(", ")}). Vuelve a conectar y acéptalos todos.`);
  const cuenta = await creadorCon(t.access_token).then((c) => `@${c.usuario || c.nombre}`, () => "cuenta de TikTok");
  await guardar(espacioId, t, cuenta);
  return cuenta;
}

class SinConexion extends Error {}
/** ¿El error es porque la cuenta no está conectada (o el permiso venció o fue revocado)? */
export const esSinConexion = (e: unknown) => e instanceof SinConexion;

async function leer(espacioId: number): Promise<TokensTikTok> {
  const cred = await ttConectado(espacioId);
  if (!cred) throw new SinConexion("TikTok no está conectado en este espacio (Espacios → Configurar → Conectar TikTok).");
  const txt = descifrar(cred.valor);
  if (!txt) throw new SinConexion("No pude leer el permiso de TikTok guardado. Vuelve a conectar la cuenta.");
  return JSON.parse(txt) as TokensTikTok;
}

async function refrescar(espacioId: number, t: TokensTikTok): Promise<TokensTikTok> {
  const j = await pedirToken({ grant_type: "refresh_token", refresh_token: t.refresh_token });
  if (!j.access_token) {
    // Permiso vencido o revocado desde TikTok: se borra lo guardado y la red queda sin conexión.
    if (j.error === "invalid_grant" || j.error === "invalid_request") {
      await desconectar(espacioId);
      throw new SinConexion("El permiso de TikTok venció o fue revocado. Vuelve a conectar la cuenta.");
    }
    throw new Error(`TikTok: ${j.error_description ?? j.error ?? "no se pudo renovar el permiso"}.`);
  }
  const nuevo = tokensDeRespuesta(j, Date.now(), t);
  await guardar(espacioId, nuevo);
  return nuevo;
}

/** Tokens listos para usar: renueva el access_token si le faltan menos de 10 minutos. */
async function tokens(espacioId: number, forzar = false): Promise<TokensTikTok> {
  const t = await leer(espacioId);
  const st = estadoTokens(t, Date.now());
  if (st === "VENCIDO") {
    await desconectar(espacioId);
    throw new SinConexion("El permiso de TikTok venció. Vuelve a conectar la cuenta.");
  }
  return st === "REFRESCAR" || forzar ? refrescar(espacioId, t) : t;
}

// ---------- Llamadas a la API ----------
type Sobre<T> = { data?: T; error?: { code?: string; message?: string; log_id?: string } };
class ErrorTikTok extends Error { constructor(public codigo: string, msg: string) { super(msg); } }

async function llamar<T>(token: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(`${API}${ruta}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify(cuerpo ?? {}),
  });
  const j = (await r.json().catch(() => ({}))) as Sobre<T>;
  const codigo = j.error?.code ?? (r.ok ? "ok" : String(r.status));
  if (!r.ok || codigo !== "ok") throw new ErrorTikTok(codigo, `TikTok ${codigo}: ${j.error?.message || r.status}`);
  return (j.data ?? {}) as T;
}

/** Llama con el token del espacio; si TikTok dice que el token ya no vale, lo renueva una vez y repite. */
async function api<T>(espacioId: number, ruta: string, cuerpo?: unknown): Promise<T> {
  const t = await tokens(espacioId);
  try {
    return await llamar<T>(t.access_token, ruta, cuerpo);
  } catch (e) {
    if (!(e instanceof ErrorTikTok) || e.codigo !== "access_token_invalid") throw e;
    return llamar<T>((await tokens(espacioId, true)).access_token, ruta, cuerpo);
  }
}

type CreadorApi = {
  creator_avatar_url?: string; creator_username?: string; creator_nickname?: string; privacy_level_options?: string[];
  comment_disabled?: boolean; duet_disabled?: boolean; stitch_disabled?: boolean; max_video_post_duration_sec?: number;
};
const aCreador = (d: CreadorApi): CreadorTikTok => ({
  usuario: d.creator_username ?? "", nombre: d.creator_nickname ?? "", avatar: d.creator_avatar_url ?? "",
  opciones: d.privacy_level_options ?? [],
  comentariosOff: !!d.comment_disabled, duoOff: !!d.duet_disabled, stitchOff: !!d.stitch_disabled,
  maxSeg: d.max_video_post_duration_sec ?? 0,
});
const creadorCon = async (token: string) => aCreador(await llamar<CreadorApi>(token, "/v2/post/publish/creator_info/query/"));

/** Datos de la cuenta conectada y lo que TikTok le permite ahora mismo (creator_info). */
export const ttCreador = async (espacioId: number) => aCreador(await api<CreadorApi>(espacioId, "/v2/post/publish/creator_info/query/"));

/** Inicios de publicación de las últimas 24 h (para los límites). */
export const ttInicios = async (espacioId: number) => (await leer(espacioId)).inicios ?? [];

export type PostInfo = ReturnType<typeof import("./tiktok-logica").postInfo>;

/**
 * Inicia la publicación directa. Con el dominio verificado TikTok baja el video de `pullUrl`; si no, el servidor
 * baja el video de Blob y lo sube en trozos al upload_url. `alIniciar` recibe el publish_id en cuanto existe.
 */
export async function ttPublicar(espacioId: number, videoUrl: string, post: PostInfo, pullUrl: string | null, alIniciar: (publishId: string) => Promise<unknown>) {
  const anotar = async () => { const t = await leer(espacioId); await guardar(espacioId, { ...t, inicios: anotarInicio(t.inicios ?? [], Date.now()) }); };
  type Ini = { publish_id?: string; upload_url?: string };

  if (pullUrl) {
    const d = await api<Ini>(espacioId, "/v2/post/publish/video/init/", { post_info: post, source_info: { source: "PULL_FROM_URL", video_url: pullUrl } });
    await anotar();
    if (!d.publish_id) throw new Error("TikTok no devolvió el identificador de la publicación.");
    await alIniciar(d.publish_id);
    return d.publish_id;
  }

  const v = await fetch(videoUrl);
  if (!v.ok) throw new Error(`No pude leer el video (${v.status}).`);
  const bytes = Buffer.from(await v.arrayBuffer());
  const plan = trocear(bytes.length);
  const d = await api<Ini>(espacioId, "/v2/post/publish/video/init/", {
    post_info: post,
    source_info: { source: "FILE_UPLOAD", video_size: bytes.length, chunk_size: plan.chunk_size, total_chunk_count: plan.total_chunk_count },
  });
  await anotar();
  if (!d.publish_id || !d.upload_url) throw new Error("TikTok no devolvió la dirección para subir el video.");
  await alIniciar(d.publish_id);
  for (const { ini, fin } of plan.rangos) {
    const r = await fetch(d.upload_url, {
      method: "PUT",
      headers: { "Content-Type": "video/mp4", "Content-Length": String(fin - ini + 1), "Content-Range": `bytes ${ini}-${fin}/${bytes.length}` },
      body: bytes.subarray(ini, fin + 1),
    });
    if (!r.ok) throw new Error(`TikTok subida: ${r.status} ${(await r.text().catch(() => "")).slice(0, 200)}`);
  }
  return d.publish_id;
}

/**
 * Publica una o varias fotos (modo foto). TikTok solo las acepta con PULL_FROM_URL desde un dominio verificado:
 * `urls` son las direcciones de las láminas en nuestro dominio. La primera es la portada.
 */
export async function ttPublicarFotos(espacioId: number, urls: string[], post: ReturnType<typeof import("./tiktok-logica").postInfoFoto>, alIniciar: (publishId: string) => Promise<unknown>) {
  const d = await api<{ publish_id?: string }>(espacioId, "/v2/post/publish/content/init/", {
    post_info: post,
    source_info: { source: "PULL_FROM_URL", photo_cover_index: 0, photo_images: urls },
    post_mode: "DIRECT_POST",
    media_type: "PHOTO",
  });
  const t = await leer(espacioId);
  await guardar(espacioId, { ...t, inicios: anotarInicio(t.inicios ?? [], Date.now()) });
  if (!d.publish_id) throw new Error("TikTok no devolvió el identificador de la publicación.");
  await alIniciar(d.publish_id);
  return d.publish_id;
}

/** Estado de una publicación iniciada. */
export async function ttEstado(espacioId: number, publishId: string) {
  // «publicaly» es la ortografía de la API de TikTok.
  const d = await api<{ status?: string; fail_reason?: string; publicaly_available_post_id?: (string | number)[] }>(espacioId, "/v2/post/publish/status/fetch/", { publish_id: publishId });
  const postId = d.publicaly_available_post_id?.[0];
  return { estado: d.status ?? "", motivo: d.fail_reason ?? "", postId: postId ? String(postId) : null };
}

/**
 * Vistas e interacciones de un video (Display API, `/v2/video/query/`). Necesita el scope `video.list`, que se pide
 * cuando la app esté aprobada: mientras la cuenta conectada no lo tenga, devuelve null y TikTok no se mide.
 */
export async function ttVideoStats(espacioId: number, videoId: string) {
  const t = await leer(espacioId).catch(() => null);
  if (!t || !t.scope.split(/[,\s]+/).includes("video.list")) return null;
  const d = await api<{ videos?: { view_count?: number; like_count?: number; comment_count?: number; share_count?: number }[] }>(
    espacioId, "/v2/video/query/?fields=id,view_count,like_count,comment_count,share_count", { filters: { video_ids: [videoId] } });
  const v = d.videos?.[0];
  return v ? { vistas: v.view_count ?? null, meGusta: v.like_count ?? null, comentarios: v.comment_count ?? null, compartidos: v.share_count ?? null } : null;
}

/** Enlace del post si TikTok dio su id (solo en posts públicos); si no, el perfil de la cuenta. */
export const ttEnlace = (usuario: string, postId: string | null) =>
  postId && usuario ? `https://www.tiktok.com/@${usuario}/video/${postId}` : `https://www.tiktok.com/@${usuario}`;

/** Desconecta la cuenta: revoca el permiso en TikTok y borra los tokens guardados. */
export async function ttDesconectar(espacioId: number) {
  const t = await leer(espacioId).catch(() => null);
  const c = cliente();
  if (t) await fetch(`${API}/v2/oauth/revoke/`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: c.key, client_secret: c.secreto, token: t.access_token }),
  }).catch(() => {});
  await desconectar(espacioId);
}

// ---------- PULL_FROM_URL: el MP4 se sirve desde nuestro dominio verificado ----------
const firma = (piezaId: number) => createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`tiktok-video:${piezaId}`).digest("hex").slice(0, 32);
export const ttRutaVideo = (piezaId: number) => `/api/tiktok/video/${piezaId}?f=${firma(piezaId)}`;
export function ttFirmaValida(piezaId: number, f: string) {
  const a = Buffer.from(firma(piezaId)), b = Buffer.from(f);
  return a.length === b.length && timingSafeEqual(a, b);
}
