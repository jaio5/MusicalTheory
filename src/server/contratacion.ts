/**
 * Las condiciones de contratación de los planes de pago, en un solo sitio.
 *
 * Las lee la página `/contratacion` para enseñarlas antes de pagar (LSSI-CE
 * art. 27.4) y las copia entero el correo que confirma el contrato (TRLGDCU
 * art. 98.7): **el mismo texto en los dos**, para que lo que se confirma sea lo
 * que se enseñó. Por eso son cadenas y no JSX.
 *
 * Salen del borrador de `docs/LEGAL-PARA-REVISAR.md` (punto 4) con las decisiones
 * provisionales del titular —cancelar al final del periodo, desistimiento como
 * servicio con prorrateo, mayoría de edad declarada— y **están pendientes de la
 * revisión de un abogado**. Los datos del titular salen de `TITULAR_*` y no se
 * inventan: si faltan, se dice qué variable falta.
 *
 * **Cambiar este texto pide cambiar `VERSION_DE_LAS_CONDICIONES`**: es la versión
 * que se guarda con cada pedido, y lo que demuestra qué se aceptó.
 */

import {
  cupoEnPalabras,
  DIAS_DE_GRACIA,
  DIAS_PARA_DESISTIR,
  IVA_INCLUIDO,
  PAID_PLANS,
  priceLabel,
  VERSION_DE_LAS_CONDICIONES,
} from '@core/billing';

import type { Titular } from './titular';

/** Un apartado: un ancla, un título y sus párrafos. */
export interface Apartado {
  readonly id: string;
  readonly titulo: string;
  readonly parrafos: readonly string[];
}

/** Un dato del titular, o la variable que falta para tenerlo. */
function o(dato: string | null, variable: string): string {
  return dato ?? `[sin configurar: ${variable}]`;
}

/**
 * El modelo de formulario de desistimiento del anexo I, letra B, del TRLGDCU, con
 * los datos del titular puestos.
 */
export function formularioDeDesistimiento(datos: Titular): readonly string[] {
  return [
    '(Solo debe cumplimentar y enviar el presente formulario si desea desistir del contrato.)',
    `– A la atención de ${o(datos.nombre, 'TITULAR_NOMBRE')}, ${o(datos.domicilio, 'TITULAR_DOMICILIO')}, ${o(datos.correo, 'TITULAR_CORREO')}:`,
    '– Por la presente le comunico/comunicamos (*) que desisto de mi/desistimos de nuestro (*) contrato de venta del siguiente bien/prestación del siguiente servicio (*)',
    '– Pedido el/recibido el (*)',
    '– Nombre del consumidor y usuario o de los consumidores y usuarios',
    '– Domicilio del consumidor y usuario o de los consumidores y usuarios',
    '– Firma del consumidor y usuario o de los consumidores y usuarios (solo si el presente formulario se presenta en papel)',
    '– Fecha',
    '(*) Táchese lo que no proceda.',
  ];
}

/**
 * Las condiciones, apartado a apartado.
 *
 * `modelo` es el de la IA configurado: de él sale el cupo de cada plan (adr/0067),
 * y se escribe el que hay hoy, que es el que se ve en la página del plan.
 */
