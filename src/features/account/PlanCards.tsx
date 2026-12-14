'use client';

import Link from 'next/link';

import {
  can,
  gastoDeLasIdeas,
  IVA_INCLUIDO,
  MESES_GRATIS_AL_AÑO,
  monthlyAiRequests,
  PLANS,
  planOf,
  priceLabel,
  type Capability,
  type Plan,
  type PlanId,
} from '@core/billing';
import { useAccount } from '@state/account';
import { estiloBoton } from '@ui/Button';

/**
 * Los tres planes, uno al lado del otro: el gratis y los dos de pago
 * ([adr/0148](../../../docs/adr/0148-los-planes-dicen-la-diferencia.md)).
 *
 * **El gratis va como tarjeta.** Lo que hay sin pagar se contaba aparte, en dos
 * párrafos de prosa debajo, y era lo que más se repetía de la pantalla: la tarjeta
 * lo dice en cuatro filas y se compara con las otras dos mirando en horizontal.
 *
 * **Cada tarjeta dice lo que añade a la de su izquierda**, no la lista entera.
 * Medio repetía las siete filas de Básico con un «nuevo» en dos: para saber qué
 * se pagaba de más había que buscar las marcas. Ahora Medio dice «Todo lo de
 * Básico, y además» y las dos cosas que añade.
 *
 * Lo que enseña cada tarjeta sale de la tabla de permisos, no de una lista escrita
 * a mano: si mañana Medio deja de incluir el repaso, esto lo dice sin que nadie se
 * acuerde de venir a cambiarlo. Una tabla de precios que miente es peor que no
 * tenerla, y la forma de que mienta es escribirla dos veces.
 *
 * Y no se paga desde aquí: cada tarjeta lleva a su ventana. Un botón que cobra
 * dentro de una lista se pulsa por error.
 */

/**
 * Cómo se llama cada permiso en la pantalla, y en qué orden se leen.
 *
 * De lo que todos tienen a lo que solo tiene Medio, así que lo que suma cada
 * plan sale en el orden en que entró. Son también las palabras de
 * `lo-que-va-con-plan.ts`: si una pantalla dice «el repaso de lo que fallaste» y
 * la tarjeta otra cosa, parecen dos prestaciones distintas.
 */
export const ETIQUETAS: ReadonlyArray<{ capability: Capability; label: string }> = [
  { capability: 'profesor', label: 'Preguntar al profesor' },
  { capability: 'sincronizar', label: 'El avance guardado en tu cuenta' },
  { capability: 'canciones', label: 'Guardar tus canciones en la cuenta' },
  { capability: 'repaso', label: 'El repaso de lo que fallaste' },
  { capability: 'grado-profesional', label: 'Los seis cursos del Grado Profesional' },
  { capability: 'salidas', label: 'Ideas para tu canción' },
  { capability: 'profesor-con-progreso', label: 'Un profesor que sabe por dónde vas' },
];

/**
 * Lo que tiene todo el mundo y no es un permiso: no hay capacidad que lo abra
 * porque nada lo cierra (`docs/CUENTAS-Y-PLANES.md`). Va solo en la tarjeta del
 * gratis, que es la única que no dice «todo lo de…».
 */
const LO_DE_SIEMPRE: readonly string[] = [
  'El afinador, la rueda, componer y grabar',
  'Los cuatro cursos del Grado Elemental',
];

/**
 * El que se recomienda, y **por lo que hace y no por lo que elige la gente**:
 * es donde entran las ideas mientras compones. No dice «el más elegido»
 * a propósito: **no se ha vendido ni uno**, así que sería inventarse un dato.
 */
const RECOMENDADO: PlanId = 'medio';

/**
 * El cupo dicho **sin cifras de precisión falsa**.
 *
 * El cupo es una división —presupuesto entre lo que cuesta una pregunta—, y
 * enseñado entero salían cosas como «1922 preguntas, hasta 310 en un mismo
 * día»: un número exacto que parece inventado justo porque no lo es. Se quedan
 * dos cifras significativas y **siempre hacia abajo**, para no prometer ni una
 * pregunta que el servidor no vaya a dar; por debajo de cien se dice entero.
 */
