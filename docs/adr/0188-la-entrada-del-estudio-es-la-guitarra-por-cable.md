# ADR 0188 — La entrada del estudio es la guitarra por cable

Fecha: 2026-11-04 (numerado 0188 al traerlo a desarrollo el 2026-11-24) · Estado:
aceptada · Se apoya en:
[ADR 0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)
(la pastilla acierta más que el micro) y
[ADR 0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md) (la entrada es una para toda la
aplicación)

## Contexto

`/componer` va camino de ser un estudio de grabación: se prepara la toma, se toca
y lo tocado se escribe. Lo que se escribe depende de lo que entra, y en un estudio
la guitarra no se graba con el micro del portátil a un metro: entra **por línea**,
con la señal de la pastilla.

Las medidas propias lo dicen igual. En GuitarSet, con la misma guitarra grabada a
la vez por un micro de estudio y por la pastilla, el motor de serie escribe bien
la tríada **el 62 % del tiempo con la pastilla y el 54 % con el micro** en el
conjunto ciego ([adr/0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)).
Y ese micro es un U-87 en una sala tratada: el de un portátil, en una habitación,
oye además el ventilador, la sala y la voz de quien cuenta.

Hay aparatos dedicados que transcriben a tablatura con la guitarra enchufada, como
el Neko de Neko Engineering, de unos 450 a 600 dólares. Su ventaja de verdad no es
el aparato: es que **la señal entra por cable**. Esa misma señal la da una tarjeta
de sonido USB de una entrada con entrada de instrumento (Hi-Z), que cuesta
bastante menos y sirve para todo lo demás que se haga con el ordenador.

La aplicación no decía nada de esto. El mando del micro dejaba elegir la entrada
([adr/0079](./0079-el-marco-se-monta-una-vez-y-el-micro-sobrevive-a-navegar.md)) pero no cuál convenía, y la toma no lo
mencionaba.

## Decisión

**La aplicación recomienda una entrada, la del estudio, y no la exige:**
guitarra → cable de jack → tarjeta de sonido USB con entrada de instrumento
(Hi-Z) → ordenador. El porqué va en una frase: por cable se oye solo la guitarra,
sin la sala, y lo que se escribe acierta más. Con el micro todo sigue funcionando
y se dice.

Es una pieza, `ui/EntradaDelEstudio`, que dibuja la cadena como lo que es —cuatro
piezas en el orden en que se enchufan— y que **no nombra marcas, modelos ni
precios**: dice que una tarjeta de una entrada suele costar bastante menos que un
aparato dedicado, y nada más.

### Dónde sale, y dónde no

Sale **en los dos sitios donde se decide la entrada del estudio**:

- **En la lista del mando del micro** (`features/workspace/ElegirMicro`), debajo
  de las entradas, siempre y sin poder quitarla. Es una lista que solo se abre a
  propósito, para elegir entrada: ahí la recomendación es información, no ruido.
  Y es el sitio al que se vuelve cuando se ha ocultado en la toma.
- **En la toma de Tocando** (`features/arrange/TocarParaEscribir`), al final de la
  columna, **antes de tocar y no mientras suena ni durante la cuenta**. Es donde
  se prepara lo que se va a grabar. Va debajo del botón de tocar, que es lo
  primero, y **se oculta con un botón** («Ocultar»): una vez, para siempre, y se
  guarda con las preferencias (`entradaDelEstudioOculta`). Al ocultarla, el foco
  pasa a «Tocar».

No sale en:

- **El botón del micro** (`MicButton`): es un botón redondo en la barra, y lo que
  dice es si escucha o no.
- **Los fallos del micro** (`core/error-del-micro.ts`): quien no puede abrir el
  micro necesita saber cómo arreglarlo —el candado, otra aplicación que lo usa—, y
  una recomendación de compra al lado de un permiso denegado lo tapa.
- **El afinador** (`/afinar`): afina igual de bien con el micro, que es una nota
  sola y fuerte. El mando del micro está en su barra para quien quiera elegir.
- **El recorrido de la primera visita** (`features/tour/`): enseña dónde está cada
  cosa, y es lo primero que se ve. Abrir con «cómprate una tarjeta» antes de
  haber tocado nada es justo lo que hace sentir que la aplicación no sirve sin
  ella, y sí sirve.

### Saber si suena por el micro del ordenador

