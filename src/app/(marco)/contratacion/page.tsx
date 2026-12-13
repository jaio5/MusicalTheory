import type { Metadata } from 'next';
import Link from 'next/link';

import { VERSION_DE_LAS_CONDICIONES } from '@core/billing';
import { configuredModel } from '@server/ai-model';
import { billing } from '@server/billing';
import { condicionesDeContratacion } from '@server/contratacion';
import { loQueFalta, titular } from '@server/titular';
import { Aviso } from '@ui/Aviso';
import { Screen, Section } from '@ui/Screen';

import { IndiceDeApartados } from '../../IndiceDeApartados';

export const metadata: Metadata = {
  title: 'Condiciones de contratación',
  description:
    'Lo que contratas con un plan de pago de Caos ordenado: precio, renovación, cómo cancelar, el desistimiento y quién cobra.',
};

const TEXTO = 'text-text-muted max-w-prose';

/**
 * Las condiciones de contratación de los planes de pago, para leerlas antes de
 * pagar y poder guardarlas (LSSI-CE art. 27.4; Ley 7/1998, arts. 5 y 7).
 *
 * **El texto no está aquí**: vive en `server/contratacion.ts`, porque el correo
 * que confirma el contrato lo copia entero, y lo que se confirma tiene que ser lo
 * que se enseñó (adr/0181). Aquí se pinta, con el índice y el aviso de que **está
 * pendiente de la revisión de un abogado**, que es verdad y se dice.
 *
 * Los datos del titular salen de `TITULAR_*`, como en el aviso legal, y si faltan
 * se dice qué variable falta. Sin pasarela se dice también que esta copia no
 * cobra: las condiciones se pueden leer, pero hoy no se contrata nada con ellas.
 */
export default function Contratacion() {
  const datos = titular();
  const faltan = loQueFalta(datos).filter((v) => v !== 'TITULAR_ALOJAMIENTO');
  const apartados = condicionesDeContratacion(datos, configuredModel());
  const indice = Object.fromEntries(apartados.map((a) => [a.id, a.titulo]));

  return (
    <Screen
      title="Condiciones de contratación"
      lead="Lo que contratas con un plan de pago: qué cuesta, cómo se renueva, cómo se cancela y cómo se desiste."
      ancho="lectura"
    >
      <Aviso
        anuncio="ninguno"
        className="max-w-prose"
        mensaje={`Pendientes de revisión profesional: este texto no lo ha revisado todavía un abogado y puede cambiar antes de que se cobre nada. Versión ${VERSION_DE_LAS_CONDICIONES}.`}
      />
      {!billing().charges && (
        <p className={TEXTO}>
          Esta copia no tiene pasarela de pago: hoy no se cobra nada y no se contrata nada con estas
          condiciones.
        </p>
      )}
      {faltan.length > 0 && (
        <Aviso
          anuncio="ninguno"
          className="max-w-prose"
          mensaje={`Esta copia no dice todavía quién la publica. Faltan: ${faltan.join(', ')}. Sin esos datos no puede abrirse al público.`}
        />
      )}

      <IndiceDeApartados apartados={indice} />

      {apartados.map((apartado) => (
        <Section key={apartado.id} id={apartado.id} title={apartado.titulo}>
          <div className="flex flex-col gap-3">
            {apartado.parrafos.map((parrafo) => (
              <p key={parrafo} className={TEXTO}>
                {parrafo}
              </p>
            ))}
          </div>
        </Section>
      ))}

      <p className={TEXTO}>
        Las reglas de uso de la aplicación, con plan o sin él, están en las{' '}
        <Link href="/condiciones" className="enlace">
          condiciones de uso
        </Link>
        , y lo que se hace con tus datos, en la{' '}
        <Link href="/privacidad" className="enlace">
          política de privacidad
        </Link>
        .
      </p>
    </Screen>
  );
}
