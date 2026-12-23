'use client';

import { descargarUrl } from '@media/descargar';
import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react';

import {
  blockChord,
  degreesFor,
  tonicaDe,
  elPapelQueEs,
  escribeAcordes,
  especiesDeLaToma,
  findBlock,
  guionDeEnsayo,
  isDoubtful,
  keyName,
  MAX_BPM,
  MIN_BPM,
  opcionesParaCorregir,
  PAPEL_POR_DEFECTO,
  PAPELES_DE_TOMA,
  writtenBlock,
  type PapelDeLaToma,
  type PapelLeido,
  type InspiracionId,
} from '@core/music';
import { analyzeRecording, oirLaGrabacionEntera } from '@audio/analyze-recording';
import { leerUnAudio, porQueNoSeLee } from '@audio/leer-un-audio';
import {
  apuntarLoTocado,
  laTonalidadDeLaToma,
  type LecturaParaApuntar,
} from '@state/apuntar-lo-tocado';
import { escribirUnaGrabacion } from '@state/escribir-una-grabacion';
import type { SessionKey } from '@state/session-store';
import { useArrangementStore } from '@state/arrangement-store';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { useClaqueta } from '@state/claqueta';
import { buscarSoloEstasEspecies } from '@state/use-listening';
import { nombreDeLaEntradaEnUso, useMicrofono } from '@state/microfono';
import {
  TOPE_DE_LA_TOMA_S,
  useTocarYApuntar,
  type LecturaDeLaToma,
  type TocarDeps,
  type Toma,
} from '@state/use-tocar-y-apuntar';
import type { ProgressionPlayer } from '@audio/progression-player';
import { Aviso } from '@ui/Aviso';
import { Button } from '@ui/Button';
import { Chip } from '@ui/Chip';
import { CorregirAcorde } from '@ui/CorregirAcorde';
import { Disclosure } from '@ui/Disclosure';
import { EntradaDelEstudio } from '@ui/EntradaDelEstudio';
import { Segmentado } from '@ui/Segmentado';
import { reloj } from '@core/reloj';
import { pareceLaDelPropioEquipo } from '@core/entrada-del-estudio';
import {
  IconoComponer,
  IconoDescargar,
  IconoMicro,
  IconoNota,
  IconoPapelera,
  IconoParar,
  IconoSalidas,
  IconoSonar,
} from '@ui/icons';

import { dondeEsta } from './donde-esta';
import { EmpezarDeUnaIdea } from './EmpezarDeUnaIdea';

/** La lectura de una toma, con sus acordes releídos del sonido si se pudo (adr/0234). */
type LecturaParaEscribir = LecturaDeLaToma & Pick<LecturaParaApuntar, 'acordes' | 'delMicro'>;

/** Lo que deja escrito una lectura: sus partes y si fijó la tonalidad. */
interface Escritas {
  readonly partIds: readonly string[];
  readonly fijoLaTonalidad: boolean;
}
import { LoQueHasHecho } from './LoQueHasHecho';
import { TabEnVivo } from './TabEnVivo';

/**
 * Componer tocando: una pulsación, y lo que suena se escribe.
 *
 * Esto ya estaba construido entero y no se encontraba: vivía detrás de un botón
 * llamado «apuntar» dentro de la barra del lienzo, y había que acordarse de
 * pulsar después «traer lo grabado»
 * ([adr/0034](../../../docs/adr/0034-tres-maneras-de-escribir-la-misma-cancion.md)).
 * Aquí es lo único que hay en la pantalla, y es un gesto: empiezas, tocas,
 * paras, y lo tocado ya es una parte de la canción con sus acordes, sus
 * duraciones y su punteo.
 *
 * **Mientras suena se ve que te está oyendo.** El acorde que reconoce, los
 * acordes que lleva apuntados y el tiempo. Sin eso, tocar contra una pantalla
 * quieta es tocar a ciegas; con eso, se sabe en el momento si hay que acercarse
 * al micro o si la tonalidad puesta no es la que estás tocando.
 *
 * Lo que **no** se hace es escribir la partitura nota a nota mientras suena.
 * No se puede honestamente con este motor: separar los ataques, elegir la
 * figura y cuadrar los compases pide el tramo entero, y hacerlo al vuelo sería
 * enseñar una partitura que se corrige sola mientras la miras.
 */
/** Los dos sitios a los que vuelve el foco que no son un acorde. */
const FOCO_EN_DESHACER = '\u0000deshacer';
const FOCO_EN_LA_LISTA = '\u0000lista';

const LO_QUE_PASA_AL_PARAR = 'Al parar, lo tocado entra en la canción.';

