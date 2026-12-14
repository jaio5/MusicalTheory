// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BADGES, COURSES } from '@core/music';

import {
  CELEBRACION,
  IMAGEN_DE_LA_VINETA,
  INSIGNIA,
  MEDALLAS_CON_INSIGNIA,
  VINETA,
} from './arte-pixeles';
import { DURACION_DE_LA_CELEBRACION, EscenaDeCelebracion } from './EscenaDeCelebracion';
import { Insignia } from './Insignia';
import { PALETA_DE_LA_SALA } from './paleta-de-la-sala';
import { Viñeta } from './Vineta';

/*
 * Lo que Next hace con un `import` de PNG —la URL con su huella y las medidas—, a
 * mano: en las pruebas Vite devolvería solo la ruta, y lo que se mira aquí es lo
 * que llega al navegador. Las medidas de verdad las comprueba el bloque de las
 * imágenes, leyendo los ficheros.
 */
function png(nombre: string, ancho: number, alto: number) {
  return {
    default: { src: `/_next/static/media/${nombre}.huella.png`, width: ancho, height: alto },
  };
}
vi.mock('./_arte/vineta-elemental-1.png', () => png('vineta-elemental-1', 160, 64));
vi.mock('./_arte/vineta-elemental-2.png', () => png('vineta-elemental-2', 160, 64));
vi.mock('./_arte/vineta-elemental-3.png', () => png('vineta-elemental-3', 160, 64));
vi.mock('./_arte/vineta-elemental-4.png', () => png('vineta-elemental-4', 160, 64));
vi.mock('./_arte/vineta-profesional-1.png', () => png('vineta-profesional-1', 160, 64));
vi.mock('./_arte/vineta-profesional-2.png', () => png('vineta-profesional-2', 160, 64));
vi.mock('./_arte/vineta-profesional-3.png', () => png('vineta-profesional-3', 160, 64));
vi.mock('./_arte/vineta-profesional-4.png', () => png('vineta-profesional-4', 160, 64));
vi.mock('./_arte/vineta-profesional-5.png', () => png('vineta-profesional-5', 160, 64));
vi.mock('./_arte/vineta-profesional-6.png', () => png('vineta-profesional-6', 160, 64));
vi.mock('./_arte/insignias.png', () => png('insignias', 240, 32));
vi.mock('./_arte/celebracion.png', () => png('celebracion', 672, 72));

afterEach(cleanup);

const AQUI = dirname(fileURLToPath(import.meta.url));

function leer(ruta: string): string {
  return readFileSync(resolve(AQUI, ruta), 'utf8');
}

/** Lo que dice la cabecera de un PNG: ancho, alto y los colores de su paleta. */
function cabecera(fichero: string): { ancho: number; alto: number; colores: string[] } {
  const datos = readFileSync(resolve(AQUI, '_arte', fichero));
  const colores: string[] = [];
  let i = 8;
  while (i < datos.length) {
    const largo = datos.readUInt32BE(i);
    const tipo = datos.toString('latin1', i + 4, i + 8);
    if (tipo === 'PLTE') {
      for (let j = 0; j < largo; j += 3) {
        const [r, g, b] = [datos[i + 8 + j]!, datos[i + 9 + j]!, datos[i + 10 + j]!];
        colores.push(`#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`);
      }
    }
    i += largo + 12;
  }
  return { ancho: datos.readUInt32BE(16), alto: datos.readUInt32BE(20), colores };
}

describe('hay arte para todo', () => {
  it('una viñeta por curso, ni una de más', () => {
    expect(Object.keys(IMAGEN_DE_LA_VINETA).sort()).toEqual(
      COURSES.map((curso) => curso.id).sort(),
    );
  });

  it('una insignia por medalla, ni una de más', () => {
    expect([...MEDALLAS_CON_INSIGNIA].sort()).toEqual(BADGES.map((medalla) => medalla.id).sort());
  });
});

/**
 * Las imágenes miden lo que dice el módulo, y **cada píxel es un color de
 * `paleta-de-la-sala.ts`**: el arte tiene su paleta cerrada, que fue la de la
 * interfaz hasta el adr/0201. El índice 0 de cada
 * paleta es el transparente y no cuenta.
 */
