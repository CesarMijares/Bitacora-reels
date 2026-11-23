// Render del motor para el trabajador de la laptop: igual que el render.js del motor, pero
// renderiza varios segmentos de 10 s a la vez (RENDER_HILOS) y puede usar la tarjeta gráfica (RENDER_GPU=1).
// Uso: node render.js preview 1.0 12.5 ...   |   node render.js render
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const D = __dirname;
const TL = JSON.parse(fs.readFileSync(path.join(D, 'timeline.json'), 'utf8'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json' };
const GPU = process.env.RENDER_GPU === '1';
const HILOS = Math.max(1, Number(process.env.RENDER_HILOS) || Math.min(3, Math.max(1, Math.floor(os.cpus().length / 4))));

function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const f = path.join(D, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(D)) { r.writeHead(403); r.end(); return; }
      fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

async function nuevaPagina(browser, port) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('PAGEERR', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
  await page.addInitScript(`window.TL=${JSON.stringify(TL)};`);
  await page.goto(`http://127.0.0.1:${port}/scene.html`);
  await page.waitForFunction(() => window.renderFrame && window.ready);
  await page.evaluate(() => window.ready);
  const shot = async t => { await page.evaluate(t => window.renderFrame(t), t); return page.screenshot({ type: 'jpeg', quality: 92 }); };
  return { page, shot };
}

(async () => {
  const mode = process.argv[2];
  const srv = await serve();
  const port = srv.address().port;
  const args = GPU ? ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=default'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({ args });

  if (mode === 'preview') {
    const { shot } = await nuevaPagina(browser, port);
    fs.mkdirSync(path.join(D, 'preview'), { recursive: true });
    for (const a of process.argv.slice(3)) {
      await shot(Math.max(0, +a - 1 / 30));
      fs.writeFileSync(path.join(D, 'preview', `f_${a}.jpg`), await shot(+a));
      console.log('cuadro', a);
    }
  } else {
    const fps = TL.fps, total = Math.ceil(TL.duracion * fps), SEG = 300;
    fs.mkdirSync(path.join(D, 'segs'), { recursive: true });
    const segs = [];
    for (let s = 0; s * SEG < total; s++) segs.push({ s, out: path.join(D, 'segs', `seg_${String(s).padStart(2, '0')}.mp4`) });
    const pendientes = segs.filter(x => !fs.existsSync(x.out));
    console.log(`render: ${segs.length} segmentos (${pendientes.length} por hacer), ${Math.min(HILOS, pendientes.length || 1)} a la vez${GPU ? ', con GPU' : ''}`);
    let sig = 0, hechos = segs.length - pendientes.length;
    const t0 = Date.now();
    const hilo = async () => {
      const { page, shot } = await nuevaPagina(browser, port);
      while (sig < pendientes.length) {
        const { s, out } = pendientes[sig++];
        const tmp = out.replace('.mp4', '.tmp.mp4');
        const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps), tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
        const ini = s * SEG;
        if (ini > 0) await shot((ini - 1) / fps); // calentar con el cuadro anterior, como en la vista previa
        for (let f = ini; f < Math.min(total, (s + 1) * SEG); f++) {
          const buf = await shot(f / fps);
          if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
        }
        ff.stdin.end();
        const code = await new Promise(r => ff.on('close', r));
        if (code !== 0) throw new Error('ffmpeg falló en el segmento ' + s);
        fs.renameSync(tmp, out);
        hechos++;
        const min = (Date.now() - t0) / 60000;
        console.log(`segmento ${s} listo · ${hechos}/${segs.length} · ${min.toFixed(1)} min`);
      }
      await page.close();
    };
    await Promise.all(Array.from({ length: Math.min(HILOS, pendientes.length) }, hilo));
    fs.writeFileSync(path.join(D, 'segs', 'list.txt'), segs.map(x => `file '${x.out.replace(/\\/g, '/')}'`).join('\n'));
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