export function TocarParaEscribir({
  deps = {},
  onEscrito,
  onCambiarTonalidad,
  probarElSonido,
  leerAudio = leerUnAudio,
  oirAudio = oirLaGrabacionEntera,
  leerAcordes = analyzeRecording,
  onIdeas,
  crearSonido,
  leerLaIdea,
}: {
  /** Leer con la IA la frase de «Empezar de una idea»: lo pone la pantalla (adr/0231). */
  readonly leerLaIdea?: ((texto: string) => Promise<InspiracionId | null>) | undefined;
  /** Para los tests: con qué suenan los arranques de una idea. */
  readonly crearSonido?: () => ProgressionPlayer;
  readonly deps?: TocarDeps;
  /**
   * Llevar a escribir, para ver lo que acaba de entrar.
   *
   * Lo pone quien monta esto, porque cambiar de espacio de trabajo es cosa de la
   * pantalla. Sin esto, parar dejaba la canción escrita y a quien la escribió
   * mirando la misma pantalla de antes, sin saber que había pasado algo.
   */
  readonly onEscrito?: () => void;
  /**
   * Enseñar la tonalidad para cambiarla, cuando la ha puesto la aplicación.
   *
   * Lo pone la pantalla por lo mismo que `onEscrito`: abrir la rueda es cosa del
   * banco, no de la toma.
   */
  readonly onCambiarTonalidad?: () => void;
  /**
   * Probar el sonido antes de tocar: abrir el micro y ver cuánto entra.
   *
   * Lo pone la pantalla, que puede juntar el micro y su medidor: el medidor vive
   * en otro feature, y un feature no importa de otro.
   */
  readonly probarElSonido?: ReactNode;
  /** Ir a Ideas a pedir por dónde seguir lo que se acaba de tocar. */
  readonly onIdeas?: () => void;
  /** Leer el fichero que se sube y oírlo entero: los tests pasan los suyos, que jsdom no tiene Web Audio. */
  readonly leerAudio?: typeof leerUnAudio;
  readonly oirAudio?: typeof oirLaGrabacionEntera;
  /** Releer los acordes de la toma al parar (adr/0234). */
  readonly leerAcordes?: typeof analyzeRecording;
} = {}) {
  const activeKey = useSessionStore(selectActiveKey);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);
  const arrangement = useArrangementStore((state) => state.arrangement);
  const montaje = useArrangementStore((state) => state.actions);
  /** Si la hoja no tiene ni un acorde ni una nota: es cuando se ofrece empezar de una idea. */
  const enBlanco = arrangement.parts.every(
    (parte) => parte.blocks.length === 0 && parte.notes.length === 0,
  );
  // **Lo que se enseña, y no el objeto entero.** La lectura es nueva veinte
  // veces por segundo aunque la nota no cambie, y suscribirse a ella repintaba
  // la pantalla a ese ritmo para acabar escribiendo la misma letra.
  const acordeOido = useSessionStore((state) => state.heardChord?.symbol ?? null);
  const notaOida = useSessionStore((state) => state.reading?.name ?? null);
  const apuntados = useSessionStore((state) => state.captured.length);

  const { fase, mensaje, segundos, cuenta, pulso, oido, empezar, parar } = useTocarYApuntar(deps);
  const volumenDelClic = useClaqueta((estado) => estado.volumen);
  const clicCallado = useClaqueta((estado) => estado.callada);
  const claqueta = useClaqueta((estado) => estado.acciones);
  /**
   * Qué se va a tocar en esta toma.
   *
   * **No hace falta decirlo**: se empieza en «Lo que toques» y al parar se lee
   * de la toma si era un rasgueo o un punteo (adr/0228). Los dos motores corren
   * a la vez sobre la misma entrada, así que solo se apunta lo de un papel, y el
   * croma no escribe acordes encima de un punteo.
   */
  const [papel, setPapel] = useState<PapelDeLaToma>(PAPEL_POR_DEFECTO);
  const [aviso, setAviso] = useState<string | null>(null);
  /** Si lo último que se tocó llegó a entrar en la canción. */
  const [escrito, setEscrito] = useState(false);
  const [toma, setToma] = useState<Toma | null>(null);
  /**
   * La última toma leída sola, para poder leerla con el otro papel: lo que se
   * oyó, como qué se escribió y qué partes dejó. Nulo si el papel se dijo.
   */
  const [leida, setLeida] = useState<{
    readonly papel: 'ritmica' | 'punteo';
    readonly partIds: readonly string[];
    readonly fijoLaTonalidad: boolean;
    /** Vuelve a escribir lo mismo que se oyó, con el papel que se le diga. */
    readonly escribirComo: (papel: 'ritmica' | 'punteo', bpm: number | null) => Escritas;
    /** El tempo que salió del audio y con el que se escribió, o nulo si no salió de ahí (adr/0230). */
    readonly bpm: number | null;
    /**
     * Vuelve a oír la grabación **buscando solo quintas** (adr/0297). Solo lo trae
     * una grabación subida: la toma en vivo ya tiene su papel de power chords.
     */
    readonly oirSoloQuintas?: () => Promise<void>;
    /** Si lo escrito salió de buscar solo quintas. */
    readonly deQuintas?: boolean;
  } | null>(null);
  /** Si se está leyendo una grabación que se ha subido (adr/0229). */
  const [leyendo, setLeyendo] = useState(false);
  /** Si se están releyendo los acordes de la toma que se acaba de parar (adr/0234). */
  const [releyendo, setReleyendo] = useState(false);
  const [errorAlSubir, setErrorAlSubir] = useState<string | null>(null);
  const campoDeAudio = useRef<HTMLInputElement>(null);
  /**
   * La tonalidad que la aplicación sacó de la última toma, para decirlo.
   *
   * Ponerla en silencio sería peor que pedirla: la canción quedaría escrita en
   * una tonalidad que nadie ha visto elegir, y si se equivocó no habría manera de
   * saber por qué los acordes salen raros.
   */
  const [deducida, setDeducida] = useState<SessionKey | null>(null);
  /**
   * El acorde que se está cambiando, de los de «Lo que ya llevas».
   *
   * **Se corrige aquí, sin ir al lienzo** (adr/0191): lo que no se pilló se
   * arregla con un toque donde se acaba de ver, eligiendo por su nombre. Mandar a
   * otra pantalla con grados y bloques a quien no sabe música era dejar el fallo
   * puesto.
   */
  const [cambiando, setCambiando] = useState<string | null>(null);
  /** Si se ha corregido algo desde aquí, para ofrecer deshacerlo. */
  const [corregido, setCorregido] = useState(false);
  /**
   * **Adónde va el foco al cerrarse lo que lo tenía** (docs/ESTILO.md): el acorde
   * corregido, «Deshacer el cambio» si se quitó, o el primero de la lista tras
   * deshacer. Sin esto, con teclado o lector, el siguiente tabulador empezaba
   * desde arriba de la página.
   */
  const foco = useRef<string | null>(null);
  const setFoco = (destino: string) => {
    foco.current = destino;
  };
  const lista = useRef<HTMLOListElement>(null);
  const idDeshacer = useId();

  /**
   * La entrada del estudio, **mientras nadie la oculte**, y diciendo que se
   * suena por la del ordenador solo cuando el nombre lo dice sin rodeos
   * ([adr/0188](../../../docs/adr/0188-la-entrada-del-estudio-es-la-guitarra-por-cable.md)).
   *
   * **Se enseña antes de leer lo guardado**, y se quita después a quien ya la
   * ocultó. Esperaba a leerlo, pero desde que la toma es lo primero que se ve
   * (adr/0190) eso la hacía aparecer al hidratar y movía la pantalla a todo el que
   * llega; ahora el salto es solo para quien la ocultó, una vez.
   */
  const estudioOculto = useMicrofono((estado) => estado.estudioOculto);
  const enElPropioEquipo = useMicrofono((estado) =>
    pareceLaDelPropioEquipo(nombreDeLaEntradaEnUso(estado)),
  );
  useEffect(() => {
    if (!useMicrofono.getState().cargado) {
      useMicrofono.getState().acciones.cargar();
    }
  }, []);
  /** El botón de tocar, para dejarle el foco al ocultar lo de debajo. */
  const botonDeTocar = useId();

  useEffect(() => {
    // Tras cada pintura, y solo si algo lo pidió: lo pide quien cierra.
    if (foco.current === null) {
      return;
    }
    const botones = [...(lista.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    // Siempre hay a dónde: quitar deja «Deshacer el cambio», y deshacer devuelve
    // el acorde a la lista.
    const destino =
      foco.current === FOCO_EN_DESHACER
        ? document.getElementById(idDeshacer)?.querySelector('button')
        : foco.current === FOCO_EN_LA_LISTA
          ? botones[0]
          : botones.find((boton) => boton.dataset['bloque'] === foco.current);
    destino?.focus();
    foco.current = null;
  });

  /**
   * La dirección de la toma, para poder soltarla.
   *
   * Un blob retenido es memoria que no vuelve, y aquí sale uno por cada vez que
   * se toca. La suelta quien la sustituye o quien se va de la pantalla, que no
   * es quien la crea.
   */
  const urlRef = useRef<string | null>(null);
  useEffect(() => {
    return () => {
      if (urlRef.current !== null) {
        URL.revokeObjectURL(urlRef.current);
      }
    };
  }, []);

  // **A los diez minutos se para sola, y escribe lo tocado.** No es un tope
  // musical: es la red para quien deja el micro abierto y se va
  // (`TOPE_DE_LA_TOMA_S`). Por referencia, porque parar y escribir cambia en cada
  // render y el efecto solo tiene que mirar el reloj.
  // Sin valor de relleno: el primer efecto lo pone antes de que el segundo lo
  // lea, en todos los renders, y una función que nadie llama sería código muerto.
  const alTope = useRef<() => void>(null!);
  useEffect(() => {
    alTope.current = () => void pararYEscribir(true);
  });
  useEffect(() => {
    if (fase === 'tocando' && segundos >= TOPE_DE_LA_TOMA_S) {
      alTope.current();
    }
  }, [fase, segundos]);

  // **Ningún papel pide tonalidad antes de tocar.** Acordes y punteo escriben
  // grados sobre ella, pero si nadie la ha elegido se saca de la toma al parar
  // (`laTonalidadDeLaToma`): pedirla antes era la puerta cerrada para quien no
  // sabe qué es ([adr/0190](../../../docs/adr/0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md)).
  const soloGrabar = papel === 'solo-grabar';
  /**
   * Si lo que se enseña mientras suena son acordes: la rítmica, la de power
   * chords y, sin papel dicho, mientras lo oído no parezca un punteo.
   */
  const acordes = papel === 'lo-que-toques' ? oido !== 'punteo' : escribeAcordes(papel);

  // **El motor de acordes busca lo que el papel dice**: solo quintas en una toma
  // de power chords, todo en las demás (adr/0205). Se dice al elegirlo y no al
  // empezar, para que lo que se ve antes de «Tocar» ya sea lo que va a entrar; y
  // al salir se devuelve, que el motor es de toda la aplicación.
  useEffect(() => {
    buscarSoloEstasEspecies(especiesDeLaToma(papel));
    return () => buscarSoloEstasEspecies(null);
  }, [papel]);

  /**
   * Cortar la cuenta atrás.
   *
   * No pasa por `pararYEscribir` a propósito: allí se apunta lo tocado, y
   * durante la cuenta no se ha tocado nada, así que lo que salía era «no he
   * podido leer nada». Cancelar no es fallar.
   */
  /**
   * Tirar la toma.
   *
   * Lo traía el grabador suelto y aquí no estaba: la toma solo desaparecía cuando
   * la reemplazaba la siguiente. Al juntarlos había que quedárselo, porque decidir
   * que una toma no vale es la mitad de grabar.
   */
  function tirarLaToma(url: string): void {
    // La dirección entra por parámetro y no se lee de la referencia: el botón solo
    // existe habiendo toma, así que preguntarse si hay alguna sería una rama que no
    // puede darse.
    URL.revokeObjectURL(url);
    urlRef.current = null;
    setToma(null);
  }

  async function dejarlo(): Promise<void> {
    setAviso(null);
    setEscrito(false);
    setLeida(null);
    await parar();
  }

  async function pararYEscribir(porTope = false): Promise<void> {
    setEscrito(false);
    setCambiando(null);
    setCorregido(false);
    const { toma: nueva, lectura: enVivo } = await parar();

    if (urlRef.current !== null) {
      URL.revokeObjectURL(urlRef.current);
    }
    urlRef.current = nueva?.url ?? null;
    setToma(nueva);

    const papelLeido = elPapelQueEs(papel, enVivo.fotogramas);
    // Se relee si va a escribirse como acordes o si puede acabar así: quien deja
    // que la toma se lea sola la cambia de punteo a rasgueo con un toque.
    const lectura =
      nueva !== null && (papelLeido === 'ritmica' || papel === 'lo-que-toques')
        ? await releer(enVivo, nueva)
        : enVivo;
    const escritas = escribir(lectura, papelLeido, porTope);
    setLeida(
      papel === 'lo-que-toques' && (papelLeido === 'ritmica' || papelLeido === 'punteo')
        ? {
            papel: papelLeido,
            ...escritas,
            escribirComo: (otro) => escribir(lectura, otro, false),
            bpm: null,
          }
        : null,
    );
  }

  /**
   * **Los acordes de la toma, releídos del sonido con calma** (adr/0234): lo que
   * se grabó pasa por el mismo análisis que una grabación que se sube —el modelo
   * de acordes, con la toma entera delante— y sus acordes sustituyen a los que el
   * motor fue apuntando en vivo, puestos en el reloj de la toma.
   *
   * Si no se puede —no se decodifica, el análisis falla o no lee nada—, se queda
   * lo que se oyó en vivo: releer mejora la toma, no la condiciona.
   */
  async function releer(enVivo: LecturaDeLaToma, grabada: Toma): Promise<LecturaParaEscribir> {
    setReleyendo(true);
    try {
      const leido = await leerAudio(grabada.recording.blob);
      if (!leido.ok) {
        return enVivo;
      }
      const fijada = useSessionStore.getState().pinnedKey;
      const acordes = await leerAcordes(leido.recording, fijada === null ? {} : { key: fijada });
      if (acordes.length === 0) {
        return enVivo;
      }
      return {
        ...enVivo,
        acordes: acordes.map((acorde) => ({ ...acorde, at: acorde.at + grabada.grabadaDesde })),
        delMicro: true,
      };
    } catch {
      return enVivo;
    } finally {
      setReleyendo(false);
    }
  }

  /**
   * Escribe la toma con un papel ya decidido, y dice qué partes ha dejado.
   *
   * **Que «solo grabar» no escriba lo decide `apuntarLoTocado`**, no esto: es lo
   * que significa ese papel, y saberlo en dos sitios es la manera de que un día
   * digan cosas distintas. Aquí solo se para si no hay tonalidad ni de dónde
   * sacarla, que con acordes o notas es que no se oyó nada.
   */
  function escribir(
    lectura: LecturaParaEscribir,
    papelLeido: PapelLeido,
    porTope: boolean,
  ): Escritas {
    const tonalidad = laTonalidadDeLaToma(papelLeido, lectura);
    setDeducida(null);
    if (tonalidad === null) {
      setEscrito(false);
      setAviso(
        papelLeido === 'solo-grabar'
          ? null
          : escribeAcordes(papelLeido)
            ? 'No he podido leer ni un acorde de lo que has tocado.'
            : 'No he podido leer ni una nota de lo que has tocado.',
      );
      return { partIds: [], fijoLaTonalidad: false };
    }
    // **Con el tempo con el que se contó**, no con el de la pantalla al parar:
    // es contra el que se tocó.
    const apuntado = apuntarLoTocado({
      tonic: tonalidad.clave.tonic,
      mode: tonalidad.clave.mode,
      bpm: lectura.bpm,
      beatsPerBar: lectura.beatsPerBar,
      papel: papelLeido,
      lectura,
    });
    setEscrito(apuntado.partId !== null);
    // **La deducida se fija solo si ha entrado algo** (adr/0190): para que la toma
    // siguiente no se escriba en otra, y para no dejar puesta una tonalidad que
    // nadie ha visto decir.
    const fijoLaTonalidad = apuntado.partId !== null && tonalidad.deducida;
    if (fijoLaTonalidad) {
      useSessionStore.getState().actions.pinKey(tonalidad.clave);
      setDeducida(tonalidad.clave);
    }
    const porQue = porTope
      ? `La toma ha llegado a los ${TOPE_DE_LA_TOMA_S / 60} minutos y se ha parado sola.`
      : null;
    setAviso([porQue, apuntado.aviso].filter((texto) => texto !== null).join(' ') || null);
    return { partIds: apuntado.partIds, fijoLaTonalidad };
  }

  /**
   * Leer la misma toma con el otro papel: lo que se oyó sigue ahí, así que se
   * quita lo escrito y se vuelve a escribir. Si la tonalidad salió de la primera
   * lectura, se suelta para que salga de la segunda.
   */
  function leerComoElOtro(): void {
    /* v8 ignore next 3 -- el boton solo se pinta con una toma leida sola */
    if (leida === null) {
      return;
    }
    escribirDeNuevo(leida.papel === 'ritmica' ? 'punteo' : 'ritmica', leida.bpm);
  }

  /**
   * La misma grabación a otro tempo: la mitad o el doble, que es en lo que más se
   * equivoca el tempo sacado del audio (adr/0230).
   */
  function aOtroTempo(bpm: number): void {
    /* v8 ignore next 3 -- los botones solo se pintan con una grabacion leida */
    if (leida === null) {
      return;
    }
    escribirDeNuevo(leida.papel, bpm);
  }

  function escribirDeNuevo(
    papel: 'ritmica' | 'punteo',
    bpm: number | null,
    extra: { readonly deQuintas?: boolean } = {},
  ): void {
    /* v8 ignore next 3 -- quien llama ya lo ha mirado */
    if (leida === null) {
      return;
    }
    for (const partId of leida.partIds) {
      montaje.removePart(partId);
    }
    if (leida.fijoLaTonalidad) {
      useSessionStore.getState().actions.followDetection();
    }
    setCambiando(null);
    setCorregido(false);
    setLeida({ ...leida, papel, bpm, ...leida.escribirComo(papel, bpm), ...extra });
  }

  /**
   * **Eran power chords** (adr/0297): la grabación se oye otra vez buscando solo
   * quintas, que es lo único que separa un `E5` del `E7` que escriben sus
   * armónicos (adr/0205), y se escribe de nuevo en el sitio de lo anterior.
   */
  async function leerComoQuintas(): Promise<void> {
    /* v8 ignore next 3 -- el boton solo se pinta con una grabacion que lo trae */
    if (leida?.oirSoloQuintas === undefined) {
      return;
    }
    setLeyendo(true);
    try {
      await leida.oirSoloQuintas();
      escribirDeNuevo('ritmica', leida.bpm, { deQuintas: true });
    } catch {
      setErrorAlSubir('No he podido volver a leer esa grabación. Lo escrito se queda como estaba.');
    } finally {
      setLeyendo(false);
    }
  }

  /**
   * **Una grabación que ya tienes, escrita como una toma** (adr/0229): se lee en
   * el navegador, se oye entera —acordes y tono— y entra en la canción como
   * acordes o como punteo, lo que sea. El fichero no sale de aquí.
   */
  async function subirUnaGrabacion(evento: ChangeEvent<HTMLInputElement>): Promise<void> {
    const fichero = evento.target.files?.[0];
    // Se vacía para que elegir otra vez el mismo fichero vuelva a avisar.
    evento.target.value = '';
    /* v8 ignore next 3 -- cancelar el dialogo no cambia nada */
    if (fichero === undefined) {
      return;
    }
    setErrorAlSubir(null);
    setAviso(null);
    setEscrito(false);
    setLeida(null);
    setDeducida(null);
    setCambiando(null);
    setCorregido(false);
    setLeyendo(true);
    try {
      const leido = await leerAudio(fichero);
      if (!leido.ok) {
        setErrorAlSubir(porQueNoSeLee(leido.fallo));
        return;
      }
      const fijada = useSessionStore.getState().pinnedKey;
      const oido = await oirAudio(leido.recording, fijada === null ? {} : { key: fijada });
      // Cambia si se vuelve a oír buscando solo quintas (adr/0297).
      let oida = { ...oido, dura: leido.segundos * 1000 };
      const nombre = fichero.name.replace(/\.[^.]+$/, '');
      // **El tempo sale del audio solo si la canción está vacía** (adr/0230): con
      // algo escrito ya tiene el suyo, y lo nuevo se cuadra contra ese.
      const delAudio =
        useArrangementStore.getState().arrangement.parts.length === 0 ? oido.bpm : null;
      let deQuintas = false;
      const escribirComo = (papel: 'lo-que-toques' | 'ritmica' | 'punteo', bpm: number | null) => {
        const escrita = escribirUnaGrabacion(oida, {
          nombre,
          // Oída buscando solo quintas, sus acordes se apuntan como quintas.
          papel: deQuintas && papel === 'ritmica' ? 'power-chords' : papel,
          ...(bpm === null ? {} : { bpm }),
        });
        setEscrito(escrita.partId !== null);
        setDeducida(escrita.deducida);
        setAviso(escrita.aviso);
        return {
          papel: escrita.papel === 'punteo' ? ('punteo' as const) : ('ritmica' as const),
          partIds: escrita.partIds,
          fijoLaTonalidad: escrita.deducida !== null,
        };
      };
      const oirSoloQuintas = async () => {
        const otraVez = await oirAudio(leido.recording, {
          ...(fijada === null ? {} : { key: fijada }),
          especies: especiesDeLaToma('power-chords')!,
        });
        oida = { ...oida, chords: otraVez.chords };
        deQuintas = true;
      };
      setLeida({
        ...escribirComo('lo-que-toques', delAudio),
        escribirComo,
        bpm: delAudio,
        oirSoloQuintas,
      });
    } catch {
      setErrorAlSubir(
        'No he podido leer esa grabación. Prueba otra vez, o con un trozo más corto.',
      );
    } finally {
      setLeyendo(false);
    }
  }

  function descargar(): void {
    /* v8 ignore next 3 -- el boton de descargar solo se pinta con la toma delante */
    if (toma === null) {
      return;
    }
    descargarUrl(toma.url, toma.recording.filename);
  }

  const tocando = fase === 'tocando';
  const contando = fase === 'contando';

  /**
   * **Lo ha leído sola, y lo dice**: como qué lo ha escrito y, a un toque, lo
   * otro (adr/0228). Va pegado a «Ya está en la canción», que es donde se mira.
   */
  const comoSeLeyo = !tocando && !contando && leida !== null && (
    <p className="flex flex-wrap items-center justify-center gap-2">
      <span>
        {leida.papel === 'punteo'
          ? 'Lo he leído como punteo.'
          : leida.deQuintas
            ? 'Lo he leído como power chords.'
            : 'Lo he leído como acordes.'}
      </span>
      <Button variant="quiet" tamano="compacto" onClick={leerComoElOtro}>
        {leida.papel === 'punteo' ? 'Eran acordes' : 'Era un punteo'}
      </Button>
      {leida.papel === 'ritmica' && leida.oirSoloQuintas !== undefined && !leida.deQuintas && (
        <Button
          variant="quiet"
          tamano="compacto"
          disabled={leyendo}
          onClick={() => void leerComoQuintas()}
        >
          Eran power chords
        </Button>
      )}
    </p>
  );

  /**
   * **A qué tempo se ha escrito, cuando salió del audio** (adr/0230), y a un toque
   * la mitad y el doble: de lo que falla, casi todo es eso. Sin lo escrito no se
   * dice: no hay nada que esté a ningún tempo.
   */
  const aQueTempo = !tocando && !contando && escrito && leida !== null && leida.bpm !== null && (
    <p className="flex flex-wrap items-center justify-center gap-2">
      <span>A {leida.bpm} pulsos por minuto.</span>
      {Math.round(leida.bpm / 2) >= MIN_BPM && (
        <Button
          variant="quiet"
          tamano="compacto"
          onClick={() => aOtroTempo(Math.round(leida.bpm! / 2))}
        >
          La mitad
        </Button>
      )}
      {leida.bpm * 2 <= MAX_BPM && (
        <Button variant="quiet" tamano="compacto" onClick={() => aOtroTempo(leida.bpm! * 2)}>
          El doble
        </Button>
      )}
    </p>
  );

  /**
   * Lo que se le dice al lector de pantalla: **pocas frases, y ninguna mientras
   * se apunta.**
   *
   * La voz del lector sale por el mismo altavoz que la claqueta, y el micro ya
   * está abierto: todo lo que diga lo oye, y una voz tiene altura —el motor de
   * tono la escribiría como notas—. Leyendo cada pulso, «siete, seis, cinco» se
   * pisaba con los clics. Así que se dice en dos frases durante la cuenta, y la
   * segunda ya anuncia que **después se graba**: es la manera de decir «grabando»
   * sin decirlo encima del compás uno. Al parar, con el micro ya cerrado, se dice
   * que se ha parado.
   *
   * Solo grabar no cuenta ni transcribe, así que ahí sí se dice «grabando» al
   * empezar: lo que se oiga de la voz no va a escribirse en ninguna parte.
   *
   * La frase se repite igual en todos los pulsos de su compás, así que React no
   * toca el texto y el lector no vuelve a leerla.
   */
  const anuncioDeCuenta = contando
    ? cuenta === null || cuenta === 0
      ? ''
      : cuenta > beatsPerBar
        ? 'Faltan dos compases. El clic sigue sonando mientras tocas.'
        : 'Último compás. Después, grabando.'
    : releyendo
      ? 'Leyendo los acordes de la toma…'
      : tocando
        ? soloGrabar
          ? 'Grabando.'
          : 'Último compás. Después, grabando.'
        : toma !== null || escrito
          ? 'Toma parada.'
          : '';

  /**
   * Lo que ya hay escrito, para no tocar a ciegas.
   *
   * Aquí había un botón sobre una pantalla en negro: medido, el 97 % del área
   * vacío. Y lo que se toca **entra como una parte más al final**, así que
   * saber qué hay ya delante es la diferencia entre continuar una canción y
   * grabar encima sin saber dónde.
   *
   * **Encendido, no apagado.** Iba al sesenta por ciento, en gris y en
   * monoespaciada, y se leía como una lista deshabilitada: es la canción de
   * quien toca, y se mira de lejos antes de empezar. Los cifrados van en la
   * letra de los títulos, como en la partitura del lienzo (adr/0119); la mono es
   * para lo que se alinea en columna (adr/0024).
   */
  // **Solo los grados que existen en este modo**, y es una red y no el camino.
  // El montaje se traduce al cambiar de modo dentro del mismo `set` que cambia
  // la tonalidad, antes de que React pinte, y la vigilancia está puesta desde
  // que existe el montaje (`state/montaje-en-su-modo.ts`,
  // [adr/0030](../../../docs/adr/0030-cambiar-de-modo-traduce-la-cancion.md)).
  // Se queda porque `blockChord` no perdona un `I` en menor: cuando la
  // traducción dependía de que componer estuviera montada, un grado del modo
  // anterior tumbaba la pantalla entera, y un acorde sin enseñar es mucho menos
  // precio que eso.
  const loQueYaHay =
    activeKey === null
      ? []
      : guionDeEnsayo(arrangement, beatsPerBar).filter((sitio) =>
          degreesFor(activeKey.mode).includes(sitio.degree),
        );

  /**
   * El clic y su volumen, que son el mismo mando: si suena y cuánto. **El volumen
   * va pegado a «Con clic», sin rótulo propio**; el nombre lo lleva el
   * deslizador. Sale en dos sitios —las opciones antes de tocar, y junto al botón
   * mientras suena—, y es el mismo.
   */
  const elClic = (
    <div role="group" aria-label="El clic" className="flex items-center gap-2">
      <Chip
        tone="quiet"
        tamano="compacto"
        pressed={!clicCallado}
        onClick={() => claqueta.callar(!clicCallado)}
        ariaLabel="Clic durante la toma"
      >
        {clicCallado ? <IconoParar /> : <IconoSonar />}
        {clicCallado ? 'Sin clic' : 'Con clic'}
      </Chip>
      <input
        type="range"
        aria-label="Volumen del clic"
        min={0}
        max={100}
        step={5}
        value={Math.round((clicCallado ? 0 : volumenDelClic) * 100)}
        onChange={(event) => claqueta.ponerVolumen(Number(event.target.value) / 100)}
        aria-valuetext={clicCallado ? 'Sin clic' : `${Math.round(volumenDelClic * 100)} por ciento`}
        className="accent-brass min-h-tap w-28"
      />
    </div>
  );

  /** Si un acorde de la canción salió dudoso: se marca y se pregunta distinto. */
  function dudaDe(blockId: string): boolean {
    const sitio = findBlock(arrangement, blockId);
    return sitio !== null && isDoubtful(sitio.block);
  }
  /** El acorde que se está cambiando, con su sitio; nulo si ya no existe. */
  const corrigiendo = cambiando === null ? null : findBlock(arrangement, cambiando);

  // El titular promete escribir: solo grabar no escribe, y no lo lleva.
  const conTitular = enBlanco && !tocando && !contando && !soloGrabar;

  return (
    // `my-auto` en el hijo y no `justify-center` aquí, que es la regla de la
    // casa: centrar en una caja que recorta saca lo que no cabe **por los dos
    // lados**, y en una ventana baja el botón se iba por arriba sin manera de
    // alcanzarlo. Así se centra mientras sobra sitio y se desplaza cuando no.
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="my-auto flex flex-col items-center gap-4 p-4 text-center">
        {!tocando && loQueYaHay.length > 0 && (
          <ol
            ref={lista}
            aria-label="Lo que ya llevas"
            className="flex max-w-3xl flex-wrap justify-center gap-1.5"
          >
            {loQueYaHay.map((sitio, indice) => {
              const simbolo = blockChord(tonicaDe(activeKey!.tonic, sitio), activeKey!.mode, {
                ...writtenBlock(sitio.blockId, sitio.degree, sitio.beats, sitio.especie),
              }).symbol;
              const dudoso = dudaDe(sitio.blockId);
              return (
                <li key={`${sitio.blockId}-${indice}`}>
                  {/* **Un botón cada acorde**: tocarlo es cambiarlo. Lo dudoso va
                      con «?» y borde de trazos, como en la partitura (adr/0043). */}
                  <button
                    type="button"
                    data-bloque={sitio.blockId}
                    onClick={() => setCambiando(cambiando === sitio.blockId ? null : sitio.blockId)}
                    aria-pressed={cambiando === sitio.blockId}
                    aria-label={`${simbolo}${dudoso ? ', dudoso' : ''}. Cambiarlo`}
                    className={`text-text font-display min-h-tap cursor-pointer rounded-md border px-3 py-1 text-2xl leading-tight ${
                      dudoso ? 'border-brass-dim border-dashed' : 'border-border-strong'
                    } ${cambiando === sitio.blockId ? 'bg-surface-raised ring-brass-bright ring-2' : ''}`}
                  >
                    {simbolo}
                    {dudoso && <span className="text-brass-bright">?</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        {!tocando && activeKey !== null && corrigiendo !== null && (
          <CorregirAcorde
            enDuda={{
              id: corrigiendo.block.id,
              degree: corrigiendo.block.degree,
              alternatives: opcionesParaCorregir(
                activeKey.mode,
                corrigiendo.block.degree,
                corrigiendo.block.alternatives,
              ),
            }}
            cuantos={1}
            donde={dondeEsta(corrigiendo, beatsPerBar)}
            tonic={activeKey.tonic}
            mode={activeKey.mode}
            pregunta={
              isDoubtful(corrigiendo.block) ? 'No lo oí claro. ¿Era esto?' : '¿Qué acorde era?'
            }
            onCorregir={(id, grado) => {
              montaje.fixBlock(id, grado);
              setCambiando(null);
              setCorregido(true);
              setFoco(id);
            }}
            {...(isDoubtful(corrigiendo.block)
              ? {
                  onConfirmar: (id: string) => {
                    montaje.confirmBlock(id);
                    setCambiando(null);
                    setCorregido(true);
                    setFoco(id);
                  },
                }
              : {})}
          >
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Chip
                tone="quiet"
                tamano="compacto"
                onClick={() => {
                  montaje.removeBlock(corrigiendo.block.id);
                  setCambiando(null);
                  setCorregido(true);
                  setFoco(FOCO_EN_DESHACER);
                }}
              >
                <IconoPapelera />
                Quitarlo
              </Chip>
              <Chip
                tone="quiet"
                tamano="compacto"
                onClick={() => {
                  setCambiando(null);
                  setFoco(corrigiendo.block.id);
                }}
              >
                Dejarlo así
              </Chip>
            </div>
          </CorregirAcorde>
        )}

        {/* Deshacer lo corregido aquí, a mano: quien elige mal un acorde tiene que
            poder volver sin saber que existe un deshacer en el lienzo. */}
        {!tocando && corregido && (
          <span id={idDeshacer} className="contents">
            <Chip
              tone="quiet"
              tamano="compacto"
              onClick={() => {
                montaje.undo();
                setCorregido(false);
                setFoco(FOCO_EN_LA_LISTA);
              }}
            >
              Deshacer el cambio
            </Chip>
          </span>
        )}

        {/* **Lo que has hecho**, debajo de lo que llevas y de su corrección:
            se lee después de mirar los acordes (adr/0192). */}
        {!tocando && !contando && activeKey !== null && (
          <LoQueHasHecho tonic={activeKey.tonic} mode={activeKey.mode} acordes={loQueYaHay} />
        )}

        {/* El papel, antes de empezar y no mientras suena: cambiarlo a mitad
            dejaría media toma leída con un motor y media con el otro. Mientras
            se toca se enseña cuál está puesto, que es la mitad de saber qué va a
            entrar.

            **Antes de tocar, plegado** (adr/0191): Rítmica, clic y volumen
            vienen bien puestos, y eran cinco mandos que leer antes de «Tocar»
            para alguien que solo quiere tocar. El resumen dice lo que está
            puesto, para que nadie grabe un punteo creyendo que apunta acordes. */}
        {tocando && (
          <p className="rotulo">
            {papel === 'lo-que-toques'
              ? oido === null
                ? 'Escuchando qué tocas'
                : oido === 'punteo'
                  ? 'Suena a punteo'
                  : 'Suena a acordes'
              : PAPELES_DE_TOMA[papel].name}
          </p>
        )}

        {/* **Con la hoja en blanco, una frase dice qué pasa al tocar**, y encima
            del botón: lo primero que se leía era «Opciones de la toma», un mando
            de ajustes, y la promesa iba al final en gris. Con algo escrito no
            sale: ahí manda lo que ya llevas. */}
        {conTitular && (
          <div className="mb-2 flex flex-col items-center gap-2">
            <h2 className="font-display text-fluid-title text-balance">Toca algo y sale escrito</h2>
            <p className="text-text-muted max-w-prose">{LO_QUE_PASA_AL_PARAR}</p>
          </div>
        )}

        {/* El clic de la toma: quitarlo y bajarlo. **Antes y durante**, porque es
            tocando cuando se descubre que con auriculares sobra: antes, dentro de
            las opciones; contando y tocando, a la vista junto al botón. Solo
            grabar no lleva clic, así que ahí no se enseña. */}
        <div className="flex flex-col items-center gap-4" data-tour="componer-tocar">
          {(tocando || contando) && !soloGrabar && elClic}
          {/* **Contando también se para**, y con el mismo botón: pulsarlo durante la
            cuenta la corta y no graba nada. Deshabilitarlo ahí dejaba dos
            compases en los que el único botón de la pantalla no hacía nada y
            después arrancaba solo.

            **Y mientras se abre el micro, `cargando` y no `disabled`.** Apagado,
            el botón soltaba el foco justo después de pulsarlo: el navegador lo
            mandaba al `<body>` y el siguiente tabulador empezaba por arriba de
            la página. Así se queda donde estaba y el clic se ignora.

            Solo grabar no escribe nada, y el botón no lo promete: «Grabar» y
            «Parar la grabación», no «Tocar» y «Parar y escribirlo». */}
          <Button
            id={botonDeTocar}
            onClick={() =>
              void (contando ? dejarlo() : tocando ? pararYEscribir() : empezar(!soloGrabar))
            }
            cargando={fase === 'preparando'}
            variant={tocando || contando ? 'quiet' : 'primary'}
            className="min-w-56"
          >
            {tocando || contando ? <IconoParar /> : <IconoMicro />}
            {fase === 'preparando'
              ? 'Abriendo el micro…'
              : contando
                ? 'Dejarlo'
                : tocando
                  ? soloGrabar
                    ? 'Parar la grabación'
                    : 'Parar y escribirlo'
                  : soloGrabar
                    ? 'Grabar'
                    : 'Tocar'}
          </Button>
          {/* **El porqué de un fallo, pegado al botón que lo provocó.** Salía al
              final de la columna —debajo de la explicación de cómo se graba— o
              solo en la esquina de la barra, en rojo pequeño y escondido en un
              teléfono: se pulsaba «Tocar», el botón volvía a su sitio y no se
              sabía por qué. */}
          <Aviso mensaje={mensaje} className="max-w-prose" />

          {/* **O una grabación que ya tienes** (adr/0229): el mismo resultado que
              tocar, sin micro. Solo en reposo: durante una toma sería una segunda
              manera de escribir encima de la primera. */}
          {!tocando && !contando && fase !== 'preparando' && (
            // **Las dos maneras de empezar sin tocar, juntas y debajo de «Tocar».**
            // Apiladas una a una eran cuatro botones del mismo peso en columna; en
            // una fila se leen como lo que son, las alternativas a la principal.
            // La idea abierta mide el ancho entero y baja sola a su renglón.
            <div className="flex w-full flex-wrap items-start justify-center gap-2">
              <Button
                variant="quiet"
                tamano="compacto"
                cargando={leyendo}
                onClick={() => campoDeAudio.current?.click()}
                title="Un MP3, un WAV o un M4A de hasta 5 minutos. Se lee en tu navegador: no se sube."
              >
                <IconoNota />
                {leyendo ? 'Leyendo la grabación…' : 'Subir una grabación'}
              </Button>
              {/* El campo va escondido y lo abre el botón: el del navegador no se
                  deja dar estilo. */}
              <input
                ref={campoDeAudio}
                type="file"
                accept="audio/*"
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
                onChange={(evento) => void subirUnaGrabacion(evento)}
              />
              {/* **O de una idea, sin tocar nada** (adr/0231). Solo con la hoja en
                  blanco: con algo escrito, por dónde seguir se pide en Ideas, que
                  parte de lo tuyo. */}
              {enBlanco && (
                <EmpezarDeUnaIdea
                  onEmpezado={onEscrito}
                  createPlayer={crearSonido}
                  leerConIA={leerLaIdea}
                />
              )}
              <Aviso mensaje={errorAlSubir} className="w-full max-w-prose" />
            </div>
          )}
        </div>

        {/* **Lo que se prepara va debajo de lo que se hace** (adr/0235): «Probar
            el sonido» y las opciones de la toma estaban encima de «Tocar» y lo
            dejaban tercero en su propia pantalla. Probar el sonido lo pone la
            pantalla, que es quien sabe abrir el micro y medir su nivel; durante
            la toma no, que el medidor sería una cuarta cosa mirando a la vez. */}
        {!tocando && !contando && probarElSonido}
        {!tocando && !contando && (
          <Disclosure
            summary={
              <>
                Opciones de la toma:{' '}
                <span className="text-brass-bright">
                  {PAPELES_DE_TOMA[papel].name}
                  {soloGrabar ? '' : clicCallado ? ', sin clic' : ', con clic'}
                </span>
              </>
            }
          >
            <div className="flex flex-col items-center gap-3 pt-2">
              {/* **Sin rótulo a la vista**: «Rítmica, Punteo, Solo grabar» se
                    explica solo, y la frase de debajo dice qué apunta cada uno. El
                    grupo lo sigue llevando de nombre para el lector (adr/0142). */}
              {/* **Un segmentado y no tres botones.** La elegida iba en latón
                    macizo, el mismo que «Tocar», y no se sabía cuál de los dos se
                    pulsaba para empezar: elegir un papel dice «está puesto», y el
                    latón macizo se queda para la acción. */}
              <Segmentado
                etiqueta="Qué vas a tocar"
                opciones={(Object.keys(PAPELES_DE_TOMA) as PapelDeLaToma[]).map((cual) => ({
                  valor: cual,
                  texto: PAPELES_DE_TOMA[cual].name,
                }))}
                valor={papel}
                onCambiar={setPapel}
              />
              <p className="text-text-muted max-w-prose text-center">
                {PAPELES_DE_TOMA[papel].what}
              </p>
              {!soloGrabar && elClic}
            </div>
          </Disclosure>
        )}

        {/* La cuenta, además de oírse.
            Un número que baja dice cuándo entrar mejor que cuatro clics a los que
            hay que ponerles la cuenta uno mismo, y sobre todo dice **que la
            aplicación está haciendo algo**: dos compases de espera sin nada en
            pantalla se leen como que se ha quedado colgada.

            `tabular-nums` y **no** monoespaciada: la regla la reserva para lo que se
            alinea en columna y esto es una cifra sola
            ([adr/0024](../../../docs/adr/0024-la-interfaz-se-lee-primero.md)).
            Con cifras de ancho fijo ya no salta al bajar de 10 a 9. */}
        {/* El número no se anuncia: lo hace la región de abajo, con menos. */}
        {contando && cuenta !== null && (
          <p className="text-center" aria-hidden="true">
            <span className="text-fluid-hero tabular-nums">{cuenta}</span>
            <span className="text-text-muted mt-1 block">
              Entra en el uno del tercer compás. El clic sigue mientras tocas.
            </span>
          </p>
        )}
        {/* **Montada siempre, aunque esté vacía.** Un `aria-live` que nace ya con
            el texto dentro no se anuncia en casi ningún lector: se perdía justo
            el primer aviso, que es el que dice cuánto falta. */}
        <p className="sr-only" aria-live="polite">
          {anuncioDeCuenta}
        </p>

        {tocando ? (
          // Las tres señales de que te está oyendo, y ninguna más: el acorde que
          // reconoce, cuántos lleva y cuánto tiempo. Un medidor de nivel aquí
          // sería una cuarta cosa mirando a la vez y ninguna se leería.
          <div className="flex flex-col items-center gap-2">
            {/* «Grabando», a la vista y en el árbol: quien navega con el lector lo
                encuentra aquí, aunque no se anuncie encima del compás uno. */}
            <p className="text-oxblood-bright flex items-center gap-2 font-medium">
              <span aria-hidden="true" className="bg-oxblood-bright block h-2 w-2 rounded-full" />
              Grabando
            </p>
            {/* La luz del pulso, para quien ha quitado el clic o toca con el ampli
                alto. Se ve y no se anuncia: un pulso hablado es ruido en el micro. */}
            {pulso !== null && (
              <span aria-hidden="true" className="flex gap-1.5">
                {Array.from({ length: beatsPerBar }, (_, indice) => (
                  <span
                    key={indice}
                    className={`block h-2.5 w-2.5 rounded-full ${
                      indice === pulso
                        ? indice === 0
                          ? 'bg-brass-bright'
                          : 'bg-text-muted'
                        : 'bg-border'
                    }`}
                  />
                ))}
              </span>
            )}
            {/* Lo que se enseña es **lo que va a entrar**, no todo lo que el micro
                oye: con un punteo puesto, el acorde que el croma cree reconocer no
                se va a escribir, y enseñarlo sería prometer algo que no pasa. Por
                lo mismo, grabando sin escribir no se enseña nada: no entra nada. */}
            {/* Sin `aria-live`: leído en voz alta, cada acorde saldría por el
                altavoz y el micro lo apuntaría. */}
            {!soloGrabar && (
              <p className="font-display text-brass-bright text-4xl leading-none">
                {acordes ? (acordeOido ?? '—') : (notaOida ?? '—')}
              </p>
            )}
            {/* Y lo que ya ha entrado, en tab: se ve que te escribe antes de parar
                (adr/0193). */}
            {!soloGrabar && <TabEnVivo papel={acordes ? 'ritmica' : 'punteo'} />}
            <p className="text-text-muted tabular-nums">
              {soloGrabar
                ? 'grabando el sonido'
                : acordes
                  ? apuntados === 1
                    ? '1 acorde apuntado'
                    : `${apuntados} acordes apuntados`
                  : 'escuchando el punteo'}{' '}
              · {segundos}s
            </p>
            {/* **Solo grabar no escribe, tenga tonalidad o no.** Esta línea miraba
                solo la tonalidad, y con una puesta prometía que «esto entra en la
                canción» a una toma que no iba a escribir nada. */}
            <p className="text-text-muted max-w-prose">
              {soloGrabar
                ? 'Al parar, la toma se queda aquí para oírla y descargarla. No se escribe nada en la canción.'
                : activeKey === null
                  ? 'Al parar, esto entra en la canción y te digo en qué tonalidad tocas.'
                  : `Toca en ${keyName(activeKey.tonic, activeKey.mode)}. Al parar, esto entra en la canción.`}
            </p>
          </div>
        ) : null}

        {/* Lo primero que hay que decir al parar es **que ha entrado**, y dónde.
          El aviso de la captura cuenta lo que se perdió, que importa, pero
          después: sin esta línea, parar dejaba la canción escrita y a quien la
          escribió mirando la misma pantalla de antes. */}
        {/* «Verlo en la partitura» es **un botón con pinta de botón**: era una
            pastilla discreta, y debajo de «Ya está en la canción» se leía como
            el final de la frase. Es lo siguiente que se hace al parar. */}
        {escrito && (
          <div className="flex flex-col items-center gap-2" role="status">
            <p className="text-tube-bright">Ya está en la canción.</p>
            {comoSeLeyo}
            {aQueTempo}
            {deducida !== null && (
              <p className="flex flex-wrap items-center justify-center gap-2">
                <span>Parece que tocas en {keyName(deducida.tonic, deducida.mode)}.</span>
                {onCambiarTonalidad !== undefined && (
                  <Button variant="quiet" tamano="compacto" onClick={onCambiarTonalidad}>
                    Cambiar
                  </Button>
                )}
              </p>
            )}
            {/* Lo que se hace después: verlo, o pedir por dónde seguir. Ideas
                aquí también, porque quien no sabe música no sabe que el cuarto
                espacio de arriba es justo eso. */}
            <div className="flex flex-wrap justify-center gap-2">
              {onEscrito !== undefined && (
                <Button variant="quiet" tamano="compacto" onClick={onEscrito}>
                  <IconoComponer />
                  Verlo en la partitura
                </Button>
              )}
              {onIdeas !== undefined && (
                <Button variant="quiet" tamano="compacto" onClick={onIdeas}>
                  <IconoSalidas />
                  Ideas para seguir
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Sin nada escrito también se dice como qué se leyó: «ni un acorde» de un
            punteo mal leído se arregla aquí y no volviendo a tocar. */}
        {!escrito && comoSeLeyo}

        <Aviso mensaje={aviso} tono="hecho" anuncio="ninguno" />

        {/* La toma se queda al lado de lo transcrito, y no es adorno: transcribir
          pierde cosas a propósito —un tresillo cae en semicorcheas, el croma
          olvida la octava— y el sonido de verdad es lo que permite comprobar
          qué se perdió. */}
        {toma !== null && !tocando && (
          <div className="border-border flex flex-wrap items-center justify-center gap-2 border-t pt-4">
            <span className="text-text-muted text-xs">Lo que sonó de verdad:</span>
            <audio
              src={toma.url}
              controls
              className="h-8"
              aria-label="La toma que acabas de grabar"
            />
            {/* Cuánto dura, dicho aquí y no dejado al reproductor: el WebM que
              escribe `MediaRecorder` **no lleva la duración en la cabecera**, así
              que el navegador enseña «0:00» de total hasta que la toma se
              reproduce entera. Quien acaba de tocar no puede saber si se grabó un
              compás o los ocho. El número bueno lo tiene la grabación, que lo
              midió mientras grababa. */}
            <span className="text-text-muted font-mono text-xs tabular-nums">
              {reloj(toma.recording.durationMs / 1000)}
            </span>
            <Chip tone="quiet" tamano="compacto" onClick={descargar}>
              <IconoDescargar />
              Descargar
            </Chip>
            <Chip
              tone="quiet"
              tamano="compacto"
              onClick={() => tirarLaToma(toma.url)}
              ariaLabel="Descartar la toma"
            >
              <IconoPapelera />
              Tirarla
            </Chip>
          </div>
        )}

        {/* **Lo que explica va después de lo que ha pasado**, y en una línea. Era
            un párrafo de cuarenta y cinco palabras sobre tomas separadas que ya
            dice el segmentado de arriba, y una línea más de que el sonido no
            sale del equipo, que se dice en la portada y en la privacidad
            (adr/0142). */}
        {/* Con la hoja en blanco y sin tocar, la frase ya va bajo el titular. */}
        {!tocando && !conTitular && (
          <p className="text-text-muted max-w-prose">
            {soloGrabar
              ? 'Se graba el sonido, sin apuntar nada: la canción no cambia.'
              : LO_QUE_PASA_AL_PARAR}
          </p>
        )}

        {/* **La entrada del estudio, al final y solo antes de tocar.** Es donde
            se prepara la toma, pero lo primero es tocar: arriba empujaba el
            botón hacia abajo, y mientras suena sería una cosa más que leer.
            Ocultarla deja el foco en «Tocar», que es lo que se hace después. */}
        {/* **En una línea, y se despliega** (adr/0191): la cadena entera eran
            cuatro piezas y un párrafo debajo del botón, la mitad de la pantalla
            para quien solo quiere tocar. La línea dice lo que importa —el micro
            vale para probar, el cable acierta más— y lo demás está a un toque. */}
        {!tocando && !contando && !estudioOculto && (
          <Disclosure
            className="border-border mt-2 w-full max-w-prose border-t pt-3"
            summary="Con el micro vale para probar; con la guitarra por cable acierta más."
          >
            <EntradaDelEstudio
              centrada
              enElPropioEquipo={enElPropioEquipo}
              onOcultar={() => {
                useMicrofono.getState().acciones.ocultarEstudio();
                // El botón está siempre que esto se ve: van en la misma rama.
                document.getElementById(botonDeTocar)!.focus();
              }}
              className="pt-2"
            />
          </Disclosure>
        )}
      </div>
    </div>
  );
}
