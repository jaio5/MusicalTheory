# ADR 0196 — Consejos de músicos, curados y con su fuente

Fecha: 2026-12-11 · Estado: aceptada · Sigue a:
[ADR 0195](./0195-los-retos-de-componer.md) (los retos de componer) · Se apoya en:
[ADR 0155](./0155-ideas-elige-con-el-dominio-y-la-ia-solo-entiende-lo-que-escribes.md)
(Ideas elige con el dominio)

## Contexto

Quien usa la aplicación pidió el 11 de diciembre de 2026 que, al pedir formas de
componer o trucos, la aplicación diga **frases de músicos famosos del tipo de
música que se busca**, «como los consejos de los juegos». Al preguntarle, eligió
**una lista curada, con fuente**.

Una frase famosa sin fuente suele estar mal atribuida, y una que se inventa un
modelo es peor: pone en boca de una persona real algo que no dijo.

## Decisión

### Una lista cerrada, escrita a mano

`core/music/citas.ts` trae catorce frases de diez músicos, cada una con:

- el texto en español;
- el original, si se dijo en otro idioma;
- el autor;
- la obra donde se dijo o escribió (`fuente`): libro, entrevista, artículo, con
  su año y su página si la hay;
- si esa obra es de otro que la recoge (`citada`): una biografía, un artículo, un
  libro de citas. Entonces el pie dice «citado en» y no «en», que haría creer que
  el músico lo dijo en esa obra;
- dónde se comprobó que esa obra la recoge (`comprobada`);
- los estilos a los que habla, o todos.

**La IA no escribe ninguna ni elige cuál sale**: la elige la aplicación por el
estilo (`citasDe`), igual que Ideas elige con el dominio (ADR 0155).

### Cómo se escogieron

Se leyeron las páginas de Wikiquote de cada músico, el 11 de diciembre de 2026, y
solo se tomaron frases de la parte con fuente, que cita la obra. Se descartaron:

- **lo que Wikiquote pone en «Atribuidas», «Discutidas» o «Mal atribuidas»**,
  como «The blues is the roots; everything else is the fruits» de Willie Dixon;
- **las letras de canciones**, aunque sean un verso, como el «One good thing about
  music» de Bob Marley;
- lo que no habla de hacer música: componer, practicar, tocar, escribir.

**La obra original no se ha consultado**: lo comprobado es que Wikiquote la cita
con su página. Varias son citas de segunda mano, y el pie lo dice con «citado
en». Las traducciones son nuestras, y el original va al lado.

**Solo frases dichas en inglés o en español.** Una de Chaikovski, de una carta en
ruso, estaba en la lista con «su original» en inglés. Ese inglés es la traducción
de alguien que Wikiquote no nombra, y enseñarlo como original era falso: se quitó
al revisarlo para lo legal. Por lo mismo no entra nadie que hablara otro idioma
mientras no se tenga el texto en el suyo.

### Estilos con frase propia y estilos sin ella

Tienen frase propia el jazz (Charlie Parker, Duke Ellington), el rock y el metal
(Keith Richards), el pop (Paul McCartney, Bob Dylan, Dolly Parton), el folk (Bob
Dylan, Pete Seeger), el country (Dolly Parton, Willie Nelson, Pete Seeger) y el
flamenco (Paco de Lucía). Dos valen para todos: una de Ígor Stravinski, escrita
en inglés con Robert Craft, y una de Pete Seeger.

**El funk, el reggae, el bolero y el cine no tienen ninguna exclusiva.** De James
Brown, Bob Marley, John Williams y Ennio Morricone no se encontró ninguna con
fuente que hable de hacer música, o la página no existe. Toman las que valen para
todos y alguna afín (Ellington para el funk, Seeger para el bolero y el reggae)
antes que una dudosa.

### Dónde sale

`features/salidas/ConsejoDeMusico.tsx`, en Ideas, en dos sitios:

- **mientras se buscan ideas**, encima de los huecos que se llenan, como los
  consejos de las pantallas de carga;
- **al pie de lo que se pide**, con el estilo de la barra.

Dice «Un consejo de músico», la frase entre comillas, el original en cursiva y en
su idioma (`lang`), y «Autor, en Obra» o «Autor, citado en Obra», con «La
traducción es nuestra» si la hay. La primera
cambia cada día y «Otra» pasa a la siguiente.

## Alternativas descartadas

- **Que la IA escriba o elija la frase.** Pondría en boca de personas reales lo
  que no dijeron, y gastaría cupo en algo que se resuelve con una lista.
- **Frases famosas sin fuente**, que son las que más se citan. Muchas están mal
  atribuidas, y la gracia es que sean de verdad.
- **Versos de canciones.** Son lo más reconocible y también lo más protegido.
- **Una frase por estilo aunque fuera dudosa**, para que todos tengan la suya. Se
  prefiere repetir las generales a inventar autoridad.

## Consecuencias

- **Lo legal está sin revisar**: el derecho de cita, las traducciones, el uso del
  nombre de personas reales en un producto de pago y que la frase se vea también
  sin pagar, en la misma pantalla que ofrece los planes. Está en
  `docs/LEGAL-PARA-REVISAR.md` (punto 1.11), con las salidas si no basta, y no se
  publica sin esa revisión.
- La obra original de cada frase no se ha consultado. Antes de publicar, alguien
  tiene que mirar el libro o la entrevista de cada una.
- Ampliar la lista es añadir una entrada con su fuente; el test exige autor, año
  y la dirección donde se comprobó.
