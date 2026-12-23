import {
  notasDelPunteo,
  partituraEnMusicXml,
  tabDelPunteo,
  tabEnTexto,
  TUNINGS,
} from '@core/instrument';
import {
  arrangementFromSong,
  afinacionDe,
  capoDe,
  enSuTono,
  entradasDeLasPartes,
  escribirCopia,
  ficheroMidi,
  keyName,
  loQueSuena,
  nombreDeFichero,
  nombreConPapel,
  nombreDeLaCopia,
  notasDeLaCancion,
  repeatsOf,
  roleInfo,
  roleOf,
  subeDe,
  textoDeLaSubida,
  type Arrangement,
  type KeyMode,
  type PitchClass,
  type Song,
} from '@core/music';
import { escribirWav } from '@core/wav';
import { descargarBytes, TIPO_MIDI, TIPO_MUSICXML, TIPO_TEXTO, TIPO_WAV } from '@media/descargar';

import { useArrangementStore } from './arrangement-store';
import { selectActiveKey, useSessionStore } from './session-store';

/**
 * Cómo se llama la canción: la primera parte que tiene acordes, que es la que se
 * oye primero, o la primera a secas si ninguna tiene.
 *
 * Un criterio y no dos: el lienzo titulaba con la primera parte y Canciones con
 * la primera con acordes, y la misma canción salía de cada sitio con otro nombre.
 */
export function tituloDeLaCancion(arrangement: Arrangement): string | null {
  const parte =
    arrangement.parts.find((una) => una.blocks.length > 0) ?? arrangement.parts[0] ?? null;
  return parte?.name ?? null;
}

/**
 * La canción del lienzo, en un fichero MIDI. Devuelve si había algo que bajar:
 * sin tonalidad o sin partes no hay canción, y quien llama dice qué falta.
 *
 * Sale de `loQueSuena`, que es lo mismo que suena al darle a escuchar: si algún día
 * lo que se oye y lo que se descarga dejan de coincidir, será porque alguien
 * metió un segundo camino, no porque haya dos cuentas distintas. **Y está aquí,
 * una vez**, porque se descarga desde la barra del lienzo y desde Canciones, y
 * cada uno lo tenía copiado a su manera.
 */
export function descargarLaCancion(): boolean {
  const { arrangement } = useArrangementStore.getState();
  const sesion = useSessionStore.getState();
  const tonalidad = selectActiveKey(sesion);
  const titulo = tituloDeLaCancion(arrangement);
  if (tonalidad === null || titulo === null) {
    return false;
  }
  // Con la banda si está encendida: lo que se baja es lo que se oye, y en MIDI
  // cada instrumento va a su canal para que el secuenciador lo separe (adr/0170).
  const { banda, styleId, beatsPerBar } = sesion;
  const { events } = loQueSuena(
    arrangement,
    tonalidad.tonic,
    tonalidad.mode,
    banda.encendida ? { estilo: styleId, beatsPerBar, pistas: banda.pistas } : null,
  );
  // Siempre hay un nombre: el almacén pone «Parte 1» a la que se crea sin él, y
  // si alguna vez llegara vacío, `nombreDeFichero` ya devuelve «cancion.mid».
  descargarBytes(
    ficheroMidi(events, {
      nombre: titulo,
      bpm: sesion.bpm,
      beatsPerBar: sesion.beatsPerBar,
      // Dónde entra cada parte y qué es, para que el secuenciador lo pinte
      // encima de la pista (adr/0269).
      marcas: entradasDeLasPartes(arrangement).map(({ beat, nombre }) => ({ beat, texto: nombre })),
    }),
    nombreDeFichero(titulo),
    TIPO_MIDI,
  );
  return true;
}

/**
 * La canción hecha sonido, en un WAV con el nombre de los demás ficheros
 * (adr/0300). El sonido lo hace el reproductor, que es quien sabe cómo suena;
 * aquí solo se le pone nombre y se baja. Se queda en el equipo: no se sube.
 */
export function descargarElSonido(sonido: {
  readonly muestras: Float32Array;
  readonly sampleRate: number;
}): void {
  const titulo = tituloDeLaCancion(useArrangementStore.getState().arrangement);
  descargarBytes(
    escribirWav(sonido.muestras, sonido.sampleRate),
    nombreDeFichero(titulo ?? '', 'wav'),
    TIPO_WAV,
  );
}

/**
 * La partitura del lienzo en MusicXML: los cifrados, el punteo y, en cada nota,
 * su cuerda y su traste, para abrirla en MuseScore o Guitar Pro (adr/0197).
 * Devuelve si había algo que bajar, como el MIDI, y con su mismo nombre.
 */
