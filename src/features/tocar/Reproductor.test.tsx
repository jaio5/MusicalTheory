// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { act, cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Sincronia } from '@core/tutorial';
import type { HojaImportada, ParaAbrirLaHoja } from '@media/hoja-importada';
import type { EstadoDelVideo } from '@media/video-de-youtube';

/**
 * El reproductor con dobles del vídeo y de la tablatura: lo que se fija es quién
 * manda —el vídeo— y qué se le pide a cada uno. Que el marco de YouTube obedece
 * y que alphaTab pinta se mira en un navegador de verdad.
 */

const hoja = {
  titulo: 'La de prueba',
  artista: 'Nadie',
  pistas: [{ indice: 0, nombre: 'Guitarra' }],
  compases: 32,
  duracionMs: () => 64_000,
  elegirPista: vi.fn(),
  seguir: vi.fn(),
  ponerEn: vi.fn(),
  ponerVelocidad: vi.fn(),
  pintarCon: vi.fn(),
  alMoverse: vi.fn(),
  destruir: vi.fn(),
} satisfies HojaImportada;

const estado = vi.hoisted(() => ({
  abre: 'bien' as 'bien' | 'mal' | 'nunca',
  para: null as unknown,
  alMoverse: null as unknown,
  alTema: null as unknown,
  video: { listo: false, sonando: false, duracionMs: 0 },
  ahoraMs: 0,
  alCambiar: null as unknown,
  cuadros: [] as FrameRequestCallback[],
}));

const video = {
  play: vi.fn(),
  pause: vi.fn(),
  irA: vi.fn(),
  ponerVelocidad: vi.fn(),
  ahoraMs: () => estado.ahoraMs,
  estado: () => estado.video,
  alCambiar: vi.fn((aviso: (e: EstadoDelVideo) => void) => {
    estado.alCambiar = aviso;
    return dejarElVideo;
  }),
  destruir: vi.fn(),
};
const dejarElVideo = vi.fn();
const dejarElTema = vi.fn();
const dejarLaHoja = vi.fn();
const mandarElVideo = vi.fn(() => video);

vi.mock('@media/hoja-importada', () => ({
  abrirLaHoja: (para: ParaAbrirLaHoja) => {
    estado.para = para;
    if (estado.abre === 'nunca') {
      return new Promise(() => {});
    }
    return estado.abre === 'bien' ? Promise.resolve(hoja) : Promise.reject(new Error('no'));
  },
}));
vi.mock('@media/video-de-youtube', () => ({
  direccionDelMarco: (id: string, origen: string) => `https://marco.example/${id}?de=${origen}`,
  mandarElVideo: () => mandarElVideo(),
}));
vi.mock('@state/theme', () => ({
  suscribirseAlTema: (oyente: () => void) => {
    estado.alTema = oyente;
    return dejarElTema;
  },
}));

const { Reproductor } = await import('./Reproductor');

// El `popover` de «Más» no existe en jsdom, que lo da por oculto: lo de dentro se
// busca igual, porque lo que se fija es lo que hace cada mando y no cómo se abre.
configure({ defaultHidden: true });

const FICHERO = new Uint8Array([1, 2, 3]);
const SINCRONIA: Sincronia = { inicioMs: 10_000, ritmo: 1 };
const alAjustar = vi.fn();

function pintar(sincronia: Sincronia = SINCRONIA) {
  return render(
    <Reproductor
      titulo="La de prueba"
      video="aqz-KE-bpKQ"
      fichero={FICHERO}
      pista={0}
      sincronia={sincronia}
      alAjustar={alAjustar}
      acciones={<button type="button">Guardar</button>}
    />,
  );
}

/** Pinta y espera a que la tablatura esté abierta. */
async function abierto(sincronia?: Sincronia) {
  const pintado = pintar(sincronia);
  await act(async () => {});
  return pintado;
}

/** Lo que pasa cuando el marco cuenta algo. */
function elVideoDice(nuevo: Partial<EstadoDelVideo>) {
  estado.video = { ...estado.video, ...nuevo };
  act(() => (estado.alCambiar as (e: EstadoDelVideo) => void)(estado.video));
}

/** Un fotograma, a la hora que se diga. */
function fotograma(ahora = 0) {
  const pendientes = estado.cuadros.splice(0);
  act(() => pendientes.forEach((paso) => paso(ahora)));
}

