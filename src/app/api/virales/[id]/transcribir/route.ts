import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";

export const maxDuration = 60;

type Palabra = { text: string; start: number; end: number; type: string; speaker_id?: string };

/**
 * Transcribe el video con ElevenLabs (Speech to Text, marcas por palabra) y la guarda en el viral.
 * La llave vive solo en Vercel. ElevenLabs lee el video directo desde su URL pública de Blob.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const v = await db.viral.findUnique({ where: { id: Number((await params).id) } });
  if (!v) return json({ error: "El viral no existe." }, 404);
  if (v.transcripcion) return json(v.transcripcion);
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return json({ error: "Falta ELEVENLABS_API_KEY en Vercel." }, 500);

  const f = new FormData();
  f.set("model_id", process.env.ELEVENLABS_STT_MODEL || "scribe_v2");
  f.set("source_url", v.videoUrl);
  f.set("timestamps_granularity", "word");
  f.set("diarize", "true");
  f.set("tag_audio_events", "false");
  const r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": key }, body: f });
  if (!r.ok) return json({ error: `ElevenLabs respondió ${r.status}: ${(await r.text()).slice(0, 300)}` }, 502);
  const j = (await r.json()) as { text?: string; language_code?: string; words?: Palabra[] };
  const t = {
    texto: j.text ?? "",
    idioma: j.language_code ?? null,
    palabras: (j.words ?? []).filter((w) => w.type === "word").map((w) => ({ t: w.text, ini: w.start, fin: w.end, hablante: w.speaker_id ?? null })),
  };
  await db.viral.update({ where: { id: v.id }, data: { transcripcion: t } });
  return json(t);
}
