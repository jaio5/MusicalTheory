import type { Metadata } from 'next';
import Link from 'next/link';

import { billing } from '@server/billing';
import { loQueFalta, titular } from '@server/titular';
import { Aviso } from '@ui/Aviso';
import { Screen, Section } from '@ui/Screen';

export const metadata: Metadata = {
  title: 'Aviso legal',
  description: 'Quién publica Caos ordenado y cómo escribirle.',
};

const TEXTO = 'text-text-muted max-w-prose';

/**
 * El aviso legal que pide la LSSI-CE (art. 10): quién está detrás y cómo se le
 * escribe. Las condiciones de uso viven aparte, en `/condiciones`: allí se aceptan
 * al crear la cuenta, y un aviso legal no es un contrato.
 *
 * Los datos del titular salen del entorno y **no se inventan**: si faltan, la
 * página lo dice con el nombre de la variable que hay que poner
 * ([adr/0111](../../../../docs/adr/0111-la-edad-se-declara-y-el-titular-se-configura.md)).
 *
 * **Lo que dice del cobro cuelga de la pasarela**, como la ventana de pago: sin
 * ella dice que no se cobra nada, que es verdad; con ella, que hay planes de pago
 * con el IVA incluido (LSSI-CE art. 10.1.f) y dónde están sus condiciones
 * (adr/0181). El teléfono sale solo si está `TITULAR_TELEFONO`.
 */
export default function AvisoLegal() {
  const datos = titular();
  const cobra = billing().charges;
  const faltan = loQueFalta(datos).filter((v) => v !== 'TITULAR_ALOJAMIENTO');

  return (
    <Screen
      title="Aviso legal"
      lead="Quién publica esto, cómo escribirle y en qué condiciones se usa."
      ancho="lectura"
    >
      <Section title="Quién lo publica">
        {faltan.length > 0 && (
          <Aviso
            anuncio="ninguno"
            className="mb-3 max-w-prose"
            mensaje={`Esta copia no dice todavía quién la publica. Faltan: ${faltan.join(', ')}. Sin esos datos no puede abrirse al público.`}
          />
        )}
        <dl className={`${TEXTO} grid grid-cols-[auto_1fr] gap-x-4 gap-y-1`}>
          <dt className="text-text font-medium">Titular</dt>
          <dd>{datos.nombre ?? 'sin configurar'}</dd>
          <dt className="text-text font-medium">NIF</dt>
          <dd>{datos.nif ?? 'sin configurar'}</dd>
          <dt className="text-text font-medium">Domicilio</dt>
          <dd>{datos.domicilio ?? 'sin configurar'}</dd>
          <dt className="text-text font-medium">Correo</dt>
          {/* La mono es para el correo, que es un dato; «sin configurar» es una frase. */}
          <dd className={datos.correo === null ? undefined : 'font-mono'}>
            {datos.correo ?? 'sin configurar'}
          </dd>
          {datos.telefono !== null && (
            <>
              <dt className="text-text font-medium">Teléfono</dt>
              <dd className="font-mono">{datos.telefono}</dd>
            </>
          )}
        </dl>
      </Section>

      <Section title="Qué es esto">
        <p className={TEXTO}>
          Caos ordenado es una aplicación para aprender música y componer: escucha lo que tocas por
          el micrófono, enseña teoría por unidades y propone por dónde seguir.{' '}
          {cobra ? (
            <>
              Se puede usar gratis, y tiene planes de pago cuyos precios llevan el IVA incluido; se
              contratan con sus{' '}
              <Link href="/contratacion" className="enlace">
                condiciones de contratación
              </Link>
              .
            </>
          ) : (
            'Hoy se usa gratis y no se cobra nada.'
          )}{' '}
          Qué se hace con tus datos está en la{' '}
          <Link href="/privacidad" className="enlace">
            política de privacidad
          </Link>
          .
        </p>
      </Section>

      <Section title="Condiciones de uso">
        <p className={TEXTO}>
          {cobra ? 'Es una beta, para uso personal.' : 'Es una beta gratuita, para uso personal.'}{' '}
          Lo que se ofrece, lo que no se garantiza y lo que no se permite está en las{' '}
          <Link href="/condiciones" className="enlace">
            condiciones de uso
          </Link>
          . El código, los textos y los dibujos de la aplicación son de su titular, y lo que
          compones es tuyo. Se rige por la ley española.
        </p>
      </Section>
    </Screen>
  );
}
