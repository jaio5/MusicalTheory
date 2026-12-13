# ADR 0180 — La mayoría de edad se declara al pagar

Fecha: 2026-11-17 · Estado: aceptada, **provisional hasta la revisión de un abogado** ·
Completa: [ADR 0111](./0111-la-edad-se-declara-y-el-titular-se-configura.md)

## Contexto

Las cuentas se abren desde los catorce años declarados (LOPDGDD art. 7), y eso es
consentir el tratamiento de datos, no contratar. Un menor no emancipado solo contrata
lo «de la vida corriente propio de su edad» (Código Civil art. 1263); lo demás es
anulable. Para pagar no se preguntaba nada. `docs/LEGAL-PARA-REVISAR.md` (punto 1.5)
dejaba cuatro opciones: declarar la mayoría de edad, eso más una vía con autorización
de los padres, tratar el plan como de la vida corriente, o verificar con un tercero.

## Decisión

Decidida por el titular el 17 de noviembre de 2026, **provisional hasta que la revise
un abogado** (preguntas 6 y 7). **Opción A.**

- **Un sí o no en la ventana de pago**, «¿Eres mayor de edad?», sin respuesta puesta,
  como el de los catorce al crear la cuenta (`ui/Segmentado`). Con «Tengo menos» se
  dice que hace falta serlo y que con la cuenta se sigue teniendo lo del plan gratis.
- **Sin él no se paga**: el servidor exige `mayorDeEdad: true` —el booleano y nada
  más— y guarda la fecha en el pedido (`contratos.mayor_de_edad_en`).
- **Las cuentas con `mayor_de_14_en` nulo también lo declaran**, igual que todas. Y
  como quien declara ser mayor de edad declara también tener catorce, a esas se les
  rellena `mayor_de_14_en` con la misma fecha: es una declaración hecha de verdad ese
  día, no una inventada.

## Alternativas descartadas

**B. Con autorización de quien tenga la patria potestad.** No se puede comprobar quién
es el progenitor (lo descartó adr/0111 por lo mismo) y pide el correo de un tercero.

**C. Tratarlo como contrato de la vida corriente.** Depende de una calificación que
puede no sostenerse, sobre todo con el anual de 99,90 €.

**D. Verificar la edad con un tercero.** Más datos personales y un encargado más para
un riesgo que una declaración cubre de forma proporcionada. Coste y disponibilidad,
sin comprobar.

**Pedir la fecha de nacimiento.** Guardar un dato para comprobar otro es guardar de
más, y no se comprueba mejor que un sí.

## Consecuencias

- La ventana de pago tiene una pregunta más, y el pedido una columna.
- Deja fuera a quien tiene de 14 a 17 aunque sus padres quieran pagar. Si el abogado
  da por buena la opción B o la C, se cambia aquí.
