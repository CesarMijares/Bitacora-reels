"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection,
  useDraggable, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import type { Estado } from "@prisma/client";
import { ESTADO_N, ETAPAS, type EtapaDef } from "@/lib/etapas";
import { actual } from "@/lib/estado";
import { COLUMNAS, conArticulo, etapaEnColumna, evaluarMovimiento, type Columna, type Movimiento, type PiezaFlujo } from "@/lib/flujo";

/** Lo que el tablero necesita de cada pieza: lo visible y lo mínimo de la bitácora para evaluar la regla. */
export type Tarjeta = { id: number; titulo: string; fecha: string; atrasada: boolean; p: PiezaFlujo };

const NOTA_MIN = 10; // la misma que exige el servidor al devolver
const cls = (s: Estado) => "s-" + ESTADO_N[s].replace(/ /g, "-");
const etapaDe = (t: Tarjeta, k: string | null) => ETAPAS[t.p.tipo].find((e) => e.k === k);

/** Qué pasaría si la tarjeta se suelta en una columna. Misma función que usa el servidor. */
function evaluarColumna(t: Tarjeta, col: Columna, usuarioId: string): Movimiento {
  const cur = actual(t.p);
  const et = etapaEnColumna(t.p.tipo, col);
  if (!et) return { permitido: false, tipo: "bloqueado", motivo: `Esta pieza no pasa por ${col.n}`, desde: cur?.et.k ?? null, hacia: null };
  return evaluarMovimiento(t.p, et.k, { desde: cur?.et.k, usuarioId });
}

/** Con el teclado, las flechas izquierda y derecha llevan la tarjeta de columna en columna. */
const porColumnas: KeyboardCoordinateGetter = (ev, { currentCoordinates, context: { droppableRects, collisionRect } }) => {
  const dir = ev.code === "ArrowRight" ? 1 : ev.code === "ArrowLeft" ? -1 : 0;
  if (!dir || !collisionRect) return undefined;
  const cols = [...droppableRects.values()].sort((a, b) => a.left - b.left);
  if (!cols.length) return undefined;
  const cx = collisionRect.left + collisionRect.width / 2;
  const i = cols.reduce((mejor, r, n) => (Math.abs(r.left + r.width / 2 - cx) < Math.abs(cols[mejor].left + cols[mejor].width / 2 - cx) ? n : mejor), 0);
  const j = Math.min(cols.length - 1, Math.max(0, i + dir));
  return { x: currentCoordinates.x + (cols[j].left - cols[i].left), y: currentCoordinates.y };
};

/** Con mouse o dedo cuenta la columna bajo el puntero; con teclado, la que toca la tarjeta. */
const colision: CollisionDetection = (a) => {
  const p = pointerWithin(a);
  return p.length ? p : rectIntersection(a);
};

const Candado = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);

function Chip({ s, texto }: { s: Estado; texto?: string }) {
  return <span className={`pill ${cls(s)}`}><span className="dot" />{texto ?? ESTADO_N[s]}</span>;
}

type Dialogo = { t: Tarjeta; m: Movimiento };

