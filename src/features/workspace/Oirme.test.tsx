// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SE_APAGO_SOLO, useOirme } from '@state/oirme';

const pulsar = vi.fn();
const confirmar = vi.fn();
let latencia: number | null = 33.6;

vi.mock('@state/use-listening', () => ({
  pulsarOirme: () => pulsar(),
  confirmarOirme: () => confirmar(),
  latenciaDeOirmeMs: () => latencia,
}));

const { Oirme } = await import('./Oirme');

const interruptor = () => screen.getByRole('switch', { name: 'Oírme' });

beforeEach(() => {
  pulsar.mockReset();
  confirmar.mockReset();
  latencia = 33.6;
  localStorage.clear();
  useOirme.setState({
    encendido: false,
    volumen: 0.7,
    porConfirmar: false,
    confirmadoPara: null,
    disponible: true,
    cargado: true,
    anuncio: '',
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('el interruptor «Oírme» (adr/0189)', () => {
  it('sale apagado, sin volumen, y explica la monitorización directa', () => {
    render(<Oirme activo />);

    expect(interruptor()).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.getByText(/monitorización directa/)).toBeInTheDocument();
    fireEvent.click(interruptor());
    expect(pulsar).toHaveBeenCalled();
  });

  it('lo guardado se lee al montar', () => {
    useOirme.setState({ cargado: false });
    localStorage.setItem('caos-ordenado:workspace', JSON.stringify({ volumenDeOirme: 0.2 }));

    render(<Oirme activo={false} />);

    expect(useOirme.getState()).toMatchObject({ cargado: true, volumen: 0.2, encendido: false });
  });

  it('encendido avisa de los auriculares, y deja el volumen y la latencia', () => {
    useOirme.setState({ encendido: true });
    render(<Oirme activo />);

    expect(interruptor()).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/Con auriculares/)).toBeInTheDocument();
    expect(
      screen.getByText('Te oyes con unos 34 ms de retraso, según el navegador.'),
    ).toBeVisible();

    const volumen = screen.getByRole('slider', { name: 'Volumen de oírme' });
    expect(volumen).toHaveValue('70');
    fireEvent.change(volumen, { target: { value: '40' } });
    expect(useOirme.getState().volumen).toBe(0.4);
  });

  it('la latencia se vuelve a leer, y sin escuchar no se enseña', () => {
    vi.useFakeTimers();
    useOirme.setState({ encendido: true });
    const { rerender } = render(<Oirme activo />);

    latencia = 51;
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByText(/unos 51 ms/)).toBeInTheDocument();

    rerender(<Oirme activo={false} />);
    expect(screen.queryByText(/ms de retraso/)).not.toBeInTheDocument();
  });

  it('si el navegador no la dice, no se inventa', () => {
    latencia = null;
    useOirme.setState({ encendido: true });
    render(<Oirme activo />);

    expect(screen.queryByText(/ms de retraso/)).not.toBeInTheDocument();
  });

  it('con la del propio ordenador pide confirmarlo', () => {
    useOirme.setState({ porConfirmar: true });
    render(<Oirme activo />);

    expect(screen.getByText(/con altavoces se acopla y pita/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Llevo auriculares' }));
    expect(confirmar).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }));
    expect(useOirme.getState().porConfirmar).toBe(false);
  });

  it('si se apagó solo, lo dice', () => {
    useOirme.setState({ anuncio: SE_APAGO_SOLO });
    render(<Oirme activo />);

    expect(screen.getByText(SE_APAGO_SOLO)).toBeInTheDocument();
  });

  it('en el escritorio no se ofrece, y dice por qué', () => {
    useOirme.setState({ disponible: false });
    render(<Oirme activo />);

    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByText(/En el programa de escritorio no se puede/)).toBeInTheDocument();
  });
});
