import type { Metadata } from 'next';

import { COURSES, GRADES } from '@core/music';
import { enLetra } from '@features/learn/en-letra';

import { PathScreen } from '../../screens/PathScreen';

export const metadata: Metadata = {
  title: 'Aprender',
  // Los números salen del temario, como en la cabecera de la pantalla: el
  // temario crece y una descripción con la cifra escrita se queda atrás.
  description: `El camino: ${enLetra(COURSES.length)} cursos en ${enLetra(GRADES.length)} grados, y puedes empezar por el nivel que quieras.`,
};

export default function Aprender() {
  return <PathScreen />;
}
