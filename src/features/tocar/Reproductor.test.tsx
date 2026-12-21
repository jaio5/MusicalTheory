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
  pistas: [{ indice: 0, nombre: 'Guitarra' }] as { indice: number; nombre: string }[],
  compases: 32,
  duracionMs: () => 64_000,
  // Dos segundos por compás, y el último no suena nunca.
  compasesEnMs: vi.fn(() =>
    Array.from({ length: 32 }, (_, i) =>
      i === 31 ? null : { inicioMs: i * 2000, finMs: (i + 1) * 2000 },
    ),
  ),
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
const mandarElMedio = vi.fn<(elemento: HTMLMediaElement) => typeof video>(() => video);
vi.mock('@media/medio-propio', () => ({
  mandarElMedio: (elemento: HTMLMediaElement) => mandarElMedio(elemento),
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

/**
 * Cambiar de pista (adr/0240): solo con más de una, y solo si quien lo monta
 * sabe qué hacer con el cambio.
 */
describe('la pista', () => {
  const alCambiarDePista = vi.fn();
  const DOS = [
    { indice: 0, nombre: 'Guitarra' },
    { indice: 1, nombre: ' ' },
  ];

  async function conPistas(pistas: typeof DOS, conCambio = true) {
    hoja.pistas = pistas;
    render(
      <Reproductor
        titulo="La de prueba"
        video="aqz-KE-bpKQ"
        fichero={FICHERO}
        pista={0}
        sincronia={SINCRONIA}
        alAjustar={alAjustar}
        {...(conCambio ? { alCambiarDePista } : {})}
      />,
    );
    await act(async () => {});
  }

  afterEach(() => {
    hoja.pistas = [DOS[0]!];
  });

  it('con una sola no se ofrece', async () => {
    await conPistas([DOS[0]!]);
    expect(screen.queryByRole('group', { name: 'La pista' })).not.toBeInTheDocument();
  });

  it('sin quien reciba el cambio, tampoco', async () => {
    await conPistas(DOS, false);
    expect(screen.queryByRole('group', { name: 'La pista' })).not.toBeInTheDocument();
  });

  it('con varias se elige, la que suena marcada, y la que no tiene nombre se numera', async () => {
    await conPistas(DOS);

    expect(screen.getByRole('radio', { name: 'Guitarra' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Pista 2' }));

    expect(alCambiarDePista).toHaveBeenCalledWith(1);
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

  it('«Aquí empieza» se lleva los puntos que quedarían antes del principio', async () => {
    await abierto({
      inicioMs: 0,
      ritmo: 1,
      puntos: [
        { compas: 3, tabMs: 4000, videoMs: 5000 },
        { compas: 9, tabMs: 16_000, videoMs: 20_000 },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true });
    estado.ahoraMs = 6000;

    fireEvent.click(screen.getByRole('button', { name: 'Aquí empieza' }));

    expect(alAjustar).toHaveBeenCalledWith({
      inicioMs: 6000,
      ritmo: 1,
      puntos: [{ compas: 9, tabMs: 16_000, videoMs: 20_000 }],
    });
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

describe('con un vídeo o un sonido del equipo', () => {
  const soltar = vi.fn();

  function pintarCon(propio: Blob) {
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:del-equipo', revokeObjectURL: soltar });
    return render(
      <Reproductor
        titulo="La de prueba"
        video=""
        propio={propio}
        fichero={FICHERO}
        pista={0}
        sincronia={SINCRONIA}
        alAjustar={alAjustar}
      />,
    );
  }

  it('está en la página desde el principio, sin marco y sin pedirle nada a nadie', async () => {
    const { container } = pintarCon(new Blob([], { type: 'video/mp4' }));
    await act(async () => {});

    const elemento = container.querySelector('video')!;
    expect(elemento.getAttribute('src')).toBe('blob:del-equipo');
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.queryByText(/YouTube/)).not.toBeInTheDocument();
    expect(mandarElMedio).toHaveBeenCalledWith(elemento);
    expect(mandarElVideo).not.toHaveBeenCalled();
  });

  it('«Tocar» lo arranca, y la tablatura le sigue como al de YouTube', async () => {
    pintarCon(new Blob([], { type: 'video/mp4' }));
    await act(async () => {});

    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    expect(video.play).toHaveBeenCalledTimes(1);

    elVideoDice({ listo: true, sonando: true });
    estado.ahoraMs = 14_000;
    fotograma(1000);

    expect(hoja.ponerEn).toHaveBeenLastCalledWith(4000);
  });

  it('un sonido no deja el hueco del vídeo, y sigue sonando el elemento', async () => {
    const { container } = pintarCon(new Blob([], { type: 'audio/mpeg' }));
    await act(async () => {});

    expect(container.querySelector('video')!.parentElement!.parentElement).toHaveClass('hidden');
  });

  it('si el navegador no sabe reproducirlo, lo dice; y si luego sí, lo quita', async () => {
    const { container } = pintarCon(new Blob([], { type: 'video/x-raro' }));
    await act(async () => {});
    const hueco = container.querySelector('video')!.parentElement!.parentElement;
    expect(hueco).not.toHaveClass('hidden');

    elVideoDice({ fallo: true });
    expect(screen.getByText(/no sabe reproducir ese fichero/)).toBeInTheDocument();
    expect(hueco).toHaveClass('hidden');

    elVideoDice({ fallo: false });
    expect(screen.queryByText(/no sabe reproducir ese fichero/)).not.toBeInTheDocument();
  });

  it('al irse suelta la dirección del fichero y deja de mandarlo', async () => {
    const { unmount } = pintarCon(new Blob([], { type: 'video/mp4' }));
    await act(async () => {});

    unmount();

    expect(soltar).toHaveBeenCalledWith('blob:del-equipo');
    expect(video.destruir).toHaveBeenCalled();
  });
});

describe('repetir un trozo', () => {
  /** Suena, y la tablatura va por ese compás. La sincronía empieza en el 0:10. */
  async function sonandoEnElCompas(compas: number) {
    await abierto();
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true });
    enElCompas(compas);
  }

  function enElCompas(compas: number) {
    act(() => (estado.alMoverse as (d: unknown) => void)({ compas, ms: 0 }));
  }

  const pulsar = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  it('se marca el compás del principio, luego el del final, y al acabar ese vuelve', async () => {
    await sonandoEnElCompas(5);

    pulsar('Desde este compás');
    expect(screen.getByText('Se repite el compás 5.')).toBeInTheDocument();

    enElCompas(8);
    pulsar('Hasta este compás');
    expect(screen.getByText('Se repiten los compases 5 a 8.')).toBeInTheDocument();

    // El 8 acaba a los 16 s de la tablatura: 0:26 del vídeo.
    estado.ahoraMs = 25_900;
    fotograma(1000);
    expect(video.irA).not.toHaveBeenCalled();

    estado.ahoraMs = 26_000;
    fotograma(1100);
    expect(video.irA).toHaveBeenCalledWith(18_000);
  });

  it('«Hasta este compás» sin principio repite ese compás solo', async () => {
    await sonandoEnElCompas(3);

    pulsar('Hasta este compás');

    expect(screen.getByText('Se repite el compás 3.')).toBeInTheDocument();
  });

  it('un final antes del principio se lleva el principio consigo', async () => {
    await sonandoEnElCompas(5);
    pulsar('Desde este compás');

    enElCompas(2);
    pulsar('Hasta este compás');

    expect(screen.getByText('Se repite el compás 2.')).toBeInTheDocument();
  });

  it('un principio después del final se lleva el final consigo', async () => {
    await sonandoEnElCompas(2);
    pulsar('Hasta este compás');

    enElCompas(6);
    pulsar('Desde este compás');

    expect(screen.getByText('Se repite el compás 6.')).toBeInTheDocument();
  });

  it('los dos extremos se corrigen de compás en compás, sin cruzarse ni salirse', async () => {
    await sonandoEnElCompas(1);
    pulsar('Desde este compás');
    expect(screen.getByRole('button', { name: 'Empezar un compás antes' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Empezar un compás después' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Acabar un compás antes' })).toBeDisabled();

    pulsar('Acabar un compás después');
    pulsar('Acabar un compás después');
    expect(screen.getByText('Se repiten los compases 1 a 3.')).toBeInTheDocument();
    expect(screen.getByText('Empieza en el 1')).toBeInTheDocument();
    expect(screen.getByText('Acaba en el 3')).toBeInTheDocument();

    pulsar('Empezar un compás después');
    pulsar('Acabar un compás antes');
    expect(screen.getByText('Se repite el compás 2.')).toBeInTheDocument();

    pulsar('Empezar un compás antes');
    expect(screen.getByText('Se repiten los compases 1 a 2.')).toBeInTheDocument();
  });

  it('un compás que no suena nunca no entra en el trozo', async () => {
    await sonandoEnElCompas(31);
    pulsar('Desde este compás');

    pulsar('Acabar un compás después');
    expect(screen.getByText('Se repite el compás 31.')).toBeInTheDocument();

    enElCompas(32);
    pulsar('Desde este compás');
    expect(screen.getByText('Se repite el compás 31.')).toBeInTheDocument();
  });

  it('en el último compás no se puede acabar más tarde', async () => {
    hoja.compasesEnMs.mockReturnValueOnce(
      Array.from({ length: 32 }, (_, i) => ({ inicioMs: i * 2000, finMs: (i + 1) * 2000 })),
    );
    await sonandoEnElCompas(32);

    pulsar('Desde este compás');

    expect(screen.getByRole('button', { name: 'Acabar un compás después' })).toBeDisabled();
  });

  it('un trozo que acabaría antes de empezar se deja como estaba', async () => {
    await sonandoEnElCompas(4);
    pulsar('Desde este compás');
    // Un fichero con saltos: el 5 suena antes que el 4.
    hoja.compasesEnMs.mockReturnValueOnce(
      Array.from({ length: 32 }, (_, i) => ({ inicioMs: (31 - i) * 2000, finMs: (32 - i) * 2000 })),
    );

    pulsar('Acabar un compás después');

    expect(screen.getByText('Se repite el compás 4.')).toBeInTheDocument();
  });

  it('se puede marcar antes de pedir el vídeo', async () => {
    await abierto();

    pulsar('Desde este compás');

    expect(screen.getByText('Se repite el compás 1.')).toBeInTheDocument();
  });

  it('«Dejar de repetir» lo quita', async () => {
    await sonandoEnElCompas(5);
    pulsar('Desde este compás');

    pulsar('Dejar de repetir');

    expect(screen.queryByText('Se repite el compás 5.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dejar de repetir' })).not.toBeInTheDocument();
    estado.ahoraMs = 90_000;
    fotograma(1000);
    expect(video.irA).not.toHaveBeenCalled();
  });
});

describe('si más adelante se descoloca', () => {
  /** Abierta, con el vídeo sonando en `ahoraMs` y la marca en el compás que se diga. */
  async function sonando(sincronia: Sincronia, ahoraMs: number, compas: number) {
    await abierto(sincronia);
    fireEvent.click(screen.getByRole('button', { name: 'Tocar' }));
    elVideoDice({ listo: true, sonando: true });
    estado.ahoraMs = ahoraMs;
    act(() => (estado.alMoverse as (d: { compas: number }) => void)({ compas }));
  }

  it('clava el compás que suena al momento del vídeo', async () => {
    await sonando(SINCRONIA, 21_000.4, 9);

    fireEvent.click(screen.getByRole('button', { name: 'Aquí empieza el compás 9' }));

    expect(alAjustar).toHaveBeenCalledWith({
      ...SINCRONIA,
      puntos: [{ compas: 9, tabMs: 16_000, videoMs: 21_000 }],
    });
  });

  it('se puede elegir otro compás antes de clavarlo, y luego vuelve al que suena', async () => {
    await sonando(SINCRONIA, 21_000, 9);

    fireEvent.click(screen.getByRole('button', { name: 'Elegir el compás de después' }));
    fireEvent.click(screen.getByRole('button', { name: 'Elegir el compás de después' }));
    fireEvent.click(screen.getByRole('button', { name: 'Elegir el compás de antes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aquí empieza el compás 10' }));

    expect(alAjustar).toHaveBeenCalledWith({
      ...SINCRONIA,
      puntos: [{ compas: 10, tabMs: 18_000, videoMs: 21_000 }],
    });
    expect(screen.getByRole('button', { name: 'Aquí empieza el compás 9' })).toBeInTheDocument();
  });

  it('no se elige antes del primero ni después del último', async () => {
    await sonando(SINCRONIA, 21_000, 1);
    expect(screen.getByRole('button', { name: 'Elegir el compás de antes' })).toBeDisabled();

    act(() => (estado.alMoverse as (d: { compas: number }) => void)({ compas: 32 }));
    expect(screen.getByRole('button', { name: 'Elegir el compás de después' })).toBeDisabled();
  });

  it('antes del principio no se clava, y lo dice', async () => {
    await sonando({ inicioMs: 30_000, ritmo: 1 }, 21_000, 9);

    fireEvent.click(screen.getByRole('button', { name: 'Aquí empieza el compás 9' }));

    expect(alAjustar).not.toHaveBeenCalled();
    expect(screen.getByText(/Ahí no se puede fijar/)).toBeInTheDocument();
  });

  it('un compás que no suena nunca tampoco', async () => {
    await sonando(SINCRONIA, 21_000, 32);

    fireEvent.click(screen.getByRole('button', { name: 'Aquí empieza el compás 32' }));

    expect(alAjustar).not.toHaveBeenCalled();
    expect(screen.getByText(/Ahí no se puede fijar/)).toBeInTheDocument();
  });

  it('sin vídeo, espera', async () => {
    await abierto();

    expect(screen.getByRole('button', { name: 'Aquí empieza el compás 1' })).toBeDisabled();
  });

  it('sin tablatura abierta no hay compás que clavar', async () => {
    estado.abre = 'mal';
    await abierto();

    expect(screen.getByRole('button', { name: /^Aquí empieza el compás/ })).toBeDisabled();
  });

  it('cada punto se ve, se retoca y se quita', async () => {
    const conPuntos: Sincronia = {
      ...SINCRONIA,
      puntos: [
        { compas: 9, tabMs: 16_000, videoMs: 21_350 },
        { compas: 17, tabMs: 32_000, videoMs: 40_000 },
      ],
    };
    await abierto(conPuntos);

    expect(screen.getByText('Compás 9 en 0:21,35')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'El compás 9, un poco antes' }));
    expect(alAjustar).toHaveBeenLastCalledWith({
      ...conPuntos,
      puntos: [{ compas: 9, tabMs: 16_000, videoMs: 21_300 }, conPuntos.puntos![1]],
    });

    fireEvent.click(screen.getByRole('button', { name: 'El compás 17, un poco después' }));
    expect(alAjustar).toHaveBeenLastCalledWith({
      ...conPuntos,
      puntos: [conPuntos.puntos![0], { compas: 17, tabMs: 32_000, videoMs: 40_050 }],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Quitar el punto del compás 9' }));
    expect(alAjustar).toHaveBeenLastCalledWith({ ...conPuntos, puntos: [conPuntos.puntos![1]] });
  });

  it('con todos los que caben, lo dice y no deja clavar otro', async () => {
    await abierto({
      inicioMs: 0,
      ritmo: 1,
      puntos: Array.from({ length: 16 }, (_, i) => ({
        compas: i + 2,
        tabMs: (i + 1) * 2000,
        videoMs: (i + 1) * 2000,
      })),
    });
    elVideoDice({ listo: true });

    expect(screen.getByText('Caben 16 puntos: quita alguno.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Aquí empieza el compás/ })).toBeDisabled();
  });
});
