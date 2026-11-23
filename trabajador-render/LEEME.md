# Trabajador de render · Bitácora Reels 3D

Corre en tu laptop y deja listos los videos 3D sin depender del uso de Claude:

1. **Voz**: cuando un socio aprueba un guion de Video 3D, la Bitácora pide la voz a ElevenLabs sola. El trabajador
   además recoge las que falten (por ejemplo, si ElevenLabs falló o se quedó sin crédito) en cada vuelta.
2. **Render**: toma cada pieza con voz lista y video final pendiente, la arma con el motor 3D (escena, subtítulos,
   música, portada) y la entrega a «Por aprobar».
3. **Copia local**: cada video queda también en `listos/` con su portada, por si hay que subirlo a mano.

**Escena**: si Claude subió una escena a medida para la pieza, se usa esa. Si no, se usa la **plantilla genérica**
(planeta, cristal, átomo, partículas o barras según el plano de cada frase, cifras con conteo y palabras clave). En la
nota de entrega queda dicho cuál se usó: si la genérica no alcanza, rechacen el video con la nota «escena a medida» y
Claude la hace en su siguiente sesión; el trabajador vuelve a renderizar en cuanto la escena nueva llega.

## Instalar (una vez, en Windows)

Abre **Símbolo del sistema** y ejecuta uno por uno:

```
winget install Python.Python.3.12
winget install Gyan.FFmpeg
```

Cierra y vuelve a abrir la ventana (para que encuentre `python` y `ffmpeg`), y sigue:

```
python -m pip install numpy
cd "C:\bitacora reels MVP\trabajador-render"
npm install
copy ejemplo-env.txt .env
notepad .env
```

En el Bloc de notas pega el token después de `BITACORA_TOKEN=` (es el `CLAUDE_API_TOKEN` de Vercel) y guarda.
`npm install` baja Playwright y su Chromium (~150 MB).

## Usar

```
node trabajador.mjs --cola       ← muestra qué espera voz y qué espera render
iniciar.cmd                       ← trabaja en bucle (o doble clic en iniciar.cmd)
node trabajador.mjs --una-vez    ← hace la cola y termina
node trabajador.mjs --pieza 27   ← solo esa pieza
```

La primera vez baja el motor (~55 MB). Mientras trabaja, deja la laptop **enchufada y sin suspensión**
(Configuración → Sistema → Energía → «Suspender: Nunca» con corriente). Ctrl+C la detiene al terminar la pieza actual.

## Tiempos y ajustes (.env)

- `RENDER_HILOS`: segmentos de 10 s a la vez. Con 2 en una laptop de 8 núcleos, un video de 90 s tarda más o menos la mitad
  que en la nube. Si la laptop va holgada, prueba 3.
- `RENDER_GPU=1`: prueba con la tarjeta gráfica. Revisa el primer video: si sale negro o con cuadros raros, vuelve a 0.
- `MAX_VOCES`: voces de ElevenLabs por vuelta (cada una gasta crédito).

## Si algo falla

- La ficha de la pieza en la Bitácora muestra el estado («En cola del trabajador», «Renderizando en…», o el error).
- Una pieza tomada por una laptop que se apagó se libera sola a las 3 horas.
- `Falta instalar: …` al arrancar: instala lo que diga y vuelve a abrir la ventana.
