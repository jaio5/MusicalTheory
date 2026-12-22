'use client';

import Link from 'next/link';

import {
  can,
  cheapestPlanWith,
  dailyAiRequests,
  gastoDeLasIdeas,
  monthlyAiRequests,
  planOf,
} from '@core/billing';
import { keyName } from '@core/music';
import { Teacher } from '@features/learn';
import { KeyPanel } from '@features/wheel';
import { Disclosure } from '@ui/Disclosure';
import { useAccount } from '@state/account';
import { estiloBoton } from '@ui/Button';
import { selectActiveKey, useSessionStore } from '@state/session-store';
import { PlanLock } from '@ui/PlanLock';
import { Screen, Section } from '@ui/Screen';

/**
 * El profesor, en su propia pantalla.
 *
 * Estaba en una columna de la pantalla de aprender, y ahí tenía dos problemas: el
 * sitio para escribir era estrecho —se pregunta escribiendo, y a nadie le apetece
 * escribir en una caja de doscientos píxeles— y solo se podía preguntar mientras se
 * estudiaba, cuando la mitad de las dudas salen componiendo.
 *
 * Aquí la tonalidad está a la vista y grande, porque es lo que cambia la respuesta:
 * el profesor contesta con los acordes de la tonalidad que tengas puesta, no con un
 * ejemplo en Do mayor.
 */
