'use client';

import Link from 'next/link';

import {
  avatarInitial,
  can,
  cupoEnPalabras,
  displayName,
  gastoDeUnaSalida,
  monthlyAiRequests,
  planOf,
  priceLabel,
} from '@core/billing';
import { BADGES, currentStreak } from '@core/music';
import { estiloBoton } from '@ui/Button';
import {
  AccessForm,
  BillingPortalLink,
  ConfirmaTuCorreo,
  DeleteAccountForm,
  DescargarMisDatos,
  NameForm,
  PasswordForm,
  SignOutButton,
} from '@features/account';
import { useProgress } from '@features/learn';
import { useAccount } from '@state/account';
import { Screen, Section } from '@ui/Screen';

import { QueTeDaLaCuenta } from './QueTeDaLaCuenta';

/**
 * Tu cuenta: los ajustes de quien ya ha entrado.
 *
 * Cuatro secciones y cada una con su ancla —`#perfil`, `#suscripcion`,
 * `#contrasena`, `#privacidad`—, que son las cuatro entradas del desplegable del
 * avatar. Anclas y no cuatro pantallas: son cosas que se miran de una en una y
 * muy de tarde en tarde, y repartirlas obligaría a volver atrás para pasar de una
 * a otra.
 *
 * Los precios no están aquí. Eran dos preguntas metidas en una pantalla —«¿quién
 * soy?» y «¿qué compro?»— y quien entraba a cambiar la contraseña se encontraba una
 * lista de precios. Los planes viven en `/planes`, y aquí solo se dice cuál tienes y
 * se enlaza.
 */
