import type { Metadata } from 'next';

import { enBeta } from '@server/beta';
import { titular } from '@server/titular';

import { AccountScreen } from '../../screens/AccountScreen';

export const metadata: Metadata = {
  title: 'Tu cuenta',
  description:
    'Entra, crea una cuenta o cambia de plan. La guitarra es gratis; lo que cuesta es la IA.',
};

export default function Cuenta() {
  // El correo del titular, para quien se borra con una devolución que hacer a
  // mano (adr/0183): sale del entorno en cada petición, como en el aviso legal.
  return <AccountScreen beta={enBeta()} correoDelTitular={titular().correo} />;
}
