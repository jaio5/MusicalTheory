'use client';

import { useId, type Ref } from 'react';

import { type EarExercise, type Notacion, type Paso, type Respuesta } from '@core/music';
import { useNumeracion } from '@state/numeracion';
import { TarjetaDeIdea } from '@ui/TarjetaDeIdea';

import { CantarLaMelodia } from './CantarLaMelodia';
import { CantarLaNota } from './CantarLaNota';
import {
  DictadoDelPaso,
  EmparejarDelPaso,
  OrdenarDelPaso,
  VerdaderoOFalsoDelPaso,
} from './Construir';
import { Elegir, EscucharYElegir } from './Elegir';
import { DictadoMelodicoDelPaso, LecturaRapidaDelPaso } from './Escribir';
import { LeerUnRitmo } from './LeerUnRitmo';
import { MarcarEnElMastil } from './MarcarEnElMastil';
import { comoSeLee, partirLaIdea, tituloDelPaso } from './respuesta';
import { TocarUnTramo } from './TocarUnTramo';
import type { Tonalidad } from './tipos';

/**
 * Un paso de cualquier tipo, pintado: la idea en su tarjeta, o el enunciado y la
 * pieza de su ejercicio.
 *
 * **Es la única manera de pintar un paso**: la usan la lección (`Leccion`) y las
 * sesiones sueltas —el repaso y la práctica del día, `SesionDePasos`—. Con dos, el
 * repaso solo sabía cinco tipos y quitaba los demás al empezar; con una, lo que se
 * aprende en la lección se repasa con la misma cara.
 *
 * Lleva el título (`h2`, con `tabIndex={-1}` para recibir el foco al llegar) y la
 * pieza; lo de alrededor —la barra, «Comprobar», la hoja— es de quien lo monta,
 * que es quien decide cuándo se comprueba y qué se apunta. Quien lo monta le da
 * una `key` por vuelta del paso, para que lo fallado vuelva en blanco.
 */
export function PasoDeLeccion({
  paso,
  corregido,
  onResponder,
  notacion,
  tonalidad,
  onOir,
  onResuelto,
  tituloRef,
}: {
  readonly paso: Paso;
  /** Ya comprobado: se enseña corregido y no se puede cambiar. */
  readonly corregido: boolean;
  /** Lo contestado hasta ahora, en el idioma del dominio, o nulo si nada. */
  readonly onResponder: (respuesta: Respuesta | null) => void;
  readonly notacion: Notacion;
  readonly tonalidad: Tonalidad;
  /** Hace sonar un ejercicio de oído en la tonalidad de la sesión. */
  readonly onOir: (oido: EarExercise) => void;
  /**
   * Tocar y cantar no pasan por «Comprobar»: avisan aquí al terminar, con las
   * posiciones que costaron (`tropiezos`). Tiene que ser estable.
   */
  readonly onResuelto: (acierto: boolean, tropiezos: readonly number[]) => void;
  readonly tituloRef?: Ref<HTMLHeadingElement>;
}) {
  const idTitulo = useId();
  // Las octavas de la lección, como las cuente cada uno (adr/0177).
  const numeracion = useNumeracion();

  if (paso.clase === 'tarjeta') {
    const { titulo, resto } = partirLaIdea(comoSeLee(paso.texto, notacion, numeracion));
    return (
      <TarjetaDeIdea titulo={titulo} {...(tituloRef === undefined ? {} : { tituloRef })}>
        {resto !== '' && <p>{resto}</p>}
      </TarjetaDeIdea>
    );
  }

  const comun = { corregido, onResponder, notacion, etiquetadaPor: idTitulo };
  const ejercicio = paso.ejercicio;
  let pieza;
  switch (ejercicio.tipo) {
    case 'elegir':
    case 'leer-pentagrama':
      pieza = <Elegir ejercicio={ejercicio} {...comun} />;
      break;
    case 'escuchar-y-elegir':
      pieza = (
        <EscucharYElegir ejercicio={ejercicio} {...comun} onOir={onOir} tonalidad={tonalidad} />
      );
      break;
    case 'verdadero-o-falso':
      pieza = <VerdaderoOFalsoDelPaso ejercicio={ejercicio} {...comun} onOir={onOir} />;
      break;
    case 'ordenar':
      pieza = <OrdenarDelPaso ejercicio={ejercicio} {...comun} />;
      break;
    case 'emparejar':
      pieza = <EmparejarDelPaso ejercicio={ejercicio} {...comun} />;
      break;
    case 'dictado-ritmico':
      pieza = <DictadoDelPaso ejercicio={ejercicio} {...comun} onOir={onOir} />;
      break;
    case 'marcar-mastil':
      pieza = <MarcarEnElMastil ejercicio={ejercicio} {...comun} />;
      break;
    case 'tocar':
      pieza = (
        <TocarUnTramo
          ejercicio={ejercicio}
          tonalidad={tonalidad}
          notacion={notacion}
          corregido={corregido}
          onResuelto={onResuelto}
        />
      );
      break;
    case 'cantar':
      pieza = <CantarLaNota ejercicio={ejercicio} corregido={corregido} onResuelto={onResuelto} />;
      break;
    case 'cantar-melodia':
      pieza = (
        <CantarLaMelodia
          ejercicio={ejercicio}
          notacion={notacion}
          corregido={corregido}
          onResuelto={onResuelto}
          onOir={onOir}
        />
      );
      break;
    case 'leer-ritmo':
      pieza = <LeerUnRitmo ejercicio={ejercicio} {...comun} />;
      break;
    case 'dictado-melodico':
      pieza = <DictadoMelodicoDelPaso ejercicio={ejercicio} {...comun} onOir={onOir} />;
      break;
    case 'lectura-rapida':
      pieza = <LecturaRapidaDelPaso ejercicio={ejercicio} {...comun} />;
      break;
  }

  return (
    <div className="flex flex-col gap-6">
      <h2
        ref={tituloRef}
        id={idTitulo}
        tabIndex={-1}
        className="titular text-fluid-subtitle text-text text-pretty"
      >
        {comoSeLee(tituloDelPaso(paso), notacion, numeracion)}
      </h2>
      {pieza}
    </div>
  );
}
