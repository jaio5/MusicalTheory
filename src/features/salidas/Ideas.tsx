'use client';

import Link from 'next/link';
import { Suspense, useEffect, useId, useMemo, useRef, useState, type ComponentType } from 'react';

import { can, MAX_DIRECTRICES_LENGTH, MAX_SALIDAS_DEGREES } from '@core/billing';
import {
  blockChord,
  DEFAULT_ROLE,
  INSPIRACION_IDS,
  INSPIRACIONES,
  kindDelRumbo,
  MAX_PATH_STEPS,
  noteName,
  RUMBO_IDS,
  RUMBOS,
  scheduleProgression,
  nombreConPapel,
  tonicaDe,
  writtenBlock,
  type Arrangement,
  type CapturedStep,
  type DegreeSymbol,
  type EspecieDeBloque,
  type InspiracionId,
  type Modulacion,
  type Part,
  type Rumbo,
  type StyleId,
  type Subida,
} from '@core/music';
import type { ProgressionPlayer } from '@audio/progression-player';
import { mandarOtraVezLaConfirmacion, useAccount } from '@state/account';
import { apiErrorOf } from '@state/api-error';
import { nuevoId, useArrangementStore } from '@state/arrangement-store';
import { useBancoStore } from '@state/banco';
import { apuntarHecho } from '@state/hechos-de-componer';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { useEnLinea } from '@state/use-en-linea';
import { useProgressionPlayer } from '@state/use-progression-player';
import { Button, estiloBoton } from '@ui/Button';
import { Chip } from '@ui/Chip';
import { Disclosure } from '@ui/Disclosure';
import { Field } from '@ui/Field';
import { IconoSalidas } from '@ui/icons';
import { MandarOtraVez } from '@ui/MandarOtraVez';
import { PlansLink } from '@ui/PlansLink';
import { Segmentado } from '@ui/Segmentado';
import { TextField } from '@ui/TextField';
import { Vacio } from '@ui/Vacio';

import { aplicarSalida, type FuenteDeLasSalidas } from './aplicar-salida';
import { OtraVezMasArriba } from './OtraVezMasArriba';
import { ParteEnLaVecina } from './ParteEnLaVecina';
import type { RespuestaDeSalidas, SalidaPropuesta, SalidasErrorCode } from './contract';
import { ConsejoDeMusico } from './ConsejoDeMusico';
import { Idea, type CompasTuyo } from './Idea';
import { pasosDeLaParte, pasosDeLoGrabado } from './lo-que-se-manda';
import { PreguntarPorLaCancion, type PreguntarPorLaCancionProps } from './PreguntarPorLaCancion';
import type { SalidasRequest } from './peticion';
import {
  cabeceraDeLasIdeas,
  compasesQueNoViajan,
  loQueHaFallado,
  NO_CABEN_LAS_PARTES,
  porQueNoLoLeyoLaIA,
  SOLO_CAMBIAR,
} from './textos';
import { useVistaDeLasIdeas, type VistaDeLasIdeas } from './vista';

/** Lo que se aplicó la última vez, para que probar otra idea la sustituya. */
interface Aplicada {
  readonly antes: Arrangement;
  readonly despues: Arrangement;
}

/** Lo que llegó, con lo que se pidió: las tarjetas comparan contra lo que se mandó. */
interface LoQueLlego {
  readonly datos: RespuestaDeSalidas;
  readonly peticion: SalidasRequest;
  readonly fuente: FuenteDeLasSalidas;
  /** El nombre de lo que se mandó: la parte, o lo grabado. */
  readonly parte: string;
}

/** Lo que trae el módulo de la idea de ejemplo, que se pide aparte. */
interface ModuloDelEjemplo {
  readonly ideaDeEjemplo: (peticion: SalidasRequest) => SalidaPropuesta | null;
}

/**
 * Una canción que no está escrita: la que se graba en la aplicación o se sube como
 * audio, **analizada en el equipo** y con sus acordes ya revisados. Es lo único que
 * entra en Ideas por este lado: el sonido se queda donde se analizó, y a la IA
 * viajan los grados y los pulsos (regla 4 de CLAUDE.md).
 */
export interface CancionAnalizada {
  /** Cómo se llama en pantalla: «Lo grabado», el nombre del fichero… No viaja. */
  readonly nombre: string;
  /** Los acordes, con su duda: lo que tenga poca confianza viaja marcado (`heard`). */
  readonly pasos: readonly CapturedStep[];
}

/**
 * Otro origen para «Tu canción», además de lo escrito: **el hueco donde se enchufa
 * grabar o subir un audio** (adr/0153). Ideas no sabe grabar ni analizar: pinta el
 * selector, deja el `Panel` en su sitio y espera a que llame a `onLista` con los
 * acordes revisados. Mientras no llame, no hay botón de pedir.
 */
export interface OrigenDeLaCancion {
  readonly id: 'grabada' | 'subida';
  /** «Grabarla», «Subir un audio». */
  readonly nombre: string;
  readonly Panel: ComponentType<{ readonly onLista: (cancion: CancionAnalizada | null) => void }>;
}