describe('las imágenes', () => {
  const DE_LOS_TOKENS = new Set(
    Object.values(PALETA_DE_LA_SALA).map((color) => color.toLowerCase()),
  );

  const MEDIDAS: Array<[string, number, number]> = [
    ...Object.keys(IMAGEN_DE_LA_VINETA).map((curso): [string, number, number] => [
      `vineta-${curso}.png`,
      VINETA.ancho,
      VINETA.alto,
    ]),
    ['insignias.png', INSIGNIA.lado * MEDALLAS_CON_INSIGNIA.length, INSIGNIA.lado * 2],
    ['celebracion.png', CELEBRACION.ancho * CELEBRACION.fotogramas, CELEBRACION.alto],
  ];

  it.each(MEDIDAS)('%s mide lo que dice el módulo', (fichero, ancho, alto) => {
    expect(cabecera(fichero)).toMatchObject({ ancho, alto });
  });

  it.each(MEDIDAS)('%s solo usa colores de la paleta', (fichero) => {
    const [, ...colores] = cabecera(fichero).colores;
    expect(colores.length).toBeGreaterThan(0);
    for (const color of colores) {
      expect(DE_LOS_TOKENS, `${color} en ${fichero}`).toContain(color);
    }
  });

  it('no hay imágenes que no use nadie', () => {
    expect(readdirSync(resolve(AQUI, '_arte')).sort()).toEqual(
      MEDIDAS.map(([fichero]) => fichero).sort(),
    );
  });

  /** Un curso pinta una viñeta y unas pocas insignias: lo que se descarga es poco. */
  it('pesan poco', () => {
    for (const [fichero] of MEDIDAS) {
      expect(statSync(resolve(AQUI, '_arte', fichero)).size, fichero).toBeLessThan(4096);
    }
  });
});