export function descargarLaPartitura(): boolean {
  const { arrangement } = useArrangementStore.getState();
  const sesion = useSessionStore.getState();
  const tonalidad = selectActiveKey(sesion);
  const titulo = tituloDeLaCancion(arrangement);
  if (tonalidad === null || titulo === null) {
    return false;
  }
  // Siempre hay partitura si hay título: el título sale de una parte.
  const xml = partituraEnMusicXml(arrangement, {
    titulo,
    tonic: tonalidad.tonic,
    mode: tonalidad.mode,
    bpm: sesion.bpm,
    beatsPerBar: sesion.beatsPerBar,
  })!;
  descargarBytes(new TextEncoder().encode(xml), nombreDeFichero(titulo, 'musicxml'), TIPO_MUSICXML);
  return true;
}

/** Lo que dice el fichero de copia que es, para el navegador. */
const TIPO_DE_LA_COPIA = 'application/json';

/**
 * **La copia de la canción** (`.caos.json`), la que se vuelve a abrir aquí con
 * todo: partes, grados, punteo, tonalidad y tempo (adr/0118). Devuelve si había
 * algo que bajar, como el MIDI.
 *
 * Aquí y no en Canciones porque se baja desde dos sitios: el panel, y el aviso de
 * que este navegador no deja guardar, donde es lo único que salva la canción
 * (adr/0198).
 */
export function descargarLaCopia(): boolean {
  const { arrangement } = useArrangementStore.getState();
  const sesion = useSessionStore.getState();
  const tonalidad = selectActiveKey(sesion);
  const titulo = tituloDeLaCancion(arrangement);
  if (tonalidad === null || titulo === null) {
    return false;
  }
  const texto = escribirCopia({
    tonic: tonalidad.tonic,
    mode: tonalidad.mode,
    bpm: sesion.bpm,
    beatsPerBar: sesion.beatsPerBar,
    arrangement,
  });
  descargarBytes(new TextEncoder().encode(texto), nombreDeLaCopia(titulo), TIPO_DE_LA_COPIA);
  return true;
}

/** Si alguna parte tiene punteo: sin él no hay tablatura que bajar. */
export function hayPunteo(arrangement: Arrangement): boolean {
  return arrangement.parts.some((parte) => parte.notes.length > 0);
}

/** Lo que va arriba del todo en la tab: de qué canción es y cómo se toca. */
export interface CabeceraDeLaTab {
  readonly titulo: string;
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
  /** Nulo si la canción no tiene tempo decidido: entonces no se dice. */
  readonly bpm: number | null;
}

/**
 * La tablatura de la canción en texto: una cabecera con el título, la
 * tonalidad, el tempo y el capo, y debajo las partes con punteo, en el orden de
 * la canción, cada una con su nombre encima. Nulo si ninguna tiene punteo.
 *
 * **El capo va una vez, en la cabecera, y siempre**, también «Sin capo»: es lo
 * primero que hay que saber antes de coger la guitarra, y que no lo diga no
 * significa nada. Por eso a cada parte se le pasa su tab sin él: `tabEnTexto`
 * lo escribiría debajo de cada nombre, y en una canción de cinco partes eran
 * cinco «Capo 3» seguidos.
 *
 * **Cada parte con su propia tablatura**, como la que se ve debajo de su
 * partitura: el sitio de una nota depende de sus vecinas (`tabDelPunteo`), y
 * hacer una sola fila con toda la canción podía escribir la misma nota en otro
 * traste que el que se ve en pantalla.
 *
 * Las vueltas van en el nombre («x2») y no se escriben dos veces: es como se
 * escribe una tab a mano, y así el fichero mide lo que se lee. Lo que no cabe en
 * la guitarra con ese capo no se calla: se dice debajo, porque una nota que
 * desaparece del papel sin aviso es una nota que nadie sabe que falta.
 */
