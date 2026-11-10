/**
 * Punto de entrada del modo clase: el profesor, sus clases y sus alumnos.
 *
 * Igual que `core/music` y `core/billing`, las capas de arriba importan de aquí y
 * no de los ficheros sueltos. **Cada export va nombrado**, como el índice de
 * `salidas`: así se ve de un vistazo qué ofrece el modo clase, y un export nuevo
 * es una decisión y no un accidente. El diseño, en adr/0170 y adr/0171.
 */

export {
  ALFABETO_DEL_CODIGO,
  LARGO_DEL_CODIGO,
  esCodigoNormalizado,
  formatearAlEscribir,
  formatearCodigo,
  generarCodigo,
  normalizarCodigo,
} from './codigo';
export { CIFRAS_DEL_PIN, esPin, generarPin, limpiarPin } from './pin';
export {
  aliasDePlazas,
  aliasParaElegir,
  claveDelAlias,
  leerAliasDeLineas,
  limpiarAlias,
  porAlias,
  type AliasLeidos,
} from './alias';
export {
  PERIODOS,
  anyoEscolarDe,
  caeEn,
  domingoDePascua,
  periodoDeHoy,
  rangoDelPeriodo,
  sonTrimestresValidos,
  trimestreDe,
  trimestresDeSerie,
  type Periodo,
  type Trimestre,
  type Trimestres,
} from './trimestres';
export { fecharHitos, hitosNuevos, leccionesHechas, type Hito, type HitoFechado } from './hitos';
export {
  GRUPOS_DE_PROGRESO,
  grupoDeLaUnidad,
  loQueMasVuelve,
  nombreDelGrupo,
  progresoDeLaClase,
  progresoDelAlumno,
  unidadesEnRepaso,
  type GrupoDeProgreso,
  type LoQueVuelve,
  type ProgresoDelAlumnoEnElGrupo,
  type ProgresoDelGrupo,
} from './progreso';
export {
  abiertasPorTarea,
  esParaElAlumno,
  esVisible,
  estaAbierta,
  estadoDeLaTarea,
  leerNotasDeSimulacro,
  leerUnidadesDeTarea,
  notasDelSimulacro,
  resumenDeLaTarea,
  sonFechasDeTareaValidas,
  type EstadoDeTarea,
  type ResumenDeLaTarea,
} from './tareas';
export { aCsv, celdaSegura, csvDeLaClase, nombreDelCsv, type ParaElCsv } from './csv';
export {
  CREAR_POR_MINUTO,
  DIAS_DE_SESION_DEL_ALUMNO,
  DIAS_HASTA_BORRAR_LA_ARCHIVADA,
  MAX_ALIAS,
  MAX_ALUMNOS_POR_CLASE,
  MAX_CLASES_POR_PROFESOR,
  MAX_NOMBRE_DE_CLASE,
  MAX_TAREAS_ABIERTAS,
  MAX_UNIDADES_POR_TAREA,
  TOPES_DE_ENTRAR,
} from './topes';
export {
  TIPOS_DE_TAREA,
  type AlumnoDeClase,
  type AvanceDeAlumno,
  type Clase,
  type NotasDeSimulacro,
  type SimulacroHecho,
  type Tarea,
  type TipoDeTarea,
} from './tipos';
export {
  MENSAJES_DE_CLASE,
  type CambiosDeLaClase,
  type CambiosDelAlumno,
  type ClaseEnLaLista,
  type DetalleDeLaClase,
  type ErrorDeClase,
  type HojaDelAlumno,
  type MiClase,
  type ParaCrearUnaClase,
  type ParaCrearUnaTarea,
  type ParaGuardarUnSimulacro,
  type ParaVerLosAlias,
  type ProgresoDeLaClaseRespuesta,
  type RespuestaConTarjetas,
  type RespuestaDeLasClases,
  type RespuestaDeLosAlias,
  type TareaDelAlumno,
  type TareaEnLaClase,
  type TarjetaDeAlumno,
} from './api';
