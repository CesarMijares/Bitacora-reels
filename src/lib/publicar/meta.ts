/**
 * Instagram (Reels) y Facebook (Reels de página) con la API Graph de Meta.
 * Usa el token permanente de un usuario del sistema del Business Manager (META_PUBLICAR_TOKEN)
 * y la página de Facebook de cada espacio, a la que está vinculada su cuenta profesional de Instagram.
 */
import { planFacebook, planInstagram, type Params } from "@/lib/laminas";

const V = "v21.0";
const G = `https://graph.facebook.com/${V}`;

type J = Record<string, unknown>;

async function graph(ruta: string, params: Record<string, string>, metodo: "GET" | "POST" = "GET"): Promise<J> {
  const q = new URLSearchParams(params);
  const r = metodo === "GET"
    ? await fetch(`${G}${ruta}?${q}`)
    : await fetch(`${G}${ruta}`, { method: "POST", body: q });
  const j = (await r.json().catch(() => ({}))) as J & { error?: { message?: string } };
  if (!r.ok || j.error) throw new Error(`Meta ${ruta}: ${j.error?.message ?? r.status}`);
  return j;
}

export type CuentasMeta = { pageId: string; pageToken: string; igId: string | null; pagina: string; ig: string | null };
const cache = new Map<string, { v: CuentasMeta; t: number }>();

/** Página de Facebook de un espacio, su token y la cuenta de Instagram vinculada. */
export async function cuentasMeta(pageId: string | null): Promise<CuentasMeta> {
  if (!pageId) throw new Error("Este espacio no tiene página de Facebook (Espacios → Configurar → Cuentas).");
  const c = cache.get(pageId);
  if (c && Date.now() - c.t < 10 * 60e3) return c.v;
  const token = process.env.META_PUBLICAR_TOKEN;
  if (!token) throw new Error("Falta META_PUBLICAR_TOKEN en Vercel.");
  const p = await graph(`/${pageId}`, { fields: "name,access_token,instagram_business_account{id,username}", access_token: token });
  const ig = p.instagram_business_account as { id: string; username?: string } | undefined;
  if (!p.access_token) throw new Error("El usuario del sistema no tiene acceso a la página (asígnala con control total).");
  const v = { pageId, pageToken: String(p.access_token), igId: ig?.id ?? null, pagina: String(p.name ?? pageId), ig: ig?.username ?? null };
  cache.set(pageId, { v, t: Date.now() });
  return v;
}

export type PaginaMeta = { id: string; nombre: string; ig: string | null };
let cachePaginas: { v: PaginaMeta[]; t: number } | null = null;

/** Páginas que el usuario del sistema (bitacora-bot) puede administrar, con su Instagram vinculado. */
export async function listarPaginas(): Promise<PaginaMeta[]> {
  if (cachePaginas && Date.now() - cachePaginas.t < 5 * 60e3) return cachePaginas.v;
  const token = process.env.META_PUBLICAR_TOKEN;
  if (!token) throw new Error("Falta META_PUBLICAR_TOKEN en Vercel.");
  const j = await graph("/me/accounts", { fields: "id,name,instagram_business_account{username}", limit: "100", access_token: token });
  const data = (j.data ?? []) as { id: string; name?: string; instagram_business_account?: { username?: string } }[];
  const v = data.map((p) => ({ id: String(p.id), nombre: String(p.name ?? p.id), ig: p.instagram_business_account?.username ?? null }));
  cachePaginas = { v, t: Date.now() };
  return v;
}

// ---------- Métricas (insights) ----------
export type Numeros = { vistas?: number | null; alcance?: number | null; meGusta?: number | null; comentarios?: number | null; compartidos?: number | null; guardados?: number | null };
type Insight = { name?: string; values?: { value?: unknown }[]; total_value?: { value?: unknown } };
const valores = (j: J) => new Map(((j.data ?? []) as Insight[]).map((d) => [String(d.name), d.total_value?.value ?? d.values?.[0]?.value]));
const num = (v: unknown) => (typeof v === "number" ? v : null);
const suma = (v: unknown) => (v && typeof v === "object" ? Object.values(v as Record<string, unknown>).reduce((s: number, x) => s + (typeof x === "number" ? x : 0), 0) : null);

