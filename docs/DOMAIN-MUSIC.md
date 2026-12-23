# El dominio musical, en lenguaje de músico

Este documento explica qué hace `src/core/music/` sin que haga falta leer
TypeScript. Si algo aquí te parece mal desde el punto de vista musical, el
código está mal, no el documento.

## Notas y frecuencias (`notes.ts`)

Todo se ancla en **La4 = 440 Hz** y en **temperamento igual**: la octava se
parte en doce semitonos iguales, cada uno con una razón de frecuencia de
2^(1/12).

- **Número MIDI**: numerar las notas de forma continua. La4 es el 69, y subir
  un semitono es sumar uno. Es más cómodo que trabajar con hercios porque la
  aritmética musical se vuelve suma y resta.
- **Clase de altura**: la nota olvidando la octava. C = 0, C# = 1, ...,
  Si = 11. Un Mi grave y un Mi agudo son la misma clase de altura, que es lo
  que importa para hablar de escalas y de acordes.
- **Cents**: la centésima parte de un semitono. Una octava son 1200 cents. El
  afinador trabaja aquí: +12 cents significa doce centésimas de semitono por
  encima de la nota, o sea alta. Negativo, baja.

La conversión devuelve siempre la nota temperada **más cercana** y la
desviación respecto a ella, que queda entre -50 y +50 cents. No hay caso en
que el afinador diga «G muy alto» cuando lo que quiere decir es «G#».

