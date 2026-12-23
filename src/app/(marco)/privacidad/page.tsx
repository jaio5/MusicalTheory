import type { Metadata } from 'next';
import Link from 'next/link';

import { ContarVueltas } from '@features/account/ContarVueltas';
import { modelProvider, openAiBaseUrl } from '@server/ai-model';
import { authAvailable } from '@server/auth';
import { billing } from '@server/billing';
import { mandaFallosASentry } from '@server/errores';
import { mailConfigured } from '@server/mail';
import { loQueFalta, titular } from '@server/titular';
import { Aviso } from '@ui/Aviso';
import { Screen, Section } from '@ui/Screen';

import { IndiceDeApartados } from '../../IndiceDeApartados';

export const metadata: Metadata = {
  title: 'Privacidad',
  description:
    'Qué se guarda de ti, para qué y dónde. El audio no sale de tu aparato, y sin cuenta casi nada sale de tu navegador.',
};

/** Cuándo se revisó por última vez lo que dice esta página contra el código. */
const REVISADA = '24 de noviembre de 2026';

const TEXTO = 'text-text-muted max-w-prose';
const LISTA = 'text-text-muted flex max-w-prose list-disc flex-col gap-1.5 pl-5';

/**
 * Los apartados, en el orden en que salen: de aquí leen sus `Section` y el
 * índice de arriba, para que no se separen (adr/0144).
 */
const APARTADOS = {
  'quien-es-el-responsable': 'Quién es el responsable',
  'lo-que-no-sale-de-tu-aparato': 'Lo que no sale de tu aparato',
  'si-creas-una-cuenta': 'Si creas una cuenta',
  'llevarte-tus-datos': 'Llevarte tus datos',
  'si-preguntas-a-la-ia': 'Si preguntas a la IA',
  'lo-que-se-cuenta-del-uso': 'Lo que se cuenta del uso',
  'quien-mas-interviene': 'Quién más interviene',
  menores: 'Menores',
  'tus-derechos': 'Tus derechos',
} as const;

/**
 * La política de privacidad (RGPD arts. 13 y 14, LOPDGDD, LSSI-CE art. 22.2).
 *
 * **Dice lo que hace esta copia, no lo que haría cualquiera**: a quién se manda
 * la pregunta al profesor depende de qué modelo esté configurado, y se lee del
 * entorno al pintar; quién la publica, también
 * ([adr/0111](../../../../docs/adr/0111-la-edad-se-declara-y-el-titular-se-configura.md)).
 * Si cambia el comportamiento, cambia esta página: lo vigila su test, que lee lo
 * mismo que lee ella.
 *
 * En español llano y por preguntas, que es como se busca algo en una política: no
 * se lee de arriba abajo, se va a lo que preocupa. **Cada tratamiento lleva su para
 * qué, su base y su plazo** (RGPD art. 13.1.c y 13.2.a), escritos al lado de lo que
 * se guarda y no en una tabla aparte: así no se puede añadir lo uno sin lo otro.
 *
 * Lo que dice de los proveedores de IA está comprobado contra sus contratos y contra
 * el registro oficial del Marco de Privacidad de Datos el 15 de octubre de 2026: ni
 * OpenAI ni Anthropic están en él, y los dos transfieren con cláusulas contractuales
 * tipo. El detalle y los enlaces, en `docs/REGISTRO-DE-TRATAMIENTOS.md`.
 */
