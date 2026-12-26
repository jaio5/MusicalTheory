/**
 * Los recorridos: cuatro cosas que hace una persona, de principio a fin, contra
 * el servidor de producción y en un navegador de verdad.
 *
 * El humo (`humo.mjs`) abre cada ruta y no pulsa nada, y la cobertura dice que
 * cada línea corre en alguna prueba, no que las piezas sigan encajando cuando se
 * usan seguidas. Esto es lo que quedaba sin vigilar: **tocar y que salga
 * escrito**, **afinar una cuerda**, **sacar los acordes de un sonido propio** y
 * **hacer una lección**. Cada uno acaba mirando lo que vería quien lo hace, y
 * falla también si la consola escribe un error por el camino.
 *
 * El micrófono es un WAV: Chromium lo acepta como dispositivo falso, y es la
 * única manera de probar lo que escucha. Los WAV se escriben aquí, con senos y
 * dos armónicos, para no guardar sonido en el repositorio. **El fichero se
 * repite en bucle**, así que la toma graba algo más que la vuelta entera y se
 * pide que estén los cuatro acordes, no su orden: no se sabe por cuál empieza.
 *
 * Lo que esto no prueba: una guitarra en una habitación. La señal es limpia, y
 * lo que acierta el motor con guitarras reales se mide aparte (`docs/MEDIR.md`).
 *
 *     pnpm build && cp -r .next/static .next/standalone/.next/static
 *     cp -r public .next/standalone/public
 *     HOSTNAME=127.0.0.1 PORT=3000 node .next/standalone/server.js &
 *     HUMO_URL=http://127.0.0.1:3000 node scripts/recorridos.mjs
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { chromium, webkit } from 'playwright';

const BASE = process.env['HUMO_URL'] ?? 'http://127.0.0.1:3000';

/**
 * Con qué motor se hacen. Chromium por defecto; `HUMO_NAVEGADOR=webkit` los
 * repite con el motor de Safari (adr/0308).
 */
const EN_WEBKIT = process.env['HUMO_NAVEGADOR'] === 'webkit';
const MUESTRAS_POR_SEGUNDO = 44100;

/** Lo que tarda como mucho en llegar algo que depende de leer sonido. */
const ESPERA_AL_SONIDO_MS = 60_000;

/** La frecuencia de una nota MIDI, con el la de 440. */
const hercios = (midi) => 440 * 2 ** ((midi - 69) / 12);

/**
 * Los cuatro acordes de la toma, con las notas de sus posturas abiertas. Duran
 * un compás de cuatro a cien pulsos por minuto, el tempo con el que abre
 * `/componer`.
 */
const ACORDES = {
  C: [48, 52, 55, 60, 64],
  F: [41, 48, 53, 57, 60],
  G: [43, 47, 50, 55, 59],
  Am: [45, 52, 57, 60, 64],
};
const SEGUNDOS_POR_ACORDE = 2.4;
const SEGUNDOS_DE_LA_VUELTA = SEGUNDOS_POR_ACORDE * Object.keys(ACORDES).length;

/** La sexta al aire, que es por donde empieza el afinador. */
const MI_GRAVE_HZ = 82.41;

/**
 * Escribe un WAV mono de 16 bits con un tramo detrás de otro. Cada tramo sube y
 * baja suave: un corte en seco mete un chasquido que el motor lee como ataque.
 */