describe('Viñeta', () => {
  it('pinta la de su curso a ×2, de adorno', () => {
    const { container } = render(<Viñeta curso="elemental-3" />);
    const vineta = container.querySelector('[data-vineta="elemental-3"]') as HTMLElement;

    expect(vineta).toHaveAttribute('aria-hidden', 'true');
    expect(vineta).toHaveClass('pixel-arte');
    expect(vineta.style.width).toBe('320px');
    expect(vineta.style.height).toBe('128px');
    expect(vineta.style.backgroundImage).toContain('vineta-elemental-3.huella.png');
  });

  it('respeta la escala, siempre entera, y las clases', () => {
    const { container } = render(<Viñeta curso="profesional-6" escala={3} className="mx-auto" />);
    const vineta = container.querySelector('[data-vineta]') as HTMLElement;

    expect(vineta.style.width).toBe('480px');
    expect(vineta.style.height).toBe('192px');
    expect(vineta).toHaveClass('mx-auto');
  });

  it('un curso sin viñeta no pinta nada', () => {
    const { container } = render(<Viñeta curso="no-existe" />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe('Insignia', () => {
  it('es adorno a ×4, con su recorte de la hoja', () => {
    const { container } = render(<Insignia medalla="primer-paso" />);
    const insignia = container.querySelector('[data-insignia="primer-paso"]') as HTMLElement;

    expect(insignia).toHaveAttribute('aria-hidden', 'true');
    expect(insignia).toHaveAttribute('data-ganada');
    expect(insignia.style.width).toBe('64px');
    expect(insignia.style.backgroundSize).toBe('960px 128px');
    expect(insignia.style.backgroundPosition).toBe('0px 0px');
    expect(insignia.style.backgroundImage).toContain('insignias.huella.png');
  });

  it('la que falta es la fila de abajo, en la columna de su medalla', () => {
    const { container } = render(<Insignia medalla="meta-diaria" ganada={false} escala={2} />);
    const insignia = container.querySelector('[data-insignia]') as HTMLElement;
    const columna = MEDALLAS_CON_INSIGNIA.indexOf('meta-diaria');

    expect(insignia).not.toHaveAttribute('data-ganada');
    expect(insignia.style.backgroundPosition).toBe(`${-columna * 32}px -32px`);
  });

  it('con nombre es una imagen que se anuncia', () => {
    render(<Insignia medalla="racha-siete" nombre="Siete días" className="shrink-0" />);

    expect(screen.getByRole('img', { name: 'Siete días' })).toHaveClass('pixel-arte', 'shrink-0');
  });
});

describe('EscenaDeCelebracion', () => {
  it('pinta la sala a ×3 con el profesor celebrando encima del ampli, de adorno', () => {
    const { container } = render(<EscenaDeCelebracion momento="leccion" />);
    const escena = container.firstElementChild as HTMLElement;

    expect(escena).toHaveAttribute('aria-hidden', 'true');
    expect(escena).toHaveAttribute('data-momento', 'leccion');
    expect(escena.style.width).toBe(`${CELEBRACION.ancho * 3}px`);
    expect(escena.style.getPropertyValue('--pixel')).toBe('3px');
    expect(escena.style.getPropertyValue('--duracion')).toBe('600ms');

    const sala = container.querySelector('.escena-celebracion-sala') as HTMLElement;
    expect(sala.style.backgroundImage).toContain('celebracion.huella.png');
    expect(sala.style.backgroundSize).toBe(
      `${CELEBRACION.ancho * CELEBRACION.fotogramas * 3}px ${CELEBRACION.alto * 3}px`,
    );

    const profesor = container.querySelector('.escena-celebracion-mascota') as HTMLElement;
    expect(profesor.style.left).toBe(`${CELEBRACION.mascota.x * 3}px`);
    expect(profesor.style.width).toBe('96px');
    // El profesor no se anuncia: la escena entera es adorno.
    expect(screen.queryByRole('img')).toBeNull();
    expect(profesor.querySelector('svg path[style*="cristal-encendido"]')).not.toBeNull();
  });

  it('la de la unidad dura un segundo y respeta la escala', () => {
    const { container } = render(
      <EscenaDeCelebracion momento="unidad" escala={2} className="mx-auto" />,
    );
    const escena = container.firstElementChild as HTMLElement;

    expect(escena.style.getPropertyValue('--duracion')).toBe(
      `${DURACION_DE_LA_CELEBRACION.unidad}ms`,
    );
    expect(escena.style.height).toBe(`${CELEBRACION.alto * 2}px`);
    expect(escena).toHaveClass('escena-celebracion', 'mx-auto');
  });
});

/**
 * La hoja de estilos del arte: lo que se mueve va a saltos, solo con movimiento
 * aceptado, y el profesor de la celebración lleva los colores del oscuro.
 */
describe('la hoja del arte', () => {
  const HOJA = leer('arte-de-pixel.css');

  it('los saltos de la sala son los fotogramas menos el de partida', () => {
    expect(HOJA).toContain(`steps(${CELEBRACION.fotogramas - 1}, end)`);
  });

  it('las animaciones solo se piden con movimiento aceptado', () => {
    const fuera = HOJA.replace(
      /@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/,
      '',
    );
    expect(fuera).not.toMatch(/\banimation(-name)?:/);
  });

  it('el profesor de la sala lleva los colores del tema oscuro', () => {
    const GLOBALS = leer('../app/globals.css');
    // El bloque de la mascota en el oscuro, que es el de casa: el que declara su contorno.
    const oscuro =
      [...GLOBALS.matchAll(/:root,\s*:root\[data-tema='oscuro'\] \{([^}]*)\}/g)]
        .map(([, cuerpo]) => cuerpo!)
        .find((cuerpo) => cuerpo.includes('--mascota-contorno')) ?? '';
    const enLaHoja = [...HOJA.matchAll(/--(mascota-[a-z-]+):\s*(#[0-9a-f]{6});/g)];

    expect(enLaHoja.length).toBe(4);
    for (const [, nombre, valor] of enLaHoja) {
      expect(oscuro, nombre).toContain(`--${nombre}: ${valor};`);
    }
  });
});