export default function Privacidad() {
  const datos = titular();
  const faltan = loQueFalta(datos);
  const modelo = modelProvider();
  const openai = modelo === 'openai' ? quienEsOpenAI(openAiBaseUrl()) : null;
  const cuentas = authAvailable();
  const correo = mailConfigured();
  // Con pasarela, la política nombra a quien cobra y lo que se guarda del contrato;
  // sin ella, dice que no hay ninguna, que es verdad (adr/0181).
  const cobra = billing().charges;
  // Sentry solo se nombra si esta copia le manda fallos (adr/0184).
  const sentry = mandaFallosASentry();

  return (
    <Screen
      title="Privacidad"
      lead="Qué se guarda de ti, para qué y dónde. Lo corto: el audio no sale de tu aparato, y sin cuenta casi nada sale de tu navegador."
      ancho="lectura"
    >
      <IndiceDeApartados apartados={APARTADOS} />

      <Section id="quien-es-el-responsable" title={APARTADOS['quien-es-el-responsable']}>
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
          <dt className="text-text font-medium">Contacto</dt>
          {/* La mono es para el correo, que es un dato; «sin configurar» es una frase. */}
          <dd className={datos.correo === null ? undefined : 'font-mono'}>
            {datos.correo ?? 'sin configurar'}
          </dd>
        </dl>
        <p className={`${TEXTO} mt-3`}>
          A esa dirección se escribe para cualquier cosa de esta página. Los datos completos están
          en el{' '}
          <Link href="/aviso-legal" className="enlace">
            aviso legal
          </Link>
          .
        </p>
      </Section>

      <Section id="lo-que-no-sale-de-tu-aparato" title={APARTADOS['lo-que-no-sale-de-tu-aparato']}>
        <ul className={LISTA}>
          <li>
            <strong className="text-text">El sonido.</strong> Lo que oye el micrófono se analiza en
            tu navegador y ahí se queda. Lo que grabas se descarga a tu aparato; no se sube a ningún
            sitio, ni con cuenta.
          </li>
          <li>
            <strong className="text-text">Los audios para pedir ideas.</strong> Los audios que subes
            o grabas para pedir ideas se analizan en tu navegador y no salen de él. A la IA solo
            viajan los acordes que has revisado.
          </li>
          <li>
            <strong className="text-text">Las capas que grabas encima de una canción.</strong> Se
            guardan en tu navegador, con tu sonido dentro, para que sigan ahí al volver. No se
            suben, tampoco con cuenta. Se borran quitándolas, abriendo otra canción —te lo pregunta
            antes—, borrando los datos del sitio o borrando la cuenta. Sin cuenta, las oye
            cualquiera que use ese navegador sin cuenta.
          </li>
          <li>
            <strong className="text-text">Sin cuenta, tu avance y tus ajustes</strong> —la
            tonalidad, el tema, el micrófono elegido, el lienzo de componer— se guardan en tu
            navegador. Son lo que hace funcionar la aplicación, no sirven para nada más y se borran
            borrando los datos del sitio. Son de ese navegador, no de una persona: los ve cualquiera
            que lo use sin cuenta.
          </li>
          <li>
            <strong className="text-text">Con cuenta, el lienzo de componer</strong> también se
            queda en el navegador, pero a nombre de la cuenta que lo guardó —con una huella de su
            correo, no el correo—: al salir de la cuenta deja de verse, y quien use el mismo
            navegador sin cuenta, o con otra, no lo ve. Al borrar la cuenta se borra también de ese
            navegador; en otros donde entraste sigue hasta que borres los datos del sitio.
          </li>
        </ul>
      </Section>

      <Section id="si-creas-una-cuenta" title={APARTADOS['si-creas-una-cuenta']}>
        {!cuentas && (
          <p className={`${TEXTO} mb-3`}>
            Esta copia no tiene cuentas: hoy no se guarda nada de esto.
          </p>
        )}
        <ul className={LISTA}>
          <li>
            Tu correo, tu nombre si lo pones, tu contraseña cifrada (nunca en claro), tu plan, la
            fecha en que declaraste tener 14 años o más y la fecha en que confirmaste tu correo.{' '}
            {cobra
              ? 'Si pagas un plan, también los identificadores de la pasarela de pago, desde cuándo falla un cobro si falla, y lo que aceptaste al contratar —qué versión de las condiciones de contratación y cuándo, cuándo pediste que el plan empezara y cuándo declaraste ser mayor de edad—, que es la prueba del contrato (RGPD art. 6.1.b y c); se borra con la cuenta. Las facturas y la tarjeta las tiene la pasarela, no esta aplicación.'
              : 'Si algún día pagas, también los identificadores de la pasarela de pago; las facturas y la tarjeta las tiene ella, no esta aplicación.'}
          </li>
          <li>
            Tu avance: las unidades que superas, la racha, las medallas y las preguntas que
            fallaste. Tus canciones guardadas: grados, tempo y nombres de sección. Y las canciones
            que montes para seguir en «Tocar»: el título, el identificador del vídeo de YouTube si
            la tocas con uno, cómo coincide con la tablatura y las pistas de la tablatura que subes,
            o la hoja de acordes que se lee de un vídeo o un sonido tuyo. Ese vídeo o ese sonido no
            se guarda ni sale de tu aparato.
          </li>
          <li>Cuántas preguntas a la IA llevas este mes, para descontarlas de tu plan.</li>
          {/* Depende de `correo` como el párrafo del proveedor: sin él no sale ningún
              enlace, y prometerlo dejaría a alguien esperando delante de un buzón vacío. */}
          {correo ? (
            <li>
              <strong className="text-text">Para confirmar tu correo</strong>, al registrarte se te
              manda un enlace con un vale de un solo uso que caduca en un día. Hasta que lo abras,
              todo funciona menos la IA: la IA pide el correo confirmado, para que nadie la gaste
              con una dirección inventada.
            </li>
          ) : (
            <li>
              <strong className="text-text">Esta copia no manda correo</strong>, así que no puede
              mandarte el enlace para confirmar tu dirección. Todo funciona menos la IA: la IA pide
              el correo confirmado, para que nadie la gaste con una dirección inventada.
            </li>
          )}
          {/* Lo mismo que el de confirmar: sin correo, `/olvidada` no manda nada. */}
          {correo && (
            <li>
              Si pides recuperar la contraseña, otro vale de un solo uso que caduca en una hora. De
              los dos vales se guarda su huella, no el vale.
            </li>
          )}
          <li>
            Para que la sesión siga abierta, <strong className="text-text">cookies técnicas</strong>
            , solo al entrar. Son necesarias para el servicio que pides y por eso no se pregunta por
            ellas (LSSI-CE art. 22.2).
          </li>
        </ul>
        <p className={`${TEXTO} mt-3`}>
          Para qué: para darte el servicio que pides al registrarte —llevarte el avance a otro
          aparato, el profesor y lo que abre un plan— (RGPD art. 6.1.b). El correo y la contraseña
          hacen falta para tener cuenta; sin darlos, la aplicación funciona igual sin ella. Hasta
          cuándo: hasta que borres la cuenta, que se hace en{' '}
          <Link href="/cuenta#privacidad" className="enlace">
            tu cuenta
          </Link>{' '}
          y se lleva todo lo anterior. No se usa para publicidad, no se vende a nadie y no se toma
          con ello ninguna decisión automática sobre ti ni se te hace un perfil.
        </p>
        <p className={`${TEXTO} mt-3`}>
          <strong className="text-text">Lo que queda unos días al borrarla</strong>: una huella
          cifrada de tu correo —no el correo— con cuántas preguntas a la IA llevabas ese mes, hasta
          que acaba el mes. Es para que borrar la cuenta y volver a crearla no dé otra vez las
          preguntas gratis; es interés legítimo en que el servicio gratis no se gaste entre unos
          pocos (RGPD art. 6.1.f).
        </p>
        {/* Las copias las enciende `COPIAS_ACTIVAS`, que es una variable del
            repositorio de GitHub y no llega a la aplicación: desde aquí no se sabe
            si corren. Se dice siempre que hay cuentas —que es cuando hay base que
            copiar y algo que borrar—, porque callarlo con copias encendidas sería
            peor que contarlo sin ellas (adr/0185). Los 37 días son los 35 de la
            retención y los dos de la regla de ciclo de vida (docs/DESPLIEGUE.md). */}
        {cuentas && (
          <p className={`${TEXTO} mt-3`}>
            <strong className="text-text">Y en las copias de seguridad, hasta 37 días</strong>: la
            base se copia cada noche, cifrada con una clave que solo tiene el titular, a Backblaze
            (Backblaze, Inc., Estados Unidos; la copia se guarda en Ámsterdam). Cada copia dura 35
            días sin que nadie pueda borrarla y desaparece uno o dos días después, así que lo que
            borras sigue en ellas hasta 37 días, sin que se use para nada. Si hubiera que restaurar
            una, lo que se borró después se vuelve a borrar. Es para no perder las cuentas si se
            pierde la base (RGPD art. 32).
          </p>
        )}
      </Section>

      <Section id="llevarte-tus-datos" title={APARTADOS['llevarte-tus-datos']}>
        <p className={TEXTO}>
          Con cuenta, en{' '}
          <Link href="/cuenta#privacidad" className="enlace">
            la pantalla de la cuenta
          </Link>
          , en «Qué se guarda de ti», puedes{' '}
          <strong className="text-text">descargar todos tus datos en un fichero JSON</strong>, que
          se lee con cualquier programa: tu cuenta, tu avance, tus canciones, las canciones que
          montaste para seguir, tu uso de la IA y los días en que entraste, cada cosa con lo que es
          y para qué se guarda. No van ni la contraseña cifrada ni las huellas de los vales, que no
          te sirven y son lo único que valdría para atacar tu cuenta. Tampoco los intentos de entrar
          en ella: llevan la dirección IP de quien lo intentó, que puede ser otra persona (RGPD art.
          15.4). Es tu derecho de acceso y de portabilidad (RGPD arts. 15 y 20).
        </p>
      </Section>

      <Section id="si-preguntas-a-la-ia" title={APARTADOS['si-preguntas-a-la-ia']}>
        <p className={TEXTO}>
          <strong className="text-text">
            Al preguntar al profesor, pedir salidas o preguntar por tu canción en componer, hablas
            con una IA
          </strong>
          , no con una persona, y puede equivocarse. Lo que se le manda es lo que escribes en la
          pregunta y símbolos de música: la tonalidad, la escala, los grados de tu canción y, con el
          plan Medio, qué unidades llevas hechas. Si preguntas por tu canción viaja entera, también
          en símbolos: sus acordes, las notas del punteo con su sitio en el mástil y los nombres que
          hayas puesto a sus partes; y si sigues preguntando, tus dos preguntas anteriores y lo
          último que te contestó la IA, recortadas. Nunca audio, ni tu correo ni tu nombre. No
          escribas en la pregunta ni en esos nombres nada personal: no hace falta para contestarte.
          Se manda para contestarte, que es lo que pides (RGPD art. 6.1.b), y aquí no se guarda la
          pregunta: solo que la hiciste, para el cupo.
        </p>
        <p className={`${TEXTO} mt-3`}>
          {modelo === 'anthropic' &&
            'En esta copia contesta un modelo de Anthropic por su API. Quien lo recibe es Anthropic Ireland, Limited (Irlanda), que lo trata por encargo del titular; puede tratarlo también Anthropic, PBC en Estados Unidos, y esa transferencia se ampara en las cláusulas contractuales tipo de la Comisión Europea que incluye su acuerdo de tratamiento de datos (RGPD art. 46.2.c). Según sus condiciones comerciales, no entrena sus modelos con lo que llega por la API.'}
          {openai?.oficial === true &&
            `En esta copia contesta un modelo de OpenAI por su API. Quien lo recibe es OpenAI Ireland Ltd. (Irlanda), que lo trata por encargo del titular; si lo pasa a otras empresas de OpenAI fuera del Espacio Económico Europeo, como en Estados Unidos, su acuerdo de tratamiento de datos lo ampara en las cláusulas contractuales tipo de la Comisión Europea (RGPD art. 46.2.c). Según su documentación, no entrena sus modelos con lo que llega por la API y lo guarda hasta 30 días para vigilar abusos, salvo que la ley pida más.${openai.europa ? ' Esta copia usa su región europea: se trata y se guarda en Europa.' : ''}`}
          {openai?.oficial === false &&
            `En esta copia contesta un modelo por la API de OpenAI, pero a través de ${openai.servidor}, que no es OpenAI. Quién trata la pregunta y dónde lo dice quien publica esta copia, y se le pregunta en la dirección de contacto.`}
          {modelo === 'local' &&
            'En esta copia contesta un modelo que corre en un servidor de quien la publica: la pregunta no sale a ningún otro proveedor.'}
          {modelo === 'ninguno' &&
            'En esta copia no hay modelo configurado: contesta la propia aplicación con lo que sabe de teoría, y la pregunta no sale a nadie.'}
        </p>
      </Section>

      <Section id="lo-que-se-cuenta-del-uso" title={APARTADOS['lo-que-se-cuenta-del-uso']}>
        <p className={TEXTO}>
          Para saber qué se usa y si quien prueba la aplicación vuelve, se cuenta en nuestra propia
          base de datos, <strong className="text-text">sin cookies y sin servicios de fuera</strong>
          : qué pantallas se abren, cuándo se termina una unidad, se guarda una canción o se graba
          una toma. Ni lo que escribes, ni lo que suena, ni tu dirección IP.
        </p>
        <ul className={`${LISTA} mt-3`}>
          <li>
            <strong className="text-text">Sin cuenta</strong>, se suma y ya: una visita más a esa
            pantalla ese día, sin nada que diga de quién. Solo si dices que sí abajo, tu navegador
            guarda un número al azar para saber si vuelves otro día (LSSI art. 22.2; RGPD art.
            6.1.a).
          </li>
          <li>
            <strong className="text-text">Con cuenta</strong>, los días en que entras se apuntan con
            un seudónimo de ella —una huella cifrada con una clave del servidor, no tu correo ni tu
            identificador—. Es interés legítimo en saber si la aplicación sirve (RGPD art. 6.1.f), y
            te puedes oponer escribiendo a la dirección de arriba. Al borrar la cuenta se borra.
          </li>
          <li>
            Los días de cada uno se borran a los <strong className="text-text">trece meses</strong>.
            Lo sumado no es de nadie y se queda.
          </li>
          <li>
            Si tu navegador manda <span className="font-mono">Do Not Track</span> o{' '}
            <span className="font-mono">Global Privacy Control</span>, no se cuenta nada.
          </li>
        </ul>
        <div className="mt-4">
          <ContarVueltas />
        </div>
      </Section>

      <Section id="quien-mas-interviene" title={APARTADOS['quien-mas-interviene']}>
        <p className={`${TEXTO} mb-3`}>
          Además del proveedor de la IA, de arriba. Todos{cobra ? ', menos quien cobra,' : ''}{' '}
          tratan los datos por encargo del titular y para lo que él les pide (RGPD art. 28), no para
          lo suyo.
        </p>
        <ul className={LISTA}>
          <li>
            Quien aloja el servidor y la base de datos:{' '}
            {datos.alojamiento ?? 'sin configurar en esta copia (TITULAR_ALOJAMIENTO)'}. Como
            cualquier servidor, puede guardar registros técnicos de acceso.
          </li>
          {correo && (
            <li>
              Para mandar el enlace de confirmar el correo y el de recuperar la contraseña, Resend,
              Inc. (Estados Unidos), que recibe tu dirección y el enlace, y nada más. La
              transferencia se ampara en el Marco de Privacidad de Datos UE-EE. UU., en cuya lista
              oficial está.
            </li>
          )}
          {sentry && (
            <li>
              Para enterarse de que algo se ha roto, Sentry (Functional Software, Inc., Estados
              Unidos), con los avisos guardados en su región de la Unión Europea, en Fráncfort.
              Recibe qué ha fallado y dónde del código, la página sin lo que va detrás del «?» y, de
              los cobros, identificadores de la pasarela; ni tu correo, ni tu nombre, ni tus
              cookies, ni lo que escribes, ni ningún sonido. La conexión lleva tu dirección IP, como
              cualquier petición, y está configurado para no guardarla. Es interés legítimo en que
              la aplicación funcione (RGPD art. 6.1.f), y lo borra cuando vence su plazo, de treinta
              días en su plan gratuito. Lo que pase a Estados Unidos se ampara en el Marco de
              Privacidad de Datos UE-EE. UU. y, si no bastara, en cláusulas contractuales tipo.
            </li>
          )}
          <li>
            Si en «Tocar» pulsas «Tocar» sobre una canción, el vídeo lo sirve YouTube (Google) en un
            marco dentro de la página, desde su dirección sin cookies de seguimiento
            (youtube-nocookie.com). Hasta que lo pulsas no se conecta con YouTube; desde entonces
            YouTube ve tu dirección IP y lo que haces con ese vídeo, y lo trata según su propia
            política, no por encargo del titular. Esta aplicación no le manda nada tuyo.
          </li>
          <li>
            Para frenar abusos, la dirección IP cuenta los intentos —entrar, registrarse, preguntar
            a la IA— mientras dura cada tope, que son minutos, y se borra después; al entrar, lo
            mismo con una huella de tu correo. Es interés legítimo en que nadie tire el servicio ni
            pruebe contraseñas (RGPD art. 6.1.f). En la analítica, ni eso: solo su huella.
          </li>
          <li>
            Si escribes a la dirección de contacto —para ejercer tus derechos o para avisar de un
            fallo—, tu correo y lo que cuentes se usan para contestarte y arreglarlo, y se borran
            cuando ya no hacen falta para eso.
          </li>
          {cobra ? (
            <li>
              Para cobrar los planes de pago, Link, de Stripe, como vendedora oficial: recibe tu
              correo y el identificador de tu cuenta, y trata los datos del pago —la tarjeta, la
              dirección de facturación— según su propia política, no por encargo del titular. Esta
              aplicación no ve ningún número de tarjeta.
            </li>
          ) : (
            <li>Hoy no se cobra nada, así que no hay pasarela de pago ni datos de tarjeta.</li>
          )}
        </ul>
      </Section>

      <Section id="menores" title={APARTADOS['menores']}>
        <p className={TEXTO}>
          Para crear una cuenta hay que tener 14 años o más (LOPDGDD art. 7). Por debajo, la
          aplicación funciona entera sin cuenta, con el avance en el navegador.
          {cobra &&
            ' Para contratar un plan de pago hay que ser mayor de edad, y se declara al pagar.'}
        </p>
      </Section>

      <Section id="tus-derechos" title={APARTADOS['tus-derechos']}>
        <p className={TEXTO}>
          Puedes pedir ver lo que hay de ti, corregirlo, borrarlo, llevártelo, limitar su uso u
          oponerte, escribiendo a la dirección de contacto; se contesta en un mes como mucho (RGPD
          art. 12.3). Dos cosas las haces tú sin pedirlas: borrar la cuenta y descargar tus datos,
          desde tu cuenta. El sí a contar tus vueltas lo puedes retirar cuando quieras, arriba, y
          retirarlo no cambia lo que se hizo antes.
        </p>
        <p className={`${TEXTO} mt-3`}>
          Si crees que no se ha hecho bien, puedes reclamar ante la Agencia Española de Protección
          de Datos, en{' '}
          <a href="https://www.aepd.es" className="enlace">
            aepd.es
          </a>
          .
        </p>
        <p className={`${TEXTO} mt-3`}>
          Si esta política cambia, cambia la fecha de abajo, y lo que cambie algo de lo que se hace
          con tus datos se avisa antes en la aplicación. Las reglas de uso están en las{' '}
          <Link href="/condiciones" className="enlace">
            condiciones de uso
          </Link>
          .
        </p>
        <p className={`${TEXTO} mt-3`}>Revisada el {REVISADA}.</p>
      </Section>
    </Screen>
  );
}

/**
 * Quién recibe la pregunta cuando contesta la rama de OpenAI, según a dónde se manda.
 *
 * `OPENAI_BASE_URL` puede apuntar a otro sitio que hable la misma API —un proxy,
 * Azure, un Ollama— (`server/ai-model.ts`), y entonces decir «OpenAI Ireland» sería
 * mentir: la pregunta la recibe otro. **Solo las dos direcciones de OpenAI cuentan
 * como OpenAI**; con cualquier otra se nombra el servidor y se dice que no es OpenAI.
 * La región europea se nombra porque cambia dónde se trata (su guía «Your data»).
 */
function quienEsOpenAI(baseUrl: string): {
  readonly oficial: boolean;
  readonly europa: boolean;
  readonly servidor: string;
} {
  let servidor: string;
  try {
    servidor = new URL(baseUrl).hostname;
  } catch {
    servidor = baseUrl;
  }
  const europa = servidor === 'eu.api.openai.com';
  return { oficial: europa || servidor === 'api.openai.com', europa, servidor };
}