export function AccountScreen() {
  const { account, accounts, signedIn } = useAccount();
  const { progress, day } = useProgress();
  const plan = planOf(account.plan);
  const precio = priceLabel(plan.id);

  // Sin haber entrado esto no son ajustes de nada: lo único que se puede hacer es
  // entrar, y se ofrece eso en vez de cuatro secciones vacías con candados.
  if (!signedIn) {
    return (
      <Screen
        title="Entrar"
        lead="La cuenta sirve para dos cosas: llevarte el avance a otro aparato y tener un plan. Sin ella la aplicación funciona igual y el avance se queda en este navegador."
        ancho="lectura"
        aside={<QueTeDaLaCuenta accounts={accounts} />}
      >
        {/* Al lado, para qué sirve la cuenta —o, si aquí no hay, lo que funciona
            sin ella—: era un formulario de 448 px y el resto de la pantalla en
            negro, el 23 % del ancho usado a 1920. */}
        <AccessForm marco={accounts} />
      </Screen>
    );
  }

  return (
    <Screen title="Tu cuenta" lead="Quién eres, qué plan tienes y qué se guarda de ti.">
      {/* **Lo primero, si falta confirmar el correo**: es lo que deja la IA
        cerrada, y quien acaba de registrarse llega aquí. */}
      <ConfirmaTuCorreo className="mb-8" />

      {/*
        **La pantalla se reparte en rejilla y no en una lista de apartados.**

        Eran ocho bloques uno debajo de otro en una caja de 1024 px: en un monitor
        había que desplazar tres pantallas para llegar a «Salir», con media pantalla
        en negro a la derecha de cada una. Ahora la ficha y lo que llevas comparten
        fila, y los ajustes van en dos columnas desde `xl` y en tres desde 1792:
        cada uno sigue siendo su apartado con su ancla, y el orden del documento —el
        que se lee en un teléfono y con el tabulador— no cambia.
      */}
      <div className="grid items-start gap-x-[clamp(2rem,4vw,5rem)] gap-y-10 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* La ficha: quién eres de un vistazo. Va antes que los ajustes porque
          entrar aquí es casi siempre mirar —cuánto llevo, qué plan tengo— y solo
          de vez en cuando cambiar algo. */}
        <div className="superficie-viva flex flex-wrap items-center gap-4 p-5">
          <span
            aria-hidden="true"
            className="border-brass-bright text-brass-bright bg-surface flex size-16 shrink-0 items-center justify-center rounded-full border-2 font-mono text-2xl"
          >
            {avatarInitial(account)}
          </span>

          <div className="min-w-0">
            <p className="text-text truncate text-xl">{displayName(account)}</p>
            <p className="text-text-muted truncate font-mono text-xs">{account.email}</p>
          </div>

          {/* El precio, **solo si dice algo que el nombre no diga ya**: el plan
            gratis se llama «Gratis» y su precio es «Gratis», así que la pastilla
            ponía «Plan Gratis» y debajo «Gratis» otra vez. Repetir una palabra no
            es informar, y el hueco que ocupa lo pide algo que sí. */}
          <div className="border-brass-dim ml-auto rounded-md border px-3 py-1.5 text-center">
            <p className="text-brass-bright font-medium">Plan {plan.name}</p>
            {precio !== plan.name && <p className="text-text-muted font-mono text-xs">{precio}</p>}
          </div>
        </div>

        {/* Lo que llevas hecho, en números. Sale del avance de este navegador, que
          es el mismo que se sube a la cuenta cuando el plan lo incluye. */}
        <Section title="Lo que llevas">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { que: 'XP', cuanto: progress.xp },
              {
                que: 'Racha',
                cuanto: day === null ? progress.streak : currentStreak(progress, day),
              },
              { que: 'Unidades', cuanto: progress.done.length },
              { que: 'Medallas', cuanto: `${progress.badges.length} de ${BADGES.length}` },
            ].map(({ que, cuanto }) => (
              <div key={que} className="superficie p-3 text-center">
                <dt className="rotulo">{que}</dt>
                <dd className="text-text mt-1 font-mono text-2xl tabular-nums">{cuanto}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </div>

      <div className="grid items-start gap-x-[clamp(2rem,4vw,5rem)] gap-y-10 md:gap-y-14 xl:grid-cols-2 min-[112rem]:grid-cols-3">
        <Section id="perfil" title="Tu perfil">
          <p className="text-text-muted max-w-prose">
            De cómo te llames salen el saludo y la letra del círculo, aquí y en la barra de arriba.
          </p>
          <div className="mt-3">
            <NameForm />
          </div>
          <p className="text-text-muted mt-3 max-w-prose text-xs">
            El correo no se cambia desde aquí: identifica la cuenta, y cambiarlo pide confirmar
            primero la dirección nueva y luego avisar a la vieja. Hacerlo a medias deja cuentas
            apuntando a buzones que no existen, así que no se hace a medias.
          </p>
        </Section>

        <Section id="suscripcion" title="Tu suscripción">
          <div className="superficie flex flex-wrap items-baseline gap-x-4 gap-y-1 p-4">
            <p className="text-brass-bright text-xl">{plan.name}</p>
            {precio !== plan.name && <p className="text-text-muted tabular-nums">{precio}</p>}
            {/* **«61 de 67» se lee como gastado, y 61 es lo que queda.** El mismo
              número sale en componer como «te quedan 61», así que la aplicación
              decía dos cosas opuestas con la misma cifra. Aquí se dice el verbo. */}
            <p className="text-text-muted ml-auto font-mono text-xs">
              {account.aiLeftMonth === null
                ? cupoEnPalabras(plan.id, account.aiModel)
                : `Te quedan ${account.aiLeftMonth} de ${monthlyAiRequests(plan.id, account.aiModel)} preguntas al profesor este mes${
                    can(plan.id, 'salidas') ? `; ${gastoDeUnaSalida(account.aiModel)}` : ''
                  }`}
            </p>
          </div>

          <p className="text-text-muted mt-2">{plan.claim}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href="/planes" className={estiloBoton('quiet')}>
              {plan.monthlyCents === 0 ? 'Ver los tres planes' : 'Cambiar de plan'}
            </Link>
            {/* La tarjeta y las facturas se ven en la pasarela, que es quien las
              tiene. Aquí no pasa un número de tarjeta en ningún momento, y ese
              es justo el motivo de tener pasarela. */}
            <BillingPortalLink />
          </div>
        </Section>

        <Section id="contrasena" title="Contraseña">
          <PasswordForm />
        </Section>

        <Section id="privacidad" title="Qué se guarda de ti">
          <ul className="text-text-muted flex list-disc flex-col gap-1 pl-5">
            <li>Tu correo, tu nombre si lo has puesto, y tu contraseña cifrada. Nunca en claro.</li>
            <li>
              Las unidades que has superado, el XP, la racha, las medallas, por dónde elegiste
              empezar y las preguntas que fallaste. Identificadores y números.
            </li>
            <li>Cuántas veces has usado la IA hoy, para descontarlo del cupo de tu plan.</li>
            <li>Tus canciones guardadas: grados, tempo y nombres de sección.</li>
            <li>
              Los días en que entras, con un seudónimo de tu cuenta y no con ella, para saber si la
              aplicación sirve. Se borran a los trece meses, o al borrar la cuenta.
            </li>
            <li>
              <strong className="text-text">Ni una muestra de audio.</strong> Eso no sale de tu
              equipo, y las cuentas no han cambiado eso.
            </li>
          </ul>
          <p className="text-text-muted mt-3 max-w-prose">
            El detalle, con a quién se manda lo que preguntas a la IA, en la{' '}
            <Link href="/privacidad" className="enlace">
              política de privacidad
            </Link>{' '}
            y el{' '}
            <Link href="/aviso-legal" className="enlace">
              aviso legal
            </Link>
            .
          </p>
          <div className="mt-4">
            <DescargarMisDatos />
          </div>
        </Section>

        <Section title="Borrar la cuenta">
          <DeleteAccountForm />
        </Section>

        <Section title="Salir">
          <p className="text-text-muted mb-3 max-w-prose text-xs">
            Al salir no se borra nada: el avance de este navegador se queda donde está, y la próxima
            vez que entres se junta con el de tu cuenta quedándose lo mejor de cada uno. La canción
            que estés componiendo se queda guardada con tu cuenta en este navegador y deja de verse
            hasta que vuelvas a entrar.
          </p>
          <div className="w-fit">
            <SignOutButton />
          </div>
        </Section>
      </div>
    </Screen>
  );
}
