'use client';

import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';

import { keyName, type DegreeSymbol, type EspecieDeBloque } from '@core/music';
// Del módulo y no del índice: `@features/arrange` reexporta también el lienzo y
// el ensayo, que van en diferido, y un índice es la manera más corta de volver a
// traérselos al paquete de entrada sin que nadie lo note (adr/0045, adr/0058).
import { TocarParaEscribir } from '@features/arrange/TocarParaEscribir';
// Del módulo y no del índice: el índice de `learn` reexporta el camino entero, y
// con él viajaba el temario a una pantalla que no enseña ninguna unidad
// (adr/0058).
import { GananciaAlComponer } from '@features/learn/GananciaAlComponer';
import { RetoDeAhora } from '@features/learn/RetoDeAhora';
import { useGananciaAlComponer } from '@features/learn/use-ganancia-al-componer';
import { Metronome } from '@features/metronome';
import { CurrentChord, HeardChord, NextChords, Voicings } from '@features/path';
import { ResumeLast } from '@features/sessions/ResumeLast';
import { BarraDeTonalidad, KeyPanel } from '@features/wheel';
import { Settings } from '@features/workspace';
import { ATAJOS, useAtajosDelBanco } from '@state/atajos-del-banco';
import { useArrangementStore } from '@state/arrangement-store';
import { selectPlegada, selectReparto, useBancoStore, type EditorDeAbajo } from '@state/banco';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { TOPES_DEL_BANCO } from '@state/workspace';
import { Area } from '@ui/Area';
import { Chip } from '@ui/Chip';
import { Divisor } from '@ui/Divisor';
import { CuatroTonalidades, EmpezarPorTonalidad } from '@ui/EmpezarPorTonalidad';
import { CupoDeIA } from '@ui/CupoDeIA';
import {
  IconoAfinar,
  IconoCanciones,
  IconoComponer,
  IconoMastil,
  IconoMicro,
  IconoSalidas,
  IconoSesiones,
  IconoTocar,
} from '@ui/icons';
import { WorkHeader } from '@ui/Screen';
import { useHayBanco } from '@ui/use-hay-banco';
import { useTraerALaVista } from '@ui/use-traer-a-la-vista';
import { cerrarAlSalirElFoco } from '@ui/cerrar-al-salir-el-foco';

import { ProbarElSonido } from './componer/ProbarElSonido';
import { LoDeOtraPestana, LoQueSeQuito, NoSeGuarda } from './componer/avisos';
import {
  Abriendo,
  Ensayo,
  FretboardPanel,
  GrabarlaAhora,
  ArrangeCanvas,
  Ideas,
  precargar,
  RotulosDelMastil,
  SessionsPanel,
  SongsPanel,
  SubirUnAudio,
  usePrecargarEnReposo,
} from './componer/diferidos';
import { useArrastreDelBanco, variablesDelBanco } from './componer/use-arrastre-del-banco';
import type { OrigenDeLaCancion } from '@features/salidas/Ideas';

/**
 * **A Ideas se llega también con lo que suena** (adr/0154): grabándolo aquí o
 * subiendo un audio. Los dos se leen en el navegador y se revisan antes de pedir;
 * su código llega al elegirlos. Fuera del componente, para que sea la misma lista
 * en cada pintada.
 */
const ORIGENES_DE_LA_CANCION: readonly OrigenDeLaCancion[] = [
  { id: 'grabada', nombre: 'Grabarla', Panel: GrabarlaAhora },
  { id: 'subida', nombre: 'Subir un audio', Panel: SubirUnAudio },
];

interface Editor {
  readonly id: EditorDeAbajo;
  readonly name: string;
  readonly Icono: () => React.ReactElement;
  readonly render: ComponentType;
  /** Trae su código antes de pedirlo, al pasar por su pastilla. */
  readonly precargar: () => void;
  /**
   * Si lo de dentro se dibuja entero o hay que desplazarlo. El mástil se dibuja
   * entero y no hace scroll nunca; lo demás es texto, y el texto se lee
   * desplazándolo.
   */
  readonly entero?: boolean;
  /**
   * Si su alto lo decide su propia proporción, y no el divisor.
   *
   * Solo el mástil. **Un dibujo de proporción fija no tiene un alto que
   * repartir: tiene uno**, el que llena el ancho que le toque, y cualquier otro
   * deja franjas muertas. Arrastrar el divisor ahí no reparte nada
   * ([adr/0037](../../../docs/adr/0037-el-mastil-pide-su-alto.md)).
   */
  readonly aSuProporcion?: boolean;
  /**
   * Lo que este panel quiera decir **en la cabecera del área**, al lado de su
   * nombre.
   *
   * Existe por el mástil: sus dos rótulos vivían encima del dibujo y costaban
   * 45 píxeles, que son justo los que le faltaban para llenar el ancho de un
   * monitor grande ([adr/0038](../../../docs/adr/0038-doce-trastes-que-se-vean.md)).
   * La cabecera ya estaba, y estaba vacía.
   */
  readonly rotulos?: ComponentType;
}

/**
 * Los editores que caben en el área de abajo.
 *
 * Es el único sitio donde se elige **qué** se ve, que es lo que en un editor con
 * áreas hace el selector de tipo: el resto de la pantalla siempre enseña lo
 * mismo, y lo que cambia es el reparto.
 */
const EDITORES: readonly Editor[] = [
  {
    id: 'mastil',
    name: 'Mástil',
    Icono: IconoMastil,
    render: FretboardPanel,
    precargar: () => precargar('mastil'),
    entero: true,
    aSuProporcion: true,
    rotulos: RotulosDelMastil,
  },
  // Canciones antes que Sesiones porque no son lo mismo y se confunden: una
  // canción se guarda a propósito y con nombre, y una sesión es el rastro de lo
  // que se tocó. Lo que se busca a menudo va primero.
  {
    id: 'canciones',
    name: 'Canciones',
    Icono: IconoCanciones,
    render: SongsPanel,
    precargar: () => precargar('canciones'),
  },
  {
    id: 'sesiones',
    name: 'Sesiones',
    Icono: IconoSesiones,
    render: SessionsPanel,
    precargar: () => precargar('sesiones'),
  },
];

/**
 * Los espacios de trabajo: **cuatro entradas a la misma canción**.
 *
 * En el orden en que se hace una canción: se toca, se escribe, se pide ayuda y se
 * ensaya ([adr/0034](../../../docs/adr/0034-tres-maneras-de-escribir-la-misma-cancion.md),
 * [adr/0153](../../../docs/adr/0153-ideas-es-un-espacio-de-componer.md)), aunque se
 * entre por `Escribir` ([adr/0109](../../../docs/adr/0109-lo-que-se-da-por-hecho-al-empezar.md)):
 * los atajos `1` a `4` siguen a la fila y no a la puerta. No son vistas
 * distintas de la canción: son entradas distintas a la misma.
 */
const ESPACIOS = [
  { id: 'tocando', name: 'Tocando', Icono: IconoMicro, atajo: ATAJOS.tocando },
  { id: 'escribir', name: 'Escribir', Icono: IconoComponer, atajo: ATAJOS.escribir },
  { id: 'ideas', name: 'Ideas', Icono: IconoSalidas, atajo: ATAJOS.ideas },
  { id: 'ensayar', name: 'Ensayar', Icono: IconoTocar, atajo: ATAJOS.ensayar },
] as const;

/**
 * La raya entre dos grupos de la fila de arriba.
 *
 * Los espacios y el metrónomo eran pastillas grises de la misma altura una
 * detrás de otra, y se leían como una sola fila de mandos iguales.
 */
function Separador({ className = '' }: { readonly className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-separador
      className={`bg-border w-px self-stretch ${className}`}
    />
  );
}

/**
 * La hoja del mástil en un teléfono: un `popover` que se abre solo al montarse
 * y que, al cerrarse por su cuenta —Escape, un toque fuera—, lo dice.
 *
 * Se abre desde el código y no con `popoverTarget` porque quien lo abre es la
 * pastilla «Mástil» de dentro de «Más», que ya tiene su trabajo: cambiar el
 * reparto. Lo que se ve sale del reparto, igual que en el banco, y por eso
 * cerrar la hoja es cerrar el área. **El foco entra con ella** (adr/0084): el
 * navegador no lo mueve a un `popover` abierto por código, y sin eso el
 * tabulador seguía por la fila de abajo, tapada.
 */
