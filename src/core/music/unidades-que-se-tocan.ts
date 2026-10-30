/**
 * Las unidades que se tocan con la guitarra: las únicas del camino que abren el
 * micro.
 *
 * **Escritas aquí y no buscadas en el temario** porque las lee la barra de
 * arriba (`app/AppShell.tsx`) para saber si enseña el micro, y la barra va en
 * todas las rutas. Preguntándoselo a `findUnit`, el temario entero —los títulos
 * y las fichas de las ochenta y dos unidades— viajaba con el afinador, los planes
 * y la privacidad: `peso-de-las-rutas.mjs` lo cazó en `/componer` y estaba en
 * todas. Que la lista no se quede atrás cuando el temario cambie lo comprueba su
 * test contra `COURSES`.
 */
const UNIDADES_QUE_SE_TOCAN: ReadonlySet<string> = new Set([
  'e1-escala',
  'e2-menor',
  'p6-armonica',
  'e3-melodica',
  'e3-pentatonica',
  'e4-pentatonica',
  'e4-blues',
  'e3-blues-mayor',
  'e4-arpegio-tonales',
  'p2-arpegio-inversiones',
  'p3-arpegio-septimas',
  'p3-arpegio-ii-v-i',
  'p4-arpegio-secundaria',
  'p5-tonos',
  'p5-dorico',
  'p5-frigio',
  'p3-mixolidio',
  'p6-lidio',
  'p6-locrio',
]);

/** Si la unidad se toca con la guitarra, y por eso abre el micro. */
export function seTocaLaUnidad(id: string): boolean {
  return UNIDADES_QUE_SE_TOCAN.has(id);
}
