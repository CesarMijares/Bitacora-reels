/**
 * Instagram (Reels) y Facebook (Reels de página) con la API Graph de Meta.
 * Usa el token permanente de un usuario del sistema del Business Manager (META_PUBLICAR_TOKEN)
 * y la página de Facebook de cada espacio, a la que está vinculada su cuenta profesional de Instagram.
 */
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
