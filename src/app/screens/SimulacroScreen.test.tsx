// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PARTES_DEL_SIMULACRO, type Paso } from '@core/music';
import type { FinDeLaSesion } from '@features/learn/SesionDePasos';

import { SimulacroScreen } from './SimulacroScreen';

const empujar = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: () => {}, push: empujar }),
  usePathname: () => '/aprender/simulacro',
}));

/**
 * La sesión de pasos se prueba sola (`SesionDePasos.test.tsx`), con `sinVolver`
 * incluido. Aquí se sustituye por una que acaba cada parte al pulsar: **fallando
 * el primer paso** en la lectura rítmica y saltándolo todo en la entonada, que es
 * lo que pasa sin micro. Lo que se mira es el hilo de la pantalla: la portada, las
 * cuatro partes seguidas y la nota que sale de lo que contestó cada una.
 */
const vistas: { pasos: readonly Paso[]; sinVolver: boolean | undefined }[] = [];
vi.mock('@features/learn/SesionDePasos', () => ({
  SesionDePasos: ({
    pasos,
    sinVolver,
    onTerminar,
    onSalir,
  }: {
    pasos: readonly Paso[];
    sinVolver?: boolean;
    onTerminar: (fin: FinDeLaSesion) => void;
    onSalir: () => void;
  }) => {
    vistas.push({ pasos, sinVolver });
    const ids = pasos.map((paso) => paso.id);
    const deEntonacion = ids[0]!.startsWith('entonacion/');
    const deRitmo = ids[0]!.startsWith('ritmo/');
    return (
      <div>
        <button
          type="button"
          onClick={() =>
            onTerminar({
              total: ids.length,
              aLaPrimera: 0,
              fallados: 0,
              saltados: 0,
              idsFallados: deRitmo ? [ids[0]!] : [],
              idsSaltados: deEntonacion ? ids : [],
            })
          }
        >
          Acabar la parte
        </button>
        <button type="button" onClick={onSalir}>
          Salir
        </button>
      </div>
    );
  },
}));

beforeEach(() => {
  empujar.mockClear();
  vistas.length = 0;
});

describe('el simulacro de acceso', () => {
  it('la portada es honesta: cómo es la prueba, cómo se hace aquí, y que no coloca', () => {
    render(<SimulacroScreen />);

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Así es la prueba de acceso a 1.º de Profesional',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Esto es una práctica: no te coloca ni cierra nada.'),
    ).toBeInTheDocument();
    // Las cuatro partes, sacadas del registro: lo que pide la prueba y lo de aquí.
    for (const parte of PARTES_DEL_SIMULACRO) {
      expect(screen.getByRole('heading', { level: 3, name: parte.nombre })).toBeInTheDocument();
      expect(screen.getByText(`En la prueba: ${parte.enLaPrueba}`)).toBeInTheDocument();
      expect(screen.getByText(`Aquí: ${parte.aqui}`)).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: /Camino/ })).toHaveAttribute('href', '/aprender');
  });

  it('las cuatro partes van seguidas, sin volver, y al final sale la nota de cada una', async () => {
    render(<SimulacroScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));

    for (const [numero, parte] of PARTES_DEL_SIMULACRO.entries()) {
      expect(
        screen.getByText(`Parte ${numero + 1} de ${PARTES_DEL_SIMULACRO.length} ·`, {
          exact: false,
        }),
      ).toBeInTheDocument();
      expect(screen.getByText(parte.nombre)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Acabar la parte' }));
    }
    // Cada parte con el motor de la lección, y ninguna repite lo fallado.
    expect(new Set(vistas.map((vista) => vista.pasos[0]!.id.split('/')[0]))).toEqual(
      new Set(PARTES_DEL_SIMULACRO.map((parte) => parte.destreza)),
    );
    expect(vistas.every((vista) => vista.sinVolver === true)).toBe(true);

    // Rítmica 7 de 8 (8,8), entonada sin hacer, teoría y dictado de diez.
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Un 9,6 de media');
    expect(screen.getByText('7 de 8 bien.')).toBeInTheDocument();
    expect(screen.getByText('Sin hacer: la saltaste.')).toBeInTheDocument();
    expect(screen.getByText('Lo que falló: 1')).toBeInTheDocument();
    expect(screen.getByText('Para mejorarla, vuelve a')).toBeInTheDocument();

    // Otro: vuelve a empezar por la primera parte, con otra semilla.
    const primero = vistas[0]!.pasos.map((paso) => paso.id);
    await userEvent.click(screen.getByRole('button', { name: 'Otro simulacro' }));
    expect(screen.getByText(PARTES_DEL_SIMULACRO[0]!.nombre)).toBeInTheDocument();
    expect(vistas.at(-1)!.pasos.map((paso) => paso.id)).not.toEqual(primero);
  });

  it('dejarlo a medias vuelve a la portada; al final, se puede volver al camino', async () => {
    render(<SimulacroScreen />);
    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(screen.getByRole('button', { name: 'Empezar' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Empezar' }));
    for (let parte = 0; parte < PARTES_DEL_SIMULACRO.length; parte += 1) {
      await userEvent.click(screen.getByRole('button', { name: 'Acabar la parte' }));
    }
    await userEvent.click(screen.getByRole('button', { name: 'Volver al camino' }));
    expect(empujar).toHaveBeenCalledWith('/aprender');
  });
});