/**
 * Insights de una publicación de Instagram. El nombre de la métrica de reproducciones depende de la versión de la API
 * (`views` en las nuevas, `plays` en las anteriores) y las imágenes no siempre la tienen: se prueba en ese orden.
 */
export async function igMetricas(c: CuentasMeta, mediaId: string): Promise<Numeros> {
  let ultimo: unknown;
  for (const vistas of ["views", "plays", null]) {
    try {
      const m = valores(await graph(`/${mediaId}/insights`, { metric: ["reach", vistas, "likes", "comments", "shares", "saved"].filter(Boolean).join(","), access_token: c.pageToken }));
      return { vistas: vistas ? num(m.get(vistas)) : null, alcance: num(m.get("reach")), meGusta: num(m.get("likes")), comentarios: num(m.get("comments")), compartidos: num(m.get("shares")), guardados: num(m.get("saved")) };
    } catch (e) { ultimo = e; }
  }
  throw ultimo;
}

/** Id de la publicación de Instagram a partir de su enlace (las publicadas antes de guardar el id tienen el del contenedor). */
export async function igMediaPorEnlace(c: CuentasMeta, enlace: string) {
  const corto = /instagram\.com\/(?:reels?|p|tv)\/([\w-]+)/i.exec(enlace)?.[1];
  if (!corto || !c.igId) return null;
  const j = await graph(`/${c.igId}/media`, { fields: "id,shortcode", limit: "50", access_token: c.pageToken });
  return ((j.data ?? []) as { id: string; shortcode?: string }[]).find((m) => m.shortcode === corto)?.id ?? null;
}

/** Insights de un reel o video de la página de Facebook (`video_insights`). */
export async function fbMetricas(c: CuentasMeta, videoId: string): Promise<Numeros> {
  const m = valores(await graph(`/${videoId}/video_insights`, { access_token: c.pageToken }));
  const social = (m.get("post_video_social_actions") ?? {}) as Record<string, unknown>;
  return {
    vistas: num(m.get("fb_reels_total_plays")) ?? num(m.get("blue_reels_play_count")) ?? num(m.get("total_video_views")),
    alcance: num(m.get("post_impressions_unique")) ?? num(m.get("total_video_impressions_unique")),
    meGusta: suma(m.get("post_video_likes_by_reaction_type")) ?? suma(m.get("total_video_reactions_by_type_total")),
    comentarios: num(social.COMMENT), compartidos: num(social.SHARE), guardados: null,
  };
}

// ---------- Instagram ----------
export async function igCrear(c: CuentasMeta, videoUrl: string, caption: string, portada?: string | null) {
  if (!c.igId) throw new Error("La página no tiene una cuenta profesional de Instagram vinculada.");
  const p: Record<string, string> = { media_type: "REELS", video_url: videoUrl, caption, share_to_feed: "true", access_token: c.pageToken };
  if (portada) p.cover_url = portada;
  return String((await graph(`/${c.igId}/media`, p, "POST")).id);
}

export async function igEstado(c: CuentasMeta, contenedor: string) {
  const j = await graph(`/${contenedor}`, { fields: "status_code,status", access_token: c.pageToken });
  return { codigo: String(j.status_code ?? ""), detalle: String(j.status ?? "") };
}

export async function igPublicar(c: CuentasMeta, contenedor: string) {
  const id = String((await graph(`/${c.igId}/media_publish`, { creation_id: contenedor, access_token: c.pageToken }, "POST")).id);
  const m = await graph(`/${id}`, { fields: "permalink", access_token: c.pageToken });
  return { id, enlace: String(m.permalink ?? `https://www.instagram.com/${c.ig ?? ""}`) };
}