export function cupoRedondo(cupo: number): { readonly cifra: number; readonly exacto: boolean } {
  if (cupo < 100) {
    return { cifra: cupo, exacto: true };
  }
  const paso = 10 ** (Math.floor(Math.log10(cupo)) - 1);
  const cifra = Math.floor(cupo / paso) * paso;
  return { cifra, exacto: cifra === cupo };
}

export function PlanCards() {
  const { account, accounts, signedIn } = useAccount();
  const tuyo = planOf(account.plan).id;

  return (
    // El `pt-3` es el sitio del sello del recomendado, que monta sobre el borde
    // de arriba de su tarjeta y se saldría de la lista sin él.
    //
    // **Hasta 96 rem y no hasta 72.** Con `max-w-6xl`, a 1440 sobraban 240 px a
    // la derecha de las tarjetas, alineadas a la izquierda como todo lo demás de
    // la pantalla: llenan el ancho de lectura hasta un portátil grande y, más
    // allá, cada tarjeta se quedaría en una columna de medio metro.
    <ul className="grid max-w-[96rem] gap-4 pt-3 lg:grid-cols-3">
      {PLANS.map((plan, i) => (
        // **En estrecho, el recomendado primero.** Apiladas en el orden de
        // precio, a 390 «Elegir Medio» quedaba bajo el pliegue detrás de lo
        // que ya se tiene sin pagar. Se cambia el orden a la vista y no el del
        // documento: quien lee con lector sigue oyendo de menos a más, que es
        // como se entiende «Todo lo de Básico, y:». Desde `lg` van en fila y
        // el orden de precio se lee de izquierda a derecha.
        <li
          key={plan.id}
          className={plan.id === RECOMENDADO && tuyo === 'gratis' ? 'max-lg:order-first' : ''}
        >
          <PlanCard
            plan={plan}
            anterior={PLANS[i - 1]}
            current={tuyo === plan.id}
            // Del gratis se dice que es el tuyo solo si eso es algo que has
            // elegido o que ya no puedes cambiar: con la sesión abierta, o en una
            // copia sin cuentas. Sin entrar, lo que toca es crear la cuenta.
            tienesElGratis={signedIn || !accounts}
            hayCuentas={accounts}
            recomendado={plan.id === RECOMENDADO}
            // Quien ya paga ya eligió: encender otra tarjeta además de la suya
            // pondría dos encendidas, y la que manda es la que tiene.
            destacada={
              plan.monthlyCents > 0 &&
              (tuyo === plan.id || (plan.id === RECOMENDADO && tuyo === 'gratis'))
            }
            model={account.aiModel}
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * «4,99 € al mes» partido en la cifra y lo demás.
 *
 * La cifra es lo que se compara de una tarjeta a otra y va grande; «al mes» es
 * una frase y va en la de leer. Se parte aquí y no en el dominio porque
 * `priceLabel` es la forma única de escribir un precio.
 */
function partirPrecio(precio: string): { cifra: string; resto: string } {
  const cifra = precio.replace(/ al (mes|año)$/, '');
  return { cifra, resto: precio.slice(cifra.length) };
}

function PlanCard({
  plan,
  anterior,
  current,
  tienesElGratis,
  hayCuentas,
  recomendado,
  destacada,
  model,
}: {
  readonly plan: Plan;
  /** El plan de su izquierda, si lo hay: lo que se dice es lo que le añade. */
  readonly anterior: Plan | undefined;
  readonly current: boolean;
  readonly tienesElGratis: boolean;
  /**
   * Si esta copia tiene cuentas. Sin ellas el profesor no contesta a nadie
   * (`spendAi` da `sin-cuenta`), y la tarjeta gratis no puede prometerlo.
   */
  readonly hayCuentas: boolean;
  readonly recomendado: boolean;
  readonly destacada: boolean;
  /** El modelo que hay puesto: de su precio sale el cupo que se enseña. */
  readonly model: string;
}) {
  const gratis = plan.monthlyCents === 0;
  const { cifra, resto } = partirPrecio(priceLabel(plan.id));
  const anual = partirPrecio(priceLabel(plan.id, 'anual'));
  const filas =
    anterior === undefined
      ? [
          ...LO_DE_SIEMPRE,
          ...ETIQUETAS.filter(
            (e) => can(plan.id, e.capability) && (hayCuentas || e.capability !== 'profesor'),
          ).map((e) => e.label),
        ]
      : ETIQUETAS.filter((e) => can(plan.id, e.capability) && !can(anterior.id, e.capability)).map(
          (e) => e.label,
        );
  const cupo = cupoRedondo(monthlyAiRequests(plan.id, model));
  const tuyo = current && (!gratis || tienesElGratis);

  return (
    <article
      aria-labelledby={`plan-${plan.id}`}
      aria-current={tuyo}
      className={`relative flex h-full flex-col p-5 ${destacada ? 'superficie-viva' : 'superficie'}`}
    >
      {/* **El sello monta sobre el borde y no ocupa sitio**, y va en contorno: el
          latón relleno es la acción (adr/0142), y aquí la acción es el botón de
          abajo. Lleno, el sello competía con él por ser lo que se pulsa. */}
      {recomendado && (
        <span className="rotulo border-brass bg-surface-raised text-brass-bright absolute -top-3 left-5 rounded-md border px-2 py-0.5">
          El que recomendamos
        </span>
      )}
      <header>
        {/* Un `h2`: cuelga del título de la pantalla, y con `h3` se saltaba un
            nivel (lo marcaba axe en las cuatro combinaciones de tema y ancho). */}
        <h2
          id={`plan-${plan.id}`}
          className={`text-lg font-semibold ${tuyo ? 'text-brass-bright' : 'text-text'}`}
        >
          {plan.name}
        </h2>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="titular text-text text-4xl tabular-nums">{gratis ? '0 €' : cifra}</span>{' '}
          <span className="text-text-muted">
            {gratis ? 'sin pagar nada' : `${resto.trim()}, ${IVA_INCLUIDO}`}
          </span>
        </p>
        {!gratis && (
          <p className="text-text-muted mt-1">
            o <span className="text-text tabular-nums">{anual.cifra}</span>
            {anual.resto}, con{' '}
            <span className="text-brass-bright font-medium">
              {MESES_GRATIS_AL_AÑO} meses gratis
            </span>
          </p>
        )}
      </header>

      {anterior !== undefined && (
        <p className="text-text-muted mt-4">Todo lo de {anterior.name}, y:</p>
      )}
      <ul className={`flex flex-col gap-1 ${anterior === undefined ? 'mt-4' : 'mt-1'}`}>
        {filas.map((fila) => (
          <li key={fila} className="text-text grid grid-cols-[1rem_minmax(0,1fr)] gap-2">
            <span aria-hidden="true" className="text-tube-bright">
              ✓
            </span>
            {fila}
          </li>
        ))}
      </ul>

      {/* El cupo no está escrito en la tabla de planes: se calcula desde el
          precio del plan y el del modelo (adr/0067), y se enseña redondeado hacia
          abajo. Donde hay ideas se dice que solo gastan cuando la IA lee lo que
          escribes (adr/0155): sin eso, parecería que cada idea cuesta una. */}
      {gratis && !hayCuentas ? (
        <p className="text-text-muted mt-3">Esta copia no tiene cuentas, y el profesor las pide.</p>
      ) : (
        <p className="text-brass-bright mt-3">
          {cupo.exacto ? '' : 'Unas '}
          <span className="tabular-nums">{cupo.cifra}</span> preguntas al profesor al mes
          {gratis && ', con una cuenta y el correo confirmado'}
          {can(plan.id, 'salidas') && <>; {gastoDeLasIdeas(model)}</>}
        </p>
      )}

      {/* `mt-auto`: empuja el pie hasta abajo para que los botones queden a
          la misma altura aunque una tarjeta tenga menos que contar. */}
      <div className="mt-auto pt-4">
        {tuyo ? (
          <p className="text-brass-bright font-medium">Es el que tienes</p>
        ) : gratis ? (
          <Link href="/registro" className={estiloBoton('quiet', 'w-full')}>
            Crear una cuenta
          </Link>
        ) : (
          // Uno lleno y los otros en contorno: la pantalla recomienda uno.
          <Link
            href={`/planes/${plan.id}`}
            className={estiloBoton(recomendado ? 'primary' : 'quiet', 'w-full')}
          >
            Elegir {plan.name}
          </Link>
        )}
      </div>
    </article>
  );
}