function para(): ParaAbrirLaHoja {
  return estado.para as ParaAbrirLaHoja;
}

beforeEach(() => {
  estado.abre = 'bien';
  estado.video = { listo: false, sonando: false, duracionMs: 0 };
  estado.ahoraMs = 0;
  estado.cuadros = [];
  hoja.alMoverse.mockImplementation((aviso: unknown) => {
    estado.alMoverse = aviso;
    return dejarLaHoja;
  });
  vi.stubGlobal('requestAnimationFrame', (paso: FrameRequestCallback) => estado.cuadros.push(paso));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  document.documentElement.style.setProperty('--texto', ' #111111 ');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe('al abrir', () => {
  it('no hay marco de YouTube hasta que se pide', async () => {
    const { container } = await abierto();

    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByText(/no se\s+conecta con nadie/)).toBeInTheDocument();
    expect(mandarElVideo).not.toHaveBeenCalled();
  });

  it('mientras se abre lo dice, y «Tocar» espera', () => {
    estado.abre = 'nunca';
    pintar();

    expect(screen.getByText('Abriendo la tablatura…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeDisabled();
  });

  it('abre el fichero con su pista y los colores del tema', async () => {
    await abierto();

    expect(para().fichero).toBe(FICHERO);
    expect(para().pista).toBe(0);
    expect(para().colores.cifras).toBe('#111111');
    expect(screen.getByText('Compás 1 de 32')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument();
  });

  it('si el fichero no se deja leer, lo dice y no deja tocar', async () => {
    estado.abre = 'mal';
    await abierto();

    expect(screen.getByText(/no se deja leer como tablatura/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeDisabled();
  });

  it('el compás lo va diciendo la tablatura', async () => {
    await abierto();

    act(() => (estado.alMoverse as (d: unknown) => void)({ compas: 12, ms: 0 }));

    expect(screen.getByText('Compás 12 de 32')).toBeInTheDocument();
  });

  it('al cambiar el tema se repinta con los colores nuevos', async () => {
    await abierto();
    document.documentElement.style.setProperty('--texto', '#eeeeee');

    (estado.alTema as () => void)();

    expect(hoja.pintarCon).toHaveBeenCalledWith(expect.objectContaining({ cifras: '#eeeeee' }));
  });

  it('si el tema cambia antes de que se abra, no hay nada que repintar', () => {
    estado.abre = 'nunca';
    pintar();

    expect(() => (estado.alTema as () => void)()).not.toThrow();
    expect(hoja.pintarCon).not.toHaveBeenCalled();
  });

  it('al desmontar cierra la tablatura y deja de escuchar', async () => {
    const { unmount } = await abierto();

    unmount();

    expect(hoja.destruir).toHaveBeenCalled();
    expect(dejarElTema).toHaveBeenCalled();
    expect(dejarLaHoja).toHaveBeenCalled();
  });

  it('si se desmonta antes de que termine de abrirse, se cierra al llegar', async () => {
    const { unmount } = pintar();
    unmount();
    await act(async () => {});

    expect(hoja.destruir).toHaveBeenCalled();
    expect(hoja.alMoverse).not.toHaveBeenCalled();
  });

  it('si se desmonta antes de que falle, el fallo no escribe en nada', async () => {
    estado.abre = 'mal';
    const { unmount } = pintar();
    unmount();

    await expect(act(async () => {})).resolves.toBeUndefined();
  });
});

describe('tocar', () => {
  it('pide el marco, y cuando el vídeo está listo le pide que suene', async () => {
    const { container } = await abierto();

    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));

    const marco = container.querySelector('iframe');
    expect(marco).toHaveAttribute('src', expect.stringContaining('aqz-KE-bpKQ'));
    expect(marco).toHaveAttribute('title', 'Vídeo de La de prueba');
    expect(mandarElVideo).toHaveBeenCalledTimes(1);
    expect(video.play).not.toHaveBeenCalled();

    elVideoDice({ listo: true, duracionMs: 200_000 });

    expect(video.play).toHaveBeenCalledTimes(1);
    expect(screen.getByText('3:20')).toBeInTheDocument();
  });

  it('cuando suena, el botón pasa a «Parar» y la tablatura sigue al vídeo', async () => {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true });

    expect(hoja.seguir).toHaveBeenLastCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(video.pause).toHaveBeenCalled();

    elVideoDice({ sonando: false });
    expect(hoja.seguir).toHaveBeenLastCalledWith(false);
    // Ya sonó una vez: que se pare no es motivo para volver a arrancarlo.
    expect(video.play).toHaveBeenCalledTimes(0);
  });

  it('parado y vuelto a tocar, se le pide otra vez al vídeo', async () => {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true });
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    elVideoDice({ sonando: false });

    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));

    expect(video.play).toHaveBeenCalledTimes(1);
  });

  it('cada fotograma pone la tablatura donde dice el vídeo, descontando el principio', async () => {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true, duracionMs: 200_000 });

    estado.ahoraMs = 25_000;
    fotograma(1000);

    expect(hoja.ponerEn).toHaveBeenLastCalledWith(15_000);
    expect(screen.getByText('0:25')).toBeInTheDocument();
  });

  it('antes de que empiece la tablatura, se queda en el principio', async () => {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true });

    estado.ahoraMs = 3000;
    fotograma(1000);

    expect(hoja.ponerEn).toHaveBeenLastCalledWith(0);
  });

  it('el reloj que se lee no se repinta en cada fotograma', async () => {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true, duracionMs: 200_000 });

    estado.ahoraMs = 25_000;
    fotograma(1000);
    estado.ahoraMs = 26_000;
    fotograma(1100);

    expect(screen.getByText('0:25')).toBeInTheDocument();
    expect(hoja.ponerEn).toHaveBeenLastCalledWith(16_000);
  });

  it('parado, los fotogramas no mueven nada', async () => {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true });

    fotograma(1000);

    expect(hoja.ponerEn).not.toHaveBeenCalled();
  });

  it('al desmontar suelta el vídeo', async () => {
    const { unmount } = await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));

    unmount();

    expect(video.destruir).toHaveBeenCalled();
    expect(dejarElVideo).toHaveBeenCalled();
  });
});

