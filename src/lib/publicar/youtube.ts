/**
 * YouTube Shorts con la API de datos de YouTube. El permiso del canal (refresh token) se guarda en la tabla
 * Credencial (clave youtube:<espacio>) cuando un socio pulsa «Conectar canal» en un espacio. Usa el mismo cliente OAuth del login
 * (AUTH_GOOGLE_ID y AUTH_GOOGLE_SECRET), con la API de YouTube activada en ese proyecto de Google Cloud.
 */
import { db } from "@/lib/db";
import { claveYoutube } from "@/lib/espacios-datos";

export const YT_SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"];
const cliente = () => ({ id: process.env.YT_CLIENT_ID || process.env.AUTH_GOOGLE_ID || "", secreto: process.env.YT_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET || "" });

export async function ytConectado(espacioId: number) {
  return db.credencial.findUnique({ where: { clave: claveYoutube(espacioId) } });
}

export async function ytCanjear(code: string, redirect: string, espacioId: number) {
  const c = cliente();
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ code, client_id: c.id, client_secret: c.secreto, redirect_uri: redirect, grant_type: "authorization_code" }),
  });
  const j = (await r.json()) as { access_token?: string; refresh_token?: string; error_description?: string };
  if (!j.refresh_token) throw new Error(j.error_description ?? "Google no devolvió el permiso permanente. Vuelve a conectar.");
  const ch = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${j.access_token}` } });
  const nombre = ((await ch.json()) as { items?: { snippet?: { title?: string } }[] }).items?.[0]?.snippet?.title ?? "canal sin nombre";
  const clave = claveYoutube(espacioId);
  await db.credencial.upsert({ where: { clave }, create: { clave, valor: j.refresh_token, detalle: nombre }, update: { valor: j.refresh_token, detalle: nombre } });
  return nombre;
}

async function accessToken(espacioId: number) {
  const cred = await ytConectado(espacioId);
  if (!cred) throw new Error("YouTube no está conectado en este espacio (Espacios → Configurar → Conectar canal).");
  const c = cliente();
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ refresh_token: cred.valor, client_id: c.id, client_secret: c.secreto, grant_type: "refresh_token" }),
  });
  const j = (await r.json()) as { access_token?: string; error?: string; error_description?: string };
  if (!j.access_token) {
    // Acceso revocado desde la cuenta de Google: se borra el token guardado (política de datos de YouTube API Services).
    if (j.error === "invalid_grant") await db.credencial.delete({ where: { clave: cred.clave } }).catch(() => {});
    throw new Error(`YouTube: ${j.error_description ?? j.error ?? "no se pudo renovar el permiso"} (vuelve a conectar el canal).`);
  }
  return j.access_token;
}

/** Sube el video como Short público. Devuelve el id y el enlace. */
export async function ytSubir(espacioId: number, videoUrl: string, titulo: string, descripcion: string) {
  const token = await accessToken(espacioId);
  const v = await fetch(videoUrl);
  if (!v.ok) throw new Error(`No pude leer el video (${v.status}).`);
  const bytes = Buffer.from(await v.arrayBuffer());
  const ini = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(bytes.length) },
    body: JSON.stringify({
      snippet: { title: titulo.slice(0, 100), description: descripcion.slice(0, 4900), categoryId: "27", defaultLanguage: "es", defaultAudioLanguage: "es" },
      status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
    }),
  });
  const destino = ini.headers.get("location");
  if (!ini.ok || !destino) throw new Error(`YouTube: ${(await ini.text()).slice(0, 300)}`);
  const sub = await fetch(destino, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: bytes });
  const j = (await sub.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!sub.ok || !j.id) throw new Error(`YouTube subida: ${j.error?.message ?? sub.status}`);
  return { id: j.id, enlace: `https://youtube.com/shorts/${j.id}` };
}

/** Vistas, me gusta y comentarios de un video del canal (YouTube Data API, `videos.list` con `statistics`). */
export async function ytVideoStats(espacioId: number, videoId: string) {
  const token = await accessToken(espacioId);
  const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(videoId)}`, { headers: { Authorization: `Bearer ${token}` } });
  const j = (await r.json()) as { items?: { statistics?: { viewCount?: string; likeCount?: string; commentCount?: string } }[]; error?: { message?: string } };
  const st = j.items?.[0]?.statistics;
  if (!r.ok || !st) throw new Error(`YouTube: ${j.error?.message ?? "no encontré el video"}`);
  const n = (v?: string) => (v == null ? null : Number(v));
  return { vistas: n(st.viewCount), meGusta: n(st.likeCount), comentarios: n(st.commentCount) };
}

/** Suscriptores, vistas y videos públicos del canal del espacio (YouTube Data API, sin Analytics). */
export async function ytEstadisticas(espacioId: number) {
  const token = await accessToken(espacioId);
  const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet&mine=true", { headers: { Authorization: `Bearer ${token}` } });
  const j = (await r.json()) as { items?: { snippet?: { title?: string }; statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string; hiddenSubscriberCount?: boolean } }[]; error?: { message?: string } };
  const it = j.items?.[0];
  if (!r.ok || !it) throw new Error(`YouTube: ${j.error?.message ?? "no encontré el canal"}`);
  const st = it.statistics ?? {};
  return { canal: it.snippet?.title ?? "", subs: st.hiddenSubscriberCount ? null : Number(st.subscriberCount ?? 0), vistas: Number(st.viewCount ?? 0), videos: Number(st.videoCount ?? 0) };
}
