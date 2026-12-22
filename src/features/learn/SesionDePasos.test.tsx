// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WebAudioProgressionPlayer } from '@audio/progression-player';
import {
  earExercises,
  findUnit,
  lessonNotes,
  midiToFrequency,
  UNIT_ORDER,
  type EarExercise,
  type Ejercicio,
  type Origen,
  type Paso,
  type PasoDeEjercicio,
} from '@core/music';
import { useSessionStore } from '@state/session-store';

import { createArpeggioExercise, createExercise, HOLD_MS } from './exercise';
import { resumenDePasos, SesionDePasos } from './SesionDePasos';

const acierto = vi.fn(async () => true);
vi.mock('@state/avisos-sonoros', () => ({
  useAvisosSonoros: () => ({ acierto, leccionHecha: vi.fn(), unidadCerrada: vi.fn() }),
}));

/**
 * El repaso y la práctica del día, como una lección: pasos sueltos con la barra,
 * «Comprobar», la hoja de respuesta y lo fallado al final.
 */

function paso(id: string, ejercicio: Ejercicio, origen: Origen | null = null): PasoDeEjercicio {
  return { clase: 'ejercicio', id, origen, ejercicio };
}

const DE_LA_COLA = { unitId: 'e1-notas', index: 0 };

const ELEGIR = paso(
  'elegir:1',
  {
    tipo: 'elegir',
    enunciado: '¿Qué nota es la tónica de C mayor?',
    opciones: [
      { text: 'C', correct: true },
      { text: 'D', correct: false },
    ],
    porque: 'La tónica da nombre a la tonalidad.',
  },
  DE_LA_COLA,
);

const OTRA = paso('elegir:2', {
  tipo: 'elegir',
  enunciado: '¿Cuántas notas tiene la escala mayor?',
  opciones: [
    { text: 'Siete, sin contar la octava', correct: true },
    { text: 'Cinco', correct: false },
  ],
  porque: 'Siete notas, una de cada letra.',
});

const OIDO: EarExercise = earExercises(
  (findUnit('e2-oido-intervalos')!.unit as { ear: Parameters<typeof earExercises>[0] }).ear,
  0,
  'major',
)[0]!;

function pintar(pasos: readonly Paso[], conApuntes = true) {
  const onAcierto = vi.fn();
  const onFallo = vi.fn();
  const onTerminar = vi.fn();
  const onSalir = vi.fn();
  render(
    <SesionDePasos
      pasos={pasos}
      tonic={0}
      mode="major"
      {...(conApuntes ? { onAcierto, onFallo } : {})}
      onTerminar={onTerminar}
      onSalir={onSalir}
    />,
  );
  return { onAcierto, onFallo, onTerminar, onSalir };
}

const opcion = (nombre: string | RegExp) =>
  within(screen.getByRole('group', { name: /./ })).getByRole('button', { name: nombre });

beforeEach(() => {
  acierto.mockClear();
});

