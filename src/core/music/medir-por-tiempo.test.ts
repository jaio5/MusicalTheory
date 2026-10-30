import { describe, expect, it } from 'vitest';

import { parseChordSymbol } from './chord-symbols';
import {
  medirPorTiempo,
  resumenPor,
  resumirBanco,
  tablaDelBanco,
  tramosEscritos,
  tramosTocados,
  type MedidaPorTiempo,
  type SegmentoDeAcorde,
  type TomaDelBanco,
  type TramoDeAcorde,
} from './medir-por-tiempo';
import { leerEtiquetas, medirToma, type TomaEtiquetada } from './medir-tomas';

const acorde = (simbolo: string) => {
  const { root, notes } = parseChordSymbol(simbolo)!;
  return { root, notes };
};

/** Lo que escribe un motor: desde un milisegundo, seguro o con duda. */
function segmento(simbolo: string, at: number, dudoso = false, hasta?: number): SegmentoDeAcorde {
  return {
    ...acorde(simbolo),
    at,
    ...(dudoso ? { score: 0.8, margin: 0.01 } : { score: 0.95, margin: 0.3 }),
    ...(hasta === undefined ? {} : { hasta }),
  };
}

const tocado = (simbolo: string, desde: number, hasta: number): TramoDeAcorde => ({
  acorde: acorde(simbolo),
  desde,
  hasta,
});

describe('los tramos', () => {
  it('lo tocado con sus tiempos sale del CSV, y sin tiempos es nulo', () => {
    const etiquetas = leerEtiquetas(
      'fichero,guitarra,micro,acordes\na,g,m,C@0-2 G@2-4.5\nb,g,m,C G\n',
    );
    expect(tramosTocados(etiquetas.get('a')!)).toEqual([tocado('C', 0, 2), tocado('G', 2, 4.5)]);
    expect(tramosTocados(etiquetas.get('b')!)).toBeNull();
  });

  it('lo escrito se ordena, dura hasta el siguiente o hasta el final, y se recorta', () => {
    const tramos = tramosEscritos(
      [segmento('G', 3000, true), segmento('C', -500), segmento('Am', 9000, false, 20_000)],
      10,
    );
    expect(tramos).toEqual([
      { ...tocado('C', 0, 3), dudoso: false },
      { ...tocado('G', 3, 9), dudoso: true },
      { ...tocado('Am', 9, 10), dudoso: false },
    ]);
  });

  it('un acorde que acaba cuando empieza, o fuera de la grabación, no es un tramo', () => {
    expect(tramosEscritos([segmento('C', 2000, false, 2000), segmento('G', 12_000)], 10)).toEqual(
      [],
    );
  });

  it('sin puntuación, lo escrito es seguro', () => {
    expect(tramosEscritos([{ ...acorde('C'), at: 0 }], 1)[0]!.dudoso).toBe(false);
  });
});

describe('medir por tiempo', () => {
  it('cuenta los segundos bien escritos, exactos y por tríada', () => {
    const medida = medirPorTiempo(
      [tocado('C', 0, 4), tocado('G', 4, 8)],
      tramosEscritos([segmento('C', 0), segmento('G7', 4000)], 10),
      10,
    );
    expect(medida).toMatchObject({
      duracion: 10,
      conAcorde: 8,
      bienExacto: 4,
      bienTriada: 8,
      escritos: 2,
      conDuda: 0,
      segurosYFalsos: 0,
      dudasBienPuestas: 0,
    });
  });

  it('lo tocado más allá de la grabación no cuenta', () => {
    expect(medirPorTiempo([tocado('C', 0, 12)], [], 10).conAcorde).toBe(10);
  });

  it('un tramo está mal si coincide menos de la mitad, y cuenta si llevaba la duda', () => {
    const medida = medirPorTiempo(
      [tocado('C', 0, 4), tocado('G', 4, 8)],
      tramosEscritos(
        [segmento('C', 0), segmento('Am', 3000, true), segmento('F', 6000), segmento('G', 9000)],
        10,
      ),
      10,
    );
    // C bien de 0 a 3; Am mal (con duda); F mal y seguro; G cae donde no sonaba nada.
    expect(medida.bienTriada).toBe(3);
    expect(medida.conDuda).toBe(1);
    expect(medida.dudasBienPuestas).toBe(1);
    expect(medida.segurosYFalsos).toBe(2);
  });
});

