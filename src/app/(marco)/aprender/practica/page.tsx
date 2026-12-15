import type { Metadata } from 'next';

import { COURSES } from '@core/music';

import { PracticaScreen } from '../../../screens/PracticaScreen';

export const metadata: Metadata = {
  title: 'Práctica del día',
  description: 'Cinco minutos con lo que ya has hecho: oído, leer y un poco de guitarra. Gratis.',
};

/**
 * La práctica del día; con `?curso=…`, el repaso de ese curso; y con
 * `?solo=oido`, solo escuchar (adr/0217).
 *
 * Un curso que no está en el temario no es un 404: la dirección existe y la
 * práctica del día también, así que se ignora el parámetro y se ofrece la de
 * siempre. Lo que se hace no depende de la dirección sino del avance, que vive en
 * el navegador.
 */
export default async function Practica({
  searchParams,
}: {
  searchParams: Promise<{ [clave: string]: string | string[] | undefined }>;
}) {
  const { curso, solo } = await searchParams;
  const valido =
    typeof curso === 'string' && COURSES.some((uno) => uno.id === curso) ? curso : null;
  return <PracticaScreen cursoId={valido} soloOido={solo === 'oido'} />;
}
