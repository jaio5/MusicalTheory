'use client';

import { useState } from 'react';

import {
  CELDAS,
  enNotacion,
  fichasBarajadas,
  type Celda,
  type DictadoRitmico as DictadoDef,
  type Emparejar as EmparejarDef,
  type Ordenar as OrdenarDef,
  type VerdaderoOFalso as VerdaderoOFalsoDef,
} from '@core/music';
import { Button } from '@ui/Button';
import { DictadoRitmico } from '@ui/ejercicios/DictadoRitmico';
import { Emparejar } from '@ui/ejercicios/Emparejar';
import { Ordenar } from '@ui/ejercicios/Ordenar';
import { VerdaderoOFalso } from '@ui/ejercicios/VerdaderoOFalso';
import { IconoSonar } from '@ui/icons';

import { negrasDe } from './respuesta';
import type { ConSonido, PropsDelPaso } from './tipos';

/**
 * Una pregunta y una respuesta propuesta: ¿es la buena? La pregunta es el título
 * del paso, y debajo va lo que se propone, que es lo que se juzga. Si la pregunta
 * era de oído, suena antes, como sonaba al elegir.
 */
export function VerdaderoOFalsoDelPaso({
  ejercicio,
  corregido,
  onResponder,
  notacion,
  onOir,
}: PropsDelPaso<VerdaderoOFalsoDef> & ConSonido) {
  const [elegida, setElegida] = useState<boolean | null>(null);
  const oido = ejercicio.oido;
  return (
    <div className="flex flex-col gap-6">
      {oido !== undefined && (
        <div>
          <Button onClick={() => onOir(oido)}>
            <IconoSonar />
            Escuchar
          </Button>
        </div>
      )}
      <VerdaderoOFalso
        afirmacion={enNotacion(ejercicio.propuesta, notacion)}
        elegida={elegida}
        onElegir={(valor) => {
          setElegida(valor);
          onResponder({ tipo: 'verdadero-o-falso', dice: valor });
        }}
        corregida={corregido ? { buena: ejercicio.verdadera } : null}
      />
    </div>
  );
}

/**
 * Ordenar las notas de una escala. Las fichas salen barajadas y nunca ya en
 * orden (`fichasBarajadas`), y cada una es su texto: en una escala no se repite
 * ninguna nota, así que el texto sirve de id.
 */
export function OrdenarDelPaso({
  ejercicio,
  corregido,
  onResponder,
  notacion,
  etiquetadaPor,
}: PropsDelPaso<OrdenarDef>) {
  const [orden, setOrden] = useState<readonly string[]>([]);
  const fichas = fichasBarajadas(ejercicio).map((ficha) => {
    const escrita = enNotacion(ficha, notacion);
    return { id: ficha, etiqueta: escrita, nombre: escrita };
  });
  return (
    <Ordenar
      fichas={fichas}
      orden={orden}
      onCambiar={(nuevo) => {
        setOrden(nuevo);
        onResponder(nuevo.length === 0 ? null : { tipo: 'orden', fichas: nuevo });
      }}
      corregida={
        corregido ? { buenas: orden.map((id, sitio) => id === ejercicio.fichas[sitio]) } : null
      }
      etiquetadaPor={etiquetadaPor}
    />
  );
}

/**
 * La columna de la derecha, en otro orden que la de la izquierda: por orden
 * alfabético, que no es el de la lección. Si por casualidad lo fuera, una vuelta.
 */
function derechaDesordenada(ejercicio: EmparejarDef): readonly string[] {
  const enOrden = ejercicio.parejas.map((pareja) => pareja.derecha);
  const alfabetica = [...enOrden].sort((una, otra) => una.localeCompare(otra, 'es'));
  const igual = alfabetica.every((derecha, indice) => derecha === enOrden[indice]);
  return igual ? [...alfabetica.slice(1), alfabetica[0]!] : alfabetica;
}

/** Cinco parejas: una de cada columna, y quedan unidas por un número. */
export function EmparejarDelPaso({
  ejercicio,
  corregido,
  onResponder,
  notacion,
  etiquetadaPor,
}: PropsDelPaso<EmparejarDef>) {
  const [parejas, setParejas] = useState<readonly (readonly [string, string])[]>([]);
  const escrita = (texto: string) => ({
    id: texto,
    etiqueta: enNotacion(texto, notacion),
    nombre: enNotacion(texto, notacion),
  });

  const cambiar = (nuevas: readonly (readonly [string, string])[]) => {
    setParejas(nuevas);
    onResponder(
      nuevas.length === 0 ? null : { tipo: 'parejas', parejas: Object.fromEntries(nuevas) },
    );
  };

  return (
    <Emparejar
      izquierda={ejercicio.parejas.map((pareja) => escrita(pareja.izquierda))}
      derecha={derechaDesordenada(ejercicio).map(escrita)}
      parejas={parejas}
      // La pieza deshace antes de rehacer: lo que llega aquí está suelto.
      onEmparejar={(izquierda, derecha) => cambiar([...parejas, [izquierda, derecha]])}
      onDeshacer={(izquierda) => cambiar(parejas.filter(([una]) => una !== izquierda))}
      corregida={
        corregido
          ? {
              buenas: ejercicio.parejas
                .filter((pareja) =>
                  parejas.some(
                    ([una, otra]) => una === pareja.izquierda && otra === pareja.derecha,
                  ),
                )
                .map((pareja) => pareja.izquierda),
            }
          : null
      }
      etiquetadaPor={etiquetadaPor}
    />
  );
}

/**
 * El dictado rítmico escrito con fichas. El compás mide lo que el ritmo que suena:
 * cuatro negras en un cuatro por cuatro, tres en un seis por ocho (dos negras con
 * puntillo).
 */
export function DictadoDelPaso({
  ejercicio,
  corregido,
  onResponder,
  onOir,
}: PropsDelPaso<DictadoDef> & ConSonido) {
  const [escritas, setEscritas] = useState<readonly Celda[]>([]);
  return (
    <DictadoRitmico
      celdas={ejercicio.fichas.map((celda) => ({ id: celda, ...CELDAS[celda] }))}
      escritas={escritas}
      onCambiar={(nuevas) => {
        const celdas = nuevas as readonly Celda[];
        setEscritas(celdas);
        onResponder(celdas.length === 0 ? null : { tipo: 'ritmo', celdas });
      }}
      pulsos={negrasDe(ejercicio.ritmo)}
      onOir={() => onOir(ejercicio.oido)}
      corregida={
        corregido
          ? { buenas: escritas.map((celda, sitio) => celda === ejercicio.ritmo[sitio]) }
          : null
      }
    />
  );
}
