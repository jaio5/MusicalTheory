import { describe, expect, it } from 'vitest';

import { ideaDeEjemplo } from './idea-de-ejemplo';
import type { SalidasRequest } from './peticion';

/**
 * La idea de ejemplo de quien no tiene el plan: la construye el dominio en el
 * navegador, sin la ruta, y pasa el mismo validador que una pedida (adr/0153).
 */
const POP: SalidasRequest = {
  key: { tonic: 'C', mode: 'major' },
  progression: [
    { degree: 'I', beats: 4 },
    { degree: 'V', beats: 4 },
    { degree: 'vi', beats: 4 },
    { degree: 'IV', beats: 4 },
  ],
  kind: 'continuar',
  rumbo: 'seguir',
  role: 'estrofa',
  estilo: 'pop',
  pulsosPorCompas: 4,
};

describe('la idea de ejemplo', () => {
  it('es una idea entera sobre tu canción, escrita por la aplicación', () => {
    const idea = ideaDeEjemplo(POP);

    expect(idea).not.toBeNull();
    expect(idea!.origen).toBe('dominio');
    expect(idea!.title).not.toMatch(/Sin IA/);
    expect(idea!.consejo.prueba).not.toBe('');
    // Sigue lo tuyo: lo tuyo va delante, tal cual.
    expect(idea!.sections[0]!.yours).toBe(true);
    expect(idea!.steps.slice(0, 4).map((step) => step.degree)).toEqual(['I', 'V', 'vi', 'IV']);
  });

  it('sin nada que proponer, nula', () => {
    expect(ideaDeEjemplo({ ...POP, progression: [] })).toBeNull();
  });
});