export function TableroFlujo({ tarjetas, usuarioId, max }: { tarjetas: Tarjeta[]; usuarioId: string; max: number }) {
  const router = useRouter();
  const ayudaId = useId();
  // Columna (clave de etapa) a la que se acaba de mover cada tarjeta, mientras el servidor confirma.
  const [movidas, mover] = useOptimistic<Record<number, string>, { id: number; k: string }>({}, (s, x) => ({ ...s, [x.id]: x.k }));
  const [, startTransition] = useTransition();
  const [activa, setActiva] = useState<Tarjeta | null>(null);
  const [rebota, setRebota] = useState(true);
  const [recien, setRecien] = useState(false); // justo después de soltar: evita abrir la ficha por el clic
  const [menu, setMenu] = useState<number | null>(null);
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  const [aviso, setAviso] = useState<{ txt: string; error: boolean; n: number } | null>(null);

  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }), // celular: mantener presionado
    useSensor(KeyboardSensor, { coordinateGetter: porColumnas }),
  );

  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => setAviso(null), aviso.error ? 7000 : 4500);
    return () => clearTimeout(id);
  }, [aviso]);
  const avisar = (txt: string, error: boolean) => setAviso({ txt, error, n: Date.now() });

  const claveDe = (t: Tarjeta) => movidas[t.id] ?? actual(t.p)?.et.k ?? "";
  const titulo = (t: Tarjeta, k: string | null) => etapaDe(t, k)?.n ?? "";

  function enviar(t: Tarjeta, m: Movimiento, nota?: string) {
    startTransition(async () => {
      mover({ id: t.id, k: m.hacia! });
      try {
        const r = await fetch(`/api/piezas/${t.id}/mover`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ destino: m.hacia, desde: m.desde ?? undefined, nota: nota || undefined }),
        });
        const j = (await r.json().catch(() => ({}))) as { ok?: string; error?: string };
        if (r.ok) avisar(j.ok ?? `«${t.titulo}» pasó a ${titulo(t, m.hacia)}.`, false);
        else avisar(j.error ?? "No se pudo mover la pieza.", true);
      } catch {
        avisar("No se pudo mover la pieza: revisa la conexión.", true);
      }
      // Trae el tablero fresco: contadores y estados sin recargar. Si hubo error, la tarjeta vuelve a su lugar.
      startTransition(() => router.refresh());
    });
  }

  /** Mismo camino para soltar una tarjeta y para el menú «Mover a…». */
  function intentar(t: Tarjeta, m: Movimiento) {
    setMenu(null);
    if (!m.permitido) return avisar(`${m.motivo}.`, true);
    if (m.tipo === "avanzar") return enviar(t, m);
    setDialogo({ t, m });
  }

  function alSoltar(e: DragEndEvent) {
    const t = activa;
    setActiva(null);
    setRecien(true);
    setTimeout(() => setRecien(false), 80);
    const col = COLUMNAS.find((c) => c.n === e.over?.id);
    if (!t || !col || col.k.includes(claveDe(t))) return setRebota(true);
    const m = evaluarColumna(t, col, usuarioId);
    setRebota(m.tipo !== "avanzar"); // si avanza, la tarjeta ya aparece en su columna nueva
    intentar(t, m);
  }

  return (
    <>
      <p className="hint flujo-ayuda" id={ayudaId}>
        Arrastra una tarjeta a la columna siguiente para aprobarla, o a una anterior para devolverla con una nota. En el celular, mantenla presionada. También puedes usar «Mover a…» en cada tarjeta.
      </p>
      <DndContext
        sensors={sensores}
        collisionDetection={colision}
        onDragStart={(e) => { setMenu(null); setActiva(tarjetas.find((t) => t.id === e.active.id) ?? null); }}
        onDragEnd={alSoltar}
        onDragCancel={() => { setActiva(null); setRebota(true); }}
        accessibility={{
          screenReaderInstructions: { draggable: "Para mover la pieza pulsa Espacio o Enter, cambia de columna con las flechas izquierda y derecha y vuelve a pulsar Espacio o Enter para soltarla. Escape cancela." },
          announcements: {
            onDragStart: ({ active }) => `Tomaste la pieza ${tarjetas.find((t) => t.id === active.id)?.titulo ?? ""}.`,
            onDragOver: ({ over }) => {
              const col = COLUMNAS.find((c) => c.n === over?.id);
              if (!col || !activa) return undefined;
              return `${col.n}: ${col.k.includes(claveDe(activa)) ? "es su columna actual" : evaluarColumna(activa, col, usuarioId).motivo}.`;
            },
            onDragEnd: ({ over }) => (over ? `Soltaste la pieza en ${over.id}.` : "Soltaste la pieza fuera del tablero."),
            onDragCancel: () => "Movimiento cancelado.",
          },
        }}
      >
        <div className="flujo-scroll">
          <div className={`flujo${activa ? " arrastrando" : ""}${recien ? " recien" : ""}`}>
            {COLUMNAS.map((col) => {
              const piezas = tarjetas.filter((t) => col.k.includes(claveDe(t)));
              const propia = !!activa && col.k.includes(claveDe(activa));
              return (
                <Col key={col.n} col={col} n={piezas.length} mov={activa && !propia ? evaluarColumna(activa, col, usuarioId) : null} propia={propia}>
                  {piezas.slice(0, max).map((t) => (
                    <Card key={t.id} t={t} ayudaId={ayudaId} guardando={t.id in movidas} oculta={activa?.id === t.id}
                      menuAbierto={menu === t.id} alternarMenu={() => setMenu(menu === t.id ? null : t.id)}
                      opciones={COLUMNAS.filter((c) => !c.k.includes(claveDe(t))).map((c) => ({ col: c, m: evaluarColumna(t, c, usuarioId) }))}
                      elegir={(m) => intentar(t, m)} />
                  ))}
                  {piezas.length > max && <a className="pc-mas" href="#todas">+{piezas.length - max} más</a>}
                  {!piezas.length && <div className="pc-vacia">Nada en esta etapa.</div>}
                </Col>
              );
            })}
          </div>
        </div>
        <DragOverlay dropAnimation={rebota ? undefined : null}>
          {activa && <div className="pc pc-vuelo"><CardCuerpo t={activa} /></div>}
        </DragOverlay>
      </DndContext>

      {dialogo && (
        <DialogoMover d={dialogo} origen={etapaDe(dialogo.t, dialogo.m.desde)!} destino={etapaDe(dialogo.t, dialogo.m.hacia)!}
          cerrar={() => setDialogo(null)} confirmar={(nota) => { const d = dialogo; setDialogo(null); enviar(d.t, d.m, nota); }} />
      )}
      {aviso && <div key={aviso.n} className={`toast flujo-aviso${aviso.error ? " es-error" : ""}`} role={aviso.error ? "alert" : "status"}>{aviso.txt}</div>}
    </>
  );
}