**Sobre los nombres**: se usa notación anglosajona (C, C#, D...) porque el
cifrado de acordes es así en todo el repertorio de rock: `Am`, `G`, `F`. El
dominio escribe así, y la pantalla lo pasa a Do, Re, Mi si se elige
([adr/0163](adr/0163-las-notas-se-nombran-como-elija-cada-uno.md)).

**Sobre las octavas**: hay dos numeraciones y se llevan una. En la **científica**
—la de los libros en inglés y MuseScore— el Do central es Do4 y el La de 440 Hz,
La4; en la **de conservatorio** —la de los conservatorios españoles y de Ableton,
Logic, Cubase y Pro Tools— son Do3 y La3. **Por dentro todo va en la científica**:
el MIDI 69 es La4, `midiToOctave(60)` es 4 y una `NotaEscrita` lleva su octava
científica. Lo que se lee pasa por `numeracion.ts`: `conOctava('A', 4,
'conservatorio')` es `A3`, y un texto de lección escribe sus octavas en subíndice
(`el Do central (C₄)`) para que `octavasEn` las ponga en la elegida. La de partida
es la de conservatorio, y se pregunta en la bienvenida
([adr/0177](adr/0177-la-octava-se-escribe-como-elija-quien-toca.md)).

**Cada tonalidad decide si se escribe con sostenidos o con bemoles.** La regla
es su posición en la rueda de quintas: de C a F# se van añadiendo sostenidos,
y de ahí en adelante sale más corto contarlo como bemoles. Así, F mayor escribe
Sib y no La#, que es lo correcto. Una tonalidad menor se escribe como su
relativa mayor: D menor lleva Sib porque es la relativa de Fa. Fa# y Solb
empatan a seis alteraciones; gana Fa#, que es lo que escribe todo el mundo en
guitarra.

## Escalas (`scales.ts`)

Una escala aquí es una lista de intervalos en semitonos desde la tónica. No
tiene octava ni digitación: es el conjunto de notas que valen.

| Escala            | Intervalos     | Qué aporta                                                           |
| ----------------- | -------------- | -------------------------------------------------------------------- |
| Mayor             | 0 2 4 5 7 9 11 | La referencia. Todo lo demás se explica como alteración de esta.     |
| Menor natural     | 0 2 3 5 7 8 10 | La relativa menor: mismas notas, otro centro.                        |
| Pentatónica mayor | 0 2 4 7 9      | A mayor sin cuarta ni séptima, los dos grados que chocan.            |
| Pentatónica menor | 0 3 5 7 10     | La caja del rock.                                                    |
| Blues             | 0 3 5 6 7 10   | La pentatónica menor con la quinta bemol de paso.                    |
| Dórico            | 0 2 3 5 7 9 10 | Menor con sexta mayor. Menos oscura.                                 |
| Mixolidio         | 0 2 4 5 7 9 10 | Mayor con séptima menor. El riff sobre dominante.                    |
| Frigio            | 0 1 3 5 7 8 10 | Menor con segunda bemol. El giro español y el metal.                 |
| Menor armónica    | 0 2 3 5 7 8 11 | Menor con sensible: crea la dominante que la menor natural no tiene. |

Transponer es sumar la tónica a cada intervalo. La pentatónica menor de La sale
A, C, D, E, G; el blues de A añade el Eb, y no el D#: es una quinta rebajada, y
lo que se rebaja se escribe con bemol (lo explica «Cómo se escribe cada escala»).

**La escala es una sola para toda la aplicación** —la de la tonalidad, la del
mástil, la que lee el punteo y la que se le da al profesor— y se recuerda de una
vez para otra. En componer se cambia también desde la cabecera del mástil, con
flechas para pasar a la vecina, y el dibujo se repinta sin cerrar el área: es
para ver cómo cambia una escala sobre la misma tonalidad.

## Acordes (`chords.ts`)

Los acordes diatónicos se obtienen **apilando terceras de la propia escala**:
sobre cada grado se pone la nota que está dos posiciones más arriba en la
escala, y la que está cuatro más arriba. Con siete notas eso da siete tríadas.

La especie sale de los dos intervalos resultantes:

- tercera mayor + quinta justa (4 y 7 semitonos) → **mayor**
- tercera menor + quinta justa (3 y 7) → **menor**
- tercera menor + quinta disminuida (3 y 6) → **disminuido**
- tercera mayor + quinta aumentada (4 y 8) → **aumentado**

En **C mayor** salen: C, Dm, Em, F, G, Am, Bdim — o sea I, ii, iii, IV, V, vi,
vii°. En **A menor natural**: Am, Bdim, C, Dm, Em, F, G — i, ii°, III, iv, v,
VI, VII. Son los mismos siete acordes con otro centro, que es exactamente lo
que significa «relativa menor».

En **menor armónica** aparecen los dos acordes que la natural no tiene: la
dominante mayor (V, con sensible) y un aumentado en el tercer grado.

Los números romanos van en mayúscula para mayor y aumentado, en minúscula para
menor y disminuido, con `+` y `°` respectivamente.

Solo se armonizan escalas de siete notas. Apilar terceras sobre una pentatónica
daría acordes que nadie toca, así que el tipo lo impide.

## Detección de tonalidad (`keys.ts`)

El método es el de **Krumhansl y Kessler**. La intuición:

1. Cada tonalidad tiene un reparto típico de cuánto suena cada nota. En C
   mayor el C suena mucho, el G bastante, el C# casi nada.
2. Se cuenta lo que está tocando el guitarrista, nota a nota, en un histograma
   de doce casillas.
3. Se compara ese reparto con los veinticuatro perfiles posibles (doce mayores
   y doce menores) y gana el que más se le parece.

El parecido se mide con la **correlación de Pearson**, que compara la _forma_
del reparto y no su tamaño: da igual que haya tocado diez notas o mil.

Se devuelven las **tres mejores candidatas con su puntuación**, no una sola. En
música la ambigüedad es real: A menor y C mayor tienen las mismas notas, y lo
único que las separa es en cuál se apoya el que toca. Enseñar tres candidatas
con su nota de confianza es más honesto que fingir certeza. Si no ha sonado
nada, la lista viene vacía y la interfaz debe decirlo, no inventarse un tono.

### El histograma decae

Un histograma que solo suma se queda anclado al principio de la sesión: si
empiezas en C mayor y a los tres minutos te pasas a E menor, la detección
seguiría diciendo C mayor durante mucho rato.

Por eso cada nota **pierde peso con el tiempo**, con una vida media de veinte
segundos: lo que sonó hace veinte segundos pesa la mitad, lo de hace cuarenta un
cuarto. Veinte segundos es más o menos media vuelta de una progresión lenta:
suficiente para no bailar con cada nota de paso, y poco para seguir un cambio
de tono real.

El decaimiento no lo dispara un temporizador: se aplica cuando llega la
siguiente nota, calculando cuánto tiempo ha pasado. Por eso el dominio recibe
el instante por parámetro en vez de leer el reloj.

## Progresiones (`progressions.ts`)

Un mapa de **a dónde se suele ir desde cada grado**, con pesos de frecuencia de
uso. El criterio es de rock, no de coral a cuatro voces. En la práctica:

- El **bVII** es un grado de primera clase, no una licencia. `I – bVII – IV` es
  una cadencia normal y evita la sensible.
- La **dominante menor** (`v`) es tan válida como la mayor en tonalidad menor.
  A mayor aprieta más porque trae la sensible del menor armónico.
- **V – IV** existe y se usa constantemente en blues, aunque en armonía clásica
  se considere una retrogradación.
- Los **prestados del menor** en tonalidad mayor son cuatro: bIII, bVI y bVII
  —mayores— y el **`iv`**, que es menor y el que más se usa: la cadencia plagal
  menor `I–iv–I` y el giro `IV–iv–I` son idioma corriente en pop y en soul
  ([adr/0036](./adr/0036-el-cuarto-menor-prestado.md)). El napolitano (bII) está
  en menor por el color frigio.
- El **vii°** casi no se usa: aparece marcado con peso bajo y con la nota de
  que en rock se sustituye por V.

Además hay un catálogo de progresiones completas con nombre: el bucle de cuatro
acordes (I–V–vi–IV), el rock and roll (I–IV–V), el giro mixolidio (I–bVII–IV),
el blues de doce compases, el descenso menor (i–VII–VI–VII), la cadencia
andaluza (i–VII–VI–V) y la plagal menor (i–iv–i–v). La andaluza acaba en V, así
que su final es una semicadencia —frigia—, y en mayor se escribe vi–V–IV–V/vi.

Cualquier grado se puede convertir en acorde concreto dentro de una tonalidad, y
al revés: dado un acorde sonando se puede saber qué grado es, incluidos los
prestados, para sugerir a dónde ir desde ahí.

### Cambiar de modo con la canción escrita

Los dos modos no nombran los mismos grados, así que al pasar de mayor a menor
cada grado se dice en el otro **por su función** (`degreeInMode`): el `I` es el
`i`, el `IV` el `iv`, el `vi` el `VI`. Las dominantes secundarias también: la del
`vi` pasa a ser la del `VI`, que es el `III` —en Do, el E7 que lleva a Am se
vuelve el Eb7 que lleva a Ab—, y la del `iii` pasa a ser el `VII`. Lo único que no
tiene dónde caer es **la dominante del `ii`**: en menor el segundo grado es
disminuido, y a un disminuido no se le prepara con su dominante. Ésa se cae, y el
almacén del montaje la apunta para poder decirlo.

La tabla sola no es reversible —el mayor tiene dieciséis grados y el menor once,
y el `vi` y el `bVI` caen los dos en el `VI`—, así que **cada bloque traducido
recuerda lo que era** (`Block.delOtroModo`) y al volver se le devuelve tal cual:
C G Am F en mayor va a menor y vuelve C G Am F, no C G Ab Fm. Lo que se corrige
en el otro modo olvida el recuerdo, porque volver a lo de antes desharía la
corrección. Y traducir no gasta un paso del deshacer.

### Cuatríadas

Lo mismo apilando una tercera más: sobre cada grado, la nota que está seis
posiciones más arriba en la escala. Salen las siete especies habituales, con su
cifrado y su grado:

En **C mayor**: Cmaj7, Dm7, Em7, Fmaj7, G7, Am7, Bm7b5 — o sea Imaj7, ii7,
iii7, IVmaj7, V7, vi7, viiø7. Hay **una sola dominante**, la del quinto grado, y
es lo que la convierte en el acorde que pide volver a casa.

En **menor armónica** aparecen el disminuido séptima sobre la sensible y la
dominante con séptima menor, que es justo lo que la menor natural no tiene.

Un Cmaj7 y un C7 son el mismo grado con distinta séptima, así que el dominio
sabe decir qué tríada hay debajo de cada cuatríada.

**Las notas de cada especie salen de apilar terceras**, de la misma tabla que las
nombra, y no del catálogo de cifrados del buscador. Ese catálogo no tiene `mMaj7`
ni `maj7#5`, y cuando de él salían las notas, esas dos caían a la tríada mayor:
un `CmMaj7` sonaba como un `C`, y como reconocer una séptima es comparar contra
esas notas, **cualquier cuatro notas con la tríada mayor dentro se leían
`minorMajor7`**. Un `C6` o un `Cadd9` entraban en la canción como `CmMaj7`.

**La sexta y la novena añadida son especies de un bloque**
([adr/0238](./adr/0238-un-bloque-puede-llevar-sexta-o-novena-anadida.md)): `sexta`
(`C6`: do, mi, sol, la), `sextaMenor` (`Cm6`: do, mi bemol, sol, la) y `add9`
(`Cadd9`: do, re, mi, sol). Un `C6` y un `Am7` son las mismas cuatro notas, y lo
que los separa es la fundamental: se mira primero si es una séptima desde ella, y
si no, si es una de estas tres. La sexta cuenta como cuatríada —es el reposo de
una canción de séptimas— y la novena añadida es una tríada con un color. **Con la
novena sobre la sexta o sobre la séptima mayor son otras dos**
([adr/0294](./adr/0294-la-novena-sobre-la-sexta-o-la-septima.md)): `seisNueve`
(`C69`: do, re, mi, sol, la) y `major9` (`Cmaj9`: do, re, mi, sol, si), que
cuentan como cuatríadas y son el reposo de una bossa.

**Lo que no es ninguna de esas entra como su tríada**: un `C9` o un `C7b9` son el
I a secas, porque el bloque no sabe guardar la novena con su séptima, y el
buscador enseña `C` antes de pulsar. Lo que suena un bloque es siempre lo que se
escribió o una parte, nunca una nota que nadie pidió. En menor, un `F6` sobre Do
menor no entra: el IV mayor no es un grado de la menor, igual que no lo es el `F`
a secas.

## Los dos anillos de la rueda

El de fuera va C, G, D, A... y el de dentro va Am, Em, Bm, F#m... Los
dos son círculos de quintas completos: el de los menores es el mismo recorrido
leído desde la relativa.

Por eso **se pueden intercambiar**, y la aplicación lo hace: al elegir una
tonalidad menor, las menores pasan al anillo de fuera. En la rueda de cartón de
toda la vida los mayores van siempre fuera, pero eso es una convención, no una
ley.

Lo que **no** cambia son las posiciones. A menor y C mayor comparten armadura
—las mismas notas, ninguna alteración— y por eso comparten sitio en la rueda.
Al pasar de una a otra la rueda no gira: solo se intercambian los anillos.

## Leer un cifrado y juzgarlo

Al revés que todo lo demás: en vez de partir de un grado y producir un cifrado,
se lee un cifrado escrito —`F#m7`, `Bb`, `Csus4`, `A7#9`— y se dice qué es.
Acepta las formas alternativas de escribir lo mismo (`min`, `-`, `M7`, `ø`, `+`)
y devuelve null cuando no lo reconoce, que es información útil: se puede decir
«no conozco ese acorde» en vez de callarse.

No hace falta escribirlo entero: con la fundamental basta para proponer. Quien
teclea «A» recibe A, Am, A7, Am7... en orden de uso en una guitarra, y lo que ya
esté escrito del todo va primero. Lo que no empieza por una nota reconocible no
propone nada, porque cualquier cosa sería adivinar.

Con el acorde leído se le puede preguntar si pega, y la respuesta tiene tres
grados:

- **Entra**: todas sus notas están en la tonalidad.
- **Cabe como color**: se sale, pero tiene un uso reconocido en el catálogo del
  estilo —un prestado, una dominante secundaria, un sustituto tritonal—.
- **Se va fuera**: se sale y no hay nada en el catálogo que lo justifique.

Que una nota se salga de la tonalidad no lo convierte en un error: la mitad de
lo que hace interesante a una progresión son notas de fuera. Lo que distingue un
color de un choque es si el acorde tiene un uso conocido.

## Cómo se escribe cada escala

Una escala se escribe con la armadura de la mayor de la que sale, que es la
regla de toda la vida. C mixolidio viene de F mayor, así que su séptima es Bb y
no A#. B menor viene de D mayor, así que su tercera es F# y no Gb. La
pentatónica menor de C sale de Eb mayor: C Eb F G Bb.

Cuando la mayor de origen es C no hay armadura que mande, y entonces decide la
escala: si rebaja algún grado, se escribe con bemoles. Por eso el blues de A
lleva Eb y no D#, que suena igual y no lo escribe nadie.

Dos excepciones. **La menor melódica** sale de la mayor de su tónica, pero su
tónica se nombra como la de la natural y la armónica: C# melódica y no Db, para
que las tres menores sobre la misma tecla no lleven dos letras. **La de tonos**
tiene seis notas para siete letras y una se salta: se escribe con un solo tipo de
alteración, el de la tónica, sin saltar la letra que la sigue si hay otra manera
—D# E# G A B C#, no D# F G A B C#— y con las menos alteraciones posibles. La
escriben igual la unidad de tocarla y la lección (`spellWholeTone`).

Suena a detalle y no lo es: leer «D#» donde esperas «Eb» te para un segundo, y
un segundo mirando la pantalla es un compás perdido.

## Formas de hacer un acorde

Las digitaciones no están copiadas de una tabla: se buscan. Para cada posición
del mástil se prueban las combinaciones de trastes que dan las notas del acorde
y se descartan las que no se pueden tocar. Las reglas:

- Tienen que estar **todas** las notas del acorde, menos la quinta justa en una
  cuatríada: es la primera que quita cualquier libro, porque no dice si el acorde
  es mayor o menor ni qué séptima lleva. C7 `x32310` no lleva el Sol, y cuesta un
  poco.
- La cuerda más grave que suena lleva la **fundamental**. Las inversiones son
  música válida, pero no es lo que se busca al aprender un acorde. Un bloque de
  la canción con su bajo puesto —`C/E`— sí las pide, y entonces esa cuerda lleva
  el bajo ([adr/0281](./adr/0281-un-bloque-guarda-su-bajo.md)). Si ese bajo no es
  del acorde —`C/D`— va solo en esa cuerda, y encima las notas del acorde:
  `xx0010` ([adr/0299](./adr/0299-un-bajo-que-no-es-del-acorde.md)).
- La mano abarca **cuatro trastes**, contando solo lo que se pisa.
- Hay **cuatro dedos**. Si se pisan más cuerdas, el índice hace **cejilla** en el
  traste más bajo, y una cejilla no puede tener debajo una cuerda al aire ni una
  muda: la pisaría. Lo que no cabe en cuatro dedos así, no se ofrece. Por eso no
  sale `103211` para F —cejilla en el 1 con la quinta al aire debajo—, y sí
  `133211`.
- La cejilla solo cuenta **cuando hace falta**: D `xx0232` tiene dos cuerdas en
  el 2 y se coge con tres dedos sueltos.

De las que sobreviven, **primero va la de manual**, la que enseñaría un
profesor. Son dos familias: **las formas al aire** de la primera posición —C, A,
G, E, D y sus variantes, B7 `x21202`, C7 `x32310`—, y donde no las hay, **las
cejillas en forma de E y de A**, la más baja de las dos: F `133211`, Bm `x24432`,
C#m `x46654`. No hay tabla de excepciones; se cobra lo que tienen las formas
raras que salían antes, como B `x21402`, C#m `x42120`, C7 `x35350` o Bm `x2443x`:

- **Al aire** la mano no sale de la primera posición, así que no paga el traste
  en el que pisa: G `320003` no está «más arriba» que C `x32010`. Fuera de ella
  cada traste cuesta poco: la cejilla del 6 es tan de manual como la del 1, y
  solo pierde frente a la misma forma más abajo.
- Una **cuerda al aire con la mano fuera de la primera posición** estorba: C7
  `x35350` mezcla una mano de mástil con una cuerda suelta.
- **Las mudas cuestan**: en medio hay que apagarla con otro dedo, y por arriba,
  rasgueando, suena si no se apaga. Las formas de manual suenan del bajo a la
  primera cuerda; por eso Bm es `x24432` y no `x2443x`. Una quinta, no: se toca
  con dos o tres cuerdas.
- **La cejilla a medias** cuesta: la de manual va del bajo a la primera.
- **Los dedos retorcidos** cuestan: una cuerda pisada dos trastes más arriba que
  las de ambos lados hace cruzar un dedo sobre otro (B `x21402`, Bm `x20402`, F
  `10321x`), y dos más abajo deja el índice en medio de una mano abierta (Cm
  `x31013`). Con un traste de diferencia no: D `xx0232` y G `320003` se cogen así.
- **El barro en el grave**: dos notas graves demasiado juntas no se distinguen.
  Se mide con la tabla de límites graves de los tratados de arreglos —una
  tercera mayor no baja del Si♭ 2— y cuenta cuántos semitones se pasa: Esus4
  `002200`, con la cuarta pegada al Mi grave, pierde frente a `022200`; G `320003`
  se pasa tres y sigue siendo la G de todos.
- **Doblar el color** —lo que no es la fundamental ni la quinta— resta un poco:
  Bbsus4 `x13341` antes que `x11341`, que dobla la cuarta.
- Restan también el estiramiento y, un poco, la cejilla.

Se devuelve **una por nombre**, porque si no las cuatro mejores son la misma
forma con cuerdas quitadas; y por nombre y no por traste porque en el mismo
traste caben dos manos: Bm con cejilla `x24432` y sin ella `xxx432`. Una forma
concreta se puede valorar suelta con `valorarForma`.

El nombre dice cómo se coge. **«Al aire»** es lo que suena con cuerdas sueltas
sin pasar del **tercer traste**, que es donde viven todas las formas al aire de
manual: G `320003`, C `x32010`, Em `022000`. Con el cuarto se colaban B `x21402` y
C#m `x42120`, el meñique estirado con una cuerda suelta. Lo demás es «3.ª
posición», con «con cejilla» si la lleva. Una forma se escribe pegada, `x32010`,
mientras todos los trastes son de una cifra; con uno de dos se separa,
`x-8-7-10-10-8`, porque pegada no se sabe dónde acaba cada uno.

Una prueba lleva la primera forma de manual de las mayores, menores, 7, maj7, m7,
sus4 y sus2 en todas las fundamentales, escrita a mano; donde dos son igual de
de manual (Eb `x68886` o `xx1343`) acepta las dos.

Como se buscan y no se copian, funciona igual con un `7#9` que con un `Am`.

### Con capo

Con el capo de la canción puesto, **las formas se cuentan desde el capo**, que
es para lo que se pone: la D con el capo en el 2 se enseña como la forma de C,
`x32010`, y su 0 es la cuerda que suena sobre el capo. Por dentro no hay reglas
nuevas: se busca el mismo acorde en la guitarra que deja el capo —cada cuerda
`k` semitonos más aguda y `k` trastes menos de mástil (`sobreElCapo`)—, así que
el bajo, las cuerdas al aire y el barro en el grave se cuentan con lo que suena.

El cifrado sigue siendo **el que suena**, D, que es el que se canta con los
demás; la forma va al lado, «D (C)» en la tablatura de las ideas y «Am se coge
con la forma de Gm» encima de las formas del acorde elegido. Se nombra en la
tonalidad que queda debajo del capo (`alteracionBajoElCapo`): D mayor con capo
en el 2 se toca con las formas de C mayor. La partitura escribe lo que suena, y
ahí el capo no cambia nada. El capo no sale del navegador: las ideas llegan en
grados y se digitan aquí.

## A dónde ir desde un acorde

Dos cosas mandan: **cómo se mueve el bajo** y **cuántas notas comparten** los dos
acordes.

El movimiento del bajo tiene su propia tabla. Bajar una quinta es el encadenado
más fuerte que existe —es lo que hace V–I—; bajar un tono es la escalera del rock
menor; el tritono es el salto más raro y por eso se oye. Cada uno lleva escrito
en qué consiste.

Las notas compartidas cuentan **en proporción**, no en número: compartir dos de
cuatro no es más terreno común que compartir una de tres. Contarlas a secas
premiaría a los acordes grandes solo por tener más papeletas.

**La sexta añadida se escribe `add6`, no `6`.** `Cadd6` es el do con un la; en el
cifrado del conservatorio `C6` es el do en primera inversión, y la sexta añadida se
leía como otro acorde (`suggestions.ts`). Eso vale para la etiqueta de una
sugerencia y para los grados —`Iadd6`—; el bloque de la canción se cifra a la
americana, `C6`, que es como viene en un cancionero.

## Qué papel hace cada acorde (`harmonic-function.ts`)

Un grado no es solo un sitio en la escala: es un papel. Tres papeles y uno de
paso.

- **Tónica (T)** — reposo. Es donde la frase suena terminada. En mayor son el I,
  el iii y el vi.
- **Subdominante (S)** — la salida. Se ha ido de casa y todavía no hay tensión.
  El ii y el IV.
- **Dominante (D)** — tensión. Pide resolver. El V y el vii°; el tritono lo pone la
  séptima (G7), no la tríada.
- **De paso (→)** — ni reposa ni resuelve. Es el disminuido cromático que une
  dos acordes por el semitono más cercano.

La agrupación no es arbitraria y se comprueba mirando las notas: **el I y el vi
comparten dos, el IV y el ii comparten dos, el V y el vii° comparten dos.** De
ahí sale la sustitución, que no necesita tabla aparte: dos acordes con el mismo
papel y dos notas en común se pueden cambiar el uno por el otro. El relativo
menor va donde iba la tónica porque es eso, no porque lo diga un libro.

La séptima menor de VII en modo menor es la única discutible. No tiene sensible,
así que no aprieta como un V de manual; pero en el idioma modal —el de quien coge
una guitarra eléctrica— va a i constantemente y hace de cadencia. Se marca como
dominante y el texto avisa de que llega sin sensible, que es lo que la distingue.

En la natural, **el `v` y el `VII` son dominantes sin sensible**: no son los de la
armónica, pero tienen papel, y antes quedaban sin nombrar mientras el `VII` salía de
opción en las preguntas. Se aprendía un acorde de la tonalidad sin saber qué hace.

### Las dominantes secundarias dependen del modo

Cuál es la nota que se altera **no es siempre la sensible**, y el porqué que se le
enseña a quien pregunta lo calcula el dominio y no lo da por sabido
(`dominanteSecundaria`, con `alteradas`: las notas del acorde que no están en la
escala, comparadas por su letra). La regla de bolsillo —«lo alterado es la sensible»—
falla en tres sitios: el `V/IV` de mayor y el `V/VI` de menor alteran la séptima, y el
`V/V` de menor (B7 en La menor) altera dos, la sensible y la quinta que la escala da
disminuida.

### En qué orden se enseñan

Primero los tres **tonales** —I, IV y V—, que sostienen una canción entera.
Después los **modales**, que dan el color del modo sin mover el centro. El
**disminuido, el último**: es el que menos se usa suelto y el que más asusta de
ver.

Antes esto lo decidía el alfabeto, porque a igualdad de peso el desempate era el
cifrado. En Do mayor eso proponía «Am, Bdim, C…»: el vi primero, un disminuido
segundo y la tónica tercera. Ordenado así no se puede aprender nada.

### El cifrado de una cuatríada no es el del acorde con un 7 detrás

`Cmaj7` es **Imaj7**, no «I7» —que es el acorde de dominante sobre la tónica, un
acorde distinto—. Y un `m7b5` es **ø7**, semidisminuido; escribirlo «°7» lo
confunde con el disminuido entero, que tiene la séptima disminuida y no la menor.

**Y su fundamental se escribe como la de su tríada.** El `bVII` de Do mayor es
`Bb`, así que con séptima es `Bb7`, no `A#7`: la especie no vuelve a decidir con
qué alteración va la nota, se la pregunta al grado, que ya sabe que un grado «b»
va con bemol valga lo que valga la armadura. Antes la decidía la armadura sola, y
en Do mayor salían `A#7`, `D#7` y `G#maj7` al lado de `Bb`, `Eb` y `Ab`. Vale en
las veinticuatro tonalidades y para las dieciséis especies de un bloque: las
séptimas, las simples y las de nota añadida (`blockChord`).

## El temario sigue al conservatorio (`curriculum.ts`, `lecciones/`)

Lo que se enseña en `/aprender` va en el orden en que se estudia en España, y cada
curso usa solo lo explicado antes. Es el motivo de que el Elemental empiece por las
notas y no por los grados: no se puede hablar del quinto grado sin saber qué es una
escala.

Son **122 unidades en los mismos diez cursos** —60 de teoría, 19 de oído, 19 de
tocar (14 escalas y 5 arpegios) y 24 prácticas— y una regla de orden: **la teoría
antes que su práctica, y cada concepto detrás de lo que necesita**
([adr/0128](./adr/0128-el-temario-crece-sin-cursos-nuevos-y-la-teoria-va-antes.md)).

- **Elemental, Lenguaje Musical** (61 unidades). 1º, doce: notas, la escala mayor
  y tocarla, claves, figuras y compás, síncopa y anacrusa, dinámica y
  articulación, el dictado rítmico, y las cuatro prácticas. 2º, doce: intervalos,
  su oído, el dictado melódico, tresillo y compás compuesto, la síncopa de oído,
  motivo y frase, periodo y forma de canción, las armaduras con el círculo de
  quintas, y las cuatro prácticas. El compás compuesto y el tresillo son de 2.º
  como en la programación de Elda
  ([adr/0176](./adr/0176-el-compas-compuesto-pasa-a-segundo-y-la-dorica-entra-con-las-menores.md)),
  y el compás de 1.º (`e1-ritmo`) pregunta solo los simples: el 6/8 se pregunta en
  2.º, en el compuesto. 3º, dieciocho: las tres menores (la natural, la armónica y
  la melódica, tocadas) y la dórica al final de su lección, como un modo, los intervalos aumentados y disminuidos, la cromática y la
  de tonos, la teoría de pentatónicas y blues y su práctica —con el blues mayor—,
  qué escala ha sonado, las formas clásicas, las siete claves y las cuatro
  prácticas. 4º, diecinueve: las especies de tríada, los grados y su cifrado, el
  oído de ambos, el I, el IV y el V arpegiados, la relativa y la vecina de oído, el
  cifrado americano, los esquemas del pop y su oído, armonizar una melodía,
  transporte y cejilla, el CAGED, la amalgama y los cambios de compás, los grupos
  artificiales, las enarmonías y las cuatro prácticas.
- **Profesional** (61 unidades), repartido como el decreto valenciano 158/2007
  ([adr/0160](./adr/0160-cada-unidad-dice-su-asignatura-y-el-profesional-sigue-al-decreto.md)).
  **Lenguaje Musical** en 1.º, once: las cadencias y su oído, los modos y su oído,
  el dórico y el frigio tocados, los ornamentos y las cuatro prácticas; y en 2.º,
  diez: el mixolidio, el lidio y el locrio tocados, los modos enteros de oído, la
  escala de tonos, las claves que faltan (do en 1.ª y 2.ª, fa en 3.ª) con el
  transporte escrito, por cambio de clave y de los instrumentos transpositores, y
  las cuatro prácticas. Los ornamentos y el transporte van donde los pone Elda
  ([adr/0176](./adr/0176-el-compas-compuesto-pasa-a-segundo-y-la-dorica-entra-con-las-menores.md)).
  **Armonía** en 3.º, catorce: funciones y su oído, el modo menor con la andaluza, inversiones (oído y arpegio),
  enlace, notas extrañas, pedal, las especies de séptima y la séptima de dominante
  (7, 6/5, +6, +4), su oído, el de las especies y su arpegio; y en 4.º, trece: las
  cuatríadas de la tonalidad con el ii–V–I, las quintas, dominantes secundarias
  (con oído y arpegio), modulación, intercambio modal con su oído, la plagal del
  rock, la napolitana, los disminuidos y la modulación cromática. **Análisis** en
  5.º, ocho: analizar una canción, las texturas, variaciones con rondó y lied y la
  forma sonata, con los intervalos compuestos, las tensiones y las sustituciones de
  Guitarra; y en 6.º, cinco: el análisis armónico de un coral y los estilos, y de
  Guitarra, rearmonizar, la escala de cada acorde y el jazz.

**Cada unidad dice su asignatura** (`asignatura`: Lenguaje Musical, Armonía,
Análisis o Guitarra) y, en Lenguaje Musical, su **destreza** (ritmo, entonación,
audición o teoría), que son las cuatro partes de la prueba de acceso. Lo que se toca
y lo de música moderna —pentatónicas, cifrado americano, CAGED, tensiones, jazz— es
Guitarra. **Cada curso de Lenguaje tiene las cuatro destrezas**
([adr/0169](./adr/0169-cada-curso-de-lenguaje-tiene-sus-cuatro-destrezas.md)):

| Curso          | Ritmo                                                                | Entonación                          | Audición                                         | Teoría |
| -------------- | -------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------ | ------ |
| 1º Elemental   | 4: figuras, síncopa, leer un ritmo, leer en sol y en fa              | 1: cantar en Do mayor               | 2: dictado rítmico, dictado escrito              | 4      |
| 2º Elemental   | 3: compuesto; leer síncopa, tresillo y 6/8; leer con dos adicionales | 1: cantar en Do, Sol y Fa           | 4: intervalos, melodía, síncopa, dictado escrito | 4      |
| 3º Elemental   | 2: leer hasta el 12/8 y semicorcheas; leer en do en tercera          | 1: cantar hasta dos alteraciones    | 2: escalas, dictado escrito                      | 5      |
| 4º Elemental   | 2: leer tres compases; leer en las cuatro claves                     | 1: cantar hasta cuatro alteraciones | 4: especies, grados, relativa, dictado escrito   | 6      |
| 1º Profesional | 2: leer a 92; cuatro claves, tres adicionales                        | 1: cantar hasta cinco alteraciones  | 3: cadencias, modos, dictado escrito             | 3      |
| 2º Profesional | 2: cuatro compases a 100; las siete claves, dieciséis notas          | 1: cantar en todas                  | 2: modos enteros, dictado escrito                | 1      |

**Las unidades prácticas** (`kind: 'practica'`) leen un ritmo pulsando, cantan una
melodía, escriben el dictado melódico o leen notas deprisa, con los pasos de
[adr/0168](./adr/0168-lo-practico-se-pulsa-se-canta-y-se-escribe.md). **La
dificultad y la tonalidad las pone su curso** (`NIVELES_PRACTICOS`, en
`ejercicios/practica-del-curso.ts`, sacado de la programación de Elda): de la negra
a 60 en 2/4 a cuatro compases a 100 con 12/8; de Do mayor a las veinticuatro
tonalidades; de sol y fa con tres segundos por nota a las siete claves con segundo
y medio. Desde 3.º el ritmo lleva semicorcheas, y entonces se lee a 72 como mucho
([adr/0225](./adr/0225-el-ritmo-que-se-lee-lleva-semicorcheas-y-va-mas-despacio.md)).
Leer notas cuenta como ritmo, porque en la prueba las claves se leen en la
lectura rítmica. No van a la cola del repaso: sus pasos no salen de preguntas
guardadas.

Las pentatónicas y el blues no son de conservatorio, pero esto es para tocar, así
que van donde ya se tiene la teoría que las explica
([adr/0096](./adr/0096-el-temario-sigue-al-conservatorio.md)). Y la menor armónica
se toca en 3º del Elemental, junto a las menores, y por eso es gratis
([adr/0129](./adr/0129-la-escala-armonica-se-toca-en-el-elemental-y-es-gratis.md)).

### Lo que el dominio sabe hacer sonar y tocar

- **Oído** (`ear.ts`): diecinueve clases, una unidad cada una —intervalos, cualidad,
  grado, función, círculo, cadencia, séptimas, préstamos, sustituciones, modos y,
  nuevas, **inversiones**, **especies de séptima**, **dominantes secundarias**,
  **esquemas de progresión** y **dictado melódico**—, de cinco a seis ejercicios cada
  una. Un paso es un grado, un acorde con especie o, para las inversiones, una
  `EarInversion` (grado y nota del bajo): va como tipo aparte porque una inversión
  no lleva especie y el campo de `EarChord` habría quedado vacío en todo lo demás.
  Los ejercicios que se refuerzan se **añaden al final** para no mover el sitio de
  lo que alguien ya falló. Lo fallado de oído vuelve a sonar en el repaso
  ([adr/0131](./adr/0131-lo-fallado-de-oido-vuelve-sonando-en-el-repaso.md)).
- **El ritmo y las escalas enteras se oyen**
  ([adr/0134](./adr/0134-el-oido-dicta-ritmos-y-escalas-enteras.md)). Un paso
  `EarRitmo` es una lista de celdas con nombre (`CELDAS`), y cada celda da a la vez
  el texto de la opción y los golpes que suenan. Antes del ritmo suena un compás
  solo de pulso, que es la tónica dos octavas arriba; en 6/8 se pulsa a la negra con
  puntillo. En un ritmo la negra dura 1,5 pulsos del reproductor para que el
  tresillo no se monte con el mínimo de `scheduleEvents`. Las opciones se distinguen
  por dónde caen los ataques y no solo por la duración. Un paso `EarEscala` suena
  entera; la melódica nunca se pregunta bajando, y en los modos las opciones malas
  comparten la tercera con la buena, así que el lidio y el mixolidio tienen tres.
- **Tocar** (`scales.ts`, `arpegios.ts`): catorce escalas tocadas —las mayores y
  menores, las pentatónicas y el blues (con el mayor), los cinco modos, la de tonos—
  y cinco **arpegios** de los acordes de la tonalidad, escritos en grados y con su
  modo para que el V/V de Do sea D7 con F#
  ([adr/0130](./adr/0130-tocar-arpegios-para-tocar-acordes-sin-croma.md)). Un
  arpegio es notas sueltas, que el motor monofónico oye; el acorde plaqueado
  no se pide porque el croma falla con una guitarra de verdad.

**Las cadencias llevan nombre español.** Perfecta (V–I), imperfecta, plagal
(IV–I), **semicadencia** (termina en V) y rota (V–VI). La que otros llaman
«auténtica» aquí es la perfecta, y así tiene que salir en toda frase que la cite.

### Cada nota con su letra (`spelling.ts`)

En una tonalidad cada grado lleva **una letra distinta**, y la alteración es lo que
haga falta para que suene bien: en Fa# mayor la séptima es **E#** y no F, y la
sensible de Sol# menor es **F##** y no G. Escribir «F» en el primer caso repetiría
la letra F con dos sonidos distintos. El mismo módulo nombra intervalos con ese
criterio: do–mi es una tercera mayor, pero do–fa bemol es una cuarta disminuida, aunque
suene igual.

### El pentagrama dibujado

Una pregunta de `Exercise` puede llevar un `pentagrama` (clave, notas y armadura),
que calcula `core/music/pentagrama.ts` y pinta `ui/Pentagrama.tsx`. La nota es letra,
alteración y octava, como en `spelling.ts`, y su `aria-label` no dice cuál es: diría
la respuesta. Hay cuatro, al final de sus lecciones: la nota en clave de sol con
hasta dos líneas adicionales, la nota en clave de fa, un intervalo y la armadura en
clave de fa para preguntar la relativa. Van aparte del tope de preguntas de palabras,
con un máximo de dos por lección
([adr/0135](./adr/0135-el-pentagrama-se-dibuja-en-las-preguntas.md)). Se lee en
siete claves: sol, fa en cuarta y las dos de do, en tercera y en cuarta, que ponen
el Do central en su línea; en do en cuarta los sostenidos de la armadura empiezan
abajo, en la segunda línea
([adr/0168](./adr/0168-lo-practico-se-pulsa-se-canta-y-se-escribe.md)). Y do en
primera, do en segunda y fa en tercera, que se leen en 2.º del Profesional y **sin
armadura**: dónde cae cada alteración en ellas no está escrito
([adr/0226](./adr/0226-se-leen-las-siete-claves-y-las-tres-nuevas-sin-armadura.md)).

### Tres lecciones por unidad (`ejercicios/`)

Cada unidad se parte en **Aprende, Practica y Úsalo**, listas de pasos: una tarjeta
con una idea o un ejercicio de uno de catorce tipos (elegir, leer en el pentagrama,
verdadero o falso, ordenar, emparejar, escuchar y elegir, dictado rítmico
construido, marcar en el mástil, tocar y cantar, y los cuatro prácticos: leer un
ritmo pulsando, cantar una melodía leída, escribir el dictado melódico en el
pentagrama y leer notas deprisa). Un golpe pulsado vale **a tiempo** si cae a
menos del 11 % del pulso, entre 60 y 120 ms (±82 ms con la negra a 80), y el
ritmo vale con todos los golpes, ninguno de más y uno de cada cuatro un poco fuera
como mucho ([adr/0168](./adr/0168-lo-practico-se-pulsa-se-canta-y-se-escribe.md)). Salen de lo que ya hay —los
`points` y las preguntas, el oído, la escala— y un paso que sale de una pregunta
guarda su unidad y su posición, la llave de la cola de repaso. Lo fallado vuelve al
final de la lección hasta acertarlo
([adr/0161](./adr/0161-la-unidad-se-parte-en-tres-lecciones-de-pasos.md)). La cola
espera 1, 3, 7, 16 y 35 días tras cada acierto, con un tope de diez al día, y la
práctica del día se construye gratis con lo hecho —oído, leer, un tramo de guitarra
y, si hay alguna unidad práctica terminada, un ejercicio suyo—
([adr/0162](./adr/0162-el-repaso-se-espacia-de-verdad-y-la-practica-del-dia-es-gratis.md)),
y con «Solo oído» son hasta ocho pasos de escuchar
([adr/0217](./adr/0217-el-oido-se-practica-suelto-y-cuenta-como-la-practica-del-dia.md)),
de todo o de una familia: intervalos y melodías, ritmo, escalas o acordes
([adr/0223](./adr/0223-el-oido-suelto-se-elige-por-familias.md)).
Las notas se escriben con letra en el dominio y se pintan en Do-Re-Mi o C-D-E, como
elija cada uno (`notacion.ts`,
[adr/0163](./adr/0163-las-notas-se-nombran-como-elija-cada-uno.md)).

### Cada unidad se presenta

Toda unidad lleva un `resumen` y la lista de `contenidos` que va a tocar. En las
de oído y de tocar son las tarjetas de su primera lección, Aprende, entre los
primeros pasos; en las de teoría lo son sus `points`. Lo prometido es lo que se
explica y se pregunta. Ninguna lección sirve a dos unidades.

## La banda (`banda.ts`)

Debajo de la canción puede tocar una banda de tres pistas: **batería, bajo y
acompañamiento**, que se apagan por separado
([adr/0170](./adr/0170-una-banda-toca-debajo-de-la-cancion.md)). La decide el
dominio por reglas, no un modelo: cada uno de los doce estilos tiene **un patrón de
un compás** para cada pista, y el estilo es el de la canción. La batería se escribe
en dieciséis casillas por golpe (`X` fuerte, `x` normal, `o` suave); sus golpes son
los de la percusión general MIDI.

- **El bajo toca el acorde que suena en ese golpe.** El patrón dice qué nota —la
  fundamental, la tercera, la quinta, la sexta, la séptima, la octava o la de
  llegada— y el acorde dice cuál es. Donde el acorde cambia, el bajo y el
  acompañamiento se callan para no arrastrar el anterior; y si un acorde entra donde
  el patrón calla, el bajo toca su fundamental al entrar.
- **Cada parte entra con un platillo** y **un redoble lleva a la siguiente**.
- **Blues y jazz van con swing**: la corchea de detrás del pulso se retrasa hasta
  sonar a tresillo, como se toca de verdad.
- **El vals sale solo de la métrica.** Los compases de tres y de seis toman los
  pulsos uno, dos y cuatro del patrón de cuatro; uno de cinco usa el de cuatro tal
  cual.
- **Suena a caja de ritmos, no a banda grabada**: un patrón por estilo y ninguna
  variación fuera del redoble. Los patrones no se han escuchado con oídos ajenos
  ([ROADMAP](./ROADMAP.md)).

## La tablatura del punteo (`tablatura-del-punteo.ts`)

Una nota suelta sale en varios sitios del mástil: el Mi de la primera al aire es
también el 5 de la segunda, el 9 de la tercera y el 14 de la cuarta. Escribirla en
el que toca es lo que separa una tablatura que se lee con la guitarra en las manos
de una lista de números ([adr/0171](./adr/0171-la-tablatura-del-punteo-y-el-capo.md)).

- **Se busca la mano, no la nota.** Por programación dinámica sobre la cuerda, el
  traste y la posición de la mano, con una ventana de cuatro trastes. Una nota
  pisada obliga a la mano; una al aire no, y la mano se queda donde estaba.
- **Lo que cuesta** (`CAMBIO_DE_POSICION`, `SALTO`, `PISAR`, `POR_TRASTE` y
  compañía): cambiar de posición pesa un precio fijo —tres— más medio por traste;
  pisar, un cuarto, y al aire nada; subir, dos centésimas por traste y medio
  pasado el doce; saltarse una cuerda, tres décimas; una cuerda al aire con la
  mano arriba, lo que un cambio de posición. Lo que manda es el precio fijo: una
  caja de pentatónica se toca entera en la séptima y no reptando por una cuerda.
  La primera posición gana cuando la melodía cabe en ella, porque allí están las
  cuerdas al aire.
- **Veintidós trastes**. Lo que no cabe se devuelve aparte (`fuera`).
- **La cuerda pedida es un ancla**: si quien toca eligió dónde, la búsqueda lo
  respeta y coloca el resto alrededor.
- **Con capo**, la cuerda al aire suena `k` semitonos más aguda y los trastes se
  cuentan desde el capo, que es como se escriben las tablaturas con capo. El tope
  es el 9 (`MAX_CAPO`). Los acordes tienen su propio «Con capo», más arriba.
- **Con otra afinación** —la canción guarda la suya, una de las ocho del afinador
  ([adr/0256](./adr/0256-la-cancion-guarda-su-afinacion.md))— cada cuerda cuenta desde
  donde está afinada: en Drop D el Mi2 es el traste 2 de la sexta. Lo que suena no
  cambia, y lo más grave que se escribe y se capta es su sexta al aire
  ([adr/0257](./adr/0257-el-suelo-del-punteo-baja-con-la-afinacion.md)).
- **El rango del punteo llega al Mi2**, la sexta al aire; por arriba, el aire de
  la partitura llega al Re6.
- **La descarga** (`tabEnTexto`) es un `.txt` con título, tonalidad, tempo y capo;
  el ritmo se lee solo por el espaciado, sin figuras.
- **Sin punteo, la tab lleva los acordes** (`digitarLosBloques`): una columna de
  trastes por acorde, con la forma que elige `digitarAcordes`, que prefiere formas
  cercanas entre sí. Es la forma más probable, no la que se tocó: el motor oye las
  notas, no los dedos ([adr/0193](./adr/0193-la-hoja-de-la-cancion-en-tablatura.md)).
  Con el capo en el 9 algunos acordes no tienen forma: van con un «?» y se dice.

**Lo que acierta**, medido a ciegas con un segundo corpus de 45 fragmentos y 578
notas que no se usó para ajustar: **el 83,2 %** de las notas, 100 % en primera
posición, graves y con capo; 88,3 % en las altas; 58 % en los arpegios; 36 % en los
cambios de posición, casi todo digitaciones alternativas válidas (prefiere una
posición a deslizar). Ver [MEDIR](./MEDIR.md#5-la-tablatura-del-punteo-contra-un-corpus-a-ciegas).

## El glosario del profesor (`glossary.ts`)

Medio centenar de entradas de lo que de verdad pregunta un guitarrista —cadencias,
funciones, acordes, intervalos, escalas, los siete modos, tonalidades,
progresiones y ritmo— que se le dan al profesor cuando la pregunta casa con
alguna ([adr/0076](./adr/0076-el-profesor-se-apoya-en-un-glosario-comprobado.md)).

**Nada de lo que depende de la tonalidad está escrito.** Las cadencias se guardan
en grados y se resuelven con `resolveDegree`: la perfecta es V → I, que en Do mayor
sale G → C y en La menor E → Am, con el V mayor de la menor armónica. La armadura
sale de `keySignature`, la relativa del círculo, las sustituciones de
`substitutionOfDegree`, y los intervalos de cada acorde de `CHORD_SHAPES`.

**Las notas se escriben por letras, no por teclas.** El E7 de La menor es E G# B D,
no E Ab B D, y la menor armónica de D# lleva un C## porque cada grado ocupa su
letra. Lo escribe `spelling.ts`, y de ahí sale todo lo que se lee al aprender: las
lecciones, el oído, las unidades de tocar —cada nota de la escala que se toca, la
de blues incluida, con `spellScaleOf`, y cada nota de los arpegios, con `spellAt` en
`arpegios.ts`— y el glosario, que cifra cada acorde con la
letra de su grado y la especie de `resolveDegree`. Así, en Fa# mayor la unidad, la
lección y el profesor dicen lo mismo: el vii° es `E#dim`, con sus notas E# G# B, y
lo prestado de Db mayor es `Fb`, `Bbb` y `Cb`. Dos excepciones decididas, cada una
con su porqué escrito donde vive: la nota de blues pasa a cuarta aumentada cuando
la quinta disminuida pediría doble bemol (`bluesNote`), y el sustituto tritonal se
cifra por la nota a un tritono de la dominante, con bemol —D7 y no Ebb7 en Db—. Y
el validador lee esos cifrados por su altura, así que `E#dim` y `Fdim` le valen
igual.

**La escala que se oye se escribe sobre la tónica enarmónica cuando la suya
pediría doble alteración** (`escalaEscrita`): el Db menor se escribe como C# menor.
Las menores de la propia tonalidad menor conservan su sensible doble, porque es la
grafía de esa tonalidad: F## en Sol# menor armónica. Y **la octava se numera por la
letra** (`octavaEscrita`): B#2 y Cb4, no la octava del sonido, que enseñaba «B#3»
donde pedía B#2.

En componer, el mástil y las notas de la escala también van por letras:
`scaleNoteNames(tónica, escala, modo)` da una letra por grado, así que la menor
armónica de La enseña G# y no Ab
([adr/0132](adr/0132-una-letra-por-grado-en-el-mastil-y-en-las-cuatriadas-de-oido.md)). Lo único que
**no** escribe por letras son los cifrados del lienzo: `noteName` tiene doce nombres
por alteración y `resolveDegree` cifra con ellos, así que allí el vii° de Fa# mayor
sigue saliendo `Fdim`. Suena igual, y cambiarlo es otro tema.

Tres cosas que el resto del dominio no tenía y aquí se calculan: **el lidio y el
locrio**, como la mayor empezando en su cuarto y su séptimo grado —los otros modos
ya estaban en `scales.ts` y de allí sale lo que se dice de ellos—, **la menor
melódica**, como la natural con la sexta y la séptima subidas, y **los nombres de
los intervalos**.

Y sirve también para comprobar: las cadencias y la relativa llevan una firma que se
puede leer en un texto, y una respuesta del profesor que las nombra sin escribir
sus acordes, o escribiendo los de otra, no llega a la pantalla.

## Cuándo una salida encaja (`salidas/juez/encaje.ts`, `salidas/menu.ts`)

Que una salida sea **correcta** —no rompe ninguna regla— no es que **suene bien**.
El juez de encaje puntúa de 0 a 100 con once criterios: sintaxis (que los acordes
vayan a donde suelen ir), cadencia, frase, ritmo armónico, bajo, notas comunes,
melodía, estilo, novedad, papel de la parte y forma. Pesan más lo que oye
cualquiera —sintaxis, cadencia, frase— y menos lo que solo decide en algunos
casos, como la melodía. Los motivos que da son verdaderos y hablan en grados.

**Lo que dice una salida de sí misma es verdad en cada sitio que nombra**
(`lo-que-dice.ts`, [adr/0101](./adr/0101-lo-que-dice-una-salida-es-verdad-sitio-por-sitio.md)):
«X en el N», un enlace, un papel o una forma se comprueban contra lo que hay en
ese sitio, para el juez, para el generador y para lo que escribe el modelo. El
quinto examen arregló además tres causas del juez: **el papel manda sobre el vamp**
(un pre, un puente o un final no se juzgan como el vamp que los rodea); el
consecuente de un periodo se llama «Consecuente» y la B de una AABA, «Puente»
(`papelNuevo`), y así los juzga; y los motivos del blues se construyen con lo que
suena en el 9 y en el 10, no con el esquema.

- **La frase es de cuatro, de ocho, de doce**: una continuación a siete compases
  se nota aunque no se sepa contar. En un vals se cuentan tres pulsos.
- **Lo que llega a la tónica y se prepara.** Una dominante que vuelve atrás o un
  final que no llega a ningún sitio son lo primero que se castiga. Las dominantes
  secundarias llevan séptima, y `V/V → I` no se propone.
- **El estilo manda en los préstamos.** El bVII es de casa en el rock y una
  licencia en el jazz; los préstamos se premian o se castigan según el estilo de la
  barra. El blues se juzga por su forma de doce compases, y **el modal no usa la
  sensible**: en dórico o mixolidio el V mayor lo estropea.
- **Una especie heredada.** Si el compás era una séptima o una quinta, la
  sustituta no la pierde en silencio; y en un idioma de dominantes séptimas
  —blues— los acordes nuevos las traen.
- **Trece movimientos de rearmonización**: relativo, tritono (con séptima y antes de
  su objetivo), préstamo (del paralelo), cadencia rota (en el sitio de la I),
  intercambio, `dominante` —«Su dominante delante»—, `funcion` —«Misma función»—,
  `modal` —«Sin sensible» o «Con sensible»: V↔bVII, y V↔VII en menor; en quintas se
  nombra «bVII en lugar de V»—, y cuatro que dependen del sitio:
  - `predominante`: el compás de tónica, o la dominante repetida, que hay delante
    del V pasa a ser una subdominante —ii o IV; en menor, ii° o iv—, salvo si ya
    llega preparado (por una subdominante o bajando medio tono, como el VI de la
    andaluza).
  - `cambio-rapido`: el IV en el compás 2 de un blues de doce, que vuelve a la I en
    el 3, y al revés. Es lo único que se toca del esquema; doblar o partir el coro
    entero ya no es ese blues y no se ofrece.
  - `frigio` —«Semitono frigio»—: el compás pasa a ser el acorde mayor medio tono
    por encima de un centro (la tónica o la dominante): bII→i, VI→V. Sin séptima: con
    ella es el sustituto tritonal.
  - `ii-v` —«Partir la dominante»— (`partir.ts`): un V, o una secundaria, de cuatro
    pulsos o más se parte en su ii y él, a medias. Es el único que cambia **cuántos**
    acordes hay, y por eso se comprueba, se nombra y se aplica emparejando por
    pulsos (`gruposPorPulsos`).
  - `vaiven` —«Giro del vamp»—: **solo sobre un vamp de tónica de funk**
    (`Entorno.vampDeTonica`). En mayor, I→bVII7 o IV7 y IV→bVII7; en menor,
    i→VII7, v7 o iv7 y iv→VII7. Un I que va al IV se queda, que ya es su dominante.
    Sin él, retocar un vamp daba el V7–I7 de una cadencia clásica.
- **Las formas** (`formas.ts`, la misma regla para quien construye y para el juez):
  un periodo —antecedente abierto, consecuente que cierra con su misma cabeza— y la
  AABA, de cuatro o de ocho compases por sección. Lo que falta se completa: el
  consecuente, la sección que contrasta tras dos que empiezan igual, y la vuelta a
  la primera tras ella. **Una andaluza reposa en su V** (`centroFrigio`): sin estilo,
  si lo tuyo es la bajada entera; en un flamenco, siempre que se llega por el VI o
  desde el iv. Ahí `seguir` puede acabar sin resolver a la i. **En un mayor, pedido
  flamenco con palabras**, lo que sigue baja la andaluza de la relativa menor
  —`vi V IV V/vi`, `Am G F E` en Do— y reposa en ese `V/vi`, en tríada
  (`centroFrigioDeLaRelativa`,
  [adr/0239](./adr/0239-flamenco-en-mayor-es-la-andaluza-de-la-relativa.md)).

**Doce estilos**, agrupados en el selector por lo que se toca: «De riff» (rock,
metal, blues, funk), «De canción» (pop, folk, country, reggae) y «De armonía» (jazz,
bolero, flamenco, cine). Cada uno trae sus giros al juez y al generador, para que un
funk no se juzgue como un blues ni una andaluza como nada
([adr/0098](./adr/0098-seis-estilos-mas-para-que-no-se-juzguen-como-otro.md),
[adr/0099](./adr/0099-formas-y-movimientos-nuevos.md)).

**Lo que todavía falla:** lo que no es canónico en su estilo se juzga con menos
seguridad, y los corpus que lo medían se han usado para ajustar
([adr/0097](./adr/0097-las-salidas-se-juzgan-por-lo-que-encajan.md)).

## Lo que te dice «Lo que has hecho» (`lo-que-hiciste.ts`)

Al acabar una toma, la aplicación dice de cero a tres cosas sobre la canción, con
palabras de quien no sabe música. No las inventa nadie en el momento: es una lista
cerrada, y cada frase tiene una regla que la sostiene
([adr/0192](./adr/0192-la-toma-te-dice-que-hiciste.md)). Lo que dice y por qué:

- **Casa.** La casa es la tónica: el acorde del I (o del i en menor), donde la frase
  suena terminada. Si acabas en ella, «suena terminado». Se dice «empiezas y acabas»
  solo cuando también empiezas ahí.
- **Queda abierto.** Acabar en V o en vii° es acabar en una **semicadencia**: la
  dominante con **sensible** —la nota a un semitono de la tónica— empuja a volver a
  casa, y quedarse ahí suena a pregunta. Solo se dice «pide volver» con sensible.
- **En el aire.** El `v` y el `VII` de la menor natural, y el bVII, son dominantes
  **sin sensible**: no terminan ni empujan. Se dice que no suena terminado pero
  tampoco empuja, y no «pide volver».
- **Casi en casa.** Acabar en vi (o iii) no es «fuera de casa»: comparten dos notas
  con la tónica y hacen su papel. Es la **relativa como sustituto** de la tónica
  (ver arriba, «Qué papel hace cada acorde»).
- **De G a C.** V o vii° seguido de la casa es la **cadencia V–I**, y es lo único
  de lo que se dice «el paso que más cierra».
- **Tres papeles.** Si hay reposo (I o vi), algo que se aleja (subdominante) y
  tensión (V o vii°), están los tres papeles de la armonía tonal. El reposo no es
  el iii, y la tensión no es la subdominante.
- **Vaivén y de la tonalidad.** Dos acordes que van y vienen ya son canción; y si
  todos los acordes son de la tonalidad, «encajan entre sí».

Cada frase enlaza a la unidad que la explica (las cadencias, las funciones, los
grados), una vez y en otra pestaña. **Lo revisó el agente teórico**: la primera
versión decía «pide volver» de acordes sin sensible y «fuera de casa» del vi, y
salían falsas. **No está medido con personas** si se entiende.

### Cómo se deduce la tonalidad de una toma

Quien toca por primera vez no elige tonalidad: sale de lo tocado
([adr/0190](./adr/0190-componer-se-entra-tocando-y-la-tonalidad-se-deduce.md)). Manda
la fijada, si la hay; si no, con acordes, las tonalidades en las que caben todos y
entre ellas la que explica el primero, el último y lo que más suena; con un punteo,
el histograma de notas. Si los acordes no deciden, no hay tonalidad y se dice, y
solo se fija si la toma ha escrito algo. Un músico puede discutirla: con
C, G, Am y F en bucle que empieza y acaba en Am salió **A menor**, que es la
lectura de la relativa y es defendible. Por eso se dice y se puede cambiar. De
cómo la lee el motor, [AUDIO-PITCH.md](./AUDIO-PITCH.md).

## Lo que la teoría propone cambiar (`propuestas-de-teoria.ts`)

Sobre **lo oído**, nunca sobre lo escrito a mano, dos reglas cerradas
([adr/0194](./adr/0194-la-teoria-propone-en-verde.md)):

- **Una nota que roza el acorde**: no es de la tonalidad ni del acorde, dura un
  pulso o más y está a un semitono de una nota del acorde. Se propone esa. No sobre
  un acorde de fuera de la tonalidad, ni si la siguiente la resuelve justo después.
  Se escribe por a dónde va: la que sube con sostenido, la que baja con bemol.
- **Un acorde de fuera que el motor casi leyó como uno de dentro**: no es dudoso y
  entre sus alternativas hay uno de la tonalidad. No si el de al lado lo explica:
  la dominante secundaria antes de su destino, el napolitano antes del V, el iv del
  mayor junto al IV o al I.

«De la tonalidad» es la escala mayor, o la menor natural con su sensible. Las
frases dicen qué puede ser lo oído si se buscaba —una nota de blues, una
apoyatura, una dominante secundaria, el napolitano, un prestado del menor— porque
«Dejarlo» vale tanto como cambiarlo.

## Lo que este dominio todavía no hace

- Tensiones por encima de la séptima: novenas, oncenas, trecenas.
- **Las dominantes secundarias, a medias.** Están las que se distinguen por la
  especie de su tríada, que son las que más se usan: en mayor `V/ii`, `V/iii`,
  `V/V` y `V/vi`; en menor `V/iv` y `V/V` —el `E7` de Re menor, que es lo que
  destapó que faltaban—. **No están las que chocan con un grado mayor que ya
  existe**: la del IV en mayor es un I con séptima, y la del VI en menor es el
  III con séptima, y el grado se calcula de la tríada a propósito para que un
  `Cmaj7` y un `C` sean el mismo. Esas dos piden que el grado sepa mirar la
  séptima, que es otra cosa.
- Acordes de paso y modulación explícita.
- **Del tiempo musical sabe la mitad.** Sabe pulsos, compases y velocidad:
  `tempo.ts` acota el pulso por minuto y los pulsos por compás —de uno a seis—,
  `melody.ts` guarda cada nota en pulsos sobre una rejilla de un cuarto de pulso
  —la semicorchea— y limita su duración a las siete figuras que tienen dibujo, `arrangement.ts` cuenta
  compases y `capture.ts` convierte en compases lo que tocas. Lo que **no** tiene:
  silencios, grupos irregulares, dos voces y anacrusa. **Las ligaduras son de la
  escritura y no del modelo**: una nota que dura más de lo que le queda al compás
  se guarda entera y la hoja la parte en la barra y la liga (`trozosLigados`,
  [adr/0286](adr/0286-una-nota-que-cruza-la-barra-se-liga.md)).
- **Intervalos: se enseñan y se oyen, pero el resto del dominio no los usa.** Hay
  unidad de teoría, dictado de oído (`interval`) y `spelling.ts` sabe nombrarlos,
  pero ni `suggestions.ts` ni la detección razonan con ellos: siguen pensando en
  grados y en acordes.
- **La tablatura del punteo no digita arpegios ni desliza.** Un acorde arpegiado
  puede repetir cuerda, una nota puede ir a una posición más lejos de lo que haría
  un guitarrista que se desliza por la cuerda, y solo conoce la afinación estándar:
  Drop D y las demás pedirían bajar del Mi2 ([ROADMAP](./ROADMAP.md)).