function HojaDelMastil({
  onCerrar,
  children,
}: {
  readonly onCerrar: () => void;
  readonly children: React.ReactNode;
}) {
  const id = useId();
  useEffect(() => {
    const hoja = document.getElementById(id) as HTMLElement;
    // La API falta en jsdom; los navegadores a los que va esto la traen.
    // Y solo si no está ya abierta: en desarrollo React monta los efectos dos
    // veces (`reactStrictMode`), y abrir un `popover` abierto lanza
    // `InvalidStateError`, que acababa en la página de avería. Cerrarla en la
    // limpieza no vale: dispararía `toggle` y la hoja se cerraría sola al montar.
    if (typeof hoja.showPopover === 'function' && !hoja.matches(':popover-open')) {
      hoja.showPopover();
    }
    hoja.querySelector<HTMLElement>('button, select, input')?.focus();
  }, [id]);

  return (
    <div
      id={id}
      popover="auto"
      onBlur={cerrarAlSalirElFoco}
      onToggle={(evento) => {
        if (evento.newState === 'closed') {
          onCerrar();
        }
      }}
      data-hoja-del-mastil
      // Sin clase de `display`: una pisaría el `display: none` con el que el
      // navegador guarda un `popover` cerrado y la hoja saldría siempre.
      className="superficie-alta text-text backdrop:bg-night/50 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-1rem)] p-0"
    >
      {children}
    </div>
  );
}

/**
 * Un botón del raíl: abre y cierra un área del banco (adr/0150).
 *
 * El icono y **el nombre a la vista**, debajo: un raíl de iconos solos es una
 * fila de dibujos que hay que aprenderse, y lo que hay aquí —«A dónde ir»,
 * «Sesiones»— no tiene un dibujo que lo diga. Lo abierto lleva su piloto, como
 * cualquier pastilla puesta. `nombre` es para cuando lo que se ve no basta: la
 * tonalidad enseña «C mayor» y se llama «Tonalidad, C mayor», que empieza
 * distinto pero contiene lo que se lee (WCAG 2.5.3).
 */
function BotonDelRail({
  etiqueta,
  nombre,
  icono,
  abierto,
  atajo,
  onClick,
  clave,
}: {
  readonly etiqueta: string;
  readonly nombre?: string | undefined;
  readonly icono: ReactNode;
  readonly abierto: boolean;
  readonly atajo?: string;
  readonly onClick: () => void;
  /** Para devolverle el foco al cerrar lo que abre. */
  readonly clave: string;
}) {
  const llamado = nombre ?? etiqueta;
  return (
    <button
      type="button"
      data-rail={clave}
      onClick={onClick}
      aria-pressed={abierto}
      aria-label={nombre}
      title={atajo === undefined ? llamado : `${llamado} · ${atajo}`}
      aria-keyshortcuts={atajo}
      className={`min-h-tap flex w-full shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border px-1 pt-2 pb-3 text-center text-sm leading-tight font-medium transition-colors ${
        abierto
          ? 'border-brass-dim text-brass-bright bg-surface-raised piloto'
          : 'text-text-muted hover:bg-surface-raised hover:text-text border-transparent'
      }`}
    >
      <span aria-hidden="true" className="[&_svg]:size-4">
        {icono}
      </span>
      {etiqueta}
    </button>
  );
}

/** Abre un panel de los que se abren con `popover`, desde el código. */
function abrirPanel(id: string): void {
  const panel = document.getElementById(id) as HTMLElement;
  if (typeof panel.showPopover === 'function') {
    panel.showPopover();
  }
}

/**
 * Cierra un panel de los que se abren con `popover`.
 *
 * Está montado —el botón que llama vive dentro—, y la API solo falta en jsdom:
 * los navegadores a los que va esto la traen desde 2024.
 */
function cerrarPanel(id: string): void {
  const panel = document.getElementById(id) as HTMLElement;
  if (typeof panel.hidePopover === 'function') {
    panel.hidePopover();
  }
}

/**
 * Componer: un banco de trabajo de cuatro áreas.
 *
 * **Una sola pantalla repartida, y no dos caras con un conmutador.** Lo segundo
 * es lo que había, y existía por un motivo que este mismo fichero documentaba:
 * «no hay reparto bueno en un portátil, son cinco franjas peleando por el mismo
 * alto». Deja de ser cierto cuando el reparto lo mueve quien mira
 * ([adr/0031](../../../docs/adr/0031-componer-es-un-banco-de-trabajo.md)), y a
 * cambio se acaba el salto que había que dar para ver un acorde mientras
 * escribes la canción: las dos preguntas de componer —qué acorde tengo delante y
 * cómo va mi canción— no son sucesivas, son simultáneas.
 *
 * Cuatro áreas y una regla para cada una:
 *
 * - **Izquierda: lo que decides.** La rueda, la escala, el estilo y la
 *   afinación. Se elige una vez y no se vuelve.
 * - **Centro: lo que haces.** El arreglo arriba y, debajo, a dónde puedes ir
 *   desde el acorde que tienes. Es lo único que crece cuando crece la pantalla.
 * - **Derecha: lo que hay seleccionado.** El acorde con sus formas, y lo que se
 *   está oyendo.
 * - **Abajo: un área con selector de tipo.** Mástil, canciones o sesiones.
 *
 * **Ideas no tiene áreas**: es una columna de lectura, sin raíl (adr/0153).
 *
 * **Y por debajo de `lg` no hay banco de trabajo**, y no se disimula: las áreas
 * se apilan en una columna. Divisores que se arrastran con el dedo es lo que
 * convierte un editor en una pelea.
 */
