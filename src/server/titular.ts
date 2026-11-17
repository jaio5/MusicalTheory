/**
 * Quién publica esta copia, para el aviso legal y la política de privacidad.
 *
 * **No se escribe en el código: sale del entorno**, y si falta, las páginas lo
 * dicen en vez de inventarlo. Un NIF de ejemplo en un aviso legal publicado es
 * peor que ninguno: parece cumplir y no identifica a nadie
 * ([adr/0111](../../docs/adr/0111-la-edad-se-declara-y-el-titular-se-configura.md)).
 *
 * Son datos públicos —la LSSI obliga a enseñarlos— pero **sin `NEXT_PUBLIC_`**:
 * esas se escriben dentro del paquete al construir, y el camino del contenedor
 * construye sin variables y arranca con ellas (`docs/DESPLIEGUE.md`). Leídas aquí,
 * en el servidor y en cada petición, valen las del arranque.
 */

/** Lo que pide el art. 10 de la LSSI-CE, más quién aloja el servidor. */
export interface Titular {
  /** Nombre y apellidos, o la denominación social. */
  readonly nombre: string | null;
  readonly nif: string | null;
  /** Domicilio: una dirección postal donde se le pueda escribir. */
  readonly domicilio: string | null;
  /** Correo para el aviso legal y para ejercer los derechos del RGPD. */
  readonly correo: string | null;
  /**
   * Quién aloja el servidor y dónde, en una frase —«Hetzner Online GmbH,
   * Alemania»—. Guarda registros de acceso aunque la aplicación no guarde
   * ninguno, así que la política de privacidad tiene que nombrarlo.
   */
  readonly alojamiento: string | null;
  /**
   * Un teléfono, **si se pone**. El TRLGDCU (art. 97.1.c) lo nombra entre la
   * información antes de contratar, y si hace falta siendo el correo el medio de
   * contacto es una pregunta abierta para el abogado (pregunta 9 de
   * `docs/LEGAL-PARA-REVISAR.md`): por eso no es de las que exige `pnpm listo`, y
   * sin él no se escribe ninguno.
   */
  readonly telefono: string | null;
}

/** Las variables, y qué dato es cada una. Lo usan la página y su test. */
const VARIABLES_DEL_TITULAR = {
  nombre: 'TITULAR_NOMBRE',
  nif: 'TITULAR_NIF',
  domicilio: 'TITULAR_DOMICILIO',
  correo: 'TITULAR_CORREO',
  alojamiento: 'TITULAR_ALOJAMIENTO',
} as const satisfies Record<Exclude<keyof Titular, 'telefono'>, string>;

function leer(nombre: string): string | null {
  const valor = process.env[nombre]?.trim();
  return valor === undefined || valor === '' ? null : valor;
}

export function titular(): Titular {
  return {
    nombre: leer(VARIABLES_DEL_TITULAR.nombre),
    nif: leer(VARIABLES_DEL_TITULAR.nif),
    domicilio: leer(VARIABLES_DEL_TITULAR.domicilio),
    correo: leer(VARIABLES_DEL_TITULAR.correo),
    alojamiento: leer(VARIABLES_DEL_TITULAR.alojamiento),
    telefono: leer('TITULAR_TELEFONO'),
  };
}

/** Las variables que faltan, por su nombre: es lo que hay que ir a poner. */
export function loQueFalta(datos: Titular): readonly string[] {
  return (Object.keys(VARIABLES_DEL_TITULAR) as (keyof typeof VARIABLES_DEL_TITULAR)[])
    .filter((campo) => datos[campo] === null)
    .map((campo) => VARIABLES_DEL_TITULAR[campo]);
}

/** El asunto con que llega un aviso de fallo: así se separa del resto del buzón. */
export const ASUNTO_DE_UN_FALLO = 'Fallo en Caos ordenado (beta)';

/**
 * Lo que se le pregunta a quien avisa, ya escrito en el cuerpo del correo.
 *
 * Son las cuatro cosas sin las que un aviso no se puede reproducir. **Y una línea
 * que pide no mandar datos de nadie**: lo que llega aquí se guarda en un buzón,
 * fuera de la base y de su borrado, y no hace falta nada personal para arreglar
 * un fallo.
 */
const CUERPO_DE_UN_FALLO = [
  'Qué estabas haciendo:',
  '',
  'Qué esperabas que pasara:',
  '',
  'Qué pasó:',
  '',
  'Navegador y aparato (por ejemplo, Firefox en un portátil):',
  '',
  '(No hace falta ningún dato personal para arreglarlo; no mandes audio.)',
].join('\n');

/**
 * El enlace para avisar de un fallo durante la beta, o nulo si no hay a quién.
 *
 * Un `mailto:` y no un formulario: un formulario guarda lo que se escribe en algún
 * sitio, y eso es un tratamiento más con su base, su plazo y su encargado. El
 * correo ya está en el aviso legal y en la privacidad (LSSI-CE art. 10), y escribir
 * a él es algo que cualquiera hace sin que esta aplicación guarde nada.
 *
 * Sin `TITULAR_CORREO` no hay enlace, en vez de uno que no lleve a ninguna parte.
 */
export function enlaceParaAvisarDeUnFallo(datos: Titular): string | null {
  if (datos.correo === null) {
    return null;
  }
  return `mailto:${datos.correo}?subject=${encodeURIComponent(ASUNTO_DE_UN_FALLO)}&body=${encodeURIComponent(CUERPO_DE_UN_FALLO)}`;
}
