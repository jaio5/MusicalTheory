# ADR 0243 — El deshacer y el tempo se guardan con la canción

Fecha: 2026-12-21 · Estado: aceptada · Ajusta:
[ADR 0081](./0081-el-lienzo-se-guarda-solo-en-el-navegador.md)

## Contexto

El lienzo de componer se guarda solo en el navegador (adr/0081): al recargar
vuelven los acordes, las notas y la tonalidad. **El deshacer no volvía**, a
propósito: se dijo que una pila de pasos de ayer no devuelve a nadie a donde
estaba. Pero quien recarga sin querer, o a quien se le cierra la pestaña, pierde
justo la red que tenía, y estaba apuntado en el ROADMAP como pendiente de
decidir. El 21 de diciembre de 2026 se decidió guardarlo.

Al comprobarlo en el navegador salió otra cosa que tampoco volvía: **el tempo y
el compás**. Una canción empezada de una idea a 120 pulsos por minuto volvía,
tras recargar, a los 100 de fábrica.

## Decisión

- **Los pasos del deshacer se guardan con el lienzo, en la misma ficha** de
  IndexedDB y con la misma clave (`AlmacenDelLienzo.guardar(montaje, atras)`,
  `leerElDeshacer`). Al abrir, la canción vuelve con los pasos que tenía detrás,
  hasta veinte, y deshacer también se guarda: lo deshecho no reaparece.
- **Son de quien es el lienzo.** Al ir en su ficha, cada cuenta y quien no ha
  entrado tienen los suyos, y lo que borra un lienzo se lleva su deshacer. Al
  salir de una cuenta el deshacer se vacía, como antes.
- **No se guarda el paso de abrir una copia ni los de antes**
  (`pasosQueSeGuardan`). Deshacer una copia devuelve también la tonalidad y el
  tempo que había, y traerlos de otro día sería ponerlos sobre lo que hoy hay
  puesto.
- **Cada paso se lee como un montaje cualquiera** (`leerMontaje`): el que no se
  entiende se cae sin llevarse a los demás, y sin un lienzo que valga no hay
  pasos.
- **El tempo y el compás se guardan con las preferencias del banco**, donde ya
  va la tonalidad (`state/workspace.ts`), al ponerlos (`setTempo`), y vuelven al
  cargar.

## Consecuencias

- Lo guardado pesa hasta veintiuna veces el montaje. Un montaje son unos
  cientos de bytes, o unos pocos kilobytes con punteo, y se escribe con la
  espera de siempre (300 ms, y nunca a mitad de un arrastre).
- Lo que llega de otra pestaña entra con su paso en el deshacer de esta, y ese
  paso no se guarda hasta el siguiente cambio: es lo que evita que dos pestañas
  se devuelvan la canción.
- Ideas compara el último paso con el montaje que guardó para saber si lo último
  fue probar una propuesta, por referencia: tras recargar no coincide, y tampoco
  queda propuesta que comparar.
- El tempo es uno por navegador, como la tonalidad: el metrónomo de Herramientas
  lee el mismo.
- Comprobado en Chromium a 1280: una canción empezada de una idea de rock (a 120)
  vuelve tras recargar con sus cuatro acordes, a 120, y «Deshacer» la deshace.
  **Sin probar** con cuenta en el navegador (lo cubren los tests del dueño), en
  dos pestañas, en un teléfono ni en Safari.

## Alternativas descartadas

**Dejarlo de la sesión**, como estaba. Era la otra opción que se ofreció.

**Guardar el deshacer en una ficha aparte.** Habría que acordarse de borrarla
cada vez que se borra o se muda un lienzo; en la misma ficha no puede quedar
suelto el de una cuenta.

**Guardar también el paso de abrir una copia**, con sus ajustes. Pedía validar
una tonalidad y un tempo guardados y decidir qué hacer si hoy hay otros; es el
paso que menos se echa de menos al día siguiente.

**Guardar el tempo dentro del montaje.** Es donde debería vivir si una canción
llevara su tempo, pero el montaje son grados y pulsos, y el tempo y la tonalidad
viven en la sesión desde el principio; moverlos es otro cambio, con las canciones
guardadas en la cuenta por medio.

**Subir el deshacer a la cuenta.** No lo pidió nadie y es más dato en la base.