const ETIQUETA: Record<Movimiento["tipo"], string> = { avanzar: "col-ok", aprobar_y_avanzar: "col-aprobar", retroceder: "col-atras", bloqueado: "col-bloq" };

function Col({ col, n, mov, propia, children }: { col: Columna; n: number; mov: Movimiento | null; propia: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.n });
  const texto = !mov ? "" : mov.tipo === "retroceder" ? "Retroceder con nota" : mov.tipo === "aprobar_y_avanzar" ? "Suelta aquí para aprobar" : mov.tipo === "avanzar" ? "Suelta aquí" : mov.motivo;
  return (
    <div ref={setNodeRef} className={`flujo-col${mov ? ` ${ETIQUETA[mov.tipo]}` : ""}${propia ? " col-propia" : ""}${isOver && mov ? " encima" : ""}`}
      title={mov?.tipo === "bloqueado" ? mov.motivo : undefined}>
      <div className="flujo-col-cab"><span>{col.n}</span><span className="mono">{n}</span></div>
      {mov && <div className="col-zona">{mov.tipo === "bloqueado" && <Candado />}<span>{texto}</span></div>}
      {children}
    </div>
  );
}

function CardCuerpo({ t, guardando }: { t: Tarjeta; guardando?: boolean }) {
  const c = actual(t.p);
  return (
    <>
      {guardando ? <span className="pill s-Pendiente"><span className="dot" />Guardando…</span>
        : c && <Chip s={c.s} texto={c.s === "EN_CURSO" && c.et.grupo === "BOT" ? "Claude trabajando" : undefined} />}
      <span className="pc-t">{t.titulo}</span>
      <span className={`pc-m mono${t.atrasada ? " late" : ""}`}>#{t.id} · {t.fecha}{t.atrasada ? " · atrasada" : ""}</span>
    </>
  );
}

