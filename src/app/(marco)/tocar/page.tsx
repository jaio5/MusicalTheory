import type { Metadata } from 'next';

import { TocarScreen } from '../../screens/TocarScreen';

export const metadata: Metadata = {
  title: 'Tocar canciones',
  description:
    'Sigue una canción con su tablatura: eliges un Guitar Pro y un vídeo, y la tablatura pasa a la vez que suena.',
};

export default function Tocar() {
  return <TocarScreen />;
}