describe('una sesión de pasos', () => {
  it('se comprueba, dice el porqué, suena el acierto y sigue hasta el final', async () => {
    const { onAcierto, onTerminar } = pintar([ELEGIR, OTRA]);

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Paso 1 de 2');
    // Sin nada elegido, «Comprobar» dice qué falta en vez de estar apagado.
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByText('Elige una respuesta primero.')).toBeInTheDocument();

    await userEvent.click(opcion('C'));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));

    expect(screen.getByText('Eso es.')).toBeInTheDocument();
    expect(screen.getByText('La tónica da nombre a la tonalidad.')).toBeInTheDocument();
    expect(onAcierto).toHaveBeenCalledWith(DE_LA_COLA);
    expect(acierto).toHaveBeenCalledWith(0);

    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    // El foco va al enunciado del paso nuevo.
    expect(screen.getByRole('heading', { name: /Cuántas notas/ })).toHaveFocus();

    await userEvent.click(opcion(/Siete/));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    // Rota: el segundo acierto no dice lo mismo que el primero.
    expect(screen.getByText('Exacto.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(onTerminar).toHaveBeenCalledTimes(1);
    expect(onTerminar).toHaveBeenCalledWith(
      expect.objectContaining({ total: 2, aLaPrimera: 2, fallados: 0, saltados: 0 }),
    );
  });

  it('lo fallado dice la buena, vuelve al final una vez avisado y se apunta', async () => {
    const { onFallo, onAcierto, onTerminar } = pintar([ELEGIR, OTRA]);

    await userEvent.click(opcion('D'));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));

    expect(screen.getByText('La buena era «C».')).toBeInTheDocument();
    expect(screen.getByText('Vuelve al final de la lección.')).toBeInTheDocument();
    expect(onFallo).toHaveBeenCalledWith(DE_LA_COLA);
    expect(acierto).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    // La barra no avanza: lo fallado sigue por hacer, al final.
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Paso 1 de 2');

    // La otra, fallada también: ya no se repite el aviso de que vuelve.
    await userEvent.click(opcion('Cinco'));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.queryByText('Vuelve al final de la lección.')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    // Vuelve la primera, y ahora se acierta.
    expect(screen.getByRole('heading', { name: /tónica/ })).toBeInTheDocument();
    await userEvent.click(opcion('C'));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(onAcierto).toHaveBeenCalledWith(DE_LA_COLA);

    await userEvent.click(opcion(/Siete/));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(onTerminar).toHaveBeenCalledWith(
      expect.objectContaining({ total: 2, aLaPrimera: 0, fallados: 2, saltados: 0 }),
    );
  });

  it('sin quien apunte, no se apunta nada y sigue igual', async () => {
    const { onTerminar } = pintar([ELEGIR], false);

    await userEvent.click(opcion('D'));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await userEvent.click(opcion('C'));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(onTerminar).toHaveBeenCalledWith(
      expect.objectContaining({ total: 1, aLaPrimera: 0, fallados: 1, saltados: 0 }),
    );
  });

  it('sin volver, como en el simulacro: lo fallado no vuelve y se dice lo que se pierde al dejarlo', async () => {
    const onTerminar = vi.fn();
    const onSalir = vi.fn();
    render(
      <SesionDePasos
        pasos={[ELEGIR, OTRA]}
        tonic={0}
        mode="major"
        sinVolver
        alDejar="El simulacro no se guarda."
        onTerminar={onTerminar}
        onSalir={onSalir}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Dejarlo' }));
    expect(screen.getByText('¿Lo dejas? El simulacro no se guarda.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Seguir' }));

    await userEvent.click(opcion('D'));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    // Dice la buena, pero no que vuelva: en un examen no se repite.
    expect(screen.getByText('La buena era «C».')).toBeInTheDocument();
    expect(screen.queryByText('Vuelve al final de la lección.')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Paso 2 de 2');

    await userEvent.click(opcion(/Siete/));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(onTerminar).toHaveBeenCalledWith({
      total: 2,
      aLaPrimera: 1,
      fallados: 1,
      saltados: 0,
      idsFallados: ['elegir:1'],
      idsSaltados: [],
    });
  });

  it('tres seguidas se cuentan arriba', async () => {
    const pasos = [1, 2, 3, 4].map((n) => ({ ...OTRA, id: `elegir:${n}` }));
    pintar(pasos);

    for (let vez = 1; vez <= 3; vez += 1) {
      expect(screen.queryByText(/seguidas/)).toBeNull();
      await userEvent.click(opcion(/Siete/));
      await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
      await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    }
    expect(screen.getByText('3 seguidas')).toBeInTheDocument();
  });

  it('dejarlo pregunta antes, y se puede seguir', async () => {
    const { onSalir } = pintar([ELEGIR]);

    await userEvent.click(screen.getByRole('button', { name: 'Dejarlo' }));
    expect(screen.getByText(/¿Lo dejas?/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Seguir' }));
    expect(screen.queryByText(/¿Lo dejas?/)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Dejarlo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(onSalir).toHaveBeenCalled();
  });

  // Las ideas no se repasan: aquí se contesta. Y los diez tipos se pintan, con
  // la pieza de la lección (`PasoDeLeccion`).
  it('las ideas sueltas se quitan al empezar, y sin nada termina enseguida', () => {
    const { onTerminar } = pintar([{ clase: 'tarjeta', id: 't', texto: 'Una idea.' }]);

    expect(onTerminar).toHaveBeenCalledWith(
      expect.objectContaining({ total: 0, aLaPrimera: 0, fallados: 0, saltados: 0 }),
    );
  });

  it('lo que se construye se pinta y se comprueba como en la lección', async () => {
    pintar([
      paso('ordenar:x', {
        tipo: 'ordenar',
        enunciado: 'Ordena',
        fichas: ['C', 'D'],
        porque: 'Sube.',
      }),
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByText('Pon todas las fichas arriba, en su orden.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'C' }));
    await userEvent.click(screen.getByRole('button', { name: 'D' }));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByText('Sube.')).toBeInTheDocument();
  });
});

describe('los tipos de la cola', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('leer en el pentagrama', async () => {
    const pregunta = UNIT_ORDER.flatMap((id) => {
      const unit = findUnit(id)!.unit;
      return unit.kind === 'theory' ? lessonNotes(unit.lesson, 0, 'major').exercises : [];
    }).find((una) => una.pentagrama !== undefined)!;
    pintar([
      paso('leer:1', {
        tipo: 'leer-pentagrama',
        enunciado: pregunta.prompt,
        pentagrama: pregunta.pentagrama!,
        opciones: pregunta.choices,
        porque: pregunta.why,
      }),
    ]);

    const buena = pregunta.choices.find((una) => una.correct)!.text;
    await userEvent.click(opcion(buena));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByText(pregunta.why)).toBeInTheDocument();
  });

  it('escuchar y elegir suena al pedirlo, y otra vez con la respuesta delante', async () => {
    const play = vi.spyOn(WebAudioProgressionPlayer.prototype, 'play').mockResolvedValue(undefined);
    pintar([paso('oir:1', { tipo: 'escuchar-y-elegir', oido: OIDO })]);

    expect(play).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Escuchar otra vez' })).toBeInTheDocument();

    const mala = OIDO.choices.find((una) => !una.correct)!.text;
    await userEvent.click(opcion(mala));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByText(OIDO.why)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Oír otra vez' }));
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('«Ahora sin sonido» quita lo que suena y lo cuenta como saltado', async () => {
    const { onTerminar } = pintar([
      paso('oir:1', { tipo: 'escuchar-y-elegir', oido: OIDO }),
      paso('vf:1', {
        tipo: 'verdadero-o-falso',
        enunciado: OIDO.prompt,
        propuesta: OIDO.choices[0]!.text,
        verdadera: OIDO.choices[0]!.correct,
        porque: OIDO.why,
        oido: OIDO,
      }),
      OTRA,
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Ahora sin sonido' }));
    expect(screen.getByRole('heading', { name: /Cuántas notas/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ahora sin/ })).toBeNull();

    await userEvent.click(opcion(/Siete/));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(onTerminar).toHaveBeenCalledWith(
      expect.objectContaining({
        total: 3,
        aLaPrimera: 1,
        fallados: 0,
        saltados: 2,
        idsSaltados: ['oir:1', 'vf:1'],
        idsFallados: [],
      }),
    );
  });

  it('verdadero o falso, con oído y sin él', async () => {
    const play = vi.spyOn(WebAudioProgressionPlayer.prototype, 'play').mockResolvedValue(undefined);
    pintar([
      paso('vf:1', {
        tipo: 'verdadero-o-falso',
        enunciado: 'La escala mayor tiene siete notas.',
        propuesta: 'Siete',
        verdadera: true,
        porque: 'Una de cada letra.',
      }),
      paso('vf:2', {
        tipo: 'verdadero-o-falso',
        enunciado: OIDO.prompt,
        propuesta: 'Una octava',
        verdadera: false,
        porque: OIDO.why,
        oido: OIDO,
      }),
    ]);

    expect(screen.queryByRole('button', { name: 'Escuchar' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Falso/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByText('La buena era «Verdadero».')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Oír otra vez' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    await userEvent.click(screen.getByRole('button', { name: 'Escuchar' }));
    expect(play).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /Verdadero/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar' }));
    expect(screen.getByText('La buena era «Falso».')).toBeInTheDocument();
  });
});

describe('un ejercicio que trae su tonalidad (adr/0262)', () => {
  it('suena en ella y no en la de la sesión, con las notas sueltas donde se escriben', async () => {
    const play = vi.spyOn(WebAudioProgressionPlayer.prototype, 'play').mockResolvedValue(undefined);
    pintar([
      paso('vf:mi-menor', {
        tipo: 'verdadero-o-falso',
        enunciado: 'Primero la casa y luego la melodía.',
        propuesta: 'Sube',
        verdadera: true,
        porque: '',
        // En Mi menor y dos octavas abajo: la casa de menor no existe en Do mayor.
        oido: {
          ...OIDO,
          degrees: ['i', { notes: [1] }, { notes: [3] }],
          reference: 1,
          en: { tonic: 4, mode: 'minor' },
          baja: 24,
        },
      }),
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Escuchar' }));

    const programa = play.mock.calls.at(-1)![0] as readonly { midis: readonly number[] }[];
    const clases = (midis: readonly number[]) =>
      [...new Set(midis.map((midi) => midi % 12))].sort((x, y) => x - y);
    // Mi menor: Mi, Sol y Si. Y la melodía, Mi2 y Sol2.
    expect(clases(programa[0]!.midis)).toEqual([4, 7, 11]);
    expect(programa.slice(1).map((uno) => uno.midis)).toEqual([[40], [43]]);
  });
});

describe('tocar un tramo', () => {
  const ESCALA = createExercise(0, 'major', 'major').steps;
  const TRAMO = paso(
    'tocar:1',
    {
      tipo: 'tocar',
      enunciado: 'Toca estas 2 notas con la guitarra.',
      que: { escala: 'major' },
      desde: 2,
      hasta: 4,
    },
    { unitId: 'e1-escala', index: 2 },
  );

  beforeEach(() => {
    // Con el micro ya abierto, el tramo escucha sin pulsar «Empezar».
    useSessionStore.setState({ listening: 'listening' });
  });

  function sostener(midi: number) {
    const { actions } = useSessionStore.getState();
    const frecuencia = midiToFrequency(midi);
    act(() => {
      actions.setPitch(frecuencia, 1, 0);
      actions.setPitch(frecuencia, 1, HOLD_MS + 10);
    });
  }

  it('se contesta con la guitarra, nota a nota, y acertado apunta el tramo', async () => {
    const { onAcierto } = pintar([TRAMO]);

    expect(screen.queryByRole('button', { name: 'Comprobar' })).toBeNull();
    const notas = screen.getByRole('list', { name: 'Notas del tramo' });
    expect(
      within(notas)
        .getAllByRole('listitem')
        .map((nota) => nota.textContent),
    ).toEqual([ESCALA[2]!.name, ESCALA[3]!.name]);
    expect(screen.getByText('Te escucha el micro; sostén cada nota.')).toBeInTheDocument();

    sostener(ESCALA[2]!.midi);
    expect(screen.queryByText('Sonó limpio.')).toBeNull();
    sostener(ESCALA[3]!.midi);

    expect(await screen.findByText('Sonó limpio.')).toBeInTheDocument();
    expect(onAcierto).toHaveBeenCalledWith({ unitId: 'e1-escala', index: 2 });
  });

  it('«No me sale» apunta la nota en la que se estaba, no la primera', async () => {
    const { onFallo } = pintar([TRAMO]);

    sostener(ESCALA[2]!.midi);
    await userEvent.click(screen.getByRole('button', { name: 'No me sale' }));

    expect(onFallo).toHaveBeenCalledWith({ unitId: 'e1-escala', index: 3 });
    expect(onFallo).toHaveBeenCalledTimes(1);
    expect(screen.getByText('La buena era «Tocar el tramo entero».')).toBeInTheDocument();
  });

  it('sin origen no apunta nada; y una nota que no es, no cuenta', async () => {
    const { onFallo } = pintar([{ ...TRAMO, origen: null }]);

    sostener(ESCALA[5]!.midi);
    // Y el silencio tampoco.
    act(() => useSessionStore.getState().actions.setPitch(null));
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(ESCALA[2]!.name);
    await userEvent.click(screen.getByRole('button', { name: 'No me sale' }));
    expect(onFallo).not.toHaveBeenCalled();
  });

  it('el de un arpegio lee las notas del arpegio; y se puede saltar sin guitarra', async () => {
    const arpegio = createArpeggioExercise(0, 'major', 'tonales').steps;
    const { onTerminar } = pintar([
      paso('tocar:2', {
        tipo: 'tocar',
        enunciado: 'Toca estas 2 notas con la guitarra.',
        que: { arpegio: 'tonales' },
        desde: 0,
        hasta: 2,
      }),
    ]);

    expect(screen.getAllByRole('listitem')[1]).toHaveTextContent(arpegio[1]!.name);
    await userEvent.click(screen.getByRole('button', { name: 'Ahora sin guitarra' }));
    expect(onTerminar).toHaveBeenCalledWith(
      expect.objectContaining({ total: 1, aLaPrimera: 0, fallados: 0, saltados: 1 }),
    );
  });
});

describe('qué lleva, dicho antes de empezar', () => {
  it('cuenta cada clase de paso, con «y» antes de la última', () => {
    const vf = paso('vf', {
      tipo: 'verdadero-o-falso',
      enunciado: '',
      propuesta: '',
      verdadera: true,
      porque: '',
    });
    expect(resumenDePasos([ELEGIR])).toBe('1 de teoría');
    expect(
      resumenDePasos([
        paso('oir', { tipo: 'escuchar-y-elegir', oido: OIDO }),
        { ...vf, ejercicio: { ...vf.ejercicio, oido: OIDO } } as PasoDeEjercicio,
        ELEGIR,
        vf,
        paso('t', { tipo: 'tocar', enunciado: '', que: { escala: 'major' }, desde: 0, hasta: 1 }),
      ]),
    ).toBe('2 de oído, 2 de teoría y 1 con la guitarra');
    expect(resumenDePasos([])).toBe('');
  });
});