function escribirWav(ruta, tramos) {
  const muestras = [];
  for (const { frecuencias, segundos } of tramos) {
    const cuantas = Math.round(segundos * MUESTRAS_POR_SEGUNDO);
    for (let i = 0; i < cuantas; i++) {
      const t = i / MUESTRAS_POR_SEGUNDO;
      const envolvente =
        Math.min(1, i / 800, (cuantas - i) / 2000) * Math.exp((-1.2 * t) / segundos);
      let valor = 0;
      for (const f of frecuencias) {
        const fase = 2 * Math.PI * f * t;
        valor += Math.sin(fase) + 0.5 * Math.sin(2 * fase) + 0.25 * Math.sin(3 * fase);
      }
      muestras.push((valor / (frecuencias.length * 1.75)) * envolvente * 0.8);
    }
  }
  const bytes = muestras.length * 2;
  const fichero = Buffer.alloc(44 + bytes);
  fichero.write('RIFF', 0);
  fichero.writeUInt32LE(36 + bytes, 4);
  fichero.write('WAVEfmt ', 8);
  fichero.writeUInt32LE(16, 16);
  fichero.writeUInt16LE(1, 20);
  fichero.writeUInt16LE(1, 22);
  fichero.writeUInt32LE(MUESTRAS_POR_SEGUNDO, 24);
  fichero.writeUInt32LE(MUESTRAS_POR_SEGUNDO * 2, 28);
  fichero.writeUInt16LE(2, 32);
  fichero.writeUInt16LE(16, 34);
  fichero.write('data', 36);
  fichero.writeUInt32LE(bytes, 40);
  muestras.forEach((muestra, i) => fichero.writeInt16LE(Math.round(muestra * 32767), 44 + i * 2));
  writeFileSync(ruta, fichero);
}

/** Falla con un mensaje que dice qué se esperaba ver. */
function exigir(condicion, mensaje) {
  if (!condicion) {
    throw new Error(mensaje);
  }
}

/** Tocar cuatro acordes en `/componer` y que queden escritos en la canción. */
async function tocarYQueSalgaEscrito(pagina) {
  await pagina.goto(`${BASE}/componer`, { waitUntil: 'load' });
  await pagina.getByRole('button', { name: 'Tocar', exact: true }).click();

  // El botón de parar no existe durante el compás de entrada: cuando sale, ya
  // graba. Desde ahí, la vuelta entera y un poco más.
  const parar = pagina.getByRole('button', { name: 'Parar y escribirlo' });
  await parar.waitFor({ timeout: ESPERA_AL_SONIDO_MS });
  await pagina.waitForTimeout((SEGUNDOS_DE_LA_VUELTA + 1.5) * 1000);
  await parar.click();

  await pagina.getByText('Ya está en la canción.').waitFor({ timeout: ESPERA_AL_SONIDO_MS });
  const escritos = await pagina
    .getByRole('list', { name: 'Lo que ya llevas' })
    .getByRole('listitem')
    .allTextContents();
  // DIAGNOSTICO TEMPORAL
  console.error(
    '[toma] ' +
      (await pagina.evaluate(async () => {
        const tipos = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus'];
        const graba = typeof MediaRecorder === 'undefined' ? 'no hay MediaRecorder' : tipos.filter((t) => MediaRecorder.isTypeSupported(t)).join(',');
        const pesos = await fetch('/modelo-de-acordes.bin').then((r) => `${r.status} ${r.headers.get('content-length')}`).catch((e) => String(e));
        const cola = document.querySelector('main').innerText.replace(/\s+/g, ' ').slice(-700);
        return `graba: ${graba} | pesos: ${pesos} | ${cola}`;
      })),
  );
  const faltan = Object.keys(ACORDES).filter((acorde) => !escritos.includes(acorde));
  exigir(
    faltan.length === 0,
    `sonaron ${Object.keys(ACORDES).join(' ')} y quedó escrito ${escritos.join(' ') || 'nada'}`,
  );
}

/** Escuchar la sexta al aire en el afinador y que la dé por afinada. */
async function afinarUnaCuerda(pagina) {
  await pagina.goto(`${BASE}/afinar`, { waitUntil: 'load' });
  const afinador = pagina.getByRole('region', { name: 'Afinador' });
  await afinador.getByRole('button', { name: 'Escuchar la guitarra' }).click();
  await afinador
    .getByText('Está afinada', { exact: true })
    .waitFor({ timeout: ESPERA_AL_SONIDO_MS });
  await afinador.getByText('Cuerda 6.ª al aire (E grave)').waitFor();
}

/** Sacar los acordes de un sonido propio en `/tocar` y abrir su hoja. */
async function sacarLaHojaDeUnSonido(pagina, wav) {
  await pagina.goto(`${BASE}/tocar`, { waitUntil: 'load' });
  await pagina.getByRole('button', { name: 'Montar una canción' }).click();
  await pagina.getByLabel(/Saca los acordes de un vídeo o un sonido tuyo/).setInputFiles(wav);
  await pagina
    .getByRole('status')
    .filter({ hasText: /He escrito \d+ acordes/ })
    .waitFor({ timeout: ESPERA_AL_SONIDO_MS });
  await pagina.getByRole('button', { name: 'Abrirla' }).click();
  // alphaTab pinta cada hoja en una caja suya; hasta que no hay un dibujo
  // dentro, la hoja no se ve.
  await pagina.locator('.at-surface svg').first().waitFor({ timeout: ESPERA_AL_SONIDO_MS });
}

