/**
 * La lección de una unidad, pedida sola.
 *
 * `lessonNotes` tiene a mano las setenta lecciones, y es lo que necesitan el
 * repaso, la práctica y el simulacro, que mezclan preguntas de todo el temario.
 * La unidad solo necesita la suya: con el índice entero, abrir «Los grados» —o
 * llegar a una unidad cerrada— descargaba todos los generadores, 74 kB
 * comprimidos (adr/0199). Aquí cada lección dice en qué fichero vive, y lo único
 * que viaja es el `import()` de ese fichero.
 *
 * **La tabla tiene que nombrarlas todas**: es un `Record` sobre `LessonId`, así
 * que una lección nueva que no esté aquí no compila; y su test comprueba que cada
 * una escribe lo mismo que `lessonNotes`, así que una que apunte al fichero
 * equivocado se ve. El reparto de las opciones es el mismo (`leccionRepartida`).
 */

import { leccionRepartida } from '../baraja';
import type { ConstruirLeccion, LessonId } from '../lessons';

/**
 * El `import()` de cada lección, escrito con su ruta literal: el empaquetador
 * solo parte en trozos lo que ve escrito así, no una ruta montada en una cadena.
 */
const PEDIR: Readonly<Record<LessonId, () => Promise<ConstruirLeccion>>> = {
  degrees: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.degrees),
  qualities: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.qualities),
  circle: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.circle),
  borrowed: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.borrowed),
  scales: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.scales),
  functions: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.functions),
  sevenths: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.sevenths),
  substitutions: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.substitutions),
  modes: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.modes),
  cadences: () => import('./primeras').then((m) => m.LECCIONES_PRIMERAS.cadences),
  notas: () => import('./lenguaje').then((m) => m.LECCIONES_DE_LENGUAJE.notas),
  claves: () => import('./lenguaje').then((m) => m.LECCIONES_DE_LENGUAJE.claves),
  ritmo: () => import('./lenguaje').then((m) => m.LECCIONES_DE_LENGUAJE.ritmo),
  escalaMayor: () => import('./lenguaje').then((m) => m.LECCIONES_DE_LENGUAJE.escalaMayor),
  intervalos: () => import('./lenguaje').then((m) => m.LECCIONES_DE_LENGUAJE.intervalos),
  escalasMenores: () => import('./lenguaje').then((m) => m.LECCIONES_DE_LENGUAJE.escalasMenores),
  inversiones: () => import('./armonia').then((m) => m.LECCIONES_DE_ARMONIA.inversiones),
  enlaces: () => import('./armonia').then((m) => m.LECCIONES_DE_ARMONIA.enlaces),
  septimaDominante: () => import('./armonia').then((m) => m.LECCIONES_DE_ARMONIA.septimaDominante),
  secundarias: () => import('./armonia').then((m) => m.LECCIONES_DE_ARMONIA.secundarias),
  modulacion: () => import('./armonia').then((m) => m.LECCIONES_DE_ARMONIA.modulacion),
  cromaticos: () => import('./armonia').then((m) => m.LECCIONES_DE_ARMONIA.cromaticos),
  cifrado: () => import('./lenguaje-moderno').then((m) => m.LECCIONES_DE_LENGUAJE_MODERNO.cifrado),
  sincopa: () => import('./lenguaje-moderno').then((m) => m.LECCIONES_DE_LENGUAJE_MODERNO.sincopa),
  compuesto: () =>
    import('./lenguaje-moderno').then((m) => m.LECCIONES_DE_LENGUAJE_MODERNO.compuesto),
  transporte: () =>
    import('./lenguaje-moderno').then((m) => m.LECCIONES_DE_LENGUAJE_MODERNO.transporte),
  cromatica: () =>
    import('./lenguaje-moderno').then((m) => m.LECCIONES_DE_LENGUAJE_MODERNO.cromatica),
  compuestos: () =>
    import('./lenguaje-moderno').then((m) => m.LECCIONES_DE_LENGUAJE_MODERNO.compuestos),
  notasExtranas: () => import('./armonia-2').then((m) => m.LECCIONES_DE_ARMONIA_2.notasExtranas),
  menorYAndaluza: () => import('./armonia-2').then((m) => m.LECCIONES_DE_ARMONIA_2.menorYAndaluza),
  cuatriadasDiatonicas: () =>
    import('./armonia-2').then((m) => m.LECCIONES_DE_ARMONIA_2.cuatriadasDiatonicas),
  quintas: () => import('./armonia-2').then((m) => m.LECCIONES_DE_ARMONIA_2.quintas),
  pedal: () => import('./armonia-2').then((m) => m.LECCIONES_DE_ARMONIA_2.pedal),
  tensiones: () => import('./armonia-2').then((m) => m.LECCIONES_DE_ARMONIA_2.tensiones),
  esquemasPop: () => import('./composicion').then((m) => m.LECCIONES_DE_COMPOSICION.esquemasPop),
  plagalRock: () => import('./composicion').then((m) => m.LECCIONES_DE_COMPOSICION.plagalRock),
  motivoYFrase: () => import('./composicion').then((m) => m.LECCIONES_DE_COMPOSICION.motivoYFrase),
  periodoYForma: () =>
    import('./composicion').then((m) => m.LECCIONES_DE_COMPOSICION.periodoYForma),
  armonizar: () => import('./composicion').then((m) => m.LECCIONES_DE_COMPOSICION.armonizar),
  rearmonizar: () => import('./composicion').then((m) => m.LECCIONES_DE_COMPOSICION.rearmonizar),
  acordeEscala: () => import('./armonia-3').then((m) => m.LECCIONES_DE_ARMONIA_3.acordeEscala),
  disminuidos: () => import('./armonia-3').then((m) => m.LECCIONES_DE_ARMONIA_3.disminuidos),
  modulacionCromatica: () =>
    import('./armonia-3').then((m) => m.LECCIONES_DE_ARMONIA_3.modulacionCromatica),
  jazz: () => import('./armonia-3').then((m) => m.LECCIONES_DE_ARMONIA_3.jazz),
  expresion: () =>
    import('./forma-y-guitarra').then((m) => m.LECCIONES_DE_FORMA_Y_GUITARRA.expresion),
  formasClasicas: () =>
    import('./forma-y-guitarra').then((m) => m.LECCIONES_DE_FORMA_Y_GUITARRA.formasClasicas),
  analisis: () =>
    import('./forma-y-guitarra').then((m) => m.LECCIONES_DE_FORMA_Y_GUITARRA.analisis),
  caged: () => import('./forma-y-guitarra').then((m) => m.LECCIONES_DE_FORMA_Y_GUITARRA.caged),
  intervalosAlterados: () =>
    import('./intervalos-alterados').then((m) => m.intervalosAlteradosLesson),
  sieteClaves: () => import('./las-siete-claves').then((m) => m.lasSieteClavesLesson),
  amalgama: () => import('./amalgama-y-cambios-de-compas').then((m) => m.amalgamaLesson),
  gruposArtificiales: () => import('./grupos-artificiales').then((m) => m.gruposArtificialesLesson),
  enarmonias: () => import('./enarmonias').then((m) => m.enarmoniasLesson),
  ornamentos: () => import('./ornamentos').then((m) => m.ornamentosLesson),
  clavesYTransporte: () => import('./claves-y-transporte').then((m) => m.clavesYTransporteLesson),
  texturas: () => import('./texturas').then((m) => m.texturas),
  variacionYRondo: () =>
    import('./formas-de-variacion-y-rondo').then((m) => m.formasDeVariacionYRondo),
  formaSonata: () => import('./forma-sonata').then((m) => m.formaSonata),
  analisisCoral: () => import('./analisis-armonico-coral').then((m) => m.analisisArmonicoCoral),
  estilos: () => import('./estilos').then((m) => m.estilos),
};

/** Lo ya llegado, para no volver a pedirlo ni hacer esperar dos veces. */
const LLEGADAS = new Map<LessonId, ConstruirLeccion>();

/**
 * La lección, si ya llegó: así quien la tiene no pasa por «Abriendo…» al
 * cambiar de tonalidad o al volver a la unidad.
 */
export function leccionYaPedida(id: LessonId): ConstruirLeccion | undefined {
  return LLEGADAS.get(id);
}

/**
 * Pide el fichero de una lección y devuelve cómo se escribe, con las opciones
 * repartidas como las reparte `lessonNotes`. Si el `import()` falla —sin red a
 * mitad—, no se guarda nada y la próxima vez se vuelve a pedir.
 */
export async function pedirLaLeccion(id: LessonId): Promise<ConstruirLeccion> {
  const ya = LLEGADAS.get(id);
  if (ya !== undefined) {
    return ya;
  }
  const construir = await PEDIR[id]();
  const repartida: ConstruirLeccion = (tonic, mode) => leccionRepartida(construir(tonic, mode));
  LLEGADAS.set(id, repartida);
  return repartida;
}
