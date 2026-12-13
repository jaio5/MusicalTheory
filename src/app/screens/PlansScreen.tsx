'use client';

import { PlanCards } from '@features/account';
import { Disclosure } from '@ui/Disclosure';
import { Screen, Section } from '@ui/Screen';

/**
 * La pantalla de planes: el gratis y los dos de pago, en tres tarjetas
 * ([adr/0148](../../../docs/adr/0148-los-planes-dicen-la-diferencia.md)).
 *
 * Pantalla propia y no un bloque dentro de la cuenta. Son dos preguntas
 * distintas —«¿quién soy?» y «¿qué compro?»— y quien llega aquí desde un candado
 * viene a la segunda.
 *
 * **Lo gratis se dice primero, en la línea de la cabecera, y las tarjetas son lo
 * primero que se ve** (adr/0122). Lo que había debajo —dos párrafos de lo que hay
 * sin pagar y de lo que se paga, y tres dudas abiertas— repetía lo que dicen las
 * tarjetas: se queda una frase, la de por qué se paga, y las dudas plegadas.
 */
export function PlansScreen() {
  return (
    <Screen
      title="Planes"
      lead="Lo que pasa en tu navegador es gratis y lo va a seguir siendo."
      cabecera="compacta"
    >
      {/* La frase va pegada a las tarjetas y no a un apartado de distancia: es
          su pie, el porqué de que dos cuesten dinero. */}
      {/* «Ideas», que es como se llama en pantalla lo que la tarjeta de Medio
          vende: «salidas» es el nombre de dentro (adr/0153), y aquí decía una
          cosa la tarjeta y otra su pie. */}
      <div className="flex flex-col gap-4">
        <PlanCards />
        <p className="text-text-muted max-w-prose">
          Lo que se paga es la IA: cada pregunta al profesor pasa por un modelo que cuesta dinero, y
          cuando pides ideas, solo leer lo que escribes si la teoría no lo entiende.
        </p>
      </div>

      {/*
        Las dudas que frenan, cada una plegada en su `Disclosure`, **como en la
        portada y a su talla** (`tone="grande"`): el mismo patrón —una pregunta que
        se abre— no va a dos tallas según la pantalla. Abiertas, sus respuestas eran la mitad de las palabras de la
        pantalla. Salen de lo que el proyecto tiene decidido y escrito
        —`docs/CUENTAS-Y-PLANES.md`—: **una respuesta que no se puede comprobar es
        peor que no contestar**, porque se descubre después de pagar.
      */}
      <Section title="Dudas">
        <div className="max-w-prose">
          <Disclosure
            summary="¿Se sube lo que toco?"
            tone="grande"
            className="border-border border-b py-5"
          >
            <p className="text-text-muted mt-3 leading-relaxed">
              No. El sonido se analiza en tu navegador y no sale de él. Al modelo llegan símbolos
              —tus acordes, las notas— y lo que escribas en la pregunta.
            </p>
          </Disclosure>
          <Disclosure
            summary="¿Y si me quedo sin preguntas?"
            tone="grande"
            className="border-border border-b py-5"
          >
            <p className="text-text-muted mt-3 leading-relaxed">
              El tope del día se renueva al día siguiente, y el del mes, el día uno o subiendo de
              plan. Lo que no usa la IA sigue funcionando igual.
            </p>
          </Disclosure>
        </div>
      </Section>
    </Screen>
  );
}
