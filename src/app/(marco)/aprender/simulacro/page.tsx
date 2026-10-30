import type { Metadata } from 'next';

import { SimulacroScreen } from '../../../screens/SimulacroScreen';

export const metadata: Metadata = {
  title: 'Simulacro de acceso',
  description:
    'La prueba de Lenguaje Musical para entrar en 1.º de Profesional, como práctica: cuatro partes y una nota de 0 a 10. Gratis.',
};

/**
 * El simulacro de la prueba de acceso, como práctica (adr/0167). Gratis y sin
 * cuenta: no lee el avance ni lo toca, así que la dirección no depende de nada.
 */
export default function Simulacro() {
  return <SimulacroScreen />;
}