export function textoDeLaTab(
  arrangement: Arrangement,
  cabecera: CabeceraDeLaTab,
  pulsosPorCompas: number,
): string | null {
  const capo = capoDe(arrangement);
  const afinacion = TUNINGS[afinacionDe(arrangement)];
  const partes = arrangement.parts
    .filter((parte) => parte.notes.length > 0)
    .map((guardada) => {
      // En su tono: una parte que sube se toca más arriba en el mástil (adr/0253).
      const { part: parte, tonic } = enSuTono(guardada, cabecera.tonic);
      const tab = tabDelPunteo(notasDelPunteo(parte.notes, tonic), {
        capo,
        afinacion: afinacion.strings,
      });
      const vueltas = repeatsOf(parte);
      // La parte que se llama como la canción no repite su nombre: en el lienzo
      // el título **es** el de la primera parte, y salían dos «Estrofa»
      // seguidos. Las vueltas sí se dicen, que son de la parte.
      //
      // **Con su papel delante** si el nombre no lo dice (adr/0269): «Estribillo:
      // La de la playa», como se rotula una hoja de acordes. Y la que se llama
      // como la canción lleva solo el papel, que el título ya está arriba.
      const conPapel = nombreConPapel(parte);
      const nombre =
        parte.name !== cabecera.titulo
          ? conPapel
          : conPapel === parte.name
            ? null
            : roleInfo(roleOf(parte)).name;
      const conVueltas = vueltas > 1 ? `(x${vueltas})` : null;
      const arriba = textoDeLaSubida(subeDe(guardada));
      const titulo = [nombre, conVueltas, arriba === null ? null : `(${arriba})`]
        .filter((trozo) => trozo !== null)
        .join(' ');
      // Sin el capo: ya lo dice la cabecera (arriba, en el porqué).
      const texto = tabEnTexto({ ...tab, capo: 0 }, { pulsosPorCompas, titulo });
      const fuera = tab.fuera.length;
      if (fuera === 0) {
        return texto;
      }
      // «Con este capo» solo si lo hay: sin él también puede no caber (el techo
      // de lo guardado va de tónica a tónica), y la cabecera dice «Sin capo».
      const conCapo = capo > 0 ? ' con este capo' : '';
      const aviso =
        fuera === 1
          ? `Una nota no cabe en la guitarra${conCapo} y no está escrita.`
          : `${fuera} notas no caben en la guitarra${conCapo} y no están escritas.`;
      return `${texto}\n${aviso}`;
    });
  if (partes.length === 0) {
    return null;
  }
  const datos = [
    keyName(cabecera.tonic, cabecera.mode),
    ...(cabecera.bpm === null ? [] : [`${cabecera.bpm} bpm`]),
    capo === 0 ? 'Sin capo' : `Capo ${capo}`,
    // La estándar no se dice: es la que da por hecha quien lee una tab.
    ...(afinacion.id === 'standard' ? [] : [`Afinación ${afinacion.name}`]),
  ].join(' · ');
  return `${cabecera.titulo}\n${datos}\n\n${partes.join('\n\n')}\n`;
}

/** Baja el texto de una tab con el nombre de la canción. */
function bajarTab(texto: string, titulo: string): void {
  descargarBytes(new TextEncoder().encode(texto), nombreDeFichero(titulo, 'txt'), TIPO_TEXTO);
}

/**
 * La tablatura del punteo del lienzo, en un fichero de texto. Devuelve si había
 * algo que bajar: sin tonalidad no hay alturas, y sin punteo no hay tab.
 *
 * Con el mismo nombre que el MIDI y otra extensión: son dos ficheros de la misma
 * canción, y en la carpeta de descargas tienen que salir juntos.
 */
export function descargarLaTab(): boolean {
  const { arrangement } = useArrangementStore.getState();
  const sesion = useSessionStore.getState();
  const tonalidad = selectActiveKey(sesion);
  const titulo = tituloDeLaCancion(arrangement);
  if (tonalidad === null || titulo === null) {
    return false;
  }
  const texto = textoDeLaTab(
    arrangement,
    { titulo, tonic: tonalidad.tonic, mode: tonalidad.mode, bpm: sesion.bpm },
    sesion.beatsPerBar,
  );
  if (texto === null) {
    return false;
  }
  bajarTab(texto, titulo);
  return true;
}

/** Si una canción guardada tiene punteo en alguna parte. */
export function cancionConPunteo(song: Song): boolean {
  return notasDeLaCancion(song) > 0;
}

/**
 * La tablatura de una canción **guardada**, sin abrirla: desde la lista de
 * Canciones. Pasa por `arrangementFromSong`, lo mismo que abrirla, para que la
 * tab que se baja sea la que se vería al abrirla y no una segunda cuenta.
 *
 * El compás es el de la sesión, como al abrirla: la canción guardada no lo trae.
 */
export function descargarLaTabDe(song: Song): boolean {
  const { beatsPerBar } = useSessionStore.getState();
  const texto = textoDeLaTab(
    arrangementFromSong(song, beatsPerBar),
    { titulo: song.name, tonic: song.tonic, mode: song.mode, bpm: song.bpm },
    beatsPerBar,
  );
  if (texto === null) {
    return false;
  }
  bajarTab(texto, song.name);
  return true;
}
