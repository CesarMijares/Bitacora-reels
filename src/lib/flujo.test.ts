import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Estado, TipoPieza } from "@prisma/client";
import { ETAPAS } from "@/lib/etapas";
import { actual } from "@/lib/estado";
import { evaluarMovimiento } from "@/lib/flujo";
import { SOCIO_A, SOCIO_B, listas, pieza } from "./flujo-pruebas";

// Los dos tipos de la especificación y los de láminas (imagen y carrusel), que comparten el tablero.
const TIPOS: TipoPieza[] = ["EPISODIO_LARGO", "SHORT_YT", "IMAGEN", "CARRUSEL"];
const NO_LISTOS: Estado[] = ["PENDIENTE", "EN_CURSO", "EN_REVISION", "RECHAZADO"];

/** Pieza del tipo dado parada en la etapa i con el estado s (las anteriores, Listas). */
function en(tipo: TipoPieza, i: number, s: Estado) {
  const et = ETAPAS[tipo], antes = listas(...et.slice(0, i).map((e) => e.k));
  return pieza(tipo, s === "PENDIENTE" ? antes : [...antes, { etapa: et[i].k, estadoNuevo: s }]);
}

describe("evaluarMovimiento · hacia adelante", () => {
  for (const tipo of TIPOS) {
    const et = ETAPAS[tipo];
    for (let i = 0; i < et.length - 1; i++) for (const s of NO_LISTOS) {
      // La idea sin eventos cuenta como Lista (piezas creadas en la web): no hay «idea Pendiente».
      if (i === 0 && s === "PENDIENTE") continue;
      // En Crónicas todas las etapas de Muse llevan aprobación de James: no hay etapa sin aprobación.
      const aprueba = s === "EN_REVISION";
      it(`${tipo}: ${et[i].n} ${s} → ${et[i + 1].n} = ${aprueba ? "aprobar_y_avanzar" : "bloqueado"}`, () => {
        const p = en(tipo, i, s);
        assert.equal(actual(p)?.et.k, et[i].k);
        const m = evaluarMovimiento(p, et[i + 1].k, { usuarioId: SOCIO_A });
        assert.equal(m.tipo, aprueba ? "aprobar_y_avanzar" : "bloqueado");
        assert.equal(m.permitido, aprueba);
        assert.ok(m.motivo.length > 5);
        assert.equal(m.desde, et[i].k);
        assert.equal(m.hacia, et[i + 1].k);
      });
    }
  }

  it("motivos claros del guion", () => {
    const motivo = (s: Estado) => evaluarMovimiento(en("EPISODIO_LARGO", 1, s), "narracion").motivo;
    assert.equal(motivo("PENDIENTE"), "Falta entregar el guion");
    assert.equal(motivo("RECHAZADO"), "El guion fue rechazado: hay que corregirlo");
    assert.equal(motivo("EN_CURSO"), "Muse está trabajando en el guion");
    assert.equal(motivo("EN_REVISION"), "Aprobar el guion y pasar a Narración");
  });

  it("motivos con género y con etapas de socios", () => {
    assert.equal(evaluarMovimiento(en("EPISODIO_LARGO", 0, "RECHAZADO"), "guion").motivo, "La idea fue rechazada: hay que corregirla");
    assert.equal(evaluarMovimiento(en("SHORT_YT", 1, "EN_CURSO"), "narracion").motivo, "Todavía se está trabajando en el guion corto");
    assert.equal(evaluarMovimiento(en("SHORT_YT", 2, "PENDIENTE"), "publica").motivo, "Falta entregar la narración");
  });

  it("motivos de imagen y carrusel", () => {
    assert.equal(evaluarMovimiento(en("IMAGEN", 1, "RECHAZADO"), "diseno").motivo, "El texto fue rechazado: hay que corregirlo");
    assert.equal(evaluarMovimiento(en("IMAGEN", 1, "EN_REVISION"), "diseno").motivo, "Aprobar el texto y pasar a Diseño");
    assert.equal(evaluarMovimiento(en("CARRUSEL", 2, "EN_CURSO"), "revision").motivo, "Muse está trabajando en el diseño de láminas");
  });

  it("la narración sí lleva aprobación: sin estar Lista, no pasa a Imagen + Video", () => {
    for (const s of NO_LISTOS) {
      const m = evaluarMovimiento(en("EPISODIO_LARGO", 2, s), "video");
      assert.equal(m.tipo, s === "EN_REVISION" ? "aprobar_y_avanzar" : "bloqueado");
    }
  });

  it("narración Lista: la pieza ya está en Imagen + Video; quien la veía en Narración la puede soltar ahí (avanzar)", () => {
    const p = pieza("EPISODIO_LARGO", listas("idea", "guion", "narracion"));
    assert.equal(actual(p)?.et.k, "video");
    const m = evaluarMovimiento(p, "video", { desde: "narracion" });
    assert.deepEqual([m.permitido, m.tipo], [true, "avanzar"]);
    // Sin «desde», soltarla en su propia columna no hace nada.
    assert.equal(evaluarMovimiento(p, "video").motivo, "Ya está en Imagen + Video");
  });

  it("etapa actual Lista en cada etapa de los dos tipos = avanzar", () => {
    for (const tipo of TIPOS) {
      const et = ETAPAS[tipo];
      for (let i = 0; i < et.length - 1; i++) {
        const p = pieza(tipo, listas(...et.slice(0, i + 1).map((e) => e.k)));
        const m = evaluarMovimiento(p, et[i + 1].k, { desde: et[i].k });
        assert.deepEqual([m.permitido, m.tipo, m.desde, m.hacia], [true, "avanzar", et[i].k, et[i + 1].k], `${tipo} ${et[i].k}`);
      }
    }
  });

  it("saltos: no se permite pasar más de una etapa", () => {
    for (const tipo of TIPOS) {
      const et = ETAPAS[tipo];
      for (let i = 0; i < et.length - 2; i++) for (let j = i + 2; j < et.length; j++) {
        const m = evaluarMovimiento(en(tipo, i, "EN_REVISION"), et[j].k);
        assert.equal(m.tipo, "bloqueado", `${tipo} ${et[i].k} → ${et[j].k}`);
        assert.equal(m.motivo, `Solo se avanza una etapa a la vez: primero ${et[i + 1].n}`);
      }
    }
    // Tampoco desde una etapa ya Lista que el socio veía en pantalla.
    const p = pieza("EPISODIO_LARGO", listas("idea", "guion"));
    assert.equal(evaluarMovimiento(p, "publica", { desde: "guion" }).tipo, "bloqueado");
  });

  it("quien mandó a revisión sí aprueba arrastrando (Crónicas: si James lo crea, él lo aprueba)", () => {
    const p = pieza("IMAGEN", [...listas("idea", "texto"), { etapa: "diseno", estadoNuevo: "EN_REVISION", usuarioId: SOCIO_A }]);
    assert.equal(evaluarMovimiento(p, "revision", { usuarioId: SOCIO_A }).tipo, "aprobar_y_avanzar");
    assert.equal(evaluarMovimiento(p, "revision", { usuarioId: SOCIO_B }).tipo, "aprobar_y_avanzar");
  });

  it("sin enlace del entregable no se aprueba arrastrando (la idea no lo necesita)", () => {
    const sinEnlace = pieza("EPISODIO_LARGO", [...listas("idea"), { etapa: "guion", estadoNuevo: "EN_REVISION", enlace: null }]);
    assert.equal(evaluarMovimiento(sinEnlace, "narracion").motivo, "Falta el enlace del entregable: aprueba el guion desde la ficha");
    const idea = pieza("EPISODIO_LARGO", [{ etapa: "idea", estadoNuevo: "EN_REVISION", enlace: null }]);
    assert.equal(evaluarMovimiento(idea, "guion").tipo, "aprobar_y_avanzar");
  });

  it("la pieza cambió mientras se arrastraba", () => {
    const p = en("EPISODIO_LARGO", 1, "RECHAZADO"); // la veía en Video final y otro socio la devolvió a Guion
    const m = evaluarMovimiento(p, "publica", { desde: "video" });
    assert.deepEqual([m.tipo, m.motivo], ["bloqueado", "La pieza cambió mientras la movías: ahora está en Guion"]);
  });
});

