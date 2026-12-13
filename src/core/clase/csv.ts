/**
 * «Exportar CSV»: el progreso de la clase en una hoja de cálculo, para el
 * cuaderno del profesor.
 *
 * **Con `;` y BOM**, que es lo que abre bien Excel en español: con comas, la coma
 * decimal parte las notas en dos columnas, y sin BOM las tildes salen rotas. Las
 * líneas acaban en `\r\n`, como pide el RFC 4180.
 *
 * **Y sin fórmulas**: un alias que empiece por `=`, `+`, `-` o `@` sería una
 * fórmula al abrirlo, y una fórmula puede pedir datos de fuera o ejecutar algo
 * (inyección en hojas de cálculo, CWE-1236). Se le pone un apóstrofo delante, que
 * es lo que hace la propia hoja para decir «esto es texto».
 */

import { findUnit } from '../music';

import { progresoDelAlumno, GRUPOS_DE_PROGRESO, nombreDelGrupo } from './progreso';
import { estadoDeLaTarea, esParaElAlumno } from './tareas';
import type { AvanceDeAlumno, Tarea } from './tipos';
import { porAlias } from './alias';
import type { Trimestre, Trimestres } from './trimestres';

/** Lo que una hoja de cálculo lee como el principio de una fórmula. */
const EMPIEZA_COMO_FORMULA = /^[=+\-@\t\r]/;

/**
 * Una celda lista para el CSV: sin fórmulas, y entre comillas si lleva el
 * separador, comillas o saltos de línea. Los números salen con coma decimal.
 */
export function celdaSegura(valor: string | number): string {
  if (typeof valor === 'number') {
    return String(valor).replace('.', ',');
  }
  const texto = EMPIEZA_COMO_FORMULA.test(valor) ? `'${valor}` : valor;
  return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** Filas a CSV: BOM, `;` entre celdas y `\r\n` al final de cada línea. */
export function aCsv(filas: readonly (readonly (string | number)[])[]): string {
  return `﻿${filas.map((fila) => fila.map(celdaSegura).join(';')).join('\r\n')}\r\n`;
}

const TRIMESTRES: readonly Trimestre[] = [1, 2, 3];

/** Cómo se titula la columna de una tarea: su límite y lo que manda. */
function tituloDeLaTarea(tarea: Tarea): string {
  const que =
    tarea.tipo === 'simulacro'
      ? 'Simulacro de la prueba de acceso'
      : tarea.unidades.map((id) => findUnit(id)?.unit.title ?? id).join(', ');
  return `Hasta el ${tarea.hasta}: ${que}`;
}

/** Lo que se pone en la celda de una tarea. */
function celdaDeLaTarea(tarea: Tarea, alumno: AvanceDeAlumno, hoy: string): string | number {
  if (!esParaElAlumno(tarea, alumno.alumnoId)) {
    return 'No es suya';
  }
  const estado = estadoDeLaTarea(tarea, alumno, hoy);
  if (estado.estado === 'pendiente') {
    return '';
  }
  return estado.el ?? 'Hecha';
}

/** Lo que entra en el CSV de una clase. */
export interface ParaElCsv {
  readonly alumnos: readonly AvanceDeAlumno[];
  /** En el orden en que se quieren las columnas: lo normal, por fecha límite. */
  readonly tareas: readonly Tarea[];
  readonly trimestres: Trimestres;
  readonly curso: string | null;
  readonly hoy: string;
}

/**
 * El CSV de una clase: una fila por alumno, por orden alfabético, con
 *
 * - cada tarea: el día en que se hizo, vacío si está pendiente, o «No es suya»;
 * - la nota media de cada simulacro mandado, si lo hizo;
 * - las lecciones de cada grupo en cada trimestre;
 * - las unidades superadas de cada grupo en el curso de la clase.
 *
 * Todos los grupos, aunque estén a cero: las columnas son las mismas en todas las
 * clases y en todos los trimestres, y así se pueden pegar unas hojas con otras.
 */
export function csvDeLaClase({ alumnos, tareas, trimestres, curso, hoy }: ParaElCsv): string {
  const simulacros = tareas.filter((tarea) => tarea.tipo === 'simulacro');
  const cabecera = [
    'Alias',
    ...tareas.map(tituloDeLaTarea),
    ...simulacros.map((tarea) => `Nota del simulacro hasta el ${tarea.hasta}`),
    ...GRUPOS_DE_PROGRESO.flatMap((grupo) =>
      TRIMESTRES.map((t) => `${nombreDelGrupo(grupo)}: lecciones del ${t}.º trimestre`),
    ),
    ...GRUPOS_DE_PROGRESO.map((grupo) => `${nombreDelGrupo(grupo)}: unidades superadas`),
  ];
  const filas = porAlias(alumnos).map((alumno) => {
    const enElCurso = progresoDelAlumno(alumno, 'curso', trimestres, curso);
    const porTrimestre = TRIMESTRES.map((t) => progresoDelAlumno(alumno, t, trimestres, curso));
    const de = (lista: typeof enElCurso, grupo: string) => lista.find((uno) => uno.grupo === grupo);
    return [
      alumno.alias,
      ...tareas.map((tarea) => celdaDeLaTarea(tarea, alumno, hoy)),
      ...simulacros.map(
        (tarea) => alumno.simulacros.find((uno) => uno.tareaId === tarea.id)?.notas.media ?? '',
      ),
      ...GRUPOS_DE_PROGRESO.flatMap((grupo) =>
        porTrimestre.map((lista) => de(lista, grupo)?.lecciones ?? 0),
      ),
      ...GRUPOS_DE_PROGRESO.map((grupo) => de(enElCurso, grupo)?.unidadesSuperadas ?? 0),
    ];
  });
  return aCsv([cabecera, ...filas]);
}

/**
 * El nombre del fichero: `progreso-` y el nombre de la clase en minúsculas, sin
 * tildes ni símbolos, con el día. Legible en la carpeta de descargas, y sin nada
 * que una cabecera `Content-Disposition` tenga que escapar.
 */
export function nombreDelCsv(nombreDeLaClase: string, hoy: string): string {
  const limpio = nombreDeLaClase
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `progreso-${limpio === '' ? 'clase' : limpio}-${hoy}.csv`;
}
