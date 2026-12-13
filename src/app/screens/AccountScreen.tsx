'use client';

import Link from 'next/link';
import { useState } from 'react';

import {
  avatarInitial,
  can,
  cupoEnPalabras,
  displayName,
  gastoDeLasIdeas,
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
  LaDevolucionAMano,
  MiSuscripcion,
  NameForm,
  PasswordForm,
  SignOutButton,
} from '@features/account';
import { useProgress } from '@features/learn';
import { useAccount, type DevolucionAMano } from '@state/account';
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
 *
 * **Y dice que esto es una versión de prueba**, en una línea al final: es uno de
 * los dos sitios donde se dice, con el pie de la portada, desde que salió de la
 * barra ([adr/0147](../../../docs/adr/0147-el-tema-sigue-al-sistema-y-la-barra-se-queda-con-lo-suyo.md)).
 * Lo apaga `BETA=0`, que lee la página en el servidor (`server/beta.ts`).
 *
 * **Y si borrarla deja una devolución a mano**, lo dice en su lugar (adr/0183):
 * con quién hablar sale de `correoDelTitular`, que la página lee del entorno.
 */
export function AccountScreen({
  beta = false,
  correoDelTitular = null,
}: {
  readonly beta?: boolean;
  readonly correoDelTitular?: string | null;
}) {
  const { account, accounts, signedIn } = useAccount();
  const { progress, day } = useProgress();
  const plan = planOf(account.plan);
  const precio = priceLabel(plan.id);
  // Lo último hecho con la suscripción: vive aquí porque `MiSuscripcion` se va al
  // bajar a gratis, y su aviso con ella.
  const [hecho, setHecho] = useState<string | null>(null);
  // Lo que se debe a quien acaba de borrarse. Vive aquí y no en el formulario:
  // al cerrar la sesión la pantalla pasa a «Entrar» y el formulario se va.
  const [borrada, setBorrada] = useState<DevolucionAMano | null>(null);

  const aviso = beta ? (
    <p className="text-text-muted max-w-prose">Versión de prueba: puede fallar y cambiar.</p>
  ) : null;

  // Va antes que «sin haber entrado»: tras borrarse ya no se ha entrado, y lo que
  // toca oír es lo que se debe, no un formulario para entrar.
  if (borrada !== null) {
    return (
      <Screen cabecera="compacta" title="Tu cuenta está borrada" ancho="lectura">
        <LaDevolucionAMano devolucion={borrada} correoDelTitular={correoDelTitular} />
      </Screen>
    );
  }

  // Sin haber entrado esto no son ajustes de nada: lo único que se puede hacer es
  // entrar, y se ofrece eso en vez de cuatro secciones vacías con candados.
  if (!signedIn) {
    return (
      <Screen
        cabecera="compacta"
        title="Entrar"
        // Sin cuentas en esta copia, lo dice el formulario debajo —que no las hay y
        // que el avance se queda en el navegador—, y la línea lo decía dos veces.
        {...(accounts
          ? { lead: 'Sin cuenta todo funciona; el avance se queda en este navegador.' }
          : {})}
        ancho="lectura"
        aside={<QueTeDaLaCuenta accounts={accounts} />}
      >
        {/* Al lado, para qué sirve la cuenta —o, si aquí no hay, lo que funciona
            sin ella—: era un formulario de 448 px y el resto de la pantalla en
            negro, el 23 % del ancho usado a 1920. */}
        <AccessForm marco={accounts} />
        {aviso}
      </Screen>
    );
  }

  return (
    <Screen
      cabecera="compacta"
      title="Tu cuenta"
      lead="Quién eres, qué plan tienes y qué se guarda de ti."
    >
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
            <p className="text-text-muted truncate">{account.email}</p>
          </div>

          {/* El precio, **solo si dice algo que el nombre no diga ya**: el plan
            gratis se llama «Gratis» y su precio es «Gratis», así que la pastilla
            ponía «Plan Gratis» y debajo «Gratis» otra vez. Repetir una palabra no
            es informar, y el hueco que ocupa lo pide algo que sí. */}
          <div className="border-brass-dim ml-auto rounded-md border px-3 py-1.5 text-center">
            <p className="text-brass-bright font-medium">Plan {plan.name}</p>
            {precio !== plan.name && <p className="text-text-muted tabular-nums">{precio}</p>}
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
          {/* El porqué —cambiarlo pide confirmar la dirección nueva y avisar a la
              vieja, y a medias deja cuentas apuntando a buzones que no existen—
              se queda aquí: a quien lo busca le basta con saber que no se puede. */}
          <p className="text-text-muted mt-3 max-w-prose">El correo no se cambia desde aquí.</p>
        </Section>

        <Section id="suscripcion" title="Tu suscripción">
          <div className="superficie flex flex-wrap items-baseline gap-x-4 gap-y-1 p-4">
            <p className="text-brass-bright text-xl">{plan.name}</p>
            {precio !== plan.name && <p className="text-text-muted tabular-nums">{precio}</p>}
            {/* **«61 de 67» se lee como gastado, y 61 es lo que queda.** El mismo
              número sale en componer como «te quedan 61», así que la aplicación
              decía dos cosas opuestas con la misma cifra. Aquí se dice el verbo. */}
            <p className="text-text-muted ml-auto">
              {account.aiLeftMonth === null
                ? cupoEnPalabras(plan.id, account.aiModel)
                : `Te quedan ${account.aiLeftMonth} de ${monthlyAiRequests(plan.id, account.aiModel)} preguntas al profesor este mes${
                    can(plan.id, 'salidas') ? `; ${gastoDeLasIdeas(account.aiModel)}` : ''
                  }`}
            </p>
          </div>

          <p className="text-text-muted mt-2">{plan.claim}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href="/planes" className={estiloBoton('quiet')}>
              {plan.monthlyCents === 0 ? 'Ver los planes' : 'Cambiar de plan'}
            </Link>
            {/* La tarjeta y las facturas se ven en la pasarela, que es quien las
              tiene. Aquí no pasa un número de tarjeta en ningún momento, y ese
              es justo el motivo de tener pasarela. */}
            <BillingPortalLink />
          </div>

          {/* Cancelar, deshacerlo y desistir, donde se contrató (TRLGDCU art.
              62.3; adr/0178 y adr/0179). Solo con un plan de pago: en el gratis no
              hay nada que cancelar. */}
          {plan.monthlyCents > 0 && (
            <div className="mt-4">
              <MiSuscripcion onDone={setHecho} />
            </div>
          )}
          {/* Aquí y no dentro de `MiSuscripcion`: desistir baja a gratis y la
              desmonta, y el aviso de lo hecho se iba con ella. */}
          <p role="status" className="text-text-muted mt-3 empty:hidden">
            {hecho}
          </p>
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
          <DeleteAccountForm onBorradaConDeuda={setBorrada} />
        </Section>

        <Section title="Salir">
          {/* Lo que pasa por debajo: la próxima vez que entres, el avance de este
              navegador se junta con el de la cuenta quedándose lo mejor de cada
              uno, y la canción se queda guardada con tu cuenta y deja de verse
              hasta que vuelvas. */}
          <p className="text-text-muted mb-3 max-w-prose">
            Al salir no se borra nada: el avance y tu canción te esperan al volver.
          </p>
          <div className="w-fit">
            <SignOutButton />
          </div>
        </Section>
      </div>
      {aviso}
    </Screen>
  );
}
