/**
 * Voz de ElevenLabs por API, con los ajustes del documento «Estándar de voz y texto · Reels 3D».
 * La llave y la voz viven solo en Vercel (ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID); Claude nunca las ve.
 */
export type Alineacion = { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };

/** vozEspacio: ID de voz del espacio; si está vacío se usa ELEVENLABS_VOICE_ID. */
export async function generarVoz(texto: string, vozEspacio?: string) {
  const key = process.env.ELEVENLABS_API_KEY, voz = vozEspacio || process.env.ELEVENLABS_VOICE_ID;
  if (!key || !voz) throw new Error("Faltan ELEVENLABS_API_KEY o ELEVENLABS_VOICE_ID en las variables de Vercel.");
  const modelo = process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2";
  const formato = process.env.ELEVENLABS_FORMAT || "mp3_44100_192";
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voz)}/with-timestamps?output_format=${formato}`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: texto,
      model_id: modelo,
      voice_settings: { stability: 0.35, similarity_boost: 0.7, style: 0, use_speaker_boost: true, speed: 1.0 },
    }),
  });
  if (!r.ok) {
    const det = (await r.text()).slice(0, 300);
    throw new Error(`ElevenLabs respondió ${r.status}: ${det}`);
  }
  const j = (await r.json()) as { audio_base64: string; alignment: Alineacion | null; normalized_alignment: Alineacion | null };
  const al = j.alignment ?? j.normalized_alignment;
  const duracion = al?.character_end_times_seconds.at(-1) ?? 0;
  return { mp3: Buffer.from(j.audio_base64, "base64"), alineacion: al, duracion, modelo };
}
