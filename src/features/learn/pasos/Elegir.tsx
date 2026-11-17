'use client';

import { useState } from 'react';

import {
  type Choice,
  type Elegir as ElegirDef,
  type EscucharYElegir as EscucharYElegirDef,
  type LeerPentagrama as LeerPentagramaDef,
  type Notacion,
  type Numeracion,
} from '@core/music';
import { useNumeracion } from '@state/numeracion';
import { LeerPentagrama } from '@ui/ejercicios/LeerPentagrama';
import { OpcionMultiple, type OpcionDeEjercicio } from '@ui/ejercicios/OpcionMultiple';

import { Escuchar } from '../Escuchar';
import { comoSeLee } from './respuesta';
import type { ConSonido, PropsDelPaso, Tonalidad } from './tipos';

/**
 * Las opciones de una pregunta, como las pinta `ui/ejercicios`.
 *
 * **El id es el texto tal como lo escribe el dominio**, que es como se comprueba
 * (`comprobar` compara por texto, porque la otra cara cambia el orden), y lo que
 * se ve va en la notación y con la numeración de octavas elegidas.
 */
function opcionesDe(
  choices: readonly Choice[],
  notacion: Notacion,
  numeracion: Numeracion,
): OpcionDeEjercicio[] {
  return choices.map((choice) => ({
    id: choice.text,
    etiqueta: comoSeLee(choice.text, notacion, numeracion),
  }));
}

/**
 * Dos columnas para lo corto y una para las frases: una frase de cincuenta letras
 * partida en una caja de 170 px es un párrafo de cuatro renglones por opción.
 */
function columnasPara(choices: readonly Choice[]): 1 | 2 {
  return choices.some((choice) => choice.text.length > 14) ? 1 : 2;
}

function buenaDe(choices: readonly Choice[]): string {
  return choices.find((choice) => choice.correct)!.text;
}

/** Elegir entre opciones escritas, o mirando un pentagrama si la pregunta lo trae. */
export function Elegir({
  ejercicio,
  corregido,
  onResponder,
  notacion,
  etiquetadaPor,
}: PropsDelPaso<ElegirDef | LeerPentagramaDef>) {
  const [elegida, setElegida] = useState<string | null>(null);
  const numeracion = useNumeracion();
  const elegir = (id: string) => {
    setElegida(id);
    onResponder({ tipo: 'opcion', texto: id });
  };
  const comun = {
    opciones: opcionesDe(ejercicio.opciones, notacion, numeracion),
    elegida,
    onElegir: elegir,
    corregida: corregido ? { buena: buenaDe(ejercicio.opciones) } : null,
    etiquetadaPor,
  };

  return ejercicio.tipo === 'leer-pentagrama' ? (
    <LeerPentagrama pentagrama={ejercicio.pentagrama} {...comun} />
  ) : (
    <OpcionMultiple columnas={columnasPara(ejercicio.opciones)} {...comun} />
  );
}

/**
 * Escuchar y elegir: el botón de siempre (`Escuchar`, el del repaso) y las
 * opciones debajo. **No suena solo al llegar** (adr/0022); el botón no se gasta, y
 * en la hoja de respuesta vuelve a sonar con la respuesta delante.
 */
export function EscucharYElegir({
  ejercicio,
  corregido,
  onResponder,
  notacion,
  etiquetadaPor,
  onOir,
  tonalidad,
}: PropsDelPaso<EscucharYElegirDef> & ConSonido & { readonly tonalidad: Tonalidad }) {
  const [elegida, setElegida] = useState<string | null>(null);
  const numeracion = useNumeracion();
  const [oido, setOido] = useState(false);
  const choices = ejercicio.oido.choices;

  return (
    <div className="flex flex-col gap-6">
      <Escuchar
        ejercicio={ejercicio.oido}
        tonic={tonalidad.tonic}
        mode={tonalidad.mode}
        notacion={notacion}
        oido={oido}
        onEscuchar={() => {
          setOido(true);
          onOir(ejercicio.oido);
        }}
      />
      <OpcionMultiple
        opciones={opcionesDe(choices, notacion, numeracion)}
        columnas={columnasPara(choices)}
        elegida={elegida}
        onElegir={(id) => {
          setElegida(id);
          onResponder({ tipo: 'opcion', texto: id });
        }}
        corregida={corregido ? { buena: buenaDe(choices) } : null}
        etiquetadaPor={etiquetadaPor}
      />
    </div>
  );
}
