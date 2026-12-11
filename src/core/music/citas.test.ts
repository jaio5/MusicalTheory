import { describe, expect, it } from 'vitest';

import { CITAS, citaDe, citasDe } from './citas';
import { STYLE_IDS } from './styles';

/**
 * Las frases de músicos (adr/0196). Lo que se fija es lo que las hace de fiar:
 * cada una con autor, obra y dónde se comprobó, y ningún estilo sin frase.
 */
describe('las frases de músicos', () => {
  it('cada una tiene autor, obra, comprobación y texto que acaba en punto', () => {
    expect(new Set(CITAS.map((cita) => cita.id)).size).toBe(CITAS.length);
    for (const cita of CITAS) {
      expect(cita.autor).not.toBe('');
      expect(cita.fuente).toMatch(/\d{4}/);
      expect(cita.comprobada).toMatch(/^https:\/\/(en|es)\.wikiquote\.org\/wiki\//);
      expect(cita.texto).toMatch(/[.]$/);
      if (cita.original !== null) {
        expect(cita.original.idioma).toBe('en');
        expect(cita.original.texto).not.toBe(cita.texto);
      }
    }
  });

  it('la de segunda mano lo dice, y la de Paco de Lucía va en su idioma', () => {
    const paco = CITAS.find((cita) => cita.id === 'paco-tradicion')!;
    expect(paco.citada).toBe(true);
    expect(paco.original).toBeNull();
    expect(CITAS.find((cita) => cita.id === 'dylan-las-rimas')!.citada).toBe(false);
  });

  it('las cortas: un consejo se lee de un vistazo', () => {
    for (const cita of CITAS) {
      expect(cita.texto.split(' ').length, cita.id).toBeLessThanOrEqual(25);
    }
  });

  it('todos los estilos tienen frases, las suyas primero', () => {
    for (const estilo of STYLE_IDS) {
      expect(citasDe(estilo).length, estilo).toBeGreaterThanOrEqual(2);
    }
    expect(citasDe('flamenco')[0]!.autor).toBe('Paco de Lucía');
    expect(citasDe('jazz').map((cita) => cita.autor)).toContain('Charlie Parker');
    expect(citasDe('cine').every((cita) => cita.estilos === 'todos')).toBe(true);
  });

  it('dar la vuelta vuelve a empezar, también hacia atrás', () => {
    const lista = citasDe('rock');
    expect(citaDe('rock', 0)).toBe(lista[0]);
    expect(citaDe('rock', lista.length)).toBe(lista[0]);
    expect(citaDe('rock', -1)).toBe(lista.at(-1));
    expect(citaDe('rock', 1.7)).toBe(lista[1]);
  });
});