export function ComposeScreen() {
  const activeKey = useSessionStore(selectActiveKey);

  // Por porciones y no el objeto entero: el motor entrega veinte lecturas por
  // segundo y esta pantalla no puede repintarse veinte veces por segundo.
  const espacio = useBancoStore((state) => state.espacio);
  const reparto = useBancoStore(selectReparto);
  const { izquierda, derecha, alto, abajo } = reparto;
  const plegadaIzquierda = useBancoStore(selectPlegada('izquierda'));
  const plegadaDerecha = useBancoStore(selectPlegada('derecha'));
  const plegadoElCamino = useBancoStore(selectPlegada('camino'));
  const accionesDelBanco = useBancoStore((state) => state.actions);
  const { caja: cajaDelBanco, arrastrar } = useArrastreDelBanco();

  /**
   * Por debajo de `lg` no hay banco: **una sola área a la vez, con pestañas**.
   *
   * No es el mismo árbol con otro reparto. Apiladas, las tres áreas dejaban la
   * canción en una rendija y el inspector del acorde llevándose media pantalla;
   * y plegar, que arriba es un gesto útil, ahí solo añade tiras que ocupan sin
   * enseñar nada. Se elige con el pulgar, como el resto de la aplicación en
   * pantalla estrecha.
   *
   * **Pero la primera pintura no lo pregunta.** El servidor no sabe el ancho y
   * contesta que sí; lo que se ve nada más llegar —la cabecera, las de las
   * áreas, la fila de abajo, «Más»— se elige con `max-lg:` y `lg:`, y esto solo
   * poda después lo que ya estaba escondido. Lo que depende de la tonalidad
   * puede seguir mirándolo: la tonalidad se lee del almacenamiento al montar,
   * así que nunca está en esa primera pintura.
   */
  const hayBanco = useHayBanco();
  const traerALaVista = useTraerALaVista();
  // En el almacén y no aquí: Ideas sin plan también la cambia (`irADondeIr`).
  const areaMovil = useBancoStore((state) => state.areaEnElMovil);

  /**
   * Si la barra de tonalidad está abierta tapando la pantalla.
   *
   * Solo existe por debajo de `lg`, y ahí abierta ocupa de la barra al final de
   * la pantalla: el estado vacío de componer y la barra de herramientas de abajo
   * quedan **enteros detrás**. Verlos no se ve nada, pero seguían recibiendo el
   * foco —doce paradas seguidas del tabulador sobre controles invisibles, medido
   * en un teléfono— y anunciándose, con lo que un lector de pantalla leía dos
   * veces las mismas cuatro tonalidades: las del panel y las de debajo.
   *
   * El valor de salida se calcula igual que lo calcula la barra, porque un
   * `<details>` que nace abierto no dispara `toggle`; a partir de ahí manda ella.
   */
  const [tonalidadAbierta, setTonalidadAbierta] = useState(activeKey === null);
  // Con tonalidad la barra ya no está: al elegirla se desmonta abierta, y sin
  // mirar `activeKey` la pantalla se quedaba apagada debajo de nada.
  const tapadoPorLaRueda = !hayBanco && activeKey === null && tonalidadAbierta;

  // El reparto guardado se recupera después de pintar, como el tema: leerlo
  // durante el render daría un HTML distinto en servidor y en cliente.
  useEffect(() => {
    accionesDelBanco.cargar();
  }, [accionesDelBanco]);

  // Tocando y el ensayo, en cuanto la pantalla se queda quieta (adr/0058).
  usePrecargarEnReposo();

  /**
   * Si la canción tiene algún acorde.
   *
   * Sin él, el área del acorde no tiene nada que enseñar y lo decía con su
   * propio estado vacío, al lado del del lienzo: con la canción en blanco había
   * tres vacíos en pantalla pidiendo la mirada a la vez —el del lienzo, «Elige el
   * primer acorde» y el del micro—. Manda el del lienzo, que es donde se escribe.
   */
  const hayCancion = useArrangementStore((state) =>
    state.arrangement.parts.some((parte) => parte.blocks.length > 0),
  );
  /**
   * **La canción en blanco**: ni un acorde ni una nota del punteo (adr/0191).
   *
   * Con ella así, Ideas y Ensayar no tienen sobre qué trabajar, y el mástil, las
   * canciones y las sesiones no sirven a quien acaba de llegar a tocar. Se
   * esconden con `invisible` y no se quitan: guardan su sitio, y cuando llega la
   * canción guardada al montar no se mueve nada. El metrónomo se queda: es el
   * único sitio donde se cambia el tempo antes de tocar.
   */
  const cancionEnBlanco = useArrangementStore((state) =>
    state.arrangement.parts.every((parte) => parte.blocks.length === 0 && parte.notes.length === 0),
  );
  /** Y si hay un acorde que enseñar aunque la canción esté vacía: uno probado. */
  const hayAcordeProbado = useSessionStore((state) => state.path.length > 0);

  const editor = EDITORES.find((candidato) => candidato.id === abajo) ?? null;
  /**
   * Si la canción le está dejando sitio al mástil.
   *
   * Solo los paneles de proporción propia lo piden: los demás se desplazan por
   * dentro y les da igual el alto que les toque. **Mientras cede, el arreglo se
   * desplaza**, que es lo que permite bajarle el suelo sin cortarle nada
   * ([adr/0040](../../docs/adr/0040-ni-cuadrado-ni-tira.md)).
   */
  const cediendoAlMastil = editor?.aSuProporcion === true;

  /**
   * Componer cuenta como practicar, y esta es la única pantalla que lo escucha.
   *
   * `useGananciaAlComponer` se monta **una sola vez, aquí**: cada llamada se
   * apunta a los hechos de componer por su cuenta, así que dos sumarían dos veces
   * el mismo hecho. Y el temario que hace falta para sumar viaja con el primer
   * hecho, no al abrir la pantalla.
   */
  const { composeGain, dismissComposeGain } = useGananciaAlComponer();
  useAtajosDelBanco(hayBanco);

  /**
   * Poner un acorde al final de la canción.
   *
   * Lo comparten «a dónde ir» y lo que oye el micro, que son los dos sitios
   * desde los que se pone un acorde sin arrastrarlo
   * ([adr/0032](../../../docs/adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md)).
   * Sin partes todavía se crea una: poner el primer acorde es lo que crea la
   * primera parte en todo el resto de la pantalla.
   */
  const ponerEnLaCancion = useCallback((degree: DegreeSymbol, especie?: EspecieDeBloque) => {
    const acciones = useArrangementStore.getState().actions;
    const montaje = useArrangementStore.getState().arrangement;
    const parte = montaje.parts.at(-1)?.id ?? acciones.addPart('Estrofa');
    const pulsos = useSessionStore.getState().beatsPerBar;
    acciones.elegirBloque(acciones.addBlock(parte, degree, pulsos, null, especie));
  }, []);

  // Los anchos viajan como variables CSS y no como `style` en cada área: así el
  // mismo árbol sirve para el banco y para la columna apilada, y es Tailwind
  // quien decide cuál manda con su punto de corte. Con un `style` por columna
  // habría que pintar dos árboles y montar dos veces lo que hay dentro.
  /**
   * Estrechar y ensanchar un área sin arrastrar, desde su cabecera (WCAG 2.5.7).
   *
   * De dos en dos rem, el doble que una flecha sobre el divisor: una flecha se
   * repite dejándola pulsada y un toque no, y de uno en uno había que tocar
   * doce veces para notarlo. `mas` es «más grande» en los tres: el divisor de la
   * derecha y el de abajo crecen al revés, pero eso es cosa del arrastre.
   */
  function medidaDe(area: 'izquierda' | 'derecha' | 'alto', valor: number, eje: 'ancho' | 'alto') {
    const topes = TOPES_DEL_BANCO[area];
    return {
      eje,
      menos: () => accionesDelBanco.mover(area, valor - 2),
      mas: () => accionesDelBanco.mover(area, valor + 2),
      puedeMenos: valor > topes.min,
      puedeMas: valor < topes.max,
    };
  }

  /** Los dos paneles que se abren desde «Más» y la tonalidad del teléfono. */
  const idTonalidad = useId();
  /**
   * Enseñar la tonalidad para cambiarla, desde la toma que la dedujo.
   *
   * En el banco se despliega su área; en un teléfono se abre el panel que abre
   * «Más», que ya existe porque la toma acaba de fijar una.
   */
  const cambiarLaTonalidad = () => {
    if (!hayBanco) {
      abrirPanel(idTonalidad);
    } else if (plegadaIzquierda) {
      accionesDelBanco.plegar('izquierda');
    }
  };
  const idMas = useId();

  /**
   * **Cerrar un área deja el foco en el mando que la abre.** El botón de plegar
   * o de cerrar vive dentro de lo que desaparece, así que, cerrada con el
   * teclado, el foco caía al `body` y el siguiente tabulador empezaba otra vez
   * por la marca de la barra. Vuelve a su botón del raíl, que es donde se
   * reabre; en un teléfono no hay raíl y las áreas se abren desde «Más», así
   * que vuelve ahí. Los dos destinos están siempre montados, así que se enfoca
   * en el acto: sin esperar a pintar, el foco ya no está en el botón que se va.
   */
  const cerrarYVolver = (clave: string, cerrar: () => void) => () => {
    cerrar();
    const destino = hayBanco
      ? document.querySelector(`[data-rail="${clave}"]`)
      : document.querySelector(`[popovertarget="${idMas}"]`);
    (destino as HTMLElement).focus();
  };

  // Pasar por la fila ya trae los cuatro: un panel de abajo es un par de
  // decenas de KB, y lo que cuesta es esperarlo al pulsar.
  const precargarLaBandeja = () => EDITORES.forEach((candidato) => candidato.precargar());

  /**
   * **En un teléfono, el espacio elegido se trae a la vista.** La tira se
   * desplaza de lado y, con «Ensayar» puesto, la pestaña marcada se quedaba a
   * medias contra el borde, debajo de la sombra de «hay más al lado». Solo
   * cuando la tira de verdad se desplaza: en ancho se envuelve y cabe, y pedir
   * `scrollIntoView` ahí movería la página para nada.
   */
  const tira = useRef<HTMLDivElement>(null);
  const espacios = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const caja = tira.current as HTMLDivElement;
    if (caja.scrollWidth <= caja.clientWidth) {
      return;
    }
    const marcado = espacios.current?.children[
      ESPACIOS.findIndex((candidato) => candidato.id === espacio)
    ] as HTMLElement;
    marcado.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [espacio]);

  /**
   * Lo que se abre y se cierra, **en un solo sitio** (adr/0150).
   *
   * Eran cuatro: la tira plegada de la tonalidad a la izquierda, la del acorde a
   * la derecha, la franja de «A dónde ir» debajo de la canción y la bandeja del
   * mástil, las salidas, las canciones y las sesiones al pie. Siete mandos en
   * cuatro bordes de la pantalla, y entre la franja y la bandeja, ciento cinco
   * píxeles de alto que no enseñaban nada. En el banco es un raíl a la
   * izquierda; en un teléfono, la lista de «Más». Las mismas cosas en los
   * dos, en el mismo orden: las tres áreas y, debajo de una raya, lo de abajo.
   */
  const raíl = (
    <section
      aria-label="Qué se ve"
      className="border-border bg-surface flex w-20 shrink-0 flex-col gap-1 overflow-y-auto border-r p-1 max-lg:hidden"
    >
      <BotonDelRail
        etiqueta={activeKey === null ? 'Tonalidad' : keyName(activeKey.tonic, activeKey.mode)}
        nombre={
          activeKey === null ? undefined : `Tonalidad, ${keyName(activeKey.tonic, activeKey.mode)}`
        }
        icono={<IconoAfinar />}
        abierto={!plegadaIzquierda}
        atajo={ATAJOS.izquierda}
        onClick={() => accionesDelBanco.plegar('izquierda')}
        clave="izquierda"
      />
      {activeKey !== null && (
        <>
          <BotonDelRail
            etiqueta="A dónde ir"
            icono={<IconoTocar />}
            abierto={!plegadoElCamino}
            onClick={() => accionesDelBanco.plegar('camino')}
            clave="camino"
          />
          <BotonDelRail
            etiqueta="Acorde"
            icono={<IconoMastil />}
            abierto={!plegadaDerecha}
            atajo={ATAJOS.derecha}
            onClick={() => accionesDelBanco.plegar('derecha')}
            clave="derecha"
          />
        </>
      )}
      <span aria-hidden="true" className="bg-border mx-2 my-1 h-px shrink-0" />
      <div
        className={`flex flex-col gap-1 ${cancionEnBlanco && espacio === 'tocando' ? 'invisible' : ''}`}
        onPointerOver={precargarLaBandeja}
        onFocus={precargarLaBandeja}
      >
        {EDITORES.map((candidato) => (
          <BotonDelRail
            key={candidato.id}
            etiqueta={candidato.name}
            icono={<candidato.Icono />}
            abierto={abajo === candidato.id}
            onClick={() => accionesDelBanco.abrirAbajo(candidato.id)}
            clave={candidato.id}
          />
        ))}
      </div>
    </section>
  );

  /**
   * **Ideas no tiene áreas** (adr/0153): lo que se abre desde «Más» se ve en
   * Escribir, y pedirlo desde Ideas es ir allí. Sin esto, «Acorde» o «Canciones»
   * cambiaban un estado que esa pantalla no pinta, y el toque no hacía nada.
   */
  const salirDeIdeas = () => {
    if (espacio === 'ideas') {
      accionesDelBanco.espacio('escribir');
    }
  };

  /**
   * Lo mismo que el raíl, en un teléfono: la lista de «Más».
   *
   * Aquí van además la tonalidad, que en estrecho no tiene columna, y las dos
   * áreas que antes eran pestañas de la fila de arriba —«A dónde ir» y
   * «Acorde»—. En la fila tapaban la pestaña marcada: a 390 «Escribir» salía
   * cortada entre la sombra de «hay más al lado» y la pastilla de la tonalidad.
   * Elegir una cierra el panel: lo elegido se abre debajo, y el panel encima lo
   * taparía.
   */
  const listaDelTelefono = (
    <section aria-label="Qué se ve" className="flex flex-col gap-1.5">
      {activeKey !== null && (
        <>
          <Chip
            onClick={() => {
              cerrarPanel(idMas);
              abrirPanel(idTonalidad);
            }}
            tone="quiet"
            tamano="compacto"
            className="justify-start"
          >
            <IconoAfinar />
            Tonalidad:{' '}
            <span className="text-brass-bright">{keyName(activeKey.tonic, activeKey.mode)}</span>
          </Chip>
          {(
            [
              ['camino', 'A dónde ir', IconoTocar],
              ['acorde', 'Acorde', IconoMastil],
            ] as const
          ).map(([id, nombre, Icono]) => (
            <Chip
              key={id}
              onClick={() => {
                salirDeIdeas();
                accionesDelBanco.verEnElMovil(id);
                cerrarPanel(idMas);
              }}
              pressed={areaMovil === id}
              tone="quiet"
              tamano="compacto"
              className="justify-start"
            >
              <Icono />
              {nombre}
            </Chip>
          ))}
          <span aria-hidden="true" className="bg-border my-1 h-px" />
        </>
      )}
      <div
        className="flex flex-col gap-1.5"
        onPointerOver={precargarLaBandeja}
        onFocus={precargarLaBandeja}
      >
        {EDITORES.map((candidato) => (
          <Chip
            key={candidato.id}
            onClick={() => {
              salirDeIdeas();
              accionesDelBanco.abrirAbajo(candidato.id);
              cerrarPanel(idMas);
            }}
            pressed={abajo === candidato.id}
            tone="quiet"
            tamano="compacto"
            className="justify-start"
          >
            <candidato.Icono />
            {candidato.name}
          </Chip>
        ))}
      </div>
    </section>
  );

  /**
   * Los mandos propios del editor de abajo: sus rótulos, si los tiene.
   *
   * Cerrar iba también aquí, y quedaba en medio de la fila —delante de bajar y
   * subir en Canciones, solo en el Mástil— mientras las áreas de los lados lo
   * llevaban al final. Ahora lo pone el área, el último en todas (`onPlegar`).
   */
  const mandosDelEditor = (cual: Editor) =>
    cual.rotulos === undefined ? undefined : (
      <Suspense fallback={null}>
        <cual.rotulos />
      </Suspense>
    );

  const cerrarElEditor = (cual: Editor) =>
    cerrarYVolver(cual.id, () => accionesDelBanco.abrirAbajo(null));

  /**
   * Si el arreglo es **la única área a la vista**, y entonces no se nombra
   * (adr/0142). Es como se entra en Escribir: con todo plegado menos la
   * canción, su franja decía «Arreglo» debajo de la pestaña «Escribir» —lo
   * mismo dos veces y cuarenta y cuatro píxeles—. Solo en el banco: en un
   * teléfono las áreas ya van sin cabecera.
   */
  const arregloSolo =
    hayBanco &&
    plegadaIzquierda &&
    editor === null &&
    (activeKey === null || (plegadaDerecha && plegadoElCamino));

  return (
    // Las medidas van aquí y no en la fila del banco: el área de abajo es
    // **hermana** de esa fila, no hija, así que allí no heredaba
    // `--banco-alto` y se quedaba con el alto que le sobrara. El mástil, que se
    // ajusta a su caja, salía entonces del tamaño de un sello. Y es la caja que
    // los divisores mueven a mano mientras se arrastran.
    <div
      ref={cajaDelBanco}
      className="flex h-full min-h-0 flex-col"
      style={variablesDelBanco({ izquierda, derecha, alto })}
    >
      {/*
        **La cabecera sale igual del servidor que del cliente, en cualquier
        ancho.** El servidor no sabe cuánto mide la pantalla y pinta el banco;
        cuando esta fila dependía de `hayBanco`, un teléfono recibía la de
        escritorio —con la línea y los mandos envolviéndose en tres renglones— y
        al hidratar se quedaba en uno: la pantalla entera subía de golpe (CLS 0,12
        a 390, 0,05 a 800). Ahora lo de cada ancho lo eligen las clases.

        **Y sin línea** (adr/0150). Decía lo que ya dice la pestaña marcada
        —«Escribe la canción…» al lado de «Escribir»— y se llevaba media fila en
        el banco. Los espacios se explican en el recorrido de la primera visita.
      */}
      <WorkHeader
        title="Componer"
        lineaSoloEnElBanco
        actions={
          <>
            {/*
            **En un teléfono, una sola fila que se desplaza de lado.**

            Eran dos filas que se envolvían —los espacios y las pestañas arriba,
            el metrónomo entero debajo—, y con la línea de la tonalidad y la
            bandeja de abajo el marco se llevaba 365 píxeles de 844. Ahora todo
            lo que se elige va aquí, en el orden en que se usa, y lo que no cabe
            se alcanza arrastrando, con la pista de `hay-mas-al-lado` que dice
            que sigue —que solo se pinta por debajo de 64rem, y sin
            desplazamiento sus tapas pisan las sombras, así que puede ir puesta
            siempre—.

            **Entre `sm` y `lg`, una fila y nada que arrastrar.** Iban dos, con
            un salto forzado entre los espacios y el metrónomo: la cabecera medía
            119 px y el metrónomo quedaba solo debajo de las pestañas, a 700 con
            sitio de sobra al lado. Lo que sobraba eran los iconos de los
            espacios: sin ellos por debajo de `md`, los espacios miden 233 px y
            el título, los espacios, el metrónomo y «Más» caben en una fila desde
            640 (medido a 640, 700, 768 y 1023: 59 px). Si algo más entra —la
            insignia del cupo con la sesión abierta—, la fila se envuelve sola.
          */}
            <div className="flex min-w-0 items-center gap-2 max-lg:w-full lg:ml-auto">
              {/* Lo que recibe el foco se trae entero: a 390, «Tempo» enseñaba
                  13 de sus 82 píxeles y quien va con teclado no sabía qué
                  tenía. Y lo que se trae deja sitio a la sombra del borde
                  (`scroll-px`), que si no lo tapa a medias. */}
              <div
                ref={tira}
                onFocus={traerALaVista}
                className="hay-mas-al-lado flex min-w-0 grow items-center gap-2 max-sm:scroll-px-8 max-sm:overflow-x-auto sm:max-lg:flex-wrap lg:flex-wrap max-lg:[&>*]:shrink-0"
              >
                {/*
                  Los espacios de trabajo antes que el metrónomo: son lo que
                  cambia la pantalla entera. **En un teléfono son también las
                  pestañas del arreglo**: pulsar uno enseña su área.

                  Se precargan al pasar por encima o al llegar con el tabulador,
                  por si se llega antes de que la pantalla haya tenido un momento
                  de reposo (adr/0058).
                */}
                <span
                  ref={espacios}
                  className="flex gap-1"
                  role="group"
                  aria-label="Espacio de trabajo"
                  data-tour="componer-espacios"
                  onPointerOver={() => precargar('lienzo', 'ensayo', 'ideas')}
                  onFocus={() => precargar('lienzo', 'ensayo', 'ideas')}
                >
                  {ESPACIOS.map((candidato) => {
                    // Ideas y Ensayar, con la canción en blanco, esperan a que haya
                    // algo; la que está abierta no se esconde nunca (adr/0191).
                    const sinNada =
                      cancionEnBlanco &&
                      espacio !== candidato.id &&
                      (candidato.id === 'ideas' || candidato.id === 'ensayar');
                    const pestana = (
                      <Chip
                        key={candidato.id}
                        onClick={() => accionesDelBanco.espacio(candidato.id)}
                        pressed={espacio === candidato.id && (hayBanco || areaMovil === 'arreglo')}
                        tone="quiet"
                        tamano="compacto"
                        ariaLabel={candidato.name}
                        atajo={candidato.atajo}
                        className={`max-sm:px-2 ${sinNada ? 'invisible' : ''}`}
                      >
                        {/*
                        **En un teléfono, el nombre y no el icono.** Iban solo los
                        iconos, y lo que asomaba eran tres dibujos que nadie sabía
                        nombrar —el de en medio es el mismo que «Componer» en la
                        barra de abajo—. Son el concepto central de la pantalla
                        (adr/0034).
                      */}
                        <span className="max-md:hidden">
                          <candidato.Icono />
                        </span>
                        {candidato.name}
                      </Chip>
                    );
                    // Ideas lleva su marca para el recorrido, que la señala aparte:
                    // es la que no se encuentra sin que nadie la enseñe (adr/0153).
                    return candidato.id === 'ideas' ? (
                      <span
                        key={candidato.id}
                        className="flex"
                        data-tour="componer-ideas"
                        data-escondido={sinNada || undefined}
                      >
                        {pestana}
                      </span>
                    ) : (
                      pestana
                    );
                  })}
                </span>

                {/* **Una raya entre los espacios y el metrónomo.** Tenían la misma
                pinta y el metrónomo se leía como otro espacio de trabajo más. */}
                <Separador />
                <Metronome />

                {/* Lo que queda de IA, a la vista antes de gastarlo: estaba solo
                dentro del panel que lo gasta, así que para saberlo había que
                abrir el que ibas a usar
                ([adr/0033](../../../docs/adr/0033-el-copiloto-propone-y-no-escribe.md)). */}
                <CupoDeIA className="px-2" />
              </div>

              {/*
                **«Más», fuera de la tira y siempre a la vista**: a 390, dentro
                de la tira, empezaba en x=564 y había que arrastrar para saber
                que existía.

                Lo de dentro depende del ancho. En el banco, **«Áreas como
                venían»**: la salida para quien se ha dejado el reparto
                imposible, que no se usa a diario y era una palabra suelta en la
                fila de arriba. En un teléfono, la lista de lo que se ve —el
                raíl del banco—.

                **Siempre en el árbol**: está ahí desde la primera pintura, así
                que tiene que venir ya del servidor, que no sabe el ancho. Lo de
                dentro sí espera a saberlo: cerrado no se ve, y montarlo después
                no mueve nada.
              */}
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  popoverTarget={idMas}
                  onPointerOver={precargarLaBandeja}
                  onFocus={precargarLaBandeja}
                  className="border-border text-text-muted hover:border-brass-dim hover:text-text min-h-tap inline-flex cursor-pointer items-center rounded-md border px-3 text-sm font-medium"
                >
                  Más
                </button>
                <div
                  id={idMas}
                  popover="auto"
                  // Lleva velo y parece modal: si el tabulador se sale, se
                  // cierra, en vez de seguir por los controles que tapa.
                  onBlur={cerrarAlSalirElFoco}
                  className="superficie-alta text-text backdrop:bg-night/50 m-auto w-[min(20rem,calc(100vw-2rem))] p-3"
                >
                  {hayBanco ? (
                    <Chip
                      onClick={() => {
                        accionesDelBanco.devolverElReparto();
                        cerrarPanel(idMas);
                      }}
                      tone="quiet"
                      tamano="compacto"
                      title="Devolver las áreas a como venían en este espacio"
                      atajo={ATAJOS.devolver}
                      className="w-full justify-start"
                    >
                      {/* **«Áreas como venían»**, y no «Restablecer paneles»:
                          «restablecer» es de manual de instrucciones, y el
                          nombre tiene que decir lo que se pierde al pulsarlo. */}
                      Áreas como venían
                    </Chip>
                  ) : (
                    listaDelTelefono
                  )}
                </div>
                {/* La tonalidad del teléfono: la rueda y los ajustes, en un
                    panel por encima de todo, como el del metrónomo y por lo
                    mismo. Se abre desde «Más». */}
                {activeKey !== null && !hayBanco && (
                  <div
                    id={idTonalidad}
                    popover="auto"
                    onBlur={cerrarAlSalirElFoco}
                    role="region"
                    aria-label="Cambiar la tonalidad"
                    className="superficie-alta text-text backdrop:bg-night/50 m-auto max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto p-3"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <KeyPanel compact />
                      <Settings />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        }
      />

      {/* Se ofrece la última sesión, no se pone. Desaparece sola en cuanto
          eliges tonalidad o tocas algo. */}
      <ResumeLast />
      <LoQueSeQuito />
      <LoDeOtraPestana />
      <NoSeGuarda />
      {/* El reto de ahora: qué hacer, para quien no sabe por dónde empezar (adr/0195). */}
      <RetoDeAhora />

      {/* En estrecho la tonalidad se pliega a una línea: la rueda ocupa media
          pantalla de teléfono y es justo lo que se toca una vez al empezar. En
          el banco vive en su área y esta barra no existe.

          **Y solo mientras falta.** Con tonalidad puesta se cambia desde «Más»
          (más arriba se cuenta), y esta fila de cuarenta y cinco píxeles se
          devuelve a la canción. */}
      {activeKey === null && (
        <div
          className="border-border bg-surface shrink-0 border-b px-3 lg:hidden"
          data-tour="componer-tonalidad"
        >
          <BarraDeTonalidad onAbrirse={setTonalidadAbierta} seDeduce={espacio === 'tocando'}>
            {/*
              Las cuatro de salida, dentro del panel.

              No es por sitio, es que **lo de debajo no se ve**: esta barra flota
              sobre la pantalla y se abre ella sola mientras no hay tonalidad, así
              que en un teléfono el estado vacío de componer —con sus cuatro
              botones y el micro— quedaba entero detrás del panel. Los atajos para
              quien no sabe cuál elegir eran justo lo inalcanzable.
            */}
            <CuatroTonalidades>Empieza por una:</CuatroTonalidades>
          </BarraDeTonalidad>
        </div>
      )}

      {/* Apilado se desplaza y en el banco no: abajo de `lg` las áreas van una
          debajo de otra y en una ventana baja no caben, así que quien se
          desplaza es esta caja. En el banco cada área se apaña con su hueco, que
          es de lo que va un banco de trabajo. */}
      {/* **Y lo tapado se ve tapado.** `inert` quita el foco y la voz, pero no
          cambia nada a la vista: los cuatro atajos de tonalidad y el micro
          seguían a todo color detrás de la rueda, como si se pudieran pulsar.
          Atenuados y desaturados dicen lo que son —lo de después— sin apagarse
          del todo, que es lo que haría pensar que hay un fallo. Va con la
          variante `inert:` y no con un ternario: la clase es la misma con y sin
          velo, y la primera pintura no cambia al hidratar (adr/0083). */}
      {/* El raíl y el banco, uno al lado del otro: el raíl ocupa el alto
          entero, también el del área de abajo, que también se abre desde él. */}
      {espacio === 'ideas' ? (
        /* **Ideas es una columna de lectura, sin raíl ni áreas** (adr/0153): lo
           que se pide y lo que vuelve es lo principal, y repartirlo con el lienzo
           lo dejaba en una franja del 28 % debajo de todo. Se desplaza entera; lo
           ganado al usar una idea sale encima, como en los otros espacios. */
        <>
          <div
            className="flex min-h-0 grow flex-col overflow-y-auto inert:opacity-50 inert:saturate-50"
            inert={tapadoPorLaRueda}
          >
            <Suspense fallback={<Abriendo que="las ideas" />}>
              <Ideas origenes={ORIGENES_DE_LA_CANCION} />
            </Suspense>
          </div>
          <div className="relative shrink-0">
            <GananciaAlComponer gain={composeGain} onDismiss={dismissComposeGain} />
          </div>
        </>
      ) : (
        <div className="flex min-h-0 grow">
          {hayBanco && raíl}
          <div className="flex min-h-0 min-w-0 grow flex-col">
            <div
              className="flex min-h-0 grow flex-col overflow-y-auto inert:opacity-50 inert:saturate-50 lg:flex-row lg:overflow-hidden"
              inert={tapadoPorLaRueda}
            >
              {/* **Plegada no deja tira**: se vuelve a abrir desde el raíl, que es
            el único sitio donde viven las áreas cerradas (adr/0150). */}
              {!plegadaIzquierda && (
                <Area
                  titulo="Tonalidad"
                  icono={<IconoAfinar />}
                  onPlegar={cerrarYVolver('izquierda', () => accionesDelBanco.plegar('izquierda'))}
                  atajo={ATAJOS.izquierda}
                  medida={medidaDe('izquierda', izquierda, 'ancho')}
                  className="border-border hidden lg:flex lg:w-[var(--banco-izquierda)] lg:shrink-0 lg:border-r"
                >
                  <div className="flex flex-col items-center gap-2 p-3 [&>*]:shrink-0">
                    <KeyPanel compact />
                    <p className="text-text-muted text-center">
                      {activeKey === null
                        ? 'Pulsa una tonalidad para empezar'
                        : keyName(activeKey.tonic, activeKey.mode)}
                    </p>
                    <Settings />
                  </div>
                </Area>
              )}

              {/* El divisor solo existe si hay algo que repartir: plegada, el área es
            una tira fija y arrastrarla no significaría nada. */}
              {!plegadaIzquierda && (
                <Divisor
                  orientacion="vertical"
                  valor={izquierda}
                  min={TOPES_DEL_BANCO.izquierda.min}
                  max={TOPES_DEL_BANCO.izquierda.max}
                  etiqueta="Ancho de la tonalidad"
                  onCambio={(rem) => accionesDelBanco.mover('izquierda', rem)}
                  onArrastrar={(rem) => arrastrar('izquierda', rem)}
                  onDevolver={() => accionesDelBanco.devolver('izquierda')}
                  className="hidden lg:block"
                />
              )}

              {/* El centro: lo único que crece cuando crece la pantalla.

            `min-w-0` no es decoración. Un hijo de `flex` tiene `min-width: auto`,
            que es el ancho de su contenido, y aquí dentro hay una barra larga
            —«Escuchar la canción», las vistas, «Traer lo grabado», las figuras,
            «Deshacer»—. Sin esto, el centro se planta en lo que mide esa barra y
            **empuja la columna del acorde fuera de la pantalla**: el área se
            queda en ciento sesenta píxeles y su texto sale cortado por el borde
            derecho. Se vio en una captura, no midiendo: la medida solo lo enseña
            cuando la barra está en su versión larga. */}
              {/*
          Esta caja lleva **dos** áreas dentro —el arreglo y «a dónde ir»—, y
          apilada se enseña de una en una con pestañas.

          Miraba solo la del arreglo, así que al elegir «A dónde ir» se escondía
          la caja entera y con ella el área que se acababa de pedir: en un
          teléfono, la pestaña dejaba **una pantalla en negro**. Medido: la
          región existía, con su lista dentro, en una caja de 0×0.
        */}
              {/* `max-lg:` y no `hidden` a secas: así el banco no tiene que esperar a
            JavaScript para saber que esto no se esconde, y el teléfono tampoco
            para saber que sí. */}
              <div
                className={`flex min-h-0 min-w-0 grow flex-col ${
                  areaMovil === 'acorde' ? 'max-lg:hidden' : ''
                }`}
              >
                <Area
                  titulo={
                    espacio === 'tocando' ? 'Tocando' : espacio === 'ensayar' ? 'Ensayo' : 'Arreglo'
                  }
                  icono={
                    espacio === 'tocando' ? (
                      <IconoMicro />
                    ) : espacio === 'ensayar' ? (
                      <IconoTocar />
                    ) : (
                      <IconoComponer />
                    )
                  }
                  // **Se desplaza solo mientras el mástil está abierto.** Fuera de
                  // eso no se desplaza y por eso necesita suelo: lo que no le quepa
                  // al lienzo se recorta y deja su barra sin alcanzar.
                  //
                  // Con el mástil delante, lo que no le quepa al arreglo se alcanza
                  // desplazándolo, que es la diferencia entre ceder y cortar. **Pero
                  // ya no cede por debajo de su suelo**: cedía hasta ocho rem y, con
                  // las cinco áreas abiertas, la canción se quedaba en 128 px de 900
                  // —un 14 %— debajo de un cajón de «a dónde ir» de 384. El que cede
                  // ahora es ese cajón, que se desplaza por dentro y no esconde nada.
                  scroll={cediendoAlMastil}
                  sinCabecera={!hayBanco}
                  sola={arregloSolo}
                  cabeceraSoloEnElBanco
                  // Suelo, porque es lo único que no se desplaza por dentro: lo que
                  // no le quepa al lienzo se recorta y deja su barra sin alcanzar.
                  // Diez rem en el banco —es lo que deja sitio al área de abajo para
                  // que el mástil se lea—, y **veintiséis apiladas**: ahí el alto no
                  // lo reparte nadie, cada área toma el suyo, y sin suelo el arreglo
                  // se quedaba en una rendija con la partitura cortada mientras el
                  // acorde de debajo se llevaba media pantalla.
                  // Suelo también apilado: con pestañas solo se ve un área, así que
                  // puede pedir alto, y quien se desplaza es la columna. Sin él, el
                  // lienzo se quedaba en ochenta píxeles con su barra fuera.
                  // **El suelo de escritorio era mentira y lo dice la medida.** Decía
                  // diez rem, y con ese alto al arreglo no le caben sus propios
                  // mandos: la fila de «Qué poner ahora» y un botón se quedaban
                  // cortados. Barriendo alturas contra la sonda de medidas, lo que
                  // necesita para no cortarse nada son 220 px por debajo de 1280 —la
                  // barra se parte en más filas cuanto más estrecho— y 170 por
                  // encima. Van catorce y once rem, que es lo medido redondeado hacia
                  // arriba, **también con el mástil abierto**: el tope del mástil
                  // (`FretboardPanel`) descuenta este suelo, así que no compiten.
                  //
                  // **Salvo en una ventana baja**, por debajo de 700 px de alto: ahí
                  // no caben los dos —a 1024×600 con todo abierto quedan 421 px— y el
                  // mástil, si cede él, se queda en 104 px con letras de 5,8, que no se
                  // leen. Cede el arreglo hasta seis rem —lo justo para que «A dónde
                  // ir» conserve su cabecera de 44, que si no queda fuera de alcance—:
                  // de todos modos solo enseñaba su barra, y su canción se alcanza
                  // desplazando. 96 + 44 + 277 del mástil son los 417 de los 421.
                  className={`min-h-[26rem] grow lg:min-h-56 xl:min-h-44 lg:[@media(max-height:699px)]:min-h-24 ${
                    areaMovil === 'arreglo' ? '' : 'max-lg:hidden'
                  }`}
                >
                  {/* **Tocando no la pide**: se saca de lo que toques
                      (adr/0190). Los demás espacios escriben sobre ella, y sin
                      tonalidad siguen ofreciendo por dónde empezar. */}
                  {activeKey === null && espacio !== 'tocando' ? (
                    // `my-auto` en el hijo y no `justify-center` aquí, que es la regla
                    // de la casa: centrar en la caja que se desplaza saca lo que no
                    // cabe por los dos lados y deja la mitad de arriba fuera de
                    // alcance.
                    //
                    // **Y solo en el banco.** En un teléfono, centrado, el bloque
                    // bajaba mientras llegaba el HTML: cada trozo que entraba lo hacía
                    // crecer y el margen automático lo recolocaba, y la pantalla daba
                    // un salto antes de hidratar. Arriba no salta, y en un teléfono
                    // arriba es donde se mira.
                    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
                      <div className="lg:my-auto" data-tour="componer-empezar">
                        <EmpezarPorTonalidad />
                      </div>
                    </div>
                  ) : (
                    /* Cediendo, el área se desplaza y **lo de dentro necesita un alto
                que defender**: el lienzo es una columna con `min-h-0`, así que
                sin esto se encogía a cero y el panel de «Qué poner ahora» salía
                entero fuera de la pantalla. Con el suelo puesto aquí, lo que no
                cabe se alcanza desplazando el área.
                Sin ceder no estorba: `contents` lo saca de la maqueta. */
                    <div
                      className={
                        cediendoAlMastil
                          ? 'flex min-h-[22rem] w-full min-w-0 flex-col lg:min-h-[20rem]'
                          : 'contents'
                      }
                    >
                      {espacio === 'tocando' ? (
                        // La toma va en el paquete de entrada: es por donde se entra
                        // (adr/0190). Los otros dos llegan después (adr/0058).
                        <TocarParaEscribir
                          onEscrito={() => accionesDelBanco.espacio('escribir')}
                          onCambiarTonalidad={cambiarLaTonalidad}
                          onIdeas={() => accionesDelBanco.espacio('ideas')}
                          probarElSonido={<ProbarElSonido />}
                        />
                      ) : (
                        <Suspense
                          fallback={
                            <Abriendo que={espacio === 'ensayar' ? 'el ensayo' : 'el lienzo'} />
                          }
                        >
                          {espacio === 'ensayar' ? <Ensayo /> : <ArrangeCanvas />}
                        </Suspense>
                      )}
                    </div>
                  )}
                </Area>

                {/* A dónde ir, debajo del arreglo y a lo ancho del centro: es lo que se
              mira **mientras** se escribe, no una consulta aparte. De alto fijo y
              con su propio desplazamiento, para que la lista no le robe sitio a
              la canción por venir larga. */}
                {activeKey !== null && (hayBanco ? !plegadoElCamino : areaMovil === 'camino') && (
                  <Area
                    titulo="A dónde ir"
                    icono={<IconoTocar />}
                    onPlegar={
                      hayBanco
                        ? cerrarYVolver('camino', () => accionesDelBanco.plegar('camino'))
                        : undefined
                    }
                    pliegue="horizontal"
                    sinCabecera={!hayBanco}
                    cabeceraSoloEnElBanco
                    /*
                Pide trece rem, pero **cede**: al abrir el área de abajo el alto
                no da para todos, y lo que no puede encogerse es el arreglo. Esta
                lista se desplaza por dentro, así que perder altura aquí no
                esconde nada; plantarse dejaba el lienzo en setenta píxeles y su
                barra fuera de alcance.

                **Pero hasta un suelo, y el suelo no era suelo.** Estaba en 64 px,
                menos de lo que mide su propia cabecera —el buscador y la fila de
                «Desde G» con sus leyendas ocupan 73—, así que a la lista le
                quedaba lo que sobrase: medido, 59 px en una ventana de 900 de
                alto, 36 en una de 800 y **16 en una de 700**, cuando una sola
                tarjeta mide 72. Se abría un cajón donde no cabía ni una fila, y
                la primera salía partida por el borde. Este cajón existe para ver
                a qué acordes puedes cambiar; si no se ve ninguno, no existe.

                El suelo va por tramos de altura de ventana, y cada tramo es un
                acorde más a la vista. Medido con tres acordes escritos:

                  604  → 16rem, dos acordes
                  700  → 14rem, dos
                  800  → 18rem, tres
                  900  → 24rem, cuatro
                  1080 → 30rem, seis

                El tramo de menos de 660 pide además **1100 de ancho**, y no es
                capricho: por debajo de eso la barra del lienzo se parte en más
                filas y el lienzo necesita 274 px para no recortar lo suyo —lo
                dice la sonda—, que es justo lo que quedaría. Ahí el cajón cede
                entero, como antes.

                Los tramos son **excluyentes** —`min-height` y `max-height` a la
                vez— y no escalones abiertos: dos reglas de `min-height` que casan
                a la vez tienen la misma especificidad y gana la que Tailwind
                escriba después, que no es la que quieres. Con escalones abiertos,
                una ventana de 1080 se quedaba en el valor de 900.

                Por debajo de 660 no hay suelo y vuelve a ceder: ahí plantarse es
                lo que deja la barra del lienzo fuera de alcance, comprobado con
                la sonda —cuatro elementos inalcanzables—, y entre quedarse sin
                partitura o sin lista, manda la canción.

                Y apilada ocupa lo que le dejen: es la única área a la vista, así
                que quedarse en trece rem dejaba media pantalla en negro debajo de
                una sola propuesta.

                **Y con el área de abajo abierta, sin suelo.** Los tramos se
                midieron con ella cerrada; abierta, el suelo de este cajón ganaba
                al del arreglo —ambos son `min-height` y el flex no sabe cuál
                importa— y la canción se quedaba en 128 px a 1440×900 y en 156 a
                1024×600. Lo que el cajón pierde se alcanza desplazándolo; lo que
                el arreglo perdía era la canción.
              */
                    className={
                      abajo !== null
                        ? 'border-border min-h-11 shrink basis-52 border-t max-lg:grow'
                        : 'border-border shrink basis-52 border-t max-lg:grow [@media(max-height:659px)_and_(min-width:1100px)]:min-h-64 [@media(min-height:1040px)]:min-h-[30rem] [@media(min-height:660px)_and_(max-height:779px)]:min-h-56 [@media(min-height:780px)_and_(max-height:899px)]:min-h-72 [@media(min-height:900px)_and_(max-height:1039px)]:min-h-96'
                    }
                  >
                    {/* Lo que cabe en un bloque entra en la canción, al final de la
                  última parte, que es donde encaja una propuesta
                  ([adr/0032](../../../docs/adr/0032-la-progresion-y-el-montaje-son-lo-mismo.md)).
                  Sin partes todavía se crea una: poner el primer acorde es lo
                  que crea la primera parte en todo el resto de la pantalla. */}
                    {/* Sin su buscador escribiendo: el lienzo trae el suyo, «Escribe un
                  acorde», y dos campos para lo mismo a la vista no ayudan a
                  ninguno (adr/0118). */}
                    <NextChords onPoner={ponerEnLaCancion} buscador={espacio !== 'escribir'} />
                  </Area>
                )}
              </div>

              {!plegadaDerecha && activeKey !== null && (
                <Divisor
                  orientacion="vertical"
                  valor={derecha}
                  min={TOPES_DEL_BANCO.derecha.min}
                  max={TOPES_DEL_BANCO.derecha.max}
                  sentido={-1}
                  etiqueta="Ancho del acorde"
                  onCambio={(rem) => accionesDelBanco.mover('derecha', rem)}
                  onArrastrar={(rem) => arrastrar('derecha', rem)}
                  onDevolver={() => accionesDelBanco.devolver('derecha')}
                  className="hidden lg:block"
                />
              )}

              {activeKey !== null && (hayBanco ? !plegadaDerecha : areaMovil === 'acorde') && (
                <Area
                  titulo="Acorde"
                  icono={<IconoMastil />}
                  onPlegar={
                    hayBanco
                      ? cerrarYVolver('derecha', () => accionesDelBanco.plegar('derecha'))
                      : undefined
                  }
                  atajo={hayBanco ? ATAJOS.derecha : undefined}
                  medida={hayBanco ? medidaDe('derecha', derecha, 'ancho') : undefined}
                  sinCabecera={!hayBanco}
                  cabeceraSoloEnElBanco
                  // Apilada tiene tope: es una consulta, no el trabajo, y sin él se
                  // llevaba más alto que la propia canción.
                  className="border-border border-t max-lg:grow lg:w-[var(--banco-derecha)] lg:shrink-0 lg:border-t-0 lg:border-l"
                >
                  {/* Arriba lo que has elegido tú, abajo lo que estás tocando. Cada
                cosa tiene su sitio fijo, así que al soltar las cuerdas nada se
                mueve: solo cambia el rótulo de «Suena» a «Último». */}
                  {/* Con la canción en blanco y nada probado, el acorde no tiene qué
                enseñar: su «Elige el primer acorde» era el segundo de tres vacíos
                en la misma pantalla. Manda el del lienzo, que es donde se escribe;
                debajo se queda el micro, que es una oferta y no un vacío. */}
                  {(hayCancion || hayAcordeProbado) && (
                    <>
                      <CurrentChord />
                      <Voicings />
                    </>
                  )}
                  {/* Y lo que se oye también entra en la canción, no en el camino:
                tocar un acorde y quedárselo es componer. */}
                  <HeardChord onPoner={ponerEnLaCancion} />
                </Area>
              )}
            </div>

            {/* Sin divisor para el mástil: su alto sale de su proporción, y un mando
        que no mueve nada es peor que no tenerlo. */}
            {editor !== null && editor.aSuProporcion !== true && (
              <Divisor
                orientacion="horizontal"
                valor={alto}
                min={TOPES_DEL_BANCO.alto.min}
                max={TOPES_DEL_BANCO.alto.max}
                sentido={-1}
                etiqueta={`Alto de ${editor.name}`}
                onCambio={(rem) => accionesDelBanco.mover('alto', rem)}
                onArrastrar={(rem) => arrastrar('alto', rem)}
                onDevolver={() => accionesDelBanco.devolver('alto')}
                className="hidden lg:block"
              />
            )}

            {/*
        El aviso de lo ganado, anclado **encima del editor y de la barra**, no
        solo de la barra.

        Estaba dentro de la barra de herramientas y salía hacia arriba desde
        ella, que es lo correcto con el área de abajo cerrada. Con un editor
        abierto, «encima de la barra» **es dentro del editor**: al guardar una
        canción el aviso caía justo sobre su fila y tapaba «Renombrar» y
        «Borrar» durante los cuatro segundos en que se está mirando eso.

        Envolviendo los dos, sale por encima del que esté arriba sin que nadie
        tenga que adivinar cuánto miden. Sigue sin empujar nada: flota.
      */}
            <div
              className="relative flex min-h-0 shrink-0 flex-col inert:opacity-50 inert:saturate-50"
              inert={tapadoPorLaRueda}
            >
              <GananciaAlComponer gain={composeGain} onDismiss={dismissComposeGain} />

              {/*
          **En un teléfono el mástil es una hoja, no una franja.** Abajo, en su
          área, le tocaba el ancho de la pantalla y su proporción lo dejaba en
          102 px de alto a 390: dianas de 9 px y letras de 6, que es un dibujo
          que no se lee. Como hoja flota encima de todo —el mismo `popover` que
          ya usa «Más», por lo mismo: se abre desde la fila que se desplaza
          (adr/0065)— y dentro el dibujo va a tamaño de lectura y se arrastra de
          lado. Lo demás de la bandeja sigue abajo: es texto, y el texto se lee
          en una franja.
        */}
              {editor !== null && editor.aSuProporcion === true && !hayBanco ? (
                <HojaDelMastil onCerrar={() => accionesDelBanco.abrirAbajo(null)}>
                  <Area
                    titulo={editor.name}
                    icono={<editor.Icono />}
                    scroll={false}
                    className="min-h-0"
                    mandos={mandosDelEditor(editor)}
                    onPlegar={cerrarElEditor(editor)}
                  >
                    <div className="flex min-h-0 grow flex-col px-3 pb-2">
                      <Suspense fallback={<Abriendo que={editor.name.toLowerCase()} />}>
                        <FretboardPanel hoja />
                      </Suspense>
                    </div>
                  </Area>
                </HojaDelMastil>
              ) : null}
              {editor !== null && (editor.aSuProporcion !== true || hayBanco) && (
                <Area
                  titulo={editor.name}
                  icono={<editor.Icono />}
                  scroll={editor.entero !== true}
                  // El mástil no: su alto sale de su proporción, y un mando que no
                  // mueve nada es peor que no tenerlo, igual que su divisor.
                  medida={
                    hayBanco && editor.aSuProporcion !== true
                      ? medidaDe('alto', alto, 'alto')
                      : undefined
                  }
                  // El tope en `vh` manda sobre el alto guardado: en una pantalla baja,
                  // dieciséis rem guardados en un monitor grande dejan el arreglo sin
                  // sitio, y el reparto se guarda en rem a propósito.
                  // **También cede**, y por eso no es `shrink-0`: con el alto guardado
                  // en un monitor grande, abrirla en un portátil dejaba al arreglo por
                  // debajo de su suelo y lo de dentro sin alcanzar. Lo que hay aquí
                  // sabe encogerse —el mástil se ajusta a su caja, lo demás se
                  // desplaza—, así que ceder no esconde nada.
                  // **Conserva su alto, y el que cede es el centro.** Cediendo ella, el
                  // mástil se quedaba en un dibujo de cien píxeles con media franja
                  // vacía a los lados: se ajusta a su caja, así que una caja aplastada
                  // da un mástil ilegible. Es lo que este proyecto ya había decidido
                  // —«perder la mitad de la pantalla mientras está abierto es un precio
                  // que se paga solo mientras se mira»—, y el tope en `vh` impide que en
                  // una pantalla baja se lo lleve todo.
                  // Con proporción propia **no se le da alto: se le deja pedirlo**, y
                  // el tope es lo único que se le pone. Veintidós rem es lo que hay
                  // que dejar libre —las dos barras de arriba, la de abajo y el suelo
                  // del arreglo—, así que el mástil puede crecer hasta llenar su
                  // ancho sin empujar a la canción por debajo de su suelo ni sacar
                  // una barra de desplazamiento.
                  className={
                    editor.aSuProporcion === true
                      ? 'border-border flex min-h-0 shrink flex-col border-t max-lg:max-h-[60vh]'
                      : 'border-border max-h-[60vh] shrink-0 border-t lg:h-[var(--banco-alto)] lg:max-h-[42vh]'
                  }
                  mandos={mandosDelEditor(editor)}
                  onPlegar={cerrarElEditor(editor)}
                >
                  {/* El relleno del área, y **parte del reparto**: como bloque suelto se
              quedaba con su alto natural dentro de una caja más baja, y lo que
              llevaba dentro —el mástil— se salía por abajo sin manera de
              alcanzarlo. */}
                  <div
                    className={`flex min-h-0 grow flex-col ${
                      editor.aSuProporcion === true ? 'px-3 pb-2' : 'p-3'
                    }`}
                  >
                    <Suspense fallback={<Abriendo que={editor.name.toLowerCase()} />}>
                      <editor.render />
                    </Suspense>
                  </div>
                </Area>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
