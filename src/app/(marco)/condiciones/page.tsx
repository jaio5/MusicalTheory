import type { Metadata } from 'next';
import Link from 'next/link';

import { billing } from '@server/billing';
import { loQueFalta, titular } from '@server/titular';
import { Aviso } from '@ui/Aviso';
import { Screen, Section } from '@ui/Screen';

import { AvisarDeUnFallo } from '../../AvisarDeUnFallo';
import { IndiceDeApartados } from '../../IndiceDeApartados';

export const metadata: Metadata = {
  title: 'Condiciones de uso',
  description:
    'Las condiciones de uso de la beta de Caos ordenado: qué se ofrece, qué no se garantiza y qué no se permite.',
};

/** Desde cuándo valen estas condiciones. Cambiarlas cambia esta fecha, y se avisa antes. */
const VIGENTES_DESDE = '15 de octubre de 2026';

/** Cuántos días antes se avisa de un cambio que empeore algo. */
const DIAS_DE_AVISO = 'quince';

const TEXTO = 'text-text-muted max-w-prose';
const LISTA = 'text-text-muted flex max-w-prose list-disc flex-col gap-1.5 pl-5';

/**
 * Los apartados, en el orden en que salen: de aquí leen sus `Section` y el
 * índice de arriba, para que no se separen (adr/0144).
 */
const APARTADOS = {
  'quien-las-pone': 'Quién las pone',
  'es-una-beta-y-es-gratis': 'Es una beta, y es gratis',
  'tus-datos-pueden-perderse': 'Tus datos pueden perderse',
  'no-es-consejo-profesional': 'No es consejo profesional',
  'lo-que-no-se-permite': 'Lo que no se permite',
  'lo-que-es-de-cada-uno': 'Lo que es de cada uno',
  'si-estas-condiciones-cambian': 'Si estas condiciones cambian',
  'avisar-de-un-fallo': 'Avisar de un fallo',
  'ley-y-tribunales': 'Ley y tribunales',
} as const;

/**
 * Las condiciones de uso de la beta.
 *
 * **Están escritas para no quitar nada que la ley dé.** Quien usa esto es, casi
 * siempre, un consumidor, y en España las cláusulas que excluyen la
 * responsabilidad del todo, cambian el contrato a voluntad de una parte o llevan
 * los pleitos lejos de su casa son nulas (texto refundido de consumidores, arts.
 * 85, 86 y 90). Por eso lo que hay aquí son avisos honestos —es una beta, puede
 * perder datos, la IA se equivoca— y no renuncias.
 *
 * Los datos de quien publica salen de las mismas `TITULAR_*` que el aviso legal,
 * y si faltan se dice igual que allí.
 *
 * **Lo que dicen del dinero cuelga de la pasarela**: sin ella, «es gratis y no se
 * te pide ninguna tarjeta», que es verdad; con ella eso sería mentir, y lo que
 * dicen es que se puede usar gratis y que los planes de pago van con sus
 * condiciones de contratación (`/contratacion`, adr/0181).
 */
