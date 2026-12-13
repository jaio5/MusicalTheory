// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { HojaDeRespuesta } from './HojaDeRespuesta';

const accion = <button type="button">Comprobar</button>;

describe('la hoja de respuesta', () => {
  it('mientras se contesta enseña la acción, y la región viva ya está montada y vacía', () => {
    render(<HojaDeRespuesta resultado={null} onContinuar={() => {}} accion={accion} />);
    expect(screen.getByRole('button', { name: 'Comprobar' })).toBeInTheDocument();
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toBeEmptyDOMElement();
    expect(screen.getByRole('region', { name: 'Respuesta' })).toHaveAttribute(
      'data-estado',
      'contestando',
    );
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull();
  });

  it('al acertar sube en verde, dice por qué, y el foco va a «Continuar»', () => {
    const continuar = vi.fn();
    const { rerender } = render(
      <HojaDeRespuesta resultado={null} onContinuar={continuar} accion={accion} />,
    );
    const region = screen.getByRole('status');
    rerender(
      <HojaDeRespuesta
        resultado={{ acierto: true, porque: 'La blanca vale dos negras.' }}
        onContinuar={continuar}
        accion={accion}
        valvula={<span data-testid="valvula" />}
      />,
    );
    // La misma región, ahora con el texto: así se anuncia.
    expect(screen.getByRole('status')).toBe(region);
    expect(region).toHaveTextContent('Eso es.La blanca vale dos negras.');
    const hoja = screen.getByRole('region', { name: 'Respuesta' });
    expect(hoja).toHaveAttribute('data-estado', 'acierto');
    expect(hoja).toHaveClass('hoja-sube', 'border-tube', 'bg-tube/15');
    expect(screen.getByTestId('valvula').parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('button', { name: 'Comprobar' })).toBeNull();

    const boton = screen.getByRole('button', { name: 'Continuar' });
    expect(boton).toHaveFocus();
    fireEvent.click(boton);
    expect(continuar).toHaveBeenCalledOnce();
    // Al acertar no se ofrece explicar.
    expect(screen.queryByRole('button', { name: '¿Te lo explico?' })).toBeNull();
  });

  it('el título del acierto rota desde fuera', () => {
    render(
      <HojaDeRespuesta
        resultado={{ acierto: true, titulo: 'Bien oído.' }}
        onContinuar={() => {}}
        accion={accion}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Bien oído.');
  });

  it('al fallar dice cuál era la buena entre comillas, que vuelve, y ofrece explicarlo', () => {
    const explicar = vi.fn();
    const oir = vi.fn();
    render(
      <HojaDeRespuesta
        resultado={{ acierto: false, buena: 'Blanca', porque: 'Dura dos negras.', vuelve: true }}
        onContinuar={() => {}}
        accion={accion}
        onExplicar={explicar}
        onOirOtraVez={oir}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'La buena era «Blanca».Dura dos negras.Vuelve al final de la lección.',
    );
    const hoja = screen.getByRole('region', { name: 'Respuesta' });
    expect(hoja).toHaveAttribute('data-estado', 'fallo');
    expect(hoja).toHaveClass('border-oxblood-bright', 'bg-oxblood/10');
    fireEvent.click(screen.getByRole('button', { name: '¿Te lo explico?' }));
    expect(explicar).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Oír otra vez' }));
    expect(oir).toHaveBeenCalledOnce();
  });

  it('sin «vuelve» no lo dice, y sin explicar no hay botón', () => {
    render(
      <HojaDeRespuesta
        resultado={{ acierto: false, buena: 'Do' }}
        onContinuar={() => {}}
        accion={accion}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(/^La buena era «Do»\.$/);
    expect(screen.queryByRole('button', { name: '¿Te lo explico?' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Oír otra vez' })).toBeNull();
  });

  it('sin red, el botón del profesor lo dice en vez de desaparecer, y no hace nada', () => {
    const explicar = vi.fn();
    render(
      <HojaDeRespuesta
        resultado={{ acierto: false, buena: 'Do' }}
        onContinuar={() => {}}
        accion={accion}
        onExplicar={explicar}
        sinConexion
      />,
    );
    const boton = screen.getByRole('button', { name: 'Sin conexión' });
    expect(boton).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(boton);
    expect(explicar).not.toHaveBeenCalled();
  });

  it('el rótulo de seguir se puede cambiar', () => {
    render(
      <HojaDeRespuesta
        resultado={{ acierto: true }}
        onContinuar={() => {}}
        accion={accion}
        continuar="Terminar"
      />,
    );
    expect(screen.getByRole('button', { name: 'Terminar' })).toHaveFocus();
  });
});