/**
 * Hacer la primera lección de la primera unidad, que no pide micrófono.
 *
 * Contesta la primera opción de cada pregunta. Cuando falla, la lección dice
 * cuál era la buena y vuelve a preguntarla al final: se apunta y a la segunda
 * acierta. Así se pasa por los dos caminos —acertar y fallar— sin escribir aquí
 * las respuestas del temario, que cambian con él.
 */
async function hacerUnaLeccion(pagina) {
  await pagina.goto(`${BASE}/aprender/e1-notas`, { waitUntil: 'load' });
  const hecha = pagina.getByRole('heading', { name: 'Lección hecha' });
  const continuar = pagina.getByRole('button', { name: 'Continuar' });
  const comprobar = pagina.getByRole('button', { name: 'Comprobar' });
  const buenas = new Map();

  // Una lección tiene una docena de pasos y repite lo fallado: si a los
  // doscientos no ha acabado, da vueltas.
  for (let paso = 0; paso < 200; paso++) {
    await hecha.or(continuar).or(comprobar).first().waitFor({ timeout: ESPERA_AL_SONIDO_MS });
    if (await hecha.isVisible()) {
      break;
    }
    if (await continuar.isVisible()) {
      await continuar.click();
      continue;
    }
    const pregunta = (await pagina.getByRole('heading', { level: 2 }).first().textContent()) ?? '';
    const opciones = pagina.getByRole('group', { name: pregunta }).getByRole('button');
    const buena = buenas.get(pregunta);
    await (
      buena === undefined ? opciones.first() : opciones.filter({ hasText: buena }).first()
    ).click();
    await comprobar.click();
    await continuar.waitFor();
    const dicho = (await pagina.getByRole('region', { name: 'Respuesta' }).textContent()) ?? '';
    const corregida = /La buena era «(.+?)»\./.exec(dicho);
    if (corregida !== null) {
      buenas.set(pregunta, corregida[1]);
    }
  }

  await hecha.waitFor();
  await pagina.getByText(/^\+\d+ XP/).waitFor();

  // Y lo hecho se queda: el camino lo cuenta al volver.
  await pagina.getByRole('link', { name: 'Volver al camino' }).click();
  await pagina.getByRole('button', { name: /de 40 XP/ }).waitFor();
  const dia =
    (await pagina.getByRole('button', { name: /de 40 XP/ }).getAttribute('aria-label')) ?? '';
  exigir(!/, 0 de 40 XP/.test(dia), `el camino no cuenta la lección hecha: «${dia}»`);
}

/**
 * El micrófono de WebKit: no tiene dispositivo falso ni deja dar el permiso
 * desde fuera, así que se cambia `getUserMedia` por uno que devuelve el WAV
 * sonando en bucle por un `AudioContext`. De ahí en adelante todo es lo que
 * corre de verdad en ese motor: el worklet, el análisis y la grabadora.
 *
 * Viaja a la página con `toString()`: no nombra nada de fuera.
 */
function microfonoDeUnWav(enBase64) {
  const bytes = Uint8Array.from(atob(enBase64), (letra) => letra.charCodeAt(0));
  // El contexto se crea ya y se despierta lo primero al pedir el micrófono,
  // todavía dentro del gesto de quien pulsa: tras un `await` WebKit ya no deja.
  const contexto = new AudioContext();
  // En el prototipo y no en el objeto: WebKit puede rehacer el envoltorio de
  // `navigator.mediaDevices`, y lo que se le colgó al anterior se pierde.
  MediaDevices.prototype.getUserMedia = async () => {
    try {
      const despierto = contexto.resume();
      const sonido = await contexto.decodeAudioData(bytes.buffer.slice(0));
      const fuente = contexto.createBufferSource();
      fuente.buffer = sonido;
      fuente.loop = true;
      const salida = contexto.createMediaStreamDestination();
      fuente.connect(salida);
      fuente.start();
      await despierto;
      console.error(`[micro] contexto ${contexto.state}`);
      return salida.stream;
    } catch (error) {
      console.error(`[micro] ${error?.name}: ${error?.message} (contexto ${contexto.state})`);
      throw error;
    }
  };
}