export function condicionesDeContratacion(datos: Titular, modelo: string): readonly Apartado[] {
  const correo = o(datos.correo, 'TITULAR_CORREO');
  return [
    {
      id: 'quien-presta-y-quien-cobra',
      titulo: 'Quién presta el servicio y quién lo cobra',
      parrafos: [
        `El servicio Caos ordenado lo presta ${o(datos.nombre, 'TITULAR_NOMBRE')}, con NIF ${o(datos.nif, 'TITULAR_NIF')}, domicilio en ${o(datos.domicilio, 'TITULAR_DOMICILIO')} y correo ${correo}${datos.telefono === null ? '' : `, teléfono ${datos.telefono}`} (en adelante, «el titular»).`,
        'El pago lo cobra Link, de Stripe, como vendedora oficial («Sold through Link»): emite el recibo y la factura, cobra el IVA de tu país y atiende las incidencias del cobro. Al pagar aceptas también sus condiciones, que verás en su página de pago (link.com/terms). El servicio que contratas, su contenido y su conformidad son responsabilidad del titular.',
      ],
    },
    {
      id: 'como-se-contrata',
      titulo: 'Cómo se contrata',
      parrafos: [
        '1. Eliges un plan y si lo pagas al mes o al año en su página, donde ves el precio total con el IVA incluido y lo que trae.',
        '2. Si no tienes cuenta, la creas ahí mismo.',
        '3. Lees estas condiciones, que puedes guardar o imprimir desde esta página.',
        `4. Declaras que eres mayor de edad y pides que el plan empiece ya, dentro del plazo de desistimiento (apartados «Desistimiento» y «Menores»). Sin las dos cosas no se puede pagar.`,
        '5. Pulsas «Contratar con obligación de pago» y vas a la página de pago de Link, donde puedes revisar y corregir tus datos antes de pagar.',
        '6. Al confirmarse el pago, el plan se activa en tu cuenta. Link te manda el recibo y la factura, y el titular te manda por correo la confirmación del contrato con estas condiciones.',
        `El contrato se celebra en español. El titular guarda qué versión de estas condiciones aceptaste y cuándo, cuándo pediste que el plan empezara y cuándo declaraste tu edad; lo tienes en «Descargar mis datos», desde tu cuenta, y puedes pedirlo en ${correo}.`,
      ],
    },
    {
      id: 'que-contratas',
      titulo: 'Qué contratas',
      parrafos: [
        ...PAID_PLANS.map(
          (plan) =>
            `Plan ${plan.name}: ${priceLabel(plan.id)} o ${priceLabel(plan.id, 'anual')}, ${IVA_INCLUIDO}. ${plan.claim} Hoy, ${cupoEnPalabras(plan.id, modelo)}.`,
        ),
        `Los precios incluyen el IVA. Si pagas desde un país sin euro, la página de pago te enseña el importe en tu moneda.`,
        'El número de preguntas es el que se ve en la página del plan al contratar, y depende del modelo de IA que haya puesto. Para usar la IA hace falta haber confirmado tu correo. La IA puede equivocarse: es una ayuda para aprender y componer, no la opinión de un profesor.',
        'El sonido no sale de tu aparato: lo que oye el micrófono se analiza en tu navegador, con plan o sin él.',
      ],
    },
    {
      id: 'duracion-y-renovacion',
      titulo: 'Duración y renovación',
      parrafos: [
        'Al mes: se renueva sola cada mes, por el mismo precio, hasta que la canceles. Al año: se renueva sola cada año; Link te avisa por correo antes de la renovación anual.',
        'El cobro se hace al empezar cada periodo, con el medio de pago que diste.',
        `Si un cobro falla, conservas el plan ${DIAS_DE_GRACIA} días mientras se reintenta, y se te avisa por correo; después pasas al plan gratis hasta que el pago se arregle.`,
      ],
    },
    {
      id: 'como-cancelar',
      titulo: 'Cómo cancelar',
      parrafos: [
        `Puedes cancelar cuando quieras, sin coste y sin dar motivo: en tu cuenta, con el botón «Cancelar la suscripción»; en tu cuenta de Link, en link.com; o escribiendo a ${correo}.`,
        'Al cancelar, sigues con el plan hasta el final del periodo que ya pagaste, y no se vuelve a cobrar. Mientras no acabe, puedes deshacerlo desde tu cuenta.',
        'Borrar tu cuenta termina la suscripción ese día, y se te devuelve la parte de lo pagado que corresponde a los días que no has usado.',
      ],
    },
    {
      id: 'cambiar-de-plan',
      titulo: 'Cambiar de plan o de periodo',
      parrafos: [
        'Puedes pasar de Básico a Medio, o de mensual a anual, desde la página del plan. El cambio y su prorrateo los calcula la página de pago antes de que confirmes, y no se cobra dos veces por el mismo periodo.',
      ],
    },
    {
      id: 'desistimiento',
      titulo: 'Derecho de desistimiento',
      parrafos: [
        `Tienes ${DIAS_PARA_DESISTIR} días naturales desde que se confirma el pago para desistir sin dar motivo. Para hacerlo: el botón «Desistir del contrato», en tu cuenta, mientras dure el plazo; un correo a ${correo}; o el modelo de formulario de abajo. Basta con que lo mandes antes de que acaben los ${DIAS_PARA_DESISTIR} días.`,
        'Como pides que el plan empiece ya, dentro de esos días, si luego desistes se te devuelve lo que pagaste menos la parte proporcional a los días que has tenido el plan; un día empezado cuenta como tenido. Lo pides al contratar, con la pregunta «¿Quieres que el plan empiece ya?».',
        `El reembolso se hace en un plazo máximo de ${DIAS_PARA_DESISTIR} días desde que nos lo comunicas, por el mismo medio de pago y sin coste para ti. Desde ese día el plan termina, y puedes llevarte tus canciones y tu avance desde «Descargar mis datos».`,
      ],
    },
    {
      id: 'formulario-de-desistimiento',
      titulo: 'Modelo de formulario de desistimiento',
      parrafos: formularioDeDesistimiento(datos),
    },
    {
      id: 'garantia-legal',
      titulo: 'Garantía legal',
      parrafos: [
        `El servicio tiene que ser conforme con lo contratado durante todo el tiempo que lo tienes, y para eso la ley te da una garantía legal que estas condiciones no recortan (TRLGDCU, arts. 114 y siguientes). Si algo no funciona como se describe, escribe a ${correo}.`,
      ],
    },
    {
      id: 'menores',
      titulo: 'Menores',
      parrafos: [
        'Para contratar un plan hay que ser mayor de edad, y lo declaras al pagar. Con 14 años o más puedes tener una cuenta y usar el plan gratis.',
      ],
    },
    {
      id: 'si-el-titular-corta',
      titulo: 'Si el titular corta el servicio',
      parrafos: [
        'Si se usa la aplicación para lo que prohíben las condiciones de uso, el titular puede suspender la IA o cerrar la cuenta, avisando antes y diciendo por qué, salvo que haga falta pararlo ya. Si el titular deja de prestar el servicio, avisará con al menos treinta días y devolverá la parte no usada de lo pagado.',
      ],
    },
    {
      id: 'cambios',
      titulo: 'Cambios en el servicio y en estas condiciones',
      parrafos: [
        'El titular puede cambiar el servicio solo por una razón válida —por ejemplo, que el proveedor de IA deje de ofrecer un modelo—, sin coste para ti y avisándote antes por correo. Si el cambio te perjudica, puedes resolver el contrato sin coste en los treinta días siguientes al aviso, y se te devuelve la parte no usada. Lo que te afecte a peor en estas condiciones vale para el siguiente periodo que pagues, nunca para el que ya pagaste.',
      ],
    },
    {
      id: 'tus-datos',
      titulo: 'Tus datos',
      parrafos: [
        'Lo que se hace con tus datos, también con los del pago, está en la política de privacidad. Link trata los datos del pago según su propia política.',
      ],
    },
    {
      id: 'reclamaciones',
      titulo: 'Reclamaciones, ley y tribunales',
      parrafos: [
        `Escribe primero a ${correo}. Para lo del cobro, también el soporte de Link. Puedes acudir a los servicios de consumo de tu comunidad autónoma. Estas condiciones se rigen por la ley española, sin quitarte la protección de la ley de tu país de residencia si es otro de la Unión. Si eres consumidor, puedes reclamar ante los tribunales de tu domicilio.`,
        `Versión ${VERSION_DE_LAS_CONDICIONES}.`,
      ],
    },
  ];
}