describe("evaluarMovimiento · hacia atrás", () => {
  for (const tipo of TIPOS) {
    const et = ETAPAS[tipo];
    for (let i = 1; i < et.length; i++) for (const s of NO_LISTOS) for (let j = 0; j < i; j++) {
      it(`${tipo}: ${et[i].n} ${s} → ${et[j].n} = retroceder`, () => {
        const m = evaluarMovimiento(en(tipo, i, s), et[j].k);
        assert.deepEqual([m.permitido, m.tipo, m.desde, m.hacia], [true, "retroceder", et[i].k, et[j].k]);
        assert.equal(m.motivo, `Devolver a ${et[j].n} con una nota`);
      });
    }
  }

  it("pieza publicada en alguna red: bloqueado", () => {
    for (const tipo of TIPOS) {
      const et = ETAPAS[tipo];
      const p = pieza(tipo, [...listas(...et.slice(0, -1).map((e) => e.k)), { etapa: "publica", estadoNuevo: "LISTO", red: "INSTAGRAM", enlace: "https://www.instagram.com/reel/abc/" }]);
      assert.equal(actual(p)?.et.k, "publica");
      for (const e of et.slice(0, -1)) {
        const m = evaluarMovimiento(p, e.k);
        assert.deepEqual([m.permitido, m.tipo, m.motivo], [false, "bloqueado", "Ya está publicada en Instagram"]);
      }
    }
  });

  it("publicada en todas sus redes: no se mueve a ningún lado", () => {
    const p = pieza("EPISODIO_LARGO", [...listas("idea", "guion", "narracion", "video", "montaje", "final"),
      { etapa: "publica", estadoNuevo: "LISTO", red: "INSTAGRAM" }, { etapa: "publica", estadoNuevo: "LISTO", red: "TIKTOK" }]);
    assert.equal(actual(p), null);
    assert.equal(evaluarMovimiento(p, "guion").motivo, "Ya está publicada en Instagram y TikTok");
  });

  it("una publicación anulada ya no bloquea", () => {
    const p = pieza("EPISODIO_LARGO", [...listas("idea", "guion", "narracion", "video", "montaje", "final"),
      { etapa: "publica", estadoNuevo: "LISTO", red: "INSTAGRAM" }, { etapa: "publica", estadoNuevo: "RECHAZADO", red: "INSTAGRAM" }]);
    assert.equal(evaluarMovimiento(p, "video").tipo, "retroceder");
  });

  it("publicación automática en proceso: bloqueado hasta que termine", () => {
    const p = pieza("EPISODIO_LARGO", listas("idea", "guion", "narracion", "video", "montaje", "final"), { publicaciones: [{ red: "FACEBOOK", estado: "PROCESANDO" }] });
    assert.equal(evaluarMovimiento(p, "guion").motivo, "Se está publicando en Facebook: espera a que termine");
    const subida = pieza("EPISODIO_LARGO", listas("idea", "guion", "narracion", "video", "montaje", "final"), { publicaciones: [{ red: "TIKTOK", estado: "PUBLICADO" }] });
    assert.equal(evaluarMovimiento(subida, "guion").motivo, "Ya está publicada en TikTok");
    const manual = pieza("EPISODIO_LARGO", listas("idea", "guion", "narracion", "video", "montaje", "final"), { publicaciones: [{ red: "TIKTOK", estado: "MANUAL" }] });
    assert.equal(evaluarMovimiento(manual, "guion").tipo, "retroceder");
  });
});

describe("evaluarMovimiento · destinos que no valen", () => {
  it("la misma columna", () => {
    assert.equal(evaluarMovimiento(en("EPISODIO_LARGO", 1, "EN_REVISION"), "guion").motivo, "Ya está en Guion");
  });
  it("una etapa de otro tipo de pieza", () => {
    const m = evaluarMovimiento(en("SHORT_YT", 1, "EN_REVISION"), "montaje");
    assert.deepEqual([m.tipo, m.hacia, m.motivo], ["bloqueado", null, "Esta pieza no pasa por esa etapa"]);
  });
});