function Card({ t, ayudaId, guardando, oculta, menuAbierto, alternarMenu, opciones, elegir }: {
  t: Tarjeta; ayudaId: string; guardando: boolean; oculta: boolean; menuAbierto: boolean; alternarMenu: () => void;
  opciones: { col: Columna; m: Movimiento }[]; elegir: (m: Movimiento) => void;
}) {
  const { setNodeRef, listeners, attributes } = useDraggable({
    id: t.id, disabled: guardando,
    attributes: { role: "group", roleDescription: "pieza que se puede mover", tabIndex: 0 },
  });
  const c = actual(t.p);
  const menuId = `mover-${t.id}`;
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} aria-label={`${t.titulo}${c ? `, ${c.et.n}: ${ESTADO_N[c.s]}` : ""}`} aria-describedby={ayudaId}
      className={`pc pc-mov ${c ? cls(c.s) : ""}${oculta ? " pc-origen" : ""}${guardando ? " pc-guardando" : ""}`}>
      <div className="pc-top">
        {guardando ? <span className="pill s-Pendiente"><span className="dot" />Guardando…</span>
          : c && <Chip s={c.s} texto={c.s === "EN_CURSO" && c.et.grupo === "BOT" ? "Claude trabajando" : undefined} />}
        <button type="button" className="pc-menu-btn" aria-expanded={menuAbierto} aria-controls={menuId} disabled={guardando}
          onClick={alternarMenu} onKeyDown={(e) => e.stopPropagation()}>Mover a…</button>
      </div>
      <Link href={`/pieza/${t.id}`} className="pc-t" draggable={false} onKeyDown={(e) => e.stopPropagation()}>{t.titulo}</Link>
      <span className={`pc-m mono${t.atrasada ? " late" : ""}`}>#{t.id} · {t.fecha}{t.atrasada ? " · atrasada" : ""}</span>
      {menuAbierto && (
        <ul className="pc-menu" id={menuId} aria-label={`Mover «${t.titulo}» a`} onKeyDown={(e) => e.stopPropagation()}>
          {opciones.map(({ col, m }) => (
            <li key={col.n}>
              <button type="button" className={`pc-op ${ETIQUETA[m.tipo]}`} aria-disabled={!m.permitido} onClick={() => elegir(m)}>
                <b>{!m.permitido && <Candado />}{col.n}</b>
                <small>{m.motivo}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DialogoMover({ d, origen, destino, cerrar, confirmar }: { d: Dialogo; origen: EtapaDef; destino: EtapaDef; cerrar: () => void; confirmar: (nota: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [nota, setNota] = useState("");
  const atras = d.m.tipo === "retroceder";
  const faltan = atras ? Math.max(0, NOTA_MIN - nota.trim().length) : 0;
  useEffect(() => { ref.current?.showModal(); }, []);

  const etapas = ETAPAS[d.t.p.tipo];
  const posteriores = etapas.slice(etapas.indexOf(destino) + 1, etapas.indexOf(origen) + 1).map((e) => e.n);
  return (
    <dialog ref={ref} className="flujo-dialogo" aria-labelledby="mover-tit" onClose={cerrar} onClick={(e) => { if (e.target === ref.current) cerrar(); }}>
      <form onSubmit={(e) => { e.preventDefault(); if (!faltan) confirmar(nota.trim()); }}>
        <h2 id="mover-tit">{atras ? `¿Devolver a ${destino.n}?` : `¿Aprobar ${conArticulo(origen)} y pasar a ${destino.n}?`}</h2>
        <p className="flujo-dialogo-pieza">{d.t.titulo}</p>
        <p className="hint">
          {atras
            ? `${destino.n} queda Rechazado con tu nota para que se corrija; ${posteriores.length > 1 ? `${posteriores.slice(0, -1).join(", ")} y ${posteriores[posteriores.length - 1]}` : posteriores[0]} ${posteriores.length > 1 ? "vuelven" : "vuelve"} a Pendiente. Se avisa por WhatsApp.`
            : `Queda aprobado a tu nombre, igual que con el botón Aprobar de la ficha. Se avisa por WhatsApp.`}
        </p>
        <div className="campo">
          <label className="lbl" htmlFor="mover-nota">{atras ? "Nota: qué hay que corregir" : "Nota (opcional)"}</label>
          <textarea id="mover-nota" rows={4} value={nota} onChange={(e) => setNota(e.target.value)} required={atras} minLength={atras ? NOTA_MIN : undefined} maxLength={2000}
            aria-describedby={atras ? "mover-nota-ayuda" : undefined} placeholder={atras ? "Por ejemplo: la cifra del segundo 20 no coincide con la fuente" : ""} />
          {atras && <span className="hint" id="mover-nota-ayuda">{faltan ? `Faltan ${faltan} caracteres (mínimo ${NOTA_MIN}).` : "Esta nota es la que se usa para corregir la pieza."}</span>}
        </div>
        <div className="flujo-dialogo-barra">
          <button type="button" className="btn ghost" onClick={cerrar}>Cancelar</button>
          <button type="submit" className={`btn ${atras ? "btn-rech" : "btn-ok"}`} disabled={!!faltan}>{atras ? "Devolver" : "Aprobar y pasar"}</button>
        </div>
      </form>
    </dialog>
  );
}