**Solo se dice cuando el nombre de la entrada lo dice sin rodeos.** El navegador
no cuenta qué aparato es una entrada: da su nombre, que pone el sistema y no sigue
ninguna norma, y solo después de dar permiso (antes los deja en blanco).
`core/entrada-del-estudio.ts` (`pareceLaDelPropioEquipo`) contesta «sí» con los
nombres que solo lleva la entrada que viene con el ordenador —«integrado»,
«built-in», «internal», «MacBook», «iMac», el códec Realtek de la placa, el «Smart
Sound» de Intel y la «matriz de micrófonos»—, y en cualquier otro caso calla.
**Un nombre con «USB» calla siempre**, aunque lleve una de esas señales: un dock o
un adaptador se llaman «Realtek USB2.0 Audio» y no son la entrada del ordenador.
Entonces la toma añade una línea: «Ahora suena por la entrada del propio
ordenador.»

El nombre que se mira es el de la entrada **por la que se oye ahora**
(`nombreDeLaEntradaEnUso`): la elegida o, si es la del sistema o la elegida no
está, la del sistema. «No está» es lo mismo que decide quien abre el micro
(`queAparatoPedir`): con la lista ya leída, la elegida no aparece en ella. Así se
sabe también con la tarjeta desenchufada antes de pulsar «Tocar», sin esperar a
que el micro se abra y lo marque.

Lo que no se hace es lo contrario: **no se esconde la recomendación porque el
nombre parezca una tarjeta**. Una tarjeta, unos auriculares con micro y una
cámara web se llaman cualquier cosa, y «USB Audio CODEC» puede ser las tres.
Quien ya toca por cable la oculta una vez.

## Alternativas descartadas

- **Obligar a usar tarjeta.** Dejaría fuera a quien empieza, que es a quien más
  sirve la aplicación, por un aparato que no tiene. Con el micro el motor escribe
  peor pero escribe, y avisa con «?» de lo que no sabe
  ([adr/0152](./0152-los-acordes-se-miden-con-guitarras-reales-y-el-motor-se-queda.md)).
  Además no se puede comprobar: el navegador no dice si una entrada es una
  tarjeta.
- **No recomendar nada.** Es lo que había. La diferencia medida —ocho puntos de
  tríada con un micro de estudio, más con el del portátil— es la mayor mejora a
  mano de quien toca, y no cuesta código del motor. Callarla es dejar que se
  achaque al motor lo que es de la entrada.
- **Recomendar un aparato dedicado, tipo Neko.** Cuesta varias veces una tarjeta
  de una entrada y solo hace una cosa. Lo que lo hace acertar es la señal por
  cable, y esa la da la tarjeta, que además sirve para grabar, para otras
  aplicaciones y para lo que venga.
- **Recomendar modelos concretos de tarjeta.** Los modelos cambian, los precios
  más, y un nombre de marca en la interfaz se lee como publicidad y envejece sin
  que falle ningún test. Lo que importa es una característica que tienen todas
  las que valen: una entrada de instrumento (Hi-Z).
- **Ponerla en todas partes donde sale el micro.** En el botón, en los fallos, en
  el afinador y en el recorrido sería una venta repetida; donde se decide la
  entrada es donde ayuda.
- **Adivinar la tarjeta por el nombre y callar con ella.** Ver arriba: el nombre
  no da para tanto, y equivocarse hacia el silencio deja sin la recomendación a
  quien toca por el micro de unos auriculares.

## Consecuencias

- La toma de Tocando lleva un bloque más antes de tocar, hasta que se oculte. Va
  al final de la columna para no empujar el botón.
- La lista del mando del micro es más larga: cuatro piezas y tres frases debajo
  de las entradas.
- `WorkspacePreferences` gana `entradaDelEstudioOculta`, que solo se pone a
  verdadero con un `true` guardado.
- **Con «El del sistema» elegido, la línea del propio ordenador solo sale en
  Chromium.** El nombre de la del sistema sale de la entrada `default` que
  Chromium añade a la lista; Firefox y Safari no la dan, así que ahí no se sabe
  cuál es y la línea calla, que es lo prudente. Con una entrada elegida a mano,
  el nombre llega en los tres.
- La lista de señales del nombre se queda corta con sistemas que no se han visto.
  Ampliarla es añadir una expresión y su caso en `entrada-del-estudio.test.ts`,
  junto a los nombres que deben callar.
- El punteo ya sale en tablatura
  ([adr/0171](./0171-la-tablatura-del-punteo-y-el-capo.md)), y la cifra de la
  pastilla está sin medir para notas sueltas: la de 0152 es de acordes.
- **La misma lista del micro elige el canal y enseña el nivel**
  ([adr/0187](./0187-el-canal-de-la-tarjeta-y-su-nivel.md)): con la tarjeta ya
  enchufada, es lo siguiente que hace falta, y esta recomendación no se repite allí.
