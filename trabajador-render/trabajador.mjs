// Trabajador de render de la Bitácora Reels 3D. Corre en la laptop de un socio y deja listos todos los videos
// que permitan la voz de ElevenLabs y el tiempo de la máquina, sin depender del uso de Claude.
//
//   node trabajador.mjs              → trabaja en bucle: voces pendientes, renders, y espera 10 min si no hay nada
//   node trabajador.mjs --una-vez    → hace lo que haya en la cola y termina
//   node trabajador.mjs --cola       → solo muestra la cola
//   node trabajador.mjs --pieza 27   → renderiza solo esa pieza (si está en la cola)
//
// Cada video se entrega a la Bitácora («Video final» En revisión) y además queda una copia en listos/
// para subirlo a mano si hiciera falta.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const MOTOR = path.join(D, 'motor'), TRABAJO = path.join(D, 'trabajo'), LISTOS = path.join(D, 'listos');
const ESPERA_MIN = 10;

// ---------- configuración (.env junto a este archivo) ----------
for (const f of [path.join(D, '.env')]) {
  if (!fs.existsSync(f)) continue;
  for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const URL_ = (process.env.BITACORA_URL || '').replace(/\/$/, '');
const TOKEN = process.env.BITACORA_TOKEN || '';
const EQUIPO = process.env.EQUIPO || os.hostname();
const MAX_VOCES = Number(process.env.MAX_VOCES || 3);
if (!URL_ || !TOKEN) { console.error('Falta BITACORA_URL o BITACORA_TOKEN en el archivo .env (copia ejemplo-env.txt como .env).'); process.exit(1); }

const args = process.argv.slice(2);
const UNA_VEZ = args.includes('--una-vez'), SOLO_COLA = args.includes('--cola');
const SOLO_PIEZA = args.includes('--pieza') ? Number(args[args.indexOf('--pieza') + 1]) : null;

const hora = () => new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
const log = (...a) => console.log(`[${hora()}]`, ...a);

// ---------- API ----------
async function api(ruta, cuerpo) {
  const r = await fetch(URL_ + ruta, {
    method: cuerpo ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${TOKEN}`, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${ruta} → ${r.status}: ${j.error ?? JSON.stringify(j)}`);
  return j;
}
async function bajar(url, destino) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No pude bajar ${url}: ${r.status}`);
  fs.writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
}

// ---------- herramientas ----------
function correr(cmd, a, opc = {}) {
  return new Promise((res, rej) => {
    let salida = '';
    const p = spawn(cmd, a, { cwd: MOTOR, env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', NODE_PATH: path.join(D, 'node_modules') }, shell: false, ...opc });
    p.stdout.on('data', d => { salida += d; if (opc.ver) process.stdout.write(d); });
    p.stderr.on('data', d => { salida += d; process.stderr.write(d); });
    p.on('error', rej);
    p.on('close', c => (c === 0 ? res(salida) : rej(new Error(`${path.basename(cmd)} ${a[0] ?? ''} terminó con código ${c}: ${salida.trim().split('\n').slice(-3).join(' | ')}`))));
  });
}
const existe = (cmd, a = ['--version']) => { try { return spawnSync(cmd, a, { stdio: 'ignore' }).status === 0; } catch { return false; } };
const PY = ['python', 'python3', 'py'].find(c => existe(c));

function revisarHerramientas() {
  const faltan = [];
  if (!PY) faltan.push('Python 3 (con numpy)');
  else if (!existe(PY, ['-c', 'import numpy'])) faltan.push(`numpy (${PY} -m pip install numpy)`);
  if (!existe('ffmpeg', ['-version'])) faltan.push('ffmpeg');
  if (!existe('ffprobe', ['-version'])) faltan.push('ffprobe (viene con ffmpeg)');
  if (!fs.existsSync(path.join(D, 'node_modules', 'playwright'))) faltan.push('playwright (npm install en esta carpeta)');
  if (faltan.length) { console.error('Falta instalar: ' + faltan.join(', ') + '. Mira LEEME.md.'); process.exit(1); }
}

// ---------- motor ----------
async function prepararMotor() {
  const m = await api('/api/motor');
  const marca = path.join(MOTOR, '.version');
  if (!fs.existsSync(marca) || fs.readFileSync(marca, 'utf8') !== m.nombre) {
    log(`Bajando el motor ${m.nombre} (${(m.bytes / 1e6).toFixed(0)} MB)…`);
    fs.mkdirSync(TRABAJO, { recursive: true });
    const zip = path.join(TRABAJO, 'motor.zip'), tmp = path.join(TRABAJO, 'motor-zip');
    await bajar(m.url, zip);
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    // Windows 10/11 trae tar (bsdtar), que también abre .zip; en Linux/Mac, unzip.
    const r = process.platform === 'win32' ? spawnSync('tar', ['-xf', zip, '-C', tmp]) : spawnSync('unzip', ['-q', '-o', zip, '-d', tmp]);
    if (r.status !== 0) throw new Error('No pude descomprimir el motor: ' + (r.stderr || '').toString().slice(0, 200));
    const raiz = fs.existsSync(path.join(tmp, 'motor-reels-3d')) ? path.join(tmp, 'motor-reels-3d') : tmp;
    fs.rmSync(MOTOR, { recursive: true, force: true });
    fs.renameSync(raiz, MOTOR);
    fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(zip, { force: true });
    fs.writeFileSync(marca, m.nombre);
  }
  // Lo propio del trabajador: render en paralelo y la escena genérica.
  fs.copyFileSync(path.join(D, 'render.js'), path.join(MOTOR, 'render.js'));
  fs.mkdirSync(path.join(MOTOR, 'plantilla'), { recursive: true });
  fs.copyFileSync(path.join(D, 'plantilla', 'scene_body.html'), path.join(MOTOR, 'plantilla', 'scene_body.html'));
}

function limpiarMotor() {
  for (const f of ['segs', 'preview', 'audio', 'subs', 'salida', 'timeline.json', 'palabras.json', 'scene.html', 'guion.json', 'voz.mp3', 'alineacion.json', 'escena_body.html'])
    fs.rmSync(path.join(MOTOR, f), { recursive: true, force: true });
}

const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

// ---------- una pieza ----------
async function renderizar(x) {
  const t0 = Date.now();
  if (!x.guion) throw new Error('El guion aprobado no trae guion.json en su nota («Archivos: guion=<url> …»).');
  if (!x.audio || !x.alineacion) throw new Error('La voz no trae audio y alineación (vuelve a generarla).');
  limpiarMotor();
  await bajar(x.guion, path.join(MOTOR, 'guion.json'));
  await bajar(x.audio, path.join(MOTOR, 'voz.mp3'));
  await bajar(x.alineacion, path.join(MOTOR, 'alineacion.json'));
  const guion = JSON.parse(fs.readFileSync(path.join(MOTOR, 'guion.json'), 'utf8'));

  // 1. Tiempos exactos desde la alineación de ElevenLabs
  const al = await correr(PY, ['alinear.py', 'voz.mp3', 'alineacion.json', 'guion.json']);
  const avisos = al.split('\n').filter(l => l.startsWith('Revisar frase'));

  // 2. Escena: la de Claude si la subió; si no, la plantilla genérica
  let body = path.join(MOTOR, 'plantilla', 'scene_body.html'), escena = 'plantilla genérica';
  if (x.escena) { await bajar(x.escena, path.join(MOTOR, 'escena_body.html')); body = path.join(MOTOR, 'escena_body.html'); escena = 'escena a medida'; }
  const cuerpo = fs.readFileSync(body, 'utf8');
  // Claude puede subir el scene.html completo o solo el cuerpo: si ya trae <head>, va tal cual.
  fs.writeFileSync(path.join(MOTOR, 'scene.html'), /<head[\s>]/i.test(cuerpo) ? cuerpo : fs.readFileSync(path.join(MOTOR, 'head.html'), 'utf8') + cuerpo);

  // 3. Render (segmentos de 10 s, varios a la vez) y unión
  log(`#${x.id} render (${escena})…`);
  await correr('node', ['render.js', 'render'], { ver: true });
  const nombre = `pieza${x.id}`;
  fs.mkdirSync(path.join(MOTOR, 'salida'), { recursive: true });
  await correr('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join('segs', 'list.txt'), '-c', 'copy', '-an', path.join('salida', `${nombre}_sin_audio.mp4`)]);

  // 4. Montaje: subtítulos, voz, música (−14 LUFS) y portada
  const cat = JSON.parse(fs.readFileSync(path.join(MOTOR, 'musica', 'catalogo.json'), 'utf8'));
  const tono = cat.tonos.includes(guion.tono_musica) ? guion.tono_musica : 'documental';
  await correr(PY, ['montar.py', path.join('salida', `${nombre}_sin_audio.mp4`), 'voz.mp3', tono, path.join('salida', `${nombre}_final.mp4`), String(x.id)], { ver: true });
  const final = path.join(MOTOR, 'salida', `${nombre}_final.mp4`);
  if (!fs.existsSync(final)) throw new Error('montar.py no dejó el video final.');

  // 5. Copia para subir a mano y entrega a la Bitácora
  fs.mkdirSync(LISTOS, { recursive: true });
  const base = path.join(LISTOS, `${x.fechaPublicacion}_${x.id}_${slug(x.titulo)}`);
  fs.copyFileSync(final, base + '.mp4');
  if (fs.existsSync(final.replace(/\.mp4$/, '.jpg'))) fs.copyFileSync(final.replace(/\.mp4$/, '.jpg'), base + '.jpg');
  const min = ((Date.now() - t0) / 60000).toFixed(0);
  const nota = [`Render en ${EQUIPO} (${escena}, ${min} min)`, escena === 'plantilla genérica' && 'Revisar: escena genérica; si la quieren a medida, rechazar con nota «escena a medida»',
    x.rechazo && `Corrige el rechazo: ${x.rechazo}`, avisos.length && avisos.join('; ')].filter(Boolean).join(' · ');
  await correr('node', ['bitacora.mjs', 'entregar', String(x.id), path.join('salida', `${nombre}_final.mp4`), nota], { ver: true });
  log(`#${x.id} entregado en ${min} min. Copia: ${base}.mp4`);
}

// ---------- ciclo ----------
async function vuelta() {
  try {
    const v = await api('/api/render', { accion: 'voces', max: MAX_VOCES });
    for (const h of v.hechas) log(`Voz lista: #${h.id} (${h.duracion.toFixed(0)} s)`);
    for (const e of v.errores) log(`Voz #${e.id}: ${e.error}`);
    if (v.corte) log(v.corte);
  } catch (e) { log('No pude pedir las voces:', e.message); }

  const { cola } = await api('/api/render');
  const renders = cola.filter(x => x.falta === 'render' && !x.tomado && (!SOLO_PIEZA || x.id === SOLO_PIEZA));
  if (SOLO_COLA) {
    for (const x of cola) console.log(`#${x.id}\t${x.fechaPublicacion}\t${x.falta === 'voz' ? 'espera voz' : x.tomado ? `renderizando en ${x.tomado.equipo}` : 'espera render'}\t${x.escena ? 'a medida' : 'plantilla'}\t${x.titulo}${x.error ? `\t(último error: ${x.error})` : ''}${x.vozError ? `\t(voz: ${x.vozError})` : ''}`);
    return 0;
  }
  let hechos = 0;
  for (const x of renders) {
    try { await api('/api/render', { accion: 'tomar', piezaId: x.id, equipo: EQUIPO }); }
    catch (e) { log(`#${x.id}: ${e.message}`); continue; }
    log(`#${x.id} ${x.fechaPublicacion} · ${x.titulo}`);
    try {
      await renderizar(x);
      await api('/api/render', { accion: 'soltar', piezaId: x.id });
      hechos++;
    } catch (e) {
      log(`#${x.id} falló: ${e.message}`);
      await api('/api/render', { accion: 'soltar', piezaId: x.id, error: e.message.slice(0, 380) }).catch(() => null);
    }
  }
  return hechos;
}

revisarHerramientas();
let parar = false;
process.on('SIGINT', () => { if (parar) process.exit(1); parar = true; log('Se detiene al terminar la pieza actual (Ctrl+C otra vez para salir ya).'); });
log(`Trabajador de render en ${EQUIPO} · ${URL_.replace(/^https:\/\//, '')}`);
if (!SOLO_COLA) await prepararMotor();
while (!parar) {
  let hechos = 0;
  try { hechos = await vuelta(); } catch (e) { log('Error en la vuelta:', e.message); }
  if (UNA_VEZ || SOLO_COLA || SOLO_PIEZA) break;
  if (!hechos) { log(`Nada por renderizar. Reviso otra vez en ${ESPERA_MIN} min (Ctrl+C para salir).`); await new Promise(r => setTimeout(r, ESPERA_MIN * 60e3)); }
}