export interface IdeasProps {
  /**
   * Los otros orígenes de la canción. Sin ninguno, se pide sobre lo escrito y no
   * se pinta selector; con alguno, sale «De dónde sale» con «Lo que llevas
   * escrito» delante.
   */
  readonly origenes?: readonly OrigenDeLaCancion[];
  /** Se inyecta en los tests para no llamar al servidor de verdad. */
  readonly fetchSalidas?: (request: SalidasRequest) => Promise<Response>;
  /** Se inyecta en los tests: jsdom no tiene `AudioContext`. */
  readonly createPlayer?: () => ProgressionPlayer;
  /** Se inyecta en los tests para no llamar a `/api/cancion` de verdad. */
  readonly fetchCancion?: PreguntarPorLaCancionProps['fetchCancion'];
  /** Se inyecta en los tests para no traer el dominio entero en cada uno. */
  readonly cargarEjemplo?: () => Promise<ModuloDelEjemplo>;
}

async function defaultFetch(request: SalidasRequest): Promise<Response> {
  return fetch('/api/salidas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
}

/* v8 ignore start -- en los tests se inyecta: traer el dominio entero es lo que se quiere evitar */
const cargarIdeaDeEjemplo = () => import('./idea-de-ejemplo');
/* v8 ignore stop */

const VISTAS = [
  { valor: 'acordes', texto: 'Acordes' },
  { valor: 'tablatura', texto: 'Tablatura' },
  { valor: 'partitura', texto: 'Partitura' },
] as const satisfies readonly { valor: VistaDeLasIdeas; texto: string }[];

/** Desde cuántos caracteres por escribir avisa el contador al lector de pantalla. */
const AVISAR_DESDE = 20;

/** Las sensaciones primero y los estilos después: son dos preguntas distintas. */
const SENSACIONES = INSPIRACION_IDS.filter((id) => INSPIRACIONES[id].clase === 'sensacion');
const ESTILOS = INSPIRACION_IDS.filter((id) => INSPIRACIONES[id].clase === 'estilo');

/** Un paso con lo justo para sonar y para cifrarlo. */
interface PasoQueSuena {
  readonly degree: DegreeSymbol;
  readonly beats: number;
  readonly especie?: EspecieDeBloque | undefined;
}

/**
 * **Ideas**: el cuarto espacio de componer (adr/0153).
 *
 * Dos pasos y una acción en cada uno. *Pedir*: tu canción a la vista, qué tenías
 * pensado, cómo quieres que suene y un solo botón. *Las ideas*: dos o tres
 * tarjetas, cada una con su «Usar esta». Lo demás se deduce de la canción —qué
 * parte, su papel— o se elige de una lista cerrada que el dominio sabe construir
 * (`RUMBOS`, `INSPIRACIONES`, adr/0151).
 *
 * Lo que sube son símbolos —grados, pulsos, las dos etiquetas— y el texto que
 * escribas, nunca el sonido. Lo que baja lo construyó el dominio; el modelo, si lo
 * hay, solo eligió cuáles.
 */
/** Sin otros orígenes: solo lo escrito, y sin selector. */
const SOLO_LO_ESCRITO: readonly OrigenDeLaCancion[] = [];

export function Ideas({
  origenes = SOLO_LO_ESCRITO,
  fetchSalidas = defaultFetch,
  createPlayer,
  fetchCancion,
  cargarEjemplo = cargarIdeaDeEjemplo,
}: IdeasProps = {}) {
  const { account, signedIn, accounts } = useAccount();
  const activeKey = useSessionStore(selectActiveKey);
  const estiloDeLaBarra = useSessionStore((state) => state.styleId);
  const bpm = useSessionStore((state) => state.bpm);
  const beatsPerBar = useSessionStore((state) => state.beatsPerBar);
  const montaje = useArrangementStore((state) => state.arrangement);
  const accionesMontaje = useArrangementStore((state) => state.actions);
  const bloqueElegido = useArrangementStore((state) => state.selectedBlockId);
  const enLinea = useEnLinea();
  const { pedir: player, parar } = useProgressionPlayer(createPlayer);

  // El mismo permiso que comprueba la ruta antes de gastar nada.
  const puedePedir = can(account.plan, 'salidas');

  const [paso, setPaso] = useState<'pedir' | 'ideas'>('pedir');
  const [rumbo, setRumbo] = useState<Rumbo>('seguir');
  const [inspiracion, setInspiracion] = useState<InspiracionId | null>(null);
  const [directrices, setDirectrices] = useState('');
  const [parteElegida, setParteElegida] = useState<string | null>(null);
  const [origen, setOrigen] = useState<'escrita' | OrigenDeLaCancion['id']>('escrita');
  const [analizada, setAnalizada] = useState<CancionAnalizada | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState<{ code: SalidasErrorCode | null; message: string } | null>(
    null,
  );
  const [llegado, setLlegado] = useState<LoQueLlego | null>(null);
  /**
   * Qué suena —una idea, o «la mía»— y por qué compás va.
   *
   * **La idea misma, y no su título**: dos ideas pueden llamarse igual, y se
   * encendían a la vez y se paraban la una a la otra (adr/0115).
   */
  const [sonando, setSonando] = useState<{
    cual: SalidaPropuesta | 'mia' | 'arriba' | Modulacion['a'];
    desde: SalidaPropuesta | null;
    step: number | null;
  } | null>(null);
  const [puesta, setPuesta] = useState<{
    propuesta: SalidaPropuesta;
    punteoSinRevisar: boolean;
  } | null>(null);
  const [errorDeLaIdea, setErrorDeLaIdea] = useState<SalidaPropuesta | null>(null);
  const [ejemplo, setEjemplo] = useState<SalidaPropuesta | null>(null);
  const [vista, setVista] = useVistaDeLasIdeas();
  // Los ids de los dos grupos de inspiración: sin espacios, que `aria-labelledby`
  // parte por ellos y «Una sensación» eran dos ids que no existen.
  const idSensacion = useId();
  const idEstilo = useId();
  /**
   * La última idea puesta, y cómo estaba la canción antes. En una referencia porque
   * no se pinta: solo sirve para que **probar otra la sustituya** en vez de
   * amontonarse, y para deshacerla.
   */
  const aplicada = useRef<Aplicada | null>(null);

  /**
   * **El foco va a lo que sustituye a lo pulsado** (adr/0084). Pedir quita el
   * formulario y pone la cabecera de las ideas; volver hace lo contrario. Se apunta
   * adónde y se lleva después de pintar.
   */
  const enfocar = useRef<'cabecera' | 'pedir' | 'error' | 'inspiracion' | null>(null);
  const cabecera = useRef<HTMLHeadingElement>(null);
  const tituloDePedir = useRef<HTMLHeadingElement>(null);
  const avisoDeError = useRef<HTMLParagraphElement>(null);
  const grupoDeInspiracion = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const destino = {
      cabecera,
      pedir: tituloDePedir,
      error: avisoDeError,
      inspiracion: grupoDeInspiracion,
    } as const;
    if (enfocar.current !== null) {
      destino[enfocar.current].current?.focus();
      enfocar.current = null;
    }
  });

  /**
   * La parte de la que salen las ideas: **una**, con su nombre y su papel. La que
   * se elija aquí; si no, la del bloque elegido en el lienzo, que es donde se
   * estaba trabajando; y si no, la última con acordes, desde donde se continúa.
   */
  const conAcordes = useMemo(
    () => montaje.parts.filter((part) => part.blocks.length > 0),
    [montaje],
  );
  const parte: Part | null =
    conAcordes.find((part) => part.id === parteElegida) ??
    conAcordes.find((part) => part.blocks.some((block) => block.id === bloqueElegido)) ??
    conAcordes.at(-1) ??
    null;

  /**
   * De dónde sale la canción. Sin nada escrito y con otro origen, ese: lo escrito
   * no tendría nada que enseñar.
   */
  const otro =
    origenes.find((candidato) => candidato.id === origen) ??
    (parte === null ? origenes[0] : undefined) ??
    null;
  const nombreDeLaCancion = otro === null ? parte?.name : analizada?.nombre;

  const todos = useMemo(
    () =>
      otro !== null
        ? analizada === null
          ? []
          : pasosDeLoGrabado(analizada.pasos)
        : parte === null
          ? []
          : pasosDeLaParte(parte, beatsPerBar),
    [otro, analizada, parte, beatsPerBar],
  );
  /** Lo que viaja: hasta el tope, y lo que se queda fuera se dice. */
  const mandados = useMemo(() => todos.slice(0, MAX_SALIDAS_DEGREES), [todos]);

  /**
   * Si detrás de lo que llevas cabe algo: otra parte tiene al menos un compás.
   * Contando, sin construir el menú, por lo que ya decía el panel de antes: el
   * dominio entero en el navegador para un sí o un no. Quien manda es el servidor.
   */
  const cabeOtraParte = mandados.length + 1 <= MAX_PATH_STEPS;
  const rumbosQueCaben = RUMBO_IDS.filter((id) => cabeOtraParte || RUMBOS[id].kind === 'retocar');
  const rumboPedido: Rumbo = rumbosQueCaben.includes(rumbo) ? rumbo : rumbosQueCaben[0]!;

  /** La petición sin lo que se elige: la tonalidad, la parte, su papel, el estilo y el compás. */
  const base = useMemo(
    () =>
      activeKey === null || mandados.length === 0
        ? null
        : {
            key: { tonic: noteName(activeKey.tonic), mode: activeKey.mode },
            progression: mandados,
            // Lo grabado no tiene papel todavía: se dice `idea`, que es lo honesto.
            role: (otro === null ? parte?.role : undefined) ?? DEFAULT_ROLE,
            estilo: estiloDeLaBarra,
            pulsosPorCompas: beatsPerBar,
          },
    [activeKey, parte, otro, mandados, estiloDeLaBarra, beatsPerBar],
  );

  /**
   * La idea de ejemplo, para quien no tiene el plan: **fija** —seguirla, o cambiar
   * el final si ya no cabe nada— y construida aquí, sin llamar a la ruta. Con los
   * chips sería pedir ideas gratis (adr/0151).
   */
  useEffect(() => {
    if (puedePedir || base === null) {
      return;
    }
    let vigente = true;
    const fija: SalidasRequest = cabeOtraParte
      ? { ...base, kind: 'continuar', rumbo: 'seguir' }
      : { ...base, kind: 'retocar', rumbo: 'otro-final' };
    void cargarEjemplo().then((modulo) => {
      if (vigente) {
        setEjemplo(modulo.ideaDeEjemplo(fija));
      }
    });
    return () => {
      vigente = false;
    };
  }, [puedePedir, base, cabeOtraParte, cargarEjemplo]);

  /** El cifrado de un paso en la tonalidad, con su especie. */
  function cifrar(paso: PasoQueSuena): string {
    /* v8 ignore next -- sin tonalidad no se pinta ninguna fila que cifrar */
    if (activeKey === null) return '';
    return blockChord(
      activeKey.tonic,
      activeKey.mode,
      writtenBlock('', paso.degree, paso.beats, paso.especie),
    ).symbol;
  }

  /**
   * Suena eso, o lo calla si ya sonaba. El mismo botón para las dos cosas: con dos
   * ideas seguidas, lo que se quiere hacer con la que suena es cortarla.
   */
  async function escuchar(
    cual: SalidaPropuesta | 'mia' | 'arriba' | Modulacion['a'],
    pasos: readonly PasoQueSuena[],
    desde: SalidaPropuesta | null = null,
    /**
     * Desde qué paso suena más arriba y cuánto: la parte repetida un tono arriba
     * (adr/0254) o el puente en la vecina (adr/0259).
     */
    arriba: { readonly desde: number; readonly sube: Subida } | null = null,
  ) {
    /* v8 ignore next 3 -- sin tonalidad no hay nada que escuchar en pantalla */
    if (activeKey === null) {
      return;
    }
    if (sonando !== null && sonando.cual === cual && sonando.desde === desde) {
      parar();
      setSonando(null);
      return;
    }
    const programa = scheduleProgression(
      pasos.map((step, indice) => {
        // Con su especie: un G7 tiene que sonar con su séptima.
        const chord = blockChord(
          arriba === null || indice < arriba.desde
            ? activeKey.tonic
            : tonicaDe(activeKey.tonic, arriba),
          activeKey.mode,
          writtenBlock('', step.degree, step.beats, step.especie),
        );
        return { root: chord.root, notes: chord.notes, beats: step.beats };
      }),
      bpm,
    );
    setSonando({ cual, desde, step: null });
    await player().play(programa, (step) => {
      setSonando(step === null ? null : { cual, desde, step });
    });
  }

  async function pedirIdeas() {
    /* v8 ignore next 3 -- el botón solo se pinta con canción y tonalidad */
    if (base === null) {
      return;
    }
    const escrito = directrices.trim();
    const peticion: SalidasRequest = {
      ...base,
      kind: kindDelRumbo(rumboPedido),
      rumbo: rumboPedido,
      ...(inspiracion === null ? {} : { inspiracion }),
      // Vacío es no mandar nada: una línea en blanco en el prompt es una línea que
      // el modelo interpreta, y lo que interpreta es que le falta algo.
      ...(escrito === '' ? {} : { directrices: escrito }),
    };
    // Lo grabado se pone al final de la canción, con su duda (`aplicarSalida`).
    const fuente: FuenteDeLasSalidas =
      otro === null
        ? { tipo: 'parte', partId: parte!.id }
        : { tipo: 'grabado', pasos: analizada!.pasos.slice(0, MAX_SALIDAS_DEGREES) };
    const nombre = nombreDeLaCancion!;

    parar();
    setSonando(null);
    setError(null);
    setPidiendo(true);
    setPaso('ideas');
    enfocar.current = 'cabecera';

    const fallo = (code: SalidasErrorCode | null, message: string) => {
      setError({ code, message: loQueHaFallado(code, message) });
      setPaso('pedir');
      enfocar.current = 'error';
    };

    try {
      const response = await fetchSalidas(peticion);
      const payload: unknown = await response.json();
      if (!response.ok) {
        const { code, message } = apiErrorOf<SalidasErrorCode>(payload, '');
        fallo(code, message);
        return;
      }
      // Se comprueba lo que llega en vez de creérselo: un 200 con otro cuerpo
      // —un proxy, un despliegue a medias— dejaba la pantalla en blanco.
      const lasSalidas = (payload as { salidas?: unknown }).salidas;
      if (!Array.isArray(lasSalidas) || lasSalidas.length === 0) {
        fallo('unparseable_response', '');
        return;
      }
      aplicada.current = null;
      setPuesta(null);
      setErrorDeLaIdea(null);
      setLlegado({ datos: payload as RespuestaDeSalidas, peticion, fuente, parte: nombre });
    } catch {
      fallo(null, '');
    } finally {
      setPidiendo(false);
    }
  }

  /**
   * Pone la idea **en la canción**, en la parte de la que salió (`aplicarSalida`).
   * Un solo paso del deshacer, y probar otra **sustituye** a la anterior: si la
   * canción sigue como la dejó la última, se deshace esa antes de poner la nueva.
   */
  function usar(propuesta: SalidaPropuesta) {
    /* v8 ignore next 3 -- sin ideas llegadas no hay tarjeta que usar */
    if (llegado === null) {
      return;
    }
    const { arrangement: actual, past } = useArrangementStore.getState();
    const previa = aplicada.current;
    const probandoOtra = previa !== null && actual === previa.despues && past[0] === previa.antes;
    const desde = probandoOtra ? previa.antes : actual;

    const hecha = aplicarSalida(desde, propuesta, llegado.fuente, {
      pulsosPorCompas: beatsPerBar,
      nuevoId,
    });
    if (hecha === null) {
      setErrorDeLaIdea(propuesta);
      return;
    }
    setErrorDeLaIdea(null);
    if (probandoOtra) {
      accionesMontaje.undo();
    }
    accionesMontaje.replace(hecha.montaje);
    aplicada.current = { antes: desde, despues: useArrangementStore.getState().arrangement };
    setPuesta({ propuesta, punteoSinRevisar: hecha.punteoSinRevisar });
    /* v8 ignore next -- una idea validada trae al menos un compás */
    useSessionStore.getState().actions.setCurrentDegree(propuesta.steps.at(-1)?.degree ?? null);
    // Quedarse con una idea cuenta como practicar; pedirla no, que premiaría gastar IA.
    apuntarHecho('salida');
  }

  /** Quita la idea puesta: la canción vuelve a como estaba antes de usarla. */
  function deshacer() {
    const previa = aplicada.current;
    // Mientras se mira Ideas la canción no se toca en otro sitio, así que lo
    // que hay es lo que dejó la idea; si no, no se deshace nada ajeno.
    /* v8 ignore next 3 -- desde esta pantalla no se puede cambiar la canción por otro lado */
    if (previa === null || useArrangementStore.getState().arrangement !== previa.despues) {
      return;
    }
    accionesMontaje.undo();
    aplicada.current = null;
    setPuesta(null);
  }

  function volverAPedir(foco: 'pedir' | 'inspiracion') {
    parar();
    setSonando(null);
    setPaso('pedir');
    enfocar.current = foco;
  }

  /** La salida gratis de quien no tiene el plan: «A dónde ir», en Escribir. */
  function irADondeIr(): void {
    useBancoStore.getState().actions.irADondeIr();
    // Esta pantalla se va con el foco dentro: se lleva a la primera propuesta,
    // que es lo que se ha ido a ver, y no se deja caer al `<body>` (adr/0084).
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('section[aria-label="A dónde ir"] li button')?.focus();
    });
  }

  // Lo que se anuncia al llegar: la región va montada siempre y cambia el texto.
  const anuncio = pidiendo
    ? 'Buscando ideas…'
    : paso === 'ideas' && llegado !== null
      ? `${cabeceraDeLasIdeas(llegado.datos.salidas.length, llegado.parte)}.`
      : '';
  const region = (
    <p aria-live="polite" className="sr-only">
      {anuncio}
    </p>
  );

  if (activeKey === null || (parte === null && otro === null)) {
    return (
      <div className="px-margen m-auto w-full max-w-2xl">
        {region}
        <Vacio
          icono={<IconoSalidas />}
          titulo="Ideas para tu canción"
          accion={
            <Button
              variant="quiet"
              onClick={() => useBancoStore.getState().actions.espacio('escribir')}
            >
              Ir a Escribir
            </Button>
          }
        >
          Aquí te propongo por dónde seguir. Primero escribe o toca unos acordes.
        </Vacio>
      </div>
    );
  }

  const tonalidad = { tonic: activeKey.tonic, mode: activeKey.mode };

  if (paso === 'ideas') {
    // Lo que se compara es **lo que se mandó**, no lo que hay ahora: usar una idea
    // cambia la canción, y la fila «Tuya» seguiría siendo la de antes.
    const peticion = llegado?.peticion;
    const tuya: CompasTuyo[] = (peticion?.progression ?? []).map((step) => ({
      symbol: cifrar(step),
      beats: step.beats,
    }));
    const inspiracionPedida = peticion?.inspiracion;
    const estilo: StyleId =
      (inspiracionPedida === undefined ? undefined : INSPIRACIONES[inspiracionPedida].estilo) ??
      estiloDeLaBarra;
    const leido = llegado?.datos.leidoComo;
    // Repetirla un tono arriba es continuar, y solo se puede con una parte de la
    // canción. Si es lo que se pidió —«Que suba»—, va delante de las ideas.
    const pideSubir = inspiracionPedida === 'que-suba' || leido === 'que-suba';
    const masArriba =
      llegado?.fuente.tipo === 'parte' && peticion?.kind === 'continuar' ? (
        <OtraVezMasArriba
          partId={llegado.fuente.partId}
          tonalidad={tonalidad}
          destacada={pideSubir}
          suena={sonando?.cual === 'arriba'}
          // Lo tuyo y, detrás, lo mismo arriba: la subida se oye al llegar.
          onEscuchar={() =>
            void escuchar(
              'arriba',
              [...llegado.peticion.progression, ...llegado.peticion.progression],
              null,
              { desde: llegado.peticion.progression.length, sube: 2 },
            )
          }
        />
      ) : null;

    // El puente en la vecina (adr/0259), con lo mismo: continuar una parte.
    const enLaVecina =
      llegado?.fuente.tipo === 'parte' && peticion?.kind === 'continuar' ? (
        <ParteEnLaVecina
          partId={llegado.fuente.partId}
          tonalidad={tonalidad}
          pulsosPorCompas={beatsPerBar}
          suena={
            sonando?.cual === 'dominante' ||
            sonando?.cual === 'subdominante' ||
            sonando?.cual === 'relativa'
              ? sonando.cual
              : null
          }
          // Lo tuyo y, detrás, el puente: el cambio se oye al llegar.
          onEscuchar={(modulacion) =>
            void escuchar(
              modulacion.a,
              [
                ...llegado.peticion.progression,
                ...modulacion.degrees.map((degree) => ({ degree, beats: beatsPerBar })),
              ],
              null,
              // A la relativa no sube: suena en la tonalidad de la canción.
              modulacion.sube === undefined
                ? null
                : { desde: llegado.peticion.progression.length, sube: modulacion.sube },
            )
          }
        />
      ) : null;

    return (
      <div className="px-margen mx-auto flex w-full max-w-3xl flex-col gap-5 pb-8">
        {region}
        <div className="bg-background border-border sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b py-2">
          <Button variant="quiet" tamano="compacto" onClick={() => volverAPedir('pedir')}>
            <span aria-hidden="true">←</span>
            Cambiar lo que pedí
          </Button>
          <Segmentado etiqueta="Ver en" opciones={VISTAS} valor={vista} onCambiar={setVista} />
        </div>

        <h2 ref={cabecera} tabIndex={-1} className="titulo-apartado">
          {pidiendo || llegado === null
            ? `Buscando ideas para «${nombreDeLaCancion}»…`
            : cabeceraDeLasIdeas(llegado.datos.salidas.length, llegado.parte)}
        </h2>

        {pidiendo || llegado === null ? (
          <>
            {/* Mientras llega, un consejo de músico del estilo: lo de las
                pantallas de carga de los juegos (adr/0196). */}
            <ConsejoDeMusico estilo={estilo} />
            <ul aria-hidden="true" className="flex flex-col gap-4">
              {[0, 1, 2].map((hueco) => (
                <li key={hueco} className="superficie flex flex-col gap-3 p-4">
                  <span className="bg-surface-raised h-6 w-2/3 rounded-md motion-safe:animate-pulse" />
                  <span className="bg-surface-raised h-4 w-full rounded-md motion-safe:animate-pulse" />
                  <span className="bg-surface-raised h-10 w-1/2 rounded-md motion-safe:animate-pulse" />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            {llegado.datos.motivo !== undefined && (
              <p className="text-text-muted">{porQueNoLoLeyoLaIA(llegado.datos.motivo)}</p>
            )}
            {leido !== undefined && (
              <p className="text-text-muted flex flex-wrap items-center gap-x-2">
                {leido === 'ninguna'
                  ? 'No he sabido leer cómo quieres que suene.'
                  : `Lo he leído como ${INSPIRACIONES[leido].nombre.toLowerCase()}.`}
                <Button
                  variant="quiet"
                  tamano="compacto"
                  onClick={() => {
                    if (leido !== 'ninguna') {
                      setInspiracion(leido);
                    }
                    volverAPedir('inspiracion');
                  }}
                >
                  Cambiar
                </Button>
              </p>
            )}
            {llegado.datos.aviso !== undefined && (
              <p className="text-text-muted">{llegado.datos.aviso}</p>
            )}
            {puesta?.punteoSinRevisar === true && (
              <p className="text-text-muted">
                Tu melodía sigue igual y debajo han cambiado acordes: escúchala.
              </p>
            )}
            {pideSubir && masArriba}
            <ul className="flex flex-col gap-4">
              {/* Por su sitio: dos ideas pueden llamarse igual. */}
              {llegado.datos.salidas.map((propuesta, indice) => (
                <Idea
                  key={indice}
                  propuesta={propuesta}
                  tuya={tuya}
                  vista={vista}
                  tonalidad={tonalidad}
                  pulsosPorCompas={beatsPerBar}
                  estilo={estilo}
                  suena={sonando?.cual === propuesta}
                  compas={sonando?.step ?? null}
                  suenaLaTuya={sonando?.cual === 'mia' && sonando.desde === propuesta}
                  puesta={puesta?.propuesta === propuesta}
                  // La primera es la que el dominio pone delante por lo que
                  // pides; con una ya puesta, la acción está hecha y no hay latón.
                  destacada={indice === 0 && puesta === null && !(pideSubir && masArriba !== null)}
                  error={errorDeLaIdea === propuesta ? NO_CABEN_LAS_PARTES : null}
                  onEscuchar={() => void escuchar(propuesta, propuesta.steps)}
                  onOirLaTuya={() => void escuchar('mia', llegado.peticion.progression, propuesta)}
                  onUsar={() => usar(propuesta)}
                  onDeshacer={deshacer}
                />
              ))}
            </ul>
            {!pideSubir && masArriba}
            {enLaVecina}
            <div>
              <Button variant="quiet" onClick={() => void pedirIdeas()}>
                Pedir otras
              </Button>
            </div>
          </>
        )}
      </div>
    );
  }

  /**
   * Lo que va en el sitio del botón: el botón, o lo que falta para que lo haya.
   * **Un solo latón en la pantalla**, y solo cuando pedir puede salir.
   */
  const accion = !signedIn ? (
    accounts ? (
      <div className="flex flex-col gap-2">
        {/* Un enlace con pinta de botón: entrar es la acción de esta pantalla sin cuenta. */}
        <Link href="/cuenta" className={estiloBoton('primary', 'max-sm:w-full sm:self-start')}>
          Entrar para pedir ideas
        </Link>
        <p className="text-text-muted">Las ideas se cuentan por cuenta, no por navegador.</p>
      </div>
    ) : (
      <p className="text-text-muted">
        Pedir ideas va con cuenta, y en esta copia todavía no se pueden abrir.
      </p>
    )
  ) : !puedePedir ? (
    <div className="flex flex-col gap-3">
      <p className="text-text">Pedir ideas es del plan Medio.</p>
      <PlansLink className="max-sm:w-full sm:self-start" />
      <p className="text-text-muted flex flex-wrap items-center gap-x-2">
        Gratis, «A dónde ir» te dice qué acorde puede venir.
        <Button variant="quiet" tamano="compacto" onClick={irADondeIr}>
          Abrir «A dónde ir»
        </Button>
      </p>
    </div>
  ) : account.correo === 'por-confirmar' || account.correo === 'sin-envio' ? (
    <div className="flex flex-col gap-2">
      <p className="text-text">Confirma tu correo para pedir ideas.</p>
      {account.correo === 'por-confirmar' && <MandarOtraVez mandar={mandarOtraVezLaConfirmacion} />}
    </div>
  ) : !enLinea ? (
    <p className="text-text">Sin conexión. Tus ideas se piden cuando vuelva la red.</p>
  ) : base === null ? null : (
    <Button
      onClick={() => void pedirIdeas()}
      cargando={pidiendo}
      className="max-sm:w-full sm:self-start"
    >
      Pedir ideas
    </Button>
  );

  const queda = MAX_DIRECTRICES_LENGTH - directrices.length;

  return (
    <div className="px-margen mx-auto flex w-full max-w-3xl flex-col gap-8 pt-5 pb-8">
      {region}
      <section aria-labelledby="ideas-tu-cancion" className="flex flex-col gap-3">
        <h2 id="ideas-tu-cancion" ref={tituloDePedir} tabIndex={-1} className="titulo-apartado">
          Tu canción
        </h2>
        {/*
          **De dónde sale la canción**, cuando hay más de un sitio: lo escrito, o lo
          que se graba o se sube (adr/0153). Lo de grabar y subir no vive aquí: se
          enchufa por `origenes`, y su `Panel` —el análisis en el equipo y la
          revisión de acordes— va en el hueco de debajo.
        */}
        {origenes.length > 0 && (
          <Segmentado
            etiqueta="De dónde sale"
            opciones={[
              { valor: 'escrita', texto: 'Lo escrito' },
              ...origenes.map((candidato) => ({ valor: candidato.id, texto: candidato.nombre })),
            ]}
            valor={otro?.id ?? 'escrita'}
            onCambiar={(valor) => {
              setOrigen(valor);
              setAnalizada(null);
            }}
          />
        )}
        {otro !== null && (
          <div data-hueco="analisis-de-la-cancion" className="flex flex-col gap-2">
            {/* El panel llega en su trozo (`diferidos.tsx`): mientras, se dice
                qué viene aquí mismo, sin tapar el resto de Ideas. */}
            <Suspense fallback={<p className="text-text-muted">Abriendo…</p>}>
              <otro.Panel onLista={setAnalizada} />
            </Suspense>
          </div>
        )}
        {otro === null && conAcordes.length > 1 && (
          <Field
            label="De qué parte"
            ancho="auto"
            value={parte!.id}
            onChange={(event) => setParteElegida(event.target.value)}
          >
            {conAcordes.map((part) => (
              <option key={part.id} value={part.id}>
                {nombreConPapel(part)}
              </option>
            ))}
          </Field>
        )}
        {mandados.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-text font-medium">{nombreDeLaCancion}</span>
            <ol
              aria-label={`Los acordes de ${nombreDeLaCancion}`}
              className="flex flex-wrap gap-1.5"
            >
              {mandados.map((step, indice) => (
                <li key={indice} className="text-text font-display rounded-md px-1.5 text-lg">
                  {cifrar(step)}
                </li>
              ))}
            </ol>
            <Button
              variant="quiet"
              tamano="compacto"
              onClick={() => void escuchar('mia', mandados)}
            >
              {sonando?.cual === 'mia' && sonando.desde === null ? 'Parar' : 'Escuchar'}
            </Button>
          </div>
        )}
        {todos.length > MAX_SALIDAS_DEGREES && (
          <p className="text-text-muted">{compasesQueNoViajan(todos.length)}</p>
        )}
      </section>

      <section aria-labelledby="ideas-pensado" className="flex flex-col gap-3">
        <h2 id="ideas-pensado" className="titulo-apartado">
          ¿Qué tenías pensado?
        </h2>
        <div role="group" aria-labelledby="ideas-pensado" className="flex flex-wrap gap-2">
          {rumbosQueCaben.map((id) => (
            <Chip key={id} tone="opcion" pressed={rumboPedido === id} onClick={() => setRumbo(id)}>
              {RUMBOS[id].nombre}
            </Chip>
          ))}
        </div>
        {!cabeOtraParte && <p className="text-text-muted">{SOLO_CAMBIAR}</p>}
        <TextField
          label="Cuéntalo con tus palabras (si quieres)"
          type="text"
          value={directrices}
          maxLength={MAX_DIRECTRICES_LENGTH}
          onChange={(event) => setDirectrices(event.target.value)}
          placeholder="Que suba al final, como una canción de verano"
          hint={
            <span className="tabular-nums">
              {directrices.length}/{MAX_DIRECTRICES_LENGTH}
              {/* **Solo avisa cerca del tope.** Anunciando cada tecla, el lector
                  de pantalla decía «quedan 231 caracteres» encima de lo que se
                  escribía. La región está montada siempre y se llena al final. */}
              <span aria-live="polite" className="sr-only">
                {queda > AVISAR_DESDE
                  ? ''
                  : queda === 1
                    ? ', queda un carácter'
                    : `, quedan ${queda} caracteres`}
              </span>
            </span>
          }
        />
      </section>

      <section aria-labelledby="ideas-suene" className="flex flex-col gap-3">
        <h2 id="ideas-suene" ref={grupoDeInspiracion} tabIndex={-1} className="titulo-apartado">
          ¿Cómo quieres que suene?
        </h2>
        {(
          [
            ['Una sensación', SENSACIONES, idSensacion],
            ['Un estilo', ESTILOS, idEstilo],
          ] as const
        ).map(([rotulo, ids, idDelRotulo]) => (
          <div key={rotulo} className="flex flex-col gap-2">
            <span id={idDelRotulo} className="rotulo">
              {rotulo}
            </span>
            <div role="group" aria-labelledby={idDelRotulo} className="flex flex-wrap gap-2">
              {ids.map((id) => (
                <Chip
                  key={id}
                  tone="opcion"
                  pressed={inspiracion === id}
                  title={INSPIRACIONES[id].queEs}
                  // Una como mucho, y pulsar la puesta la quita: es opcional.
                  onClick={() => setInspiracion(inspiracion === id ? null : id)}
                >
                  {INSPIRACIONES[id].nombre}
                </Chip>
              ))}
            </div>
          </div>
        ))}
        {/* **Qué es la elegida, a la vista.** Solo estaba en el `title`, que no
            sale con el teclado ni en un teléfono. Montada siempre, para que el
            lector de pantalla diga la frase al elegir. */}
        <p aria-live="polite" className="text-text-muted empty:hidden">
          {inspiracion === null ? '' : INSPIRACIONES[inspiracion].queEs}
        </p>
      </section>

      {/* **La acción, fija abajo en todos los anchos** (adr/0153, adr/0158): con
          los chips y el texto, «Pedir ideas» se quedaba debajo del pliegue en un
          teléfono y también a 1440 × 900, detrás de diecisiete estilos. Fija, se
          ve sin desplazarse sea cual sea el alto, la canción o lo elegido; cuando
          se llega a su sitio, se queda en él. */}
      <div className="bg-background border-border sticky bottom-0 flex flex-col gap-2 border-t py-3">
        {accion}
        {error !== null && (
          <p
            ref={avisoDeError}
            tabIndex={-1}
            role="alert"
            className="text-oxblood-bright font-medium"
          >
            {error.message}
          </p>
        )}
        {error?.code === 'email_unverified' && (
          <MandarOtraVez mandar={mandarOtraVezLaConfirmacion} />
        )}
        {(error?.code === 'plan_required' || error?.code === 'quota_exhausted') && (
          <PlansLink className="self-start" />
        )}
      </div>

      {!puedePedir && ejemplo !== null && (
        <section aria-labelledby="ideas-ejemplo" className="flex flex-col gap-3">
          <h2 id="ideas-ejemplo" className="titulo-apartado">
            Una idea de ejemplo para «{nombreDeLaCancion}»
          </h2>
          <p className="text-text-muted">
            La ha hecho la aplicación con tu canción. Con el plan Medio, pides las tuyas.
          </p>
          <ul>
            <Idea
              propuesta={ejemplo}
              tuya={mandados.map((step) => ({ symbol: cifrar(step), beats: step.beats }))}
              vista={vista}
              tonalidad={tonalidad}
              pulsosPorCompas={beatsPerBar}
              estilo={estiloDeLaBarra}
              suena={sonando?.cual === ejemplo}
              compas={sonando?.step ?? null}
              suenaLaTuya={sonando?.cual === 'mia' && sonando.desde === ejemplo}
              puesta={false}
              error={null}
              ejemplo
              onEscuchar={() => void escuchar(ejemplo, ejemplo.steps)}
              onOirLaTuya={() => void escuchar('mia', mandados, ejemplo)}
            />
          </ul>
        </section>
      )}

      {/*
        **La IA lee la canción entera** (adr/0208): va aparte de pedir ideas porque
        tiene sus propias puertas —es de los tres planes— y su propia respuesta.
      */}
      {signedIn &&
        account.correo !== 'por-confirmar' &&
        account.correo !== 'sin-envio' &&
        enLinea && (
          <PreguntarPorLaCancion
            {...(createPlayer === undefined ? {} : { createPlayer })}
            {...(fetchCancion === undefined ? {} : { fetchCancion })}
          />
        )}

      <ConsejoDeMusico estilo={estiloDeLaBarra} />

      <Disclosure summary="¿Qué se manda?">
        <p className="text-text-muted pt-2">
          Los acordes y lo que escribas aquí. Si preguntas por tu canción, también el punteo en
          notas y los nombres de las partes. Nunca el sonido.
        </p>
      </Disclosure>
    </div>
  );
}
