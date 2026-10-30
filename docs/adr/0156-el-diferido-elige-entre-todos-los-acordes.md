# ADR 0156 — El diferido elige entre todos los acordes, y sin la sexta

Fecha: 2026-10-30 · Estado: aceptada · Amplía:
[ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)
(el motor de serie se quedaba con su techo del 55–60 %) y
[ADR 0017](./0017-escuchar-la-grabacion-entera.md) (la programación dinámica del
diferido)

## Contexto

El [ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)
dejó el diferido escribiendo bien la tríada un 55 % del tiempo con el U-87 y un 66 %
con la pastilla en el ajuste de GuitarSet, y dijo que subir eso pedía «otra manera de
oír». Antes de cambiar de oído quedaban por probar las ideas baratas y conocidas del
reconocimiento de acordes, las que corren en el navegador sin modelo: suavizar en el
tiempo con un HMM, un vocabulario más pequeño, el peso del bajo, quitar los
transitorios del rasgueo (HPSS por mediana) y suavizar o normalizar el croma.

Mirando la programación dinámica que había, tenía un defecto de planteamiento:
**cada ventana votaba solo por su mejor candidato, y los demás valían cero en ella**.
Si una ventana de un `Am` largo se parecía un pelo más a `C6`, para la programación
dinámica el `Am` no estaba sonando ahí, y la única manera de no partirlo era el premio
por quedarse. Y una ventana con el mejor parecido por debajo del mínimo cortaba la
secuencia en dos, como un silencio.

## Decisión

**El diferido elige la secuencia con un Viterbi sobre todas las plantillas**
(`elegirLaSecuencia`, en `audio/offline-chords.ts`):

- Cada ventana lleva **su parecido con cada acorde** —el coseno de `matchChords`—, y
  uno más, «ninguno», que vale el parecido mínimo (0,7).
- **Cambiar de acorde cuesta 0,3**, en las mismas unidades; quedarse, nada. Con la
  tonalidad, el grafo del dominio abarata los saltos que conoce y encarece los que
  no (`costesDeCambiar`), como antes.
- Solo un silencio de verdad —la energía por debajo del suelo de la sala— corta la
  secuencia. Una ventana que no se parece a nada es «ninguno», y no parte el acorde.
- **Busca menos especies que en vivo** (`ESPECIES_DEL_DIFERIDO`): mayor, menor, 7,
  m7, maj7, quinta, m7b5, disminuido y aumentado. **Fuera quedan la sexta (`6`,
  `m6`) y los suspendidos.** `C6` tiene las mismas notas que `Am7`, y los suspendidos
  ganaban las ventanas en que la tercera se apaga antes que las demás cuerdas.

Lo demás se queda: la duda de cada tramo sale de las ventanas que lo oyeron por su
cuenta (`confianzaDelTramo`), el mínimo de dos ventanas y el pegado de subconjuntos
del ADR 0152. El motor en vivo no cambia.

### Las cifras

**Ajuste** (GuitarSet 00–03, 240 tomas por micro), con el código de este cambio:

| Motor              | Micro    | Tríada | Exacto | Con ? | Fallos con ? | Seguro y falso/min | Escritos en punteo/min | ms/s |
| ------------------ | -------- | ------ | ------ | ----- | ------------ | ------------------ | ---------------------- | ---- |
| Antes (0152)       | U-87     | 55 %   | 41 %   | 98 %  | 99 %         | 0,5                | 67                     | 9,8  |
| Antes (0152)       | Pastilla | 66 %   | 53 %   | 97 %  | 99 %         | 0,3                | 63                     | 10,0 |
| **Viterbi + voc.** | U-87     | 60 %   | 48 %   | 98 %  | 97 %         | 0,4                | 18                     | 13,6 |
| **Viterbi + voc.** | Pastilla | 69 %   | 57 %   | 98 %  | 97 %         | 0,3                | 16                     | 10,5 |

**Guitar-TECHS** `P1_chords` (una eléctrica, nunca usada para ajustar; se pasó una vez,
con el candidato ya congelado):

| Motor              | Entrada | Tríada | Exacto | Con ? | Fallos con ? | Seguro y falso/min | ms/s |
| ------------------ | ------- | ------ | ------ | ----- | ------------ | ------------------ | ---- |
| Antes (0152)       | Micro   | 82 %   | 79 %   | 98 %  | 99 %         | 0,1                | 12,4 |
| Antes (0152)       | Directo | 84 %   | 81 %   | 96 %  | 99 %         | 0,1                | 11,2 |
| **Viterbi + voc.** | Micro   | 94 %   | 90 %   | 95 %  | 99 %         | 0,0                | 9,5  |
| **Viterbi + voc.** | Directo | 95 %   | 92 %   | 89 %  | 92 %         | 0,2                | 9,3  |