export default function Condiciones() {
  const datos = titular();
  const cobra = billing().charges;
  const faltan = loQueFalta(datos).filter((v) => v !== 'TITULAR_ALOJAMIENTO');

  return (
    <Screen
      title="Condiciones de uso"
      lead={`Lo que se ofrece en esta beta${cobra ? '' : ' gratuita'}, lo que no se puede prometer y lo que no se permite.`}
      ancho="lectura"
    >
      <IndiceDeApartados apartados={APARTADOS} />

      <Section id="quien-las-pone" title={APARTADOS['quien-las-pone']}>
        {faltan.length > 0 && (
          <Aviso
            anuncio="ninguno"
            className="mb-3 max-w-prose"
            mensaje={`Esta copia no dice todavía quién la publica. Faltan: ${faltan.join(', ')}. Sin esos datos no puede abrirse al público.`}
          />
        )}
        <p className={TEXTO}>
          Estas condiciones son entre tú y {datos.nombre ?? 'quien publica esta copia'}, el titular
          de Caos ordenado. Sus datos completos están en el{' '}
          <Link href="/aviso-legal" className="enlace">
            aviso legal
          </Link>
          , y lo que se hace con los tuyos, en la{' '}
          <Link href="/privacidad" className="enlace">
            política de privacidad
          </Link>
          .
        </p>
        <p className={`${TEXTO} mt-3`}>
          Usar la aplicación sin cuenta es aceptarlas. Al crear una cuenta se aceptan expresamente,
          con el botón de crearla; antes de pulsarlo puedes corregir lo que hayas escrito. Están en
          español, y esta página, con su fecha, es la versión que vale: no se guarda una copia
          firmada para cada persona.
        </p>
      </Section>

      <Section
        id="es-una-beta-y-es-gratis"
        title={cobra ? 'Es una beta, y se puede usar gratis' : APARTADOS['es-una-beta-y-es-gratis']}
      >
        <ul className={LISTA}>
          <li>
            <strong className="text-text">Es una versión de prueba.</strong> Funciona, pero se está
            terminando: cambia a menudo, puede fallar y algunas partes pueden desaparecer o cambiar
            de sitio.
          </li>
          {cobra ? (
            <li>
              <strong className="text-text">Se puede usar gratis.</strong> Los planes de pago se
              contratan aparte, con sus{' '}
              <Link href="/contratacion" className="enlace">
                condiciones de contratación
              </Link>
              , y nada se cobra sin que lo aceptes tú en la ventana de pago.
            </li>
          ) : (
            <li>
              <strong className="text-text">Es gratis y no se te pide ninguna tarjeta.</strong> Si
              un día se cobra algo, será con condiciones nuevas que se te enseñarán antes, y nada se
              cobrará sin que lo aceptes tú, aparte, en ese momento.
            </li>
          )}
          <li>
            <strong className="text-text">No se garantiza que esté siempre disponible.</strong> Se
            puede parar para arreglarla, ir lenta o cerrarse. Si se cierra la beta, se avisará con
            al menos {DIAS_DE_AVISO} días para que te lleves tus datos.
          </li>
        </ul>
      </Section>

      <Section id="tus-datos-pueden-perderse" title={APARTADOS['tus-datos-pueden-perderse']}>
        <p className={TEXTO}>
          Se cuida lo que guardas, pero en una beta un fallo puede borrar o estropear datos. Por
          eso:
        </p>
        <ul className={`${LISTA} mt-3`}>
          <li>
            Lo que vive en tu navegador —el avance sin cuenta, el lienzo de componer, las capas
            grabadas— se borra si borras los datos del sitio, y no hay copia en ningún servidor.
          </li>
          <li>
            Con cuenta, puedes{' '}
            <strong className="text-text">descargar todos tus datos en un fichero</strong> desde tu
            cuenta cuando quieras. Hazlo de vez en cuando si te importa lo que llevas.
          </li>
          <li>Lo que grabas se descarga a tu aparato y no se sube: guardarlo es cosa tuya.</li>
        </ul>
        <p className={`${TEXTO} mt-3`}>
          Nada de esto quita los derechos que la ley te reconoce como consumidor, ni la
          responsabilidad que la ley no deja excluir.
        </p>
      </Section>

      <Section id="no-es-consejo-profesional" title={APARTADOS['no-es-consejo-profesional']}>
        <p className={TEXTO}>
          Lo que contesta el profesor y lo que proponen las salidas lo elige una IA, y lo que
          detecta el micrófono lo calcula un programa: los dos se equivocan a veces. Es una ayuda
          para aprender y componer, no la opinión de un profesor de música, ni consejo médico, legal
          o de derechos de autor. Si algo importa de verdad —un examen, una grabación que vas a
          publicar—, compruébalo.
        </p>
      </Section>

      <Section id="lo-que-no-se-permite" title={APARTADOS['lo-que-no-se-permite']}>
        <ul className={LISTA}>
          <li>Usarla para algo que no sea aprender o componer tú, para ti.</li>
          <li>
            <strong className="text-text">Automatizarla</strong>: programas, robots o guiones que la
            usen en tu lugar, que lean sus pantallas en bloque o que llamen a sus direcciones
            internas.
          </li>
          <li>
            <strong className="text-text">Abusar de la IA</strong>: hacerle preguntas para otra cosa
            que la música, intentar que se salte sus instrucciones, sacar en bloque lo que contesta
            o abrir varias cuentas para tener más preguntas.
          </li>
          <li>
            Saltarse los topes, atacar el servicio o intentar entrar en lo que no es tuyo, incluida
            la cuenta de otra persona.
          </li>
          <li>Crear una cuenta con un correo que no es tuyo, o con menos de 14 años.</li>
        </ul>
        <p className={`${TEXTO} mt-3`}>
          Si se ve algo de esto, se puede cortar el acceso a la IA o cerrar la cuenta. Antes se te
          escribirá diciendo por qué, salvo que haga falta pararlo ya para proteger el servicio o a
          otras personas.
        </p>
      </Section>

      <Section id="lo-que-es-de-cada-uno" title={APARTADOS['lo-que-es-de-cada-uno']}>
        <ul className={LISTA}>
          <li>
            <strong className="text-text">Lo que compones es tuyo.</strong> Se guarda solo para
            enseñártelo y llevártelo a otro aparato, y no se usa para nada más.
          </li>
          <li>El código, los textos y los dibujos de la aplicación son de su titular.</li>
          <li>
            La cuenta la puedes borrar tú en cualquier momento desde tu cuenta, y se lleva lo que
            hay guardado de ti; lo poco que queda unos días, y por qué, lo dice la política de
            privacidad.{' '}
            {cobra &&
              'Si pagas un plan, borrarla lo termina ese día y se te devuelve la parte de lo pagado de los días que no has usado.'}
          </li>
        </ul>
      </Section>

      <Section id="si-estas-condiciones-cambian" title={APARTADOS['si-estas-condiciones-cambian']}>
        <p className={TEXTO}>
          Se cambia la fecha de abajo. Si el cambio te quita algo o te pide algo nuevo, se avisa con
          al menos {DIAS_DE_AVISO} días: en la aplicación y, si tienes cuenta, por correo. Si no
          estás de acuerdo, puedes dejar de usarla y borrar tu cuenta antes de que valga, sin coste.
          Los cambios que solo arreglan una errata o añaden algo a tu favor valen al publicarse.
        </p>
      </Section>

      <Section id="avisar-de-un-fallo" title={APARTADOS['avisar-de-un-fallo']}>
        <p className={TEXTO}>
          Si algo no funciona, cuéntalo: es para lo que sirve una beta.{' '}
          {datos.correo === null
            ? 'Esta copia no tiene todavía un correo de contacto (TITULAR_CORREO).'
            : 'El enlace abre un correo con el asunto y las preguntas ya escritos.'}
        </p>
        {datos.correo !== null && (
          <p className="mt-3">
            <AvisarDeUnFallo />
          </p>
        )}
      </Section>

      <Section id="ley-y-tribunales" title={APARTADOS['ley-y-tribunales']}>
        <p className={TEXTO}>
          Se rigen por la ley española. Si hay un desacuerdo, escribe primero al correo de contacto.
          Si eres consumidor, puedes reclamar ante los tribunales de tu domicilio y acudir a los
          servicios de consumo de tu comunidad autónoma.
        </p>
        <p className={`${TEXTO} mt-3`}>Vigentes desde el {VIGENTES_DESDE}.</p>
      </Section>
    </Screen>
  );
}
