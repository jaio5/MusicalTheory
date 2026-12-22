/**
 * La lección de tres partes: los tipos, el generador y cómo se hace una lección.
 *
 * El índice nombra cada export, como el de `salidas/`: `@core/music` hace
 * `export *` de aquí, y así se ve de un vistazo qué sale y qué se queda dentro.
 */

export {
  MOMENTOS,
  NOMBRE_DEL_MOMENTO,
  type Cantar,
  type CantarMelodia,
  type DictadoMelodico,
  type LecturaRapida,
  type LeerRitmo,
  type DictadoRitmico,
  type Ejercicio,
  type Elegir,
  type Emparejar,
  type EscucharYElegir,
  type Leccion,
  type LeerPentagrama,
  type LoQuePide,
  type MarcarMastil,
  type Momento,
  type Ordenar,
  type Origen,
  type Paso,
  type PasoDeEjercicio,
  type Tarjeta,
  type TipoDeEjercicio,
  type Tocar,
  type VerdaderoOFalso,
} from './tipos';
export {
  companeras,
  intercalar,
  leccionesDeLaUnidad,
  retoDeLaUnidad,
  type EscribirLeccion,
} from './generar';
export { fichasBarajadas, NOTAS_POR_TRAMO, TOLERANCIA_AL_CANTAR } from './derivar';
export {
  cantarLaMelodia,
  dictadoEscrito,
  golpesEsperados,
  juzgarLosPulsos,
  leerDeprisa,
  leerElRitmo,
  leerEnLaClave,
  marcaDeLaLectura,
  melodiaEscrita,
  msPorPulso,
  negrasPorPulso,
  practicosDeLaUnidad,
  pulsosBien,
  toleranciaDelPulso,
  type GolpeJuzgado,
  type JuicioDelGolpe,
  type PulsosJuzgados,
} from './practicos';
export {
  avanceDeLaLeccion,
  comprobar,
  empezarLeccion,
  leccionCompleta,
  leccionTerminada,
  loQuePide,
  otraCara,
  pasoActual,
  saltarLosQuePiden,
  seguir,
  type ComoSeHace,
  type ConPasos,
  type EnLaLeccion,
  type Respuesta,
} from './en-la-leccion';
