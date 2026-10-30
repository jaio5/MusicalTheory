// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import {
  findUnit,
  pasosDelSimulacro,
  puntuarSimulacro,
  simulacroDeAcceso,
  type LoContestado,
} from '@core/music';

import { FinDelSimulacro } from './FinDelSimulacro';

/**
 * El final del simulacro (adr/0167): la nota de cada parte, lo que falló con su
 * buena y a qué unidades volver. Sin escena ni XP, que es una práctica.
 */

const SIMULACRO = simulacroDeAcceso('fin', 2, 'major');
const parte = (destreza: string) =>
  SIMULACRO.partes.find((una) => una.destreza === destreza)!.pasos;

function pintar(lo: LoContestado, notacion: 'latina' | 'anglosajona' = 'latina') {
  return render(
    <FinDelSimulacro
      simulacro={SIMULACRO}
      nota={puntuarSimulacro(SIMULACRO, lo)}
      notacion={notacion}
      acciones={<button type="button">Otro simulacro</button>}
    />,
  );
}

describe('el final del simulacro', () => {
  it('dice la media, la tonalidad en la notación elegida y que no coloca', () => {
    pintar({ fallados: [], saltados: [] });

    const titulo = screen.getByRole('heading', { level: 2 });
    expect(titulo).toHaveTextContent('Un 10 de media');
    expect(titulo).toHaveFocus();
    expect(screen.getByText('Simulacro en Re mayor')).toBeInTheDocument();
    expect(screen.getByText(/Esto no te coloca ni cierra nada/)).toBeInTheDocument();
    expect(screen.queryByText(/Lo que falló/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Otro simulacro' })).toBeInTheDocument();
  });

  it('lo flojo se ve: la nota baja, qué falló con su buena y adónde volver', async () => {
    const teoria = parte('teoria');
    const entonacion = parte('entonacion');
    pintar({
      fallados: teoria.slice(0, 12).map((paso) => paso.id),
      // Media entonada: lo de después del I–IV–V–I, sin micro.
      saltados: entonacion.slice(3).map((paso) => paso.id),
    });

    // 8 de 20 es un 4: en rojo, que no llega al 5 de la prueba.
    const deTeoria = screen.getByText('4');
    expect(deTeoria).toHaveClass('text-oxblood-bright');
    expect(screen.getByText('8 de 20 bien.')).toBeInTheDocument();
    expect(screen.getByText('3 de 3 bien; 3 sin hacer.')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Lo que falló: 12'));
    expect(screen.getAllByText(/^La buena: /)).toHaveLength(12);

    const unidad = findUnit(teoria[0]!.origen!.unitId)!.unit;
    expect(screen.getByRole('link', { name: unidad.title })).toHaveAttribute(
      'href',
      `/aprender/${unidad.id}`,
    );
  });

  it('sin nada contestado no hay nota, y se dice por qué', () => {
    pintar(
      { fallados: [], saltados: pasosDelSimulacro(SIMULACRO).map((paso) => paso.id) },
      'anglosajona',
    );

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Sin nota');
    expect(screen.getByText(/No has contestado nada/)).toBeInTheDocument();
    expect(screen.getByText('Simulacro en D mayor')).toBeInTheDocument();
    expect(screen.getAllByText('Sin hacer: la saltaste.')).toHaveLength(4);
  });
});
