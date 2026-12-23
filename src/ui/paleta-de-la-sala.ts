/**
 * La paleta de la sala: los colores con los que está pintado el arte de píxel
 * de aprender —las viñetas, las insignias y la celebración—.
 *
 * **Eran los de la interfaz y dejaron de serlo**
 * ([adr/0201](../../docs/adr/0201-recreo-la-interfaz-se-lee-como-un-juego.md)).
 * Al cambiar la interfaz de aspecto, el dibujo se quedó con los suyos: lo que
 * pinta es un local de ensayo de noche —madera, latón, una bombilla, una
 * alfombra granate—, y esos materiales tienen su color valga lo que valga el
 * acento de los botones. Es lo mismo que ya hacía la mascota, que lleva su
 * paleta en `globals.css`.
 *
 * **La escena de la portada y la mascota no pintan con esta**: llevan la suya
 * (`arte/portada/build.py`, treinta colores; `--mascota-*` en `globals.css`).
 * Traerlas aquí por el color más cercano deja en el mismo `hielo` el cristal
 * encendido y el apagado del profesor, que es como dice que escucha, y junta
 * dos escalones de la rampa de la pared.
 *
 * Espejo de `PALETA` en `arte/aprender/build.py`, que es quien pinta. Lo vigila
 * `arte.test.tsx`: cada píxel de las tres hojas sale de aquí.
 */
export const PALETA_DE_LA_SALA = {
  noche: '#0A0E19',
  sombra: '#131824',
  pared: '#1E2432',
  borde: '#303747',
  gris: '#535B6C',
  acero: '#788093',
  niebla: '#A6AEC0',
  hielo: '#D5D9E3',
  luz: '#F4F0E7',
  cuero: '#533A1E',
  nogal: '#7A420A',
  'laton-oscuro': '#97570D',
  laton: '#E3A04B',
  'laton-luz': '#F4C87E',
  crema: '#E7CDA5',
  granate: '#5E1927',
  carmin: '#9D1137',
  rojo: '#B32130',
  coral: '#FB9494',
  pino: '#166238',
  verde: '#227C45',
  musgo: '#3D7E5D',
  menta: '#85D5AB',
} as const;