/**
 * Imagen o carrusel: una imagen es un contenedor con `image_url`; varias, un contenedor por imagen
 * (`is_carousel_item`) y el contenedor `CAROUSEL` con los hijos. Devuelve el contenedor que después se publica.
 */
export async function igCrearLaminas(c: CuentasMeta, urls: string[], caption: string) {
  if (!c.igId) throw new Error("La página no tiene una cuenta profesional de Instagram vinculada.");
  const crear = async (p: Params) => String((await graph(`/${c.igId}/media`, { ...p, access_token: c.pageToken }, "POST")).id);
  const plan = planInstagram(urls, caption);
  if (plan.tipo === "imagen") return crear(plan.contenedor);
  const hijos: string[] = [];
  for (const h of plan.hijos) hijos.push(await crear(h));
  return crear(plan.padre(hijos));
}

/** Publicación de la página con una o varias fotos. Queda publicada al momento: devuelve su id y su enlace. */
export async function fbPublicarLaminas(c: CuentasMeta, urls: string[], texto: string) {
  const plan = planFacebook(urls, texto);
  let id: string;
  if (plan.tipo === "foto") {
    const r = await graph(`/${c.pageId}/photos`, { ...plan.foto, access_token: c.pageToken }, "POST");
    id = String(r.post_id ?? r.id);
  } else {
    const fotos: string[] = [];
    for (const f of plan.fotos) fotos.push(String((await graph(`/${c.pageId}/photos`, { ...f, access_token: c.pageToken }, "POST")).id));
    id = String((await graph(`/${c.pageId}/feed`, { ...plan.post(fotos), access_token: c.pageToken }, "POST")).id);
  }
  const m = await graph(`/${id}`, { fields: "permalink_url", access_token: c.pageToken }).catch(() => ({} as J));
  const link = typeof m.permalink_url === "string" ? m.permalink_url : "";
  return { id, enlace: link ? (link.startsWith("http") ? link : `https://www.facebook.com${link}`) : `https://www.facebook.com/${id}` };
}

// ---------- Facebook (Reels de página: iniciar → subir por URL → terminar) ----------
export async function fbPublicar(c: CuentasMeta, videoUrl: string, descripcion: string) {
  const ini = await graph(`/${c.pageId}/video_reels`, { upload_phase: "start", access_token: c.pageToken }, "POST");
  const videoId = String(ini.video_id);
  const r = await fetch(`https://rupload.facebook.com/video-upload/${V}/${videoId}`, {
    method: "POST", headers: { Authorization: `OAuth ${c.pageToken}`, file_url: videoUrl },
  });
  const sub = (await r.json().catch(() => ({}))) as J & { error?: { message?: string } };
  if (!r.ok || sub.error) throw new Error(`Facebook subida: ${sub.error?.message ?? r.status}`);
  await graph(`/${c.pageId}/video_reels`, {
    upload_phase: "finish", video_id: videoId, video_state: "PUBLISHED", description: descripcion, access_token: c.pageToken,
  }, "POST");
  return videoId;
}

export async function fbEstado(c: CuentasMeta, videoId: string) {
  const j = await graph(`/${videoId}`, { fields: "status,permalink_url", access_token: c.pageToken });
  const st = (j.status ?? {}) as { video_status?: string; publishing_phase?: { status?: string; errors?: { message?: string }[] }; processing_phase?: { errors?: { message?: string }[] } };
  const errores = [...(st.processing_phase?.errors ?? []), ...(st.publishing_phase?.errors ?? [])].map((e) => e.message).filter(Boolean);
  const listo = st.video_status === "ready" && st.publishing_phase?.status === "complete";
  const enlace = j.permalink_url ? `https://www.facebook.com${j.permalink_url}` : `https://www.facebook.com/reel/${videoId}`;
  return { listo, error: st.video_status === "error" || errores.length ? errores.join(" · ") || "Facebook no pudo procesar el video" : null, enlace };
}