export function TeacherScreen() {
  const activeKey = useSessionStore(selectActiveKey);
  const { account, accounts, signedIn } = useAccount();
  const plan = planOf(account.plan);

  // Con relieve y con el relleno justo: cerrada es **una línea**, y una caja de
  // cuatro de relleno alrededor de un renglón deja ochenta píxeles de hueco que no
  // dicen nada. Abierta, el relleno lo pone lo de dentro.
  const tonalidad = (
    <section aria-label="Tonalidad" className="superficie px-4 py-1">
      <Disclosure
        summary={
          <>
            Explicando en:{' '}
            <span className="text-brass-bright">
              {activeKey === null
                ? 'ninguna tonalidad todavía'
                : keyName(activeKey.tonic, activeKey.mode)}
            </span>
          </>
        }
      >
        {/* **En fila en cuanto hay ancho** (`docs/ESTILO.md`) y otra vez en
            columna desde `lg`, que es cuando va en la columna estrecha de al lado
            del formulario: ahí la rueda ocupa el ancho y la frase va debajo. */}
        <div className="flex flex-col items-center gap-4 pt-3 sm:flex-row sm:gap-6 lg:flex-col lg:items-start lg:gap-4">
          <div className="w-full max-w-sm shrink-0">
            <KeyPanel compact />
          </div>
          <p className="text-text-muted max-w-prose min-w-0">
            {activeKey === null
              ? 'Elige una en la rueda, o toca unas notas sueltas con el micro abierto y se detecta sola.'
              : 'Cámbiala y la misma pregunta se contesta con otros acordes.'}
          </p>
        </div>
      </Disclosure>
    </section>
  );

  // Lo que acompaña a la pregunta: en qué tonalidad se contesta, qué da Medio y
  // cuánto queda del cupo. Las tres cosas se consultan mientras se pregunta, y
  // ninguna es la pregunta.
  //
  // **Solo con cuenta abierta** (adr/0144). La barra de la tonalidad salía también
  // donde no se podía preguntar —sin cuentas, o sin haber entrado—, diciendo
  // «Explicando en: ninguna tonalidad todavía» al lado de un profesor que no iba
  // a explicar nada. Con cuenta abierta y sin tonalidad sí va: el formulario
  // ofrece cuatro, y la rueda es para quien quiere otra.
  const alLado = signedIn ? (
    <>
      {tonalidad}

      {/* El cupo es de todos los planes, así que aquí no hay candado que enseñar
          salvo el del profesor que sabe por dónde vas, que es lo que distingue a
          Medio. Aquí no es compacto: es el contenido entero de un apartado, y su
          enlace es lo único que se puede hacer en él. Pero es **secundario**: la
          acción de esta pantalla es preguntar, y dos botones del color de la
          acción se disputaban el ojo (adr/0204). */}
      {!can(account.plan, 'profesor-con-progreso') && (
        <Section title="Con el plan Medio">
          <PlanLock
            needed={cheapestPlanWith('profesor-con-progreso')}
            what="Un profesor que sabe qué unidades llevas hechas"
            signedIn={signedIn}
            secundario
          />
        </Section>
      )}

      <p className="text-text-muted max-w-prose">
        Tu plan {plan.name}: {monthlyAiRequests(plan.id, account.aiModel)} preguntas al profesor al
        mes, hasta {dailyAiRequests(plan.id, account.aiModel)} en un mismo día
        {can(plan.id, 'salidas') && (
          <>, y de ahí salen también las ideas de componer: {gastoDeLasIdeas(account.aiModel)}</>
        )}
        . A la IA solo viajan símbolos: la tonalidad, la escala, los acordes de tu canción en grados
        y lo que escribas. Nada de audio.
      </p>
    </>
  ) : undefined;

  /*
    **Sin cuentas, el profesor no está, y se dice en una línea con su salida.**
    Prometía «quince preguntas al mes» y mandaba a entrar en `/cuenta`, donde lo
    único que se leía era que aquí no hay cuentas: un callejón con dos puertas.
    Después fue un apartado «La pregunta» con su raya, una entradilla de veinte
    palabras y la barra de la tonalidad al lado, todo para decir que no había
    pregunta. Ahora es lo que falta y a dónde se sigue.

    Para quien llega, no para quien la instala: «esta copia no tiene cuentas
    configuradas» es un mensaje de desarrollo, y quien abre el profesor no sabe
    qué es una copia ni qué se configura.
  */
  if (!accounts) {
    return (
      <Screen title="Profesor" cabecera="compacta">
        <div className="flex max-w-prose flex-col items-start gap-4">
          <p className="text-text-muted">
            El profesor todavía no está disponible aquí: contesta una IA, cada pregunta se paga y va
            con cuenta, y aquí aún no se pueden abrir.
          </p>
          <Link href="/aprender" className={estiloBoton('primary')}>
            Seguir aprendiendo
          </Link>
        </div>
      </Screen>
    );
  }

  return (
    <Screen
      title="Profesor"
      cabecera="compacta"
      lead="Dudas de teoría, contestadas con los acordes de tu tonalidad."
      aside={alLado}
    >
      {/*
        **La pregunta primero, y lo que la acompaña al lado.**

        Mandaba la rueda: era lo primero de la pantalla, y a 390 px la pregunta —a
        lo que se viene— caía bajo el pliegue. Ahora la pregunta va delante, y la
        tonalidad es una línea («Explicando en: Do mayor») que se abre si hace
        falta cambiarla. Desde `lg`, la tonalidad, el plan Medio y el cupo van en
        la columna de `aside`.

        **Sin título de apartado**: era «La pregunta ───» debajo de «Profesor», y
        el campo ya dice qué es. La región conserva el nombre para quien navega
        por ellas.
      */}
      <section aria-label="La pregunta" className="flex max-w-prose flex-col gap-3">
        {/* **Se dice que es una IA, y aquí, donde se pregunta** (AI Act, art.
            50.1): quien escribe tiene que saber que le contesta una máquina antes
            de escribir, no enterarse en la política de privacidad. El muñeco es
            un profesor dibujado, y sin esto se puede leer como una persona al
            otro lado. */}
        <p className="text-text-muted">
          Hablas con una IA, no con una persona: puede equivocarse.{' '}
          <Link href="/privacidad" className="enlace">
            Qué se le manda
          </Link>
          .
        </p>
        <Teacher />
      </section>
    </Screen>
  );
}
