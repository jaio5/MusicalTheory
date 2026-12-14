import type { Metadata } from 'next';

import { TuneScreen } from '../../screens/TuneScreen';

export const metadata: Metadata = {
  title: 'Herramientas',
  description:
    'Afinador por micrófono con ocho afinaciones, metrónomo y cejilla: las herramientas para tocar.',
};

export default function Afinar() {
  return <TuneScreen />;
}