describe('moverse por la canción', () => {
  async function sonando() {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true, duracionMs: 200_000 });
  }

  it('la barra lleva el vídeo a donde se suelte', async () => {
    await sonando();

    fireEvent.change(screen.getByRole('slider', { name: 'Por dónde va el vídeo' }), {
      target: { value: '90000' },
    });

    expect(video.irA).toHaveBeenCalledWith(90_000);
    expect(screen.getByText('1:30')).toBeInTheDocument();
  });

  it('un clic en la tablatura lleva el vídeo a ese momento, contando el principio', async () => {
    await sonando();

    para().medio.irA(30_000);

    expect(video.irA).toHaveBeenCalledWith(40_000);
  });

  it('antes de que haya sonado, la tablatura no mueve el vídeo: lo arrancaría', async () => {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true });

    para().medio.irA(30_000);

    expect(video.irA).not.toHaveBeenCalled();
  });

  it('la velocidad da la vuelta: 100, 75, 50 y otra vez 100', async () => {
    await sonando();
    const boton = () => screen.getByRole('button', { name: /^Velocidad/ });

    expect(boton()).toHaveTextContent('100 %');
    fireEvent.click(boton());
    expect(boton()).toHaveTextContent('75 %');
    expect(hoja.ponerVelocidad).toHaveBeenLastCalledWith(0.75);
    fireEvent.click(boton());
    fireEvent.click(boton());
    expect(boton()).toHaveTextContent('100 %');
  });

  it('la velocidad que pide la tablatura se le pone al vídeo', async () => {
    await sonando();

    para().medio.ponerVelocidad(0.5);

    expect(video.ponerVelocidad).toHaveBeenCalledWith(0.5);
  });

  it('sin tablatura abierta, la velocidad se apunta y no se le dice a nadie', async () => {
    estado.abre = 'mal';
    await abierto();

    fireEvent.click(screen.getByRole('button', { name: /^Velocidad/ }));

    expect(hoja.ponerVelocidad).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /^Velocidad/ })).toHaveTextContent('75 %');
  });
});