Se lee así: **en el ajuste la tríada por tiempo sube cinco puntos con el U-87 y tres
con la pastilla, el exacto siete y cuatro, y lo afirmado y falso no sube**. En
Guitar-TECHS, que no se miró hasta el final, **sube doce y once puntos**: ahí cada
acorde suena cuatro segundos, y era justo donde la programación dinámica de antes lo
partía en lecturas sueltas. **Lo escrito en los punteos baja a la cuarta parte**: un
solo de guitarra ya no sale como sesenta acordes por minuto.

Lo que empeora, dicho: por línea directa, de lo mal escrito lleva «?» el 92 % y no el
99 %, y lo afirmado y falso pasa de 0,1 a 0,2 por minuto. Con el micro, no. Y la
cifra por orden baja (de 80 a 69 % de tríada con el U-87), por lo mismo que con el
pegado: con menos acordes escritos, la distancia de edición encuentra menos
coincidencias de casualidad; la que vale es la de tiempo
([MEDIR.md](../MEDIR.md)).

Los milisegundos varían con la carga de la máquina —el banco corría junto a otros
procesos—: entre 9 y 14 ms por segundo de audio, por debajo de los 20 que se daban
de margen. La tabla de costes con la tonalidad se calcula una vez por grabación, con
el grado de cada acorde guardado: preguntarlo en cada casilla subía a 21 ms/s.

**No hay cifra ciega nueva de GuitarSet**: su conjunto ciego ya se gastó en el ADR
0152, y lo de aquí se ajustó solo con el de ajuste. La medida limpia es la de
Guitar-TECHS.

### Lo que se probó y no entra

Todo en el ajuste, con el mismo Viterbi y coste 0,3 salvo que se diga
(`~/tomas-de-guitarra/banco/intentos.log`, con el motor del banco `motor-hmm.ts`):

| Intento                                    | Tríada U-87 / pastilla | Seguro y falso/min | Por qué no                                                              |
| ------------------------------------------ | ---------------------- | ------------------ | ----------------------------------------------------------------------- |
| Viterbi, todas las especies                | 56 / 67 %              | 0,2 / 0,2          | Bien, pero la sexta y los sus le quitan tres puntos                     |
| Coste de cambiar 0,15                      | 56 / 67 %              | 0,4 / 0,3          | Lo mismo con el doble de acordes en los punteos                         |
| Coste 0,6                                  | 53 / 67 %              | 0,0 / 0,1          | Se come cambios de verdad                                               |
| Coste 1,0                                  | 51 / 65 %              | 0,0 / 0,0          | Ídem, más                                                               |
| Vocabulario de GuitarSet, sin dim ni aug   | 60 / 69 %              | 0,3 / 0,2          | Lo mismo; Guitar-TECHS toca disminuidos y aumentados                    |
| Solo mayor, menor, 7 y m7b5                | 55 / 61 %              | 0,2 / 0,1          | Sin quinta ni maj7 ni m7, se equivoca de especie                        |
| Sin la sexta, con los suspendidos          | 57 / 69 %              | 0,3 / 0,3          | Los sus siguen quitando dos puntos al U-87                              |
| Premio de 0,05 a la fundamental en el bajo | 60 / 70 %              | 0,3 / 0,4          | Sube lo afirmado y falso con la pastilla, y dobla lo escrito en punteos |
| HPSS: mediana del espectro en 5 ventanas   | 59 / 69 %              | 0,1 / 0,1          | La tríada no sube y el exacto baja uno o dos puntos                     |
| Croma medio con la ventana de cada lado    | 56 / 68 % (todas)      | 0,0 / 0,0          | El exacto baja tres puntos                                              |
| «Ninguno» a 0,65                           | 58 / 69 % (todas)      | 0,2 / 0,2          | Lo escrito en punteos se multiplica por dos y medio                     |
| La tonalidad en los cambios                | 56 / 67 % (todas)      | 0,2 / 0,3          | No cambia nada, como en el 0152; se deja porque no estorba              |

- **Normalizar el croma por ventana** no se midió porque no cambia nada: el coseno no
  ve la escala, y la compresión es una potencia, que tampoco.
- **El croma sincronizado con el pulso o con los ataques** no se probó: GuitarSet no
  trae el pulso a la vista del motor, y sacarlo de la guitarra sola es otro detector
  con sus propios fallos. La mediana en el tiempo (HPSS) y la media del croma, que
  son lo que tiene de barato, no ganan.

## Consecuencias

- **Un acorde con sexta o suspendido se escribe sin ellos** en lo que se analiza de
  una grabación: un `Csus4` sale `C` o `C5`, y un `C6`, `C` o `Am7`. El motor en vivo
  los sigue buscando, y se corrigen a mano en el lienzo como cualquier otro.
- El techo del 55–60 % del ADR 0152 sube a **60–69 %** en el ajuste. Sigue sin ser
  certero: casi todo lleva «?», y la duda sigue siendo lo que lo hace usable.
- La línea base de [MEDIR.md](../MEDIR.md) y de [AUDIO-PITCH.md](../AUDIO-PITCH.md)
  es la de este cambio.
- `motor-hmm.ts` y la cola de intentos se quedan en el banco, fuera del repositorio,
  como los motores del ADR 0152.