/**
 * Un navegador por recorrido: en Chromium el WAV del micrófono se dice al
 * arrancarlo, y cada uno empieza sin nada guardado del anterior.
 */
async function correr(nombre, microfono, recorrido) {
  const navegador = EN_WEBKIT
    ? await webkit.launch()
    : await chromium.launch({
        args: [
          '--use-fake-device-for-media-stream',
          '--use-fake-ui-for-media-stream',
          '--autoplay-policy=no-user-gesture-required',
          ...(microfono === null ? [] : [`--use-file-for-fake-audio-capture=${microfono}`]),
        ],
      });
  const errores = [];
  try {
    const contexto = await navegador.newContext({
      viewport: { width: 1280, height: 800 },
      // WebKit no conoce ese permiso y falla al pedírselo.
      ...(EN_WEBKIT ? {} : { permissions: ['microphone'] }),
    });
    // El recorrido de la primera visita sale encima en un contexto nuevo y tapa
    // lo que hay que pulsar (adr/0108).
    await contexto.addInitScript(() => localStorage.setItem('caos-ordenado:recorrido', 'visto'));
    if (EN_WEBKIT && microfono !== null) {
      await contexto.addInitScript(microfonoDeUnWav, readFileSync(microfono).toString('base64'));
    }
    const pagina = await contexto.newPage();
    pagina.on('console', (mensaje) => {
      if (mensaje.type() === 'error') {
        errores.push(mensaje.text());
      }
    });
    pagina.on('pageerror', (error) => errores.push(error.message));
    try {
      await recorrido(pagina);
    } catch (error) {
      // Lo que había en pantalla al fallar: sin eso, un «no llegó» no dice dónde
      // se quedó, y WebKit solo se puede mirar en la CI.
      const visto = await pagina
        .locator('main')
        .innerText({ timeout: 2000 })
        .catch(() => 'no se pudo leer la pantalla');
      errores.push(`en pantalla: ${visto.replace(/\s+/g, ' ').slice(0, 600)}`);
      throw error;
    }
  } catch (error) {
    errores.unshift(error instanceof Error ? error.message.split('\n')[0] : String(error));
  } finally {
    await navegador.close();
  }
  return errores.map((error) => `${nombre}: ${error}`);
}

const carpeta = mkdtempSync(join(tmpdir(), 'recorridos-'));
const wavDeAcordes = join(carpeta, 'acordes.wav');
const wavDelMi = join(carpeta, 'mi-grave.wav');
escribirWav(
  wavDeAcordes,
  Object.values(ACORDES).map((notas) => ({
    frecuencias: notas.map(hercios),
    segundos: SEGUNDOS_POR_ACORDE,
  })),
);
escribirWav(wavDelMi, [{ frecuencias: [MI_GRAVE_HZ], segundos: 3 }]);

const RECORRIDOS = [
  ['tocar y que salga escrito', wavDeAcordes, tocarYQueSalgaEscrito],
  ['afinar una cuerda', wavDelMi, afinarUnaCuerda],
  ['sacar la hoja de un sonido', null, (pagina) => sacarLaHojaDeUnSonido(pagina, wavDeAcordes)],
  ['hacer una lección', null, hacerUnaLeccion],
];

let fallos;
try {
  // Los cuatro a la vez: cada uno tiene su navegador y no comparten nada.
  fallos = (
    await Promise.all(RECORRIDOS.map(([nombre, wav, recorrido]) => correr(nombre, wav, recorrido)))
  ).flat();
} finally {
  rmSync(carpeta, { recursive: true, force: true });
}

if (fallos.length > 0) {
  console.error(`Los recorridos fallan en ${fallos.length}:\n`);
  for (const fallo of fallos) {
    console.error(`  ${fallo}`);
  }
  process.exit(1);
}
console.log(
  `Los recorridos en ${EN_WEBKIT ? 'WebKit' : 'Chromium'}: ${RECORRIDOS.length} hechos de principio a fin, sin fallos.`,
);