describe('que coincidan', () => {
  it('«Aquí empieza» apunta el momento del vídeo', async () => {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true });
    estado.ahoraMs = 12_345.6;

    fireEvent.click(screen.getByRole('button', { name: 'Aquí empieza' }));

    expect(alAjustar).toHaveBeenCalledWith({ inicioMs: 12_346, ritmo: 1 });
  });

  it('sin vídeo, «Aquí empieza» espera', async () => {
    await abierto();

    expect(screen.getByRole('button', { name: 'Aquí empieza' })).toBeDisabled();
  });

  it.each([
    ['Un poco antes', { inicioMs: 9950, ritmo: 1 }],
    ['Un poco después', { inicioMs: 10_050, ritmo: 1 }],
    ['Tablatura más lenta', { inicioMs: 10_000, ritmo: 1.002 }],
    ['Tablatura más rápida', { inicioMs: 10_000, ritmo: 0.998 }],
  ])('«%s» ajusta un paso', async (nombre, esperado) => {
    await abierto();

    fireEvent.click(screen.getByRole('button', { name: nombre }));

    expect(alAjustar).toHaveBeenCalledWith(esperado);
  });

  it('dice dónde empieza y a qué ritmo va, con coma', async () => {
    await abierto({ inicioMs: 72_340, ritmo: 1.25 });

    expect(screen.getByText(/Empieza en 1:12,34 · va al 80,0 %/)).toBeInTheDocument();
  });

  it('la coincidencia nueva vale desde el fotograma siguiente', async () => {
    const { rerender } = await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true });

    rerender(
      <Reproductor
        titulo="La de prueba"
        video="aqz-KE-bpKQ"
        fichero={FICHERO}
        pista={0}
        sincronia={{ inicioMs: 20_000, ritmo: 2 }}
        alAjustar={alAjustar}
      />,
    );
    estado.ahoraMs = 30_000;
    fotograma(1000);

    expect(hoja.ponerEn).toHaveBeenLastCalledWith(5000);
  });
});

describe('repetir un trozo', () => {
  async function sonandoEn(ms: number) {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true });
    estado.ahoraMs = ms;
  }

  it('se marca el principio, luego el final, y al llegar vuelve', async () => {
    await sonandoEn(20_000);

    fireEvent.click(screen.getByRole('button', { name: 'Desde aquí' }));
    expect(screen.getByText(/Marcado el principio/)).toBeInTheDocument();

    estado.ahoraMs = 28_000;
    fireEvent.click(screen.getByRole('button', { name: 'Hasta aquí' }));
    expect(screen.getByText('Se repite el trozo marcado.')).toBeInTheDocument();

    estado.ahoraMs = 24_000;
    fotograma(1000);
    expect(video.irA).not.toHaveBeenCalled();

    estado.ahoraMs = 28_100;
    fotograma(1100);
    expect(video.irA).toHaveBeenCalledWith(20_000);
  });

  it('con solo el principio marcado no vuelve', async () => {
    await sonandoEn(20_000);
    fireEvent.click(screen.getByRole('button', { name: 'Desde aquí' }));

    estado.ahoraMs = 90_000;
    fotograma(1000);

    expect(video.irA).not.toHaveBeenCalled();
  });

  it('un final antes del principio no vale', async () => {
    await sonandoEn(20_000);
    fireEvent.click(screen.getByRole('button', { name: 'Desde aquí' }));

    estado.ahoraMs = 15_000;
    fireEvent.click(screen.getByRole('button', { name: 'Hasta aquí' }));

    expect(screen.getByText(/Marcado el principio/)).toBeInTheDocument();
  });

  it('antes de que empiece la tablatura, el principio es el principio', async () => {
    await sonandoEn(2000);
    fireEvent.click(screen.getByRole('button', { name: 'Desde aquí' }));
    estado.ahoraMs = 30_000;
    fireEvent.click(screen.getByRole('button', { name: 'Hasta aquí' }));

    estado.ahoraMs = 30_500;
    fotograma(1000);

    expect(video.irA).toHaveBeenCalledWith(10_000);
  });

  it('«Dejar de repetir» lo quita', async () => {
    await sonandoEn(20_000);
    fireEvent.click(screen.getByRole('button', { name: 'Desde aquí' }));

    fireEvent.click(screen.getByRole('button', { name: 'Dejar de repetir' }));

    expect(screen.queryByText(/Marcado el principio/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dejar de repetir' })).not.toBeInTheDocument();
  });

  it('sin principio marcado, «Hasta aquí» repite desde donde empieza la tablatura', async () => {
    await sonandoEn(30_000);
    fireEvent.click(screen.getByRole('button', { name: 'Hasta aquí' }));

    estado.ahoraMs = 30_200;
    fotograma(1000);

    expect(video.irA).toHaveBeenCalledWith(10_000);
  });
});
