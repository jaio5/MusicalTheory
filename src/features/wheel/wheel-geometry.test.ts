import { describe, expect, it } from 'vitest';

import { REPARTOS_DE_FABRICA, TOPES_DEL_BANCO } from '@state/workspace';

import {
  DIANA,
  dianaEnPantalla,
  escalaDesdeElCentro,
  HOLGURA,
  INNER_RADIUS,
  pointAt,
  RING_RADIUS,
} from './WheelOfFifths';

/**
 * Estas pruebas existen por un fallo concreto: `Math.cos` devolvía el último
 * bit distinto en Node y en el navegador, el SVG salía con coordenadas que no
 * coincidían y React abortaba la hidratación. Redondear lo arregla, y esto lo
 * fija para que no vuelva.
 */
describe('coordenadas de la rueda', () => {
  it('no arrastra decimales que dependan de la implementación', () => {
    for (let position = 0; position < 12; position += 1) {
      for (const radius of [104, 66]) {
        const point = pointAt(position, radius);
        expect(Number.isInteger(point.x * 1000)).toBe(true);
        expect(Number.isInteger(point.y * 1000)).toBe(true);
      }
    }
  });

  it('coloca la primera posición justo arriba', () => {
    expect(pointAt(0, 104)).toEqual({ x: 130, y: 26 });
  });

  it('reparte las doce posiciones alrededor del centro', () => {
    const distances = Array.from({ length: 12 }, (_, position) => {
      const point = pointAt(position, 104);
      return Math.hypot(point.x - 130, point.y - 130);
    });

    for (const distance of distances) {
      expect(distance).toBeCloseTo(104, 2);
    }
  });

  it('la sexta posición cae justo enfrente de la primera', () => {
    const top = pointAt(0, 104);
    const bottom = pointAt(6, 104);
    expect(bottom.x).toBeCloseTo(top.x, 2);
    expect(bottom.y).toBeCloseTo(260 - top.y, 2);
  });
});

/**
 * La escala de los anillos sale del render y no solo del efecto.
 *
 * Es otro fallo concreto: la encogía **solo** el efecto de layout, que en el
 * servidor no corre, así que el HTML que llegaba traía los veinticuatro nombres
 * pisados unos encima de otros —«A♯m» encima de «A♭m»— hasta que bajaba el
 * JavaScript. Se veía sin JavaScript y se veía en el primer fotograma.
 */
describe('la escala de los anillos', () => {
  it('el anillo de fuera no se toca', () => {
    expect(escalaDesdeElCentro(1)).toBe('translate(0px, 0px) scale(1)');
  });

  // Encogido a la mitad, el centro se queda donde estaba: si la traslación no
  // compensara, el anillo de dentro se iría a la esquina de arriba.
  it('el de dentro encoge sin moverse del centro', () => {
    expect(escalaDesdeElCentro(0.5)).toBe('translate(65px, 65px) scale(0.5)');
  });

  it('no arrastra decimales que dependan de la implementacion', () => {
    const escrito = escalaDesdeElCentro(66 / 104);
    for (const numero of escrito.match(/[\d.]+/g) ?? []) {
      expect(Number.isInteger(Number(numero) * 1000)).toBe(true);
    }
  });
});

/**
 * Las dianas de las veinticuatro tonalidades: que midan lo mismo y que no se
 * pisen. Se pisaban —el borde de dentro de cada mayor caía siete unidades encima
 * de su relativa menor— y desde fuera no se veía: pulsar la parte baja de la «C»
 * elegía La menor.
 */
describe('las dianas de la rueda', () => {
  const distancia = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  it('dos vecinas del anillo de dentro no se tocan', () => {
    for (let position = 0; position < 12; position += 1) {
      const aqui = pointAt(position, INNER_RADIUS);
      const alLado = pointAt(position + 1, INNER_RADIUS);
      expect(distancia(aqui, alLado)).toBeGreaterThanOrEqual(DIANA + HOLGURA);
    }
  });

  it('una mayor y su relativa menor tampoco, aunque compartan sitio', () => {
    for (let position = 0; position < 12; position += 1) {
      const fuera = pointAt(position, RING_RADIUS);
      const dentro = pointAt(position, INNER_RADIUS);
      expect(distancia(fuera, dentro)).toBeGreaterThanOrEqual(DIANA + HOLGURA);
    }
  });

  it('la de fuera cabe en el lienzo', () => {
    expect(RING_RADIUS + DIANA / 2).toBeLessThanOrEqual(130);
  });
});

/**
 * **Las columnas de escritorio dejan la rueda con dianas de 44** (adr/0158).
 *
 * jsdom no mide, así que se cuenta: el ancho de la columna menos lo que le quita
 * su relleno. Si alguien estrecha una de estas columnas o le da más relleno, esto
 * falla antes de que nadie mida con un navegador.
 */
describe('la rueda en las columnas de escritorio', () => {
  const REM = 16;

  it('a 318 px de rueda la diana mide 44, y a 295 no llegaba', () => {
    expect(dianaEnPantalla(318)).toBeGreaterThanOrEqual(44);
    expect(dianaEnPantalla(295)).toBeLessThan(44);
  });

  it('el área de la tonalidad de componer, de fábrica y en su tope más estrecho', () => {
    // `p-3` a cada lado y el `border-r` del área (`ComposeScreen.tsx`).
    const relleno = 2 * 12 + 1;
    expect(dianaEnPantalla(TOPES_DEL_BANCO.izquierda.min * REM - relleno)).toBeGreaterThanOrEqual(
      44,
    );
    for (const reparto of Object.values(REPARTOS_DE_FABRICA)) {
      expect(dianaEnPantalla(reparto.izquierda * REM - relleno)).toBeGreaterThanOrEqual(44);
    }
  });

  it('la columna del profesor, en su ancho más estrecho', () => {
    // `minmax(22.5rem,32%)` en `ui/Screen` y la tarjeta de la tonalidad, con
    // `px-4` y su borde (`TeacherScreen.tsx`).
    const relleno = 2 * 16 + 2;
    expect(dianaEnPantalla(22.5 * REM - relleno)).toBeGreaterThanOrEqual(44);
  });
});
