"use client";
import { useActionState, useState } from "react";
import { accionGuardarEspacio } from "@/app/(app)/espacios/acciones";
import type { Res } from "@/app/(app)/acciones";
import { ZONAS } from "@/lib/horarios";
import { CAPACIDAD_MOTOR, ESTILOS, FORMATOS_ESPACIO, IDIOMAS, MUSICAS, TONOS, VIDEO_LARGO, type ValoresEspacio } from "@/lib/espacios-datos";

/** Perfil editorial del espacio: lo que Claude usa para escribir, poner voz y armar cada video. */
export function FormEspacio({ v, otros }: { v: ValoresEspacio; otros: number }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionGuardarEspacio, null);
  const [ritmo, setRitmo] = useState(v.reelsPorDia);
  const [horarios, setHorarios] = useState(v.horarios);
  const [nuevaHora, setNuevaHora] = useState("");
  const zonas = ZONAS.some(([k]) => k === v.zonaHoraria) ? ZONAS : [[v.zonaHoraria, v.zonaHoraria] as [string, string], ...ZONAS];
  const agregarHora = () => { if (nuevaHora && !horarios.includes(nuevaHora)) setHorarios([...horarios, nuevaHora]); setNuevaHora(""); };
  const libres = CAPACIDAD_MOTOR - otros - ritmo;
  const opc = (lista: readonly string[], actual: string) => (lista.includes(actual) || !actual ? lista : [actual, ...lista]).map((x) => <option key={x}>{x}</option>);
  return (
    <form action={action} className="esp-form">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      {res?.ok && <p className="ok" role="status">{res.ok}</p>}

      <div className="panel">
        <h2>Identidad del nicho</h2>
        <div className="row2">
          <div className="field"><label htmlFor="e-nombre">Nombre del espacio</label><input id="e-nombre" name="nombre" defaultValue={v.nombre} placeholder="Ej.: Finanzas claras" required /></div>
          <div className="field"><label htmlFor="e-nicho">Nicho</label><input id="e-nicho" name="nicho" defaultValue={v.nicho} placeholder="Ej.: Finanzas personales para Latinoamérica" required /></div>
          <div className="field"><label htmlFor="e-idioma">Idioma y región</label><select id="e-idioma" name="idioma" defaultValue={v.idioma}>{opc(IDIOMAS, v.idioma)}</select></div>
          <div className="field"><label htmlFor="e-publico">Público</label><input id="e-publico" name="publico" defaultValue={v.publico} placeholder="Ej.: Jóvenes de 18 a 34 que empiezan a ahorrar" /></div>
        </div>
        <div className="field"><label htmlFor="e-promesa">Promesa del canal (una frase)</label><textarea id="e-promesa" name="promesa" rows={2} defaultValue={v.promesa} placeholder="Qué gana quien sigue el canal" /></div>
        <div className="field"><span className="lbl" id="e-formatos">Formatos del calendario</span>
          <div className="checks" role="group" aria-labelledby="e-formatos">
            {FORMATOS_ESPACIO.map((x) => (
              <span key={x}><input type="checkbox" name="formatos" id={`ef-${x}`} value={x} defaultChecked={v.formatos.includes(x)} /><label htmlFor={`ef-${x}`}>{x}</label></span>
            ))}
          </div></div>
        <div className="row2">
          <div className="field"><label htmlFor="e-fuentes">Fuentes confiables (una por línea)</label><textarea id="e-fuentes" name="fuentes" rows={4} defaultValue={v.fuentes} /></div>
          <div className="field"><label htmlFor="e-hashtags">Hashtags por defecto</label><textarea id="e-hashtags" name="hashtags" rows={4} defaultValue={v.hashtags} placeholder="#finanzas #ahorro #dinero" />
            <span className="hint">Se usan cuando la pieza no tiene texto propio para la red.</span></div>
        </div>
      </div>

      <div className="panel">
        <h2>Estilo y voz</h2>
        <div className="field"><span className="lbl" id="e-estilo">Estilo visual del motor</span>
          <div className="esp-estilos" role="radiogroup" aria-labelledby="e-estilo">
            {ESTILOS.map((x) => (
              <span key={x.k}>
                <input type="radio" name="estilo" id={`es-${x.k}`} value={x.k} defaultChecked={v.estilo === x.k} />
                <label htmlFor={`es-${x.k}`}><span className={`esp-muestra m-${x.k}`} aria-hidden="true" /><b>{x.n}</b><small>{x.d}</small></label>
              </span>
            ))}
          </div></div>
        <div className="row3">
          <div className="field"><label htmlFor="e-voz">ID de voz de ElevenLabs</label><input id="e-voz" name="voz" defaultValue={v.voz} placeholder="Vacío = la voz de siempre" autoComplete="off" spellCheck={false} /></div>
          <div className="field"><label htmlFor="e-tono">Tono</label><select id="e-tono" name="tono" defaultValue={v.tono}>{opc(TONOS, v.tono)}</select></div>
          <div className="field"><label htmlFor="e-musica">Música</label><select id="e-musica" name="musica" defaultValue={v.musica}>{opc(MUSICAS, v.musica)}</select></div>
        </div>
        <span className="hint">El ID de voz está en ElevenLabs → Voices → la voz → «ID». Cada espacio puede tener su propia voz.</span>
      </div>

      <div className="panel">
        <h2>Ritmo de producción</h2>
        <div className="row2">
          <div className="field"><span className="lbl" id="e-ritmo">Reels por día</span>
            <div className="checks" role="radiogroup" aria-labelledby="e-ritmo">
              {[1, 2, 3].map((n) => (
                <span key={n}><input type="radio" name="reelsPorDia" id={`er-${n}`} value={n} checked={ritmo === n} onChange={() => setRitmo(n)} /><label htmlFor={`er-${n}`}>{n}</label></span>
              ))}
            </div></div>
          <div className="field"><label htmlFor="e-largo">Video largo (recopilación)</label>
            <select id="e-largo" name="videoLargo" defaultValue={v.videoLargo}>{VIDEO_LARGO.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
        </div>
        <p className={libres >= 0 ? "esp-cap ok-cap" : "esp-cap mal-cap"} role="status">
          {libres >= 0
            ? `Cabe en el motor: los otros espacios usan ${otros} de ${CAPACIDAD_MOTOR} renders por noche y quedan ${libres} libres.`
            : `No cabe: los otros espacios ya usan ${otros} de ${CAPACIDAD_MOTOR} renders por noche. Baja el ritmo o amplía el motor.`}
        </p>
        <span className="hint">Supuesto: el motor termina unos {CAPACIDAD_MOTOR} reels por noche. Lo ajustamos cuando lo midamos.</span>
        {v.id && <div className="field esp-activo"><span className="checks"><span><input type="checkbox" name="activo" id="e-activo" defaultChecked={v.activo} /><label htmlFor="e-activo">Espacio activo</label></span></span>
          <span className="hint">Un espacio archivado no aparece en el selector; sus piezas se conservan.</span></div>}
      </div>

      <div className="panel" id="horarios">
        <h2>Horarios de publicación</h2>
        <div className="field"><span className="lbl" id="e-horarios">Horarios del día</span>
          <ul className="horarios" aria-labelledby="e-horarios">
            {horarios.map((h, i) => (
              <li key={i}>
                <input type="time" name="horarios" value={h} required aria-label={`Horario ${i + 1}`}
                  onChange={(ev) => setHorarios(horarios.map((x, j) => (j === i ? ev.target.value : x)))} />
                <button type="button" className="btn-mini" onClick={() => setHorarios(horarios.filter((_, j) => j !== i))} disabled={horarios.length <= 1} aria-label={`Quitar el horario ${h}`}>Quitar</button>
              </li>
            ))}
          </ul>
          <div className="horarios-mas">
            <input type="time" value={nuevaHora} onChange={(ev) => setNuevaHora(ev.target.value)} aria-label="Nuevo horario"
              onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); agregarHora(); } }} />
            <button type="button" className="btn-mini" onClick={agregarHora} disabled={!nuevaHora || horarios.includes(nuevaHora) || horarios.length >= 12}>Agregar horario</button>
            <button type="button" className="btn-mini" onClick={() => setHorarios([...new Set(horarios)].sort())} disabled={horarios.length < 2}>Ordenar</button>
          </div>
          <span className="hint">Cada video aprobado toma el siguiente horario libre de su día; si el día está lleno, pasa al siguiente. Al guardar quedan en orden. Las piezas que ya tienen hora la conservan.</span></div>
        <div className="field"><label htmlFor="e-zona">Zona horaria de los horarios</label>
          <select id="e-zona" name="zonaHoraria" defaultValue={v.zonaHoraria}>{zonas.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
        <p className="hint">Revisa en Instagram → Estadísticas → Horas de mayor actividad y en YouTube Studio → Público → Cuándo están conectados tus espectadores</p>
      </div>

      {res?.error && <p className="err" role="alert">{res.error}</p>}
      <div><button className="btn" type="submit" disabled={pending}>{pending ? "Guardando…" : v.id ? "Guardar cambios" : "Crear espacio"}</button></div>
    </form>
  );
}
