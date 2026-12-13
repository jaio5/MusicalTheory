import { STANDARD_TUNING, TRASTES_DE_LA_GUITARRA } from '@core/instrument';
import { MAX_OFFSET, midiOf, type PitchClass } from '@core/music';

/**
 * Lo más agudo que da la guitarra: la primera cuerda en su último traste, el
 * Re6 (`TRASTES_DE_LA_GUITARRA`, en `core/instrument`). El capo no lo cambia:
 * los trastes se cuentan desde la cejuela.
 */
export const TECHO_DE_LA_GUITARRA =
  Math.max(...STANDARD_TUNING.map((cuerda) => cuerda.midi)) + TRASTES_DE_LA_GUITARRA;

/**
 * La nota más aguda que se escribe en el lienzo, en semitonos sobre la tónica:
 * el Re6, o el techo del modelo (`MAX_OFFSET`) si queda por debajo. Es el
 * hermano de `offsetMasGrave`, que da el Mi2 por abajo; vive aquí y no en
 * `core/music` porque el modelo puede guardar más arriba, y lo que se para en
 * la guitarra es lo que ofrece el lienzo: pulsar, arrastrar y la tecla de más.
 */
export function offsetMasAgudo(tonic: PitchClass): number {
  return Math.min(
    MAX_OFFSET,
    TECHO_DE_LA_GUITARRA - midiOf({ id: 'tonica', offset: 0, start: 0, length: 1 }, tonic),
  );
}
