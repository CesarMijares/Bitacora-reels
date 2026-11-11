"use client";

import { useEffect, useRef } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { THREE?: any } }

const THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";

const ETAPAS = [
  { n: "IDEA", c: "#8A93AD" }, { n: "GUION", c: "#4DA3FF" }, { n: "EN REVISIÓN", c: "#F2B53A" },
  { n: "VOZ", c: "#2EC4B6" }, { n: "VIDEO FINAL", c: "#3DD68C" }, { n: "PUBLICADO", c: "#B45CFF" },
];

function cargarThree(): Promise<any> {
  if (window.THREE) return Promise.resolve(window.THREE);
  return new Promise((ok, mal) => {
    const s = document.createElement("script");
    s.src = THREE_URL; s.async = true;
    s.onload = () => ok(window.THREE); s.onerror = mal;
    document.head.appendChild(s);
  });
}

/** Escena 3D del inicio de sesión: los reels de la cola orbitan y avanzan de etapa. */
export function EscenaLogin({ titulos }: { titulos: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let parar = false, raf = 0;
    const limpiar: (() => void)[] = [];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lista = titulos.length ? titulos : ["Tu próximo reel"];

    cargarThree().then((THREE) => {
      if (parar || !ref.current) return;
      const renderer = new THREE.WebGLRenderer({ canvas: ref.current, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setClearColor(0x05080f, 1);
      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x05080f, 0.045);
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

      const envolver = (ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, ancho: number, alto: number) => {
        const lineas: string[] = []; let linea = "";
        for (const p of texto.split(" ")) { const t = linea ? linea + " " + p : p; if (ctx.measureText(t).width > ancho && linea) { lineas.push(linea); linea = p; } else linea = t; }
        lineas.push(linea); lineas.slice(0, 4).forEach((l, i) => ctx.fillText(l, x, y + i * alto));
      };
      const pintar = (ctx: CanvasRenderingContext2D, i: number, etapa: number) => {
        const W = 360, H = 640, e = ETAPAS[etapa];
        const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#111A33"); g.addColorStop(1, "#070B16");
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const halo = ctx.createRadialGradient(W * .7, H * .35, 10, W * .7, H * .35, 260); halo.addColorStop(0, e.c + "55"); halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "rgba(160,175,230,.25)"; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
        ctx.font = "500 20px 'Geist Mono', monospace"; ctx.fillStyle = "#8A93AD"; ctx.fillText("REEL 9:16", 24, 44);
        ctx.beginPath(); ctx.arc(W / 2, H * .38, 46, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fill();
        ctx.beginPath(); ctx.moveTo(W / 2 - 14, H * .38 - 22); ctx.lineTo(W / 2 + 24, H * .38); ctx.lineTo(W / 2 - 14, H * .38 + 22); ctx.closePath(); ctx.fillStyle = "#EEF1F8"; ctx.fill();
        ctx.font = "600 32px Geist, sans-serif"; ctx.fillStyle = "#EEF1F8"; envolver(ctx, lista[i % lista.length], 24, H * .62, W - 48, 38);
        ctx.font = "600 20px 'Geist Mono', monospace";
        const tw = ctx.measureText(e.n).width + 52;
        ctx.fillStyle = e.c + "2E"; ctx.beginPath(); ctx.rect(24, H - 76, tw, 42); ctx.fill();
        ctx.beginPath(); ctx.arc(46, H - 55, 7, 0, Math.PI * 2); ctx.fillStyle = e.c; ctx.fill();
        ctx.fillStyle = e.c; ctx.fillText(e.n, 62, H - 48);
        for (let k = 0; k < ETAPAS.length; k++) { ctx.fillStyle = k <= etapa ? e.c : "rgba(255,255,255,.1)"; ctx.fillRect(24 + k * ((W - 48) / 6), H - 22, (W - 48) / 6 - 6, 4); }
      };

      const anillo = new THREE.Group(); scene.add(anillo);
      const N = 18, R = 6.2, tarjetas: any[] = [];
      const geo = new THREE.PlaneGeometry(1.08, 1.92);
      for (let i = 0; i < N; i++) {
        const c = document.createElement("canvas"); c.width = 360; c.height = 640;
        const ctx = c.getContext("2d")!; const etapa = i % ETAPAS.length; pintar(ctx, i, etapa);
        const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
        const a = (i / N) * Math.PI * 2;
        m.position.set(Math.cos(a) * R, Math.sin(i * 1.7) * .35, Math.sin(a) * R);
        m.lookAt(0, m.position.y, 0); m.rotateY(Math.PI);
        m.userData = { ctx, tex, i, etapa, fase: Math.random() * 6, pulso: 0 };
        anillo.add(m); tarjetas.push(m);
      }
      anillo.rotation.x = .32; anillo.rotation.z = -.12;

      const nucleo = new THREE.Group(); scene.add(nucleo);
      [0x00b4ff, 0x3d5afe, 0xa020f0].forEach((col, k) => {
        const t = new THREE.Mesh(new THREE.TorusGeometry(1.15 + k * .38, .018, 12, 160), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .85 - k * .2 }));
        t.rotation.set(Math.PI / 2 + k * .5, k * .7, 0); t.userData.v = .25 + k * .12; nucleo.add(t);
      });
      const esfera = new THREE.Mesh(new THREE.SphereGeometry(.62, 48, 48), new THREE.MeshBasicMaterial({ color: 0x3d5afe, transparent: true, opacity: .22 }));
      nucleo.add(esfera);
      const punto = new THREE.Mesh(new THREE.SphereGeometry(.11, 24, 24), new THREE.MeshBasicMaterial({ color: 0xf2b53a }));
      nucleo.add(punto);
      const hc = document.createElement("canvas"); hc.width = hc.height = 256; const hx = hc.getContext("2d")!;
      const hg = hx.createRadialGradient(128, 128, 0, 128, 128, 128); hg.addColorStop(0, "rgba(91,108,255,.55)"); hg.addColorStop(.4, "rgba(91,108,255,.15)"); hg.addColorStop(1, "rgba(91,108,255,0)");
      hx.fillStyle = hg; hx.fillRect(0, 0, 256, 256);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, depthWrite: false }));
      halo.scale.set(7, 7, 1); nucleo.add(halo);

      const P = 1400, pos = new Float32Array(P * 3);
      for (let i = 0; i < P; i++) { const r = 8 + Math.random() * 30, a = Math.random() * Math.PI * 2, b = (Math.random() - .5) * Math.PI; pos[i * 3] = Math.cos(a) * Math.cos(b) * r; pos[i * 3 + 1] = Math.sin(b) * r * .6; pos[i * 3 + 2] = Math.sin(a) * Math.cos(b) * r; }
      const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const estrellas = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x9fb0ff, size: .045, transparent: true, opacity: .7 }));
      scene.add(estrellas);

      let ox = 0, oy = 0, mx = 0, my = 0;
      const encuadre = () => {
        const w = window.innerWidth, h = window.innerHeight;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
        const movil = w < 900;
        const cx = movil ? 0 : -4.6, cy = movil ? 2.1 : 0;
        camera.position.set(cx, cy + 2.4, movil ? 17 : 14.5); camera.lookAt(cx, cy, 0);
        anillo.position.set(0, movil ? 1.4 : 0, 0); nucleo.position.copy(anillo.position);
      };
      const mover = (e: PointerEvent) => { ox = e.clientX / window.innerWidth - .5; oy = e.clientY / window.innerHeight - .5; };
      const visib = () => { if (!document.hidden && !reduce) raf = requestAnimationFrame(cuadro); };
      encuadre();
      window.addEventListener("resize", encuadre); window.addEventListener("pointermove", mover); document.addEventListener("visibilitychange", visib);
      limpiar.push(() => { window.removeEventListener("resize", encuadre); window.removeEventListener("pointermove", mover); document.removeEventListener("visibilitychange", visib); renderer.dispose(); });

      let ultimo = 0;
      const reloj = new THREE.Clock();
      const cuadro = (ms: number) => {
        if (parar) return;
        const t = reloj.getElapsedTime();
        mx += (ox - mx) * .04; my += (oy - my) * .04;
        anillo.rotation.y = t * .09 + mx * .6; anillo.rotation.x = .32 + my * .25;
        for (const m of tarjetas) {
          m.position.y += Math.sin(t * .8 + m.userData.fase) * .0015;
          if (m.userData.pulso > 0) m.userData.pulso = Math.max(0, m.userData.pulso - .02);
          const s = 1 + m.userData.pulso * .12; m.scale.set(s, s, 1);
        }
        nucleo.children.forEach((c: any) => { if (c.userData.v) { c.rotation.z += c.userData.v * .01; c.rotation.x += c.userData.v * .004; } });
        punto.position.set(Math.cos(t * .9) * 1.6, Math.sin(t * 1.3) * .6, Math.sin(t * .9) * 1.6);
        esfera.scale.setScalar(1 + Math.sin(t * 1.6) * .05);
        estrellas.rotation.y = t * .01;
        if (ms - ultimo > 1400) {
          ultimo = ms;
          const m = tarjetas[Math.floor(Math.random() * N)];
          m.userData.etapa = (m.userData.etapa + 1) % ETAPAS.length;
          pintar(m.userData.ctx, m.userData.i, m.userData.etapa); m.userData.tex.needsUpdate = true; m.userData.pulso = 1;
        }
        renderer.render(scene, camera);
        if (!reduce && !document.hidden) raf = requestAnimationFrame(cuadro);
      };
      document.fonts?.ready.then(() => { for (const m of tarjetas) { pintar(m.userData.ctx, m.userData.i, m.userData.etapa); m.userData.tex.needsUpdate = true; } });
      raf = requestAnimationFrame(cuadro);
    }).catch(() => { /* sin 3D: queda el fondo oscuro */ });

    return () => { parar = true; cancelAnimationFrame(raf); limpiar.forEach((f) => f()); };
  }, [titulos]);

  return <canvas ref={ref} className="login-escena" aria-hidden="true" />;
}