/** Una toma del banco hecha a mano: lo tocado, lo oído y cuánto tardó. */
function delBanco(
  forma: TomaEtiquetada['forma'],
  micro: string,
  oidos: SegmentoDeAcorde[],
  conTiempo = true,
): TomaDelBanco {
  const toma = leerEtiquetas(
    `fichero,guitarra,micro,acordes,forma\nx,g,${micro},${conTiempo ? 'C@0-30 G@30-60' : 'C G'},${forma ?? ''}\n`,
  ).get('x')!;
  return {
    toma,
    duracion: 60,
    msDeAnalisis: 600,
    exacto: medirToma(toma.acordes, oidos),
    triada: medirToma(toma.acordes, oidos, 'sharp', 'triada'),
    porTiempo: conTiempo
      ? medirPorTiempo(tramosTocados(toma)!, tramosEscritos(oidos, 60), 60)
      : null,
  };
}

describe('el resumen del banco', () => {
  const comp = delBanco('acompañamiento', 'u87', [segmento('C', 0), segmento('G7', 30_000)]);
  const punteo = delBanco('punteo', 'u87', [
    segmento('C', 0),
    segmento('Em', 10_000, true),
    segmento('G', 20_000),
  ]);
  const propia = delBanco(null, 'movil', [segmento('C', 0), segmento('F', 30_000)], false);

  it('separa los punteos: no tienen acierto, tienen inventados', () => {
    const r = resumirBanco('todo', [comp, punteo]);
    expect(r.tomas).toBe(2);
    expect(r.minutos).toBe(2);
    expect(r.aciertoExacto).toBe(0.5);
    expect(r.aciertoTriada).toBe(1);
    expect(r.porTiempoExacto).toBe(0.5);
    expect(r.porTiempoTriada).toBe(1);
    expect(r.escritos).toBe(2);
    expect(r.conDuda).toBe(0);
    expect(r.fallosConDuda).toBeNull();
    expect(r.segurosYFalsosPorMinuto).toBe(0);
    expect(r.inventadosPorMinuto).toBe(2);
    expect(r.escritosEnPunteoPorMinuto).toBe(3);
    expect(r.msPorSegundo).toBe(10);
  });

  it('sin tiempos, cuenta por orden lo que se puede contar', () => {
    const r = resumirBanco('propias', [propia]);
    expect(r.porTiempoExacto).toBeNull();
    expect(r.aciertoExacto).toBe(0.5);
    expect(r.segurosYFalsosPorMinuto).toBe(1);
    expect(r.fallosConDuda).toBe(0);
    expect(r.inventadosPorMinuto).toBeNull();
  });

  it('sin tomas, todo es nulo y no cero', () => {
    const r = resumirBanco('nada', []);
    expect(r).toMatchObject({
      tomas: 0,
      aciertoExacto: null,
      porTiempoTriada: null,
      conDuda: null,
      segurosYFalsosPorMinuto: null,
      msPorSegundo: null,
    });
  });

  it('por grupos, en orden alfabético', () => {
    const grupos = resumenPor([propia, comp, punteo], (t) => t.micro);
    expect(grupos.map((g) => [g.grupo, g.tomas])).toEqual([
      ['movil', 1],
      ['u87', 2],
    ]);
  });

  it('la tabla alinea las columnas y pone una raya donde no hay de qué', () => {
    const tabla = tablaDelBanco(
      'micro',
      resumenPor([propia, punteo], (t) => t.micro),
    );
    const [cabecera, raya, movil, u87] = tabla.split('\n');
    expect(cabecera).toMatch(/^micro\s+tomas\s+min\s+exacto\s+tríada\s+tiempo exacto/);
    expect(raya).toMatch(/^-+ +-+/);
    expect(movil).toMatch(/^movil\s+1\s+1,0\s+50 %\s+50 %\s+—\s+—/);
    expect(u87).toMatch(/2,0\s+10,0$/);
    const medida: MedidaPorTiempo = punteo.porTiempo!;
    expect(medida.escritos).toBe(3);
  });
});
