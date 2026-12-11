# Preguntas para Diego · consolidado de los 9 casos

Salen de reproducir el Excel celda por celda (2026-10-08). El motor hoy **reproduce el Excel tal cual** en los 9 casos; estas preguntas son para decidir si el Excel es la regla final. El detalle de cada una está en `docs/reglas/caso-N.md`.

> **Estado al 2026-12-06: ronda 18 abierta (10 preguntas, las responde Carlos); ronda 17 con 3 abiertas (R17-ESPIRAL-COBRANZA se respondió en la reunión del 2 dic); rondas 14 a 16 respondidas.** **Estado al 2026-11-06 (el detalle de rondas es del 22 oct).** Este consolidado es de la primera ronda (8 oct); casi todo está respondido (ver `decisiones.md`, D1 a D55, y `completitud-reglas.md`). Las rondas 5 y 6 se respondieron el 22 oct (`respuestas-diego-2026-10-22-ronda5-6.md`): prorrateo de la primera cuota (D48), pago antes de la primera cuota (D49), caso 13 (D50), usura a 1 día hábil (D51), costo de la dación (D52), límite de un crédito corto (D53) y recuperación solo marcada por el motor (D54) quedaron cerrados. Las rondas 7, 8 y 9 ya están respondidas (D56 a D64). Diego respondió el 31 oct 9 de las 11 de las rondas 10 y 11 (`respuestas-diego-2026-10-31-ronda10-11.md`, D65 a D73; el rediseño de servicios y cobranza en la ADR 0006). El 1 nov respondió las 13 abiertas (`respuestas-diego-2026-11-01-ronda12.md`, D74 a D83; ADR 0007). El 2 nov respondió la ronda 13 (D84 a D86, ADR 0008) y el 5 nov dejó abiertas las 2 de la ronda 14 y dio dos instrucciones nuevas (D88 temporal y D89, ADR 0009, `respuestas-diego-2026-11-05-ronda14-y-nuevas.md`). **Abiertas hoy (6 nov):** las 2 de la ronda 14 y las 4 de la ronda 15 (abajo).

## Ronda 18 · Abierta (6 dic 2026)

Lo que quedó abierto en la reunión del 2 de diciembre con Carlos Pareja (D95 a D101) y en la auditoría legal. Quien responde ahora es Carlos. En cada opción se indica qué hace el motor hoy (ya desplegado en Azure). La pregunta R17-ESPIRAL-COBRANZA quedó respondida en la reunión (D98) y la reemplaza R18-COBRANZA-DESDE-CUANDO.

| ID | Pregunta | Opciones |
|---|---|---|
| R18-COBRANZA-DESDE-CUANDO | Cobranza de 25.000: ¿se cobra el día del vencimiento o desde el primer día de mora? | (a) En la fila del vencimiento (lo que hace el motor). (b) Desde el día siguiente, junto con la mora. (c) Solo tras una gestión registrada y comunicada. (d) Otra. |
| R18-MORA-INICIO | Mora desde el día 1: ¿en qué fila del cronograma debe verse? | (a) Desde el día siguiente al vencimiento, en el periodo siguiente (lo que hace el motor). (b) En la misma fila del vencimiento. (c) Con días de gracia. (d) Otra. |
| R18-ACELERACION | Cláusula aceleratoria: ¿cuándo se da por vencido todo el plazo? | (a) No se acelera (lo que hace el motor). (b) Con un número de cuotas vencidas. (c) Solo por decisión registrada de la financiera. (d) Otra. |
| R18-RETOMA-FASECOLDA | Retoma a Fasecolda × 65 %: si la moto vale más que la deuda, ¿qué se hace con el excedente? | (a) Cuenta por pagar al deudor, íntegro. (b) Se aplica primero a otras obligaciones del deudor. (c) No hay excedente (lo que hace el motor). (d) Otra. |
| R18-CARTERA-PERDIDA | Cartera perdida: ¿cuándo se declara y qué asientos se hacen? | (a) Por días de mora. (b) Por cuotas vencidas. (c) Por decisión registrada. (d) Otra. En todas, con el asiento y los PUC. |
| R18-IVA-COBRANZA | Cobranza de 25.000: ¿lleva IVA? | (a) No causa IVA (lo que hace el motor). (b) 19 % adicional: el cliente paga 29.750. (c) IVA incluido. (d) Otro tratamiento. |
| R18-FONDO-USURA | Fondo de garantías: ¿existe el contrato de mandato que lo sustenta? | (a) Existe contrato de mandato y NIT propio. (b) Hoy no existe: hay que hacerlo. (c) Aceptamos contarlo como interés para la usura. (d) Otra. |
| R18-SERVICIOS-TRAS-PLAZO | Servicios después del plazo: ¿hasta cuándo se cobran? | (a) Mientras haya saldo de capital (lo que hace el motor). (b) Solo hasta el plazo pactado. (c) Solo si el contrato lo autoriza. (d) Otra. |
| R18-SMMLV | Tope de 6 SMMLV: ¿cuál es el salario mínimo que debemos usar? | (a) 1.750.905 (lo que usa el motor). (b) Otro valor. |
| R18-EXCEDENTE-ULTIMA-CUOTA | Si el cliente paga de más en la última cuota, ¿qué se hace con el excedente? | (a) Cuenta por pagar al cliente, íntegra (lo que hace el motor). (b) Se aplica primero a otras obligaciones. (c) Otra, con plazo de devolución. |
| R19-ACELERACION-CUOTAS | Cláusula aceleratoria: ¿con cuántas cuotas vencidas se da por vencido todo el saldo? (Carlos, ronda 19) | (a) Sin cláusula por ahora (lo que hace el motor). (b) Desde el primer día de mora. (c) Con un número de cuotas vencidas. (d) Otra. |
| R19-HOLGURA-DIAS | ¿Habrá días de holgura antes de causar la mora o la cobranza? | (a) Sin holgura (lo que hace el motor). (b) Solo para la cobranza. (c) Para la mora y la cobranza. (d) Otra. |
| R19-CARTERA-PERDIDA-POLITICA | Cartera perdida: ¿cuándo se declara? | (a) El motor no la declara (lo que hace el motor). (b) Solo por decisión registrada. (c) Por días de mora. (d) Por cuotas vencidas. (e) Otra. |
| R19-CARTERA-PERDIDA-COBRO-FONDO | Cartera perdida: ¿qué se le cobra al fondo? | (a) Capital e intereses de mora desde el último pago. (b) Capital e intereses corrientes y de mora. (c) Todo lo adeudado. (d) Otra. |
| R19-IVA-COBRANZA | Cobranza de 25.000: ¿responsable de IVA y tarifa? | (a) Sin IVA (lo que hace el motor). (b) 25.000 más IVA (29.750). (c) IVA incluido. (d) Sin verificar con el contador. |
| R19-SERVICIOS-TERCEROS | Servicios de terceros: ¿se causan o solo se reconoce lo recaudado? | (a) Se causan y lo no recaudado se extingue (lo que hace el motor). (b) Solo lo recaudado, como pasivo para terceros. (c) Según el contrato de cada tercero. (d) Otro. |
| R19-EXCEDENTE-DEVOLUCION | Excedentes por devolver: ¿plazo y varias operaciones? | (a) Solo cuenta por pagar (lo que hace el motor). (b) Con plazo máximo de devolución. (c) Con varias operaciones, aplicar a las vigentes. (d) Otra. |
| R19-RESIDUO-TRAS-PLAZO | Deuda sin cobrar al llegar al plazo límite: ¿qué hace el motor? | (a) Sigue generando periodos hasta saldar. (b) Pasa a recuperación. (c) Cartera perdida y cobro al fondo. (d) Queda como hoy. (e) Otra. |
| R20-ACELERACION-FECHA | Cláusula aceleratoria: ¿desde qué momento se ejerce? | (a) Automática desde el primer día de mora. (b) Automática a N días de mora. (c) Solo con decisión registrada y fecha. (d) Otra. |
| R20-EXCEDENTE-DIAS | Excedentes por devolver: ¿en cuántos días? | (a) Días calendario. (b) Días hábiles. (c) Sin plazo por ahora. (d) Otra. |

## Ronda 17 · Abierta (30 nov 2026)

Lo que dejaron abierto las respuestas del 18 y 19 nov (D89 a D92) y lo que necesita la guía para quien consume el API. R14-SERVICIOS-CIERRE se repite, como pidió Diego. Ninguna cambia el motor todavía.

| ID | Pregunta | Opciones |
|---|---|---|
| R17-ESPIRAL-COBRANZA | Con D91, un cliente que paga la cuota 2 un día tarde y luego paga 168.871 cada semana a tiempo causa 25.000 todas las semanas (103 cargos, 2.575.000), queda marcado en la semana 14 y termina debiendo 5.130.501. ¿Es la intención? | (a) Sí, mientras no se ponga al día (lo que hace el motor). (b) El cargo solo cuando la cuota del periodo no se paga completa y a tiempo. (c) El pago cubre primero la cuota del periodo y luego lo pendiente. (d) Se mantiene con un tope de cargos. (e) Otra. |
| R17-PAGO-PERIODO | Un pago con fecha, ¿a qué periodo se asigna? | (a) Última cuota vencida a la fecha del pago; si ya estaba pagada, adelanto de la siguiente (lo que dice la guía). (b) Siempre la cuota pendiente más antigua. (c) La próxima cuota por vencer. (d) Otra. |
| R17-VARIOS-PAGOS-PERIODO | Varios pagos dentro de un mismo periodo, ¿se suman o cada uno se aplica en su fecha? | (a) Se suman y se aplican como uno. (b) Cada uno en su fecha, por prelación. (c) Otra. |
| R17-SERVICIOS-CIERRE | En la dación o la retoma, ¿qué pasa con los servicios causados y no recaudados? (repite R14-SERVICIOS-CIERRE, ya validada) | (a) Solo se le paga al tercero lo recaudado (lo que hace el motor). (b) Con el fondo de garantías. (c) Gasto de la financiera. (d) Otra, con asiento y PUC. |

## Ronda 16 · Respondida (19 nov 2026, D90)

El Excel que Diego mandó el 11 nov (`logica para 1ra cuota parcial.xlsx`) cambia la regla de la primera cuota parcial que respondió en las rondas 10, 12 y 13 (D66, D79, D84). El motor sigue con la regla anterior hasta que responda. Ejemplo con su crédito (5.603.760, 64 cuotas semanales, 5 de 7 días, EA 88,44 %, servicios semanales de 65.000,55): con su lógica la primera cuota es de 173.292 y la última de 149.387; con la regla actual, de 136.960 y 208.482; intereses totales 2.473.018 contra 2.495.781. Su Excel traía la EA en 89,77 %; se usó 88,44 %, el tope certificado de noviembre de 2026.

| ID | Pregunta | Opciones |
|---|---|---|
| R16-PRIMERA-CUOTA-EXCEL | ¿El motor pasa a la lógica de su Excel: cuota fija de capital más interés desde el inicio, primera cuota con interés y servicios por los días transcurridos pero con la cuota fija completa de capital más interés, sin capital diferido, y la última cuota menor? | (a) Sí, reemplaza la regla actual (D66, D79, D84) en todos los créditos. (b) Sí, pero solo para los créditos que se originen desde que entre en vigencia. (c) No: era solo para el simulador; el motor mantiene la regla actual. (d) Otra regla. |

## Ronda 15 · Respondida (18 nov 2026, D89 y D91; R14-MARCA-SEMANAS → D92; R14-SERVICIOS-CIERRE pasa a la ronda 17)

Los supuestos con que el motor implementó las instrucciones del 5 nov (cobranza temporal de 25.000 y base 360). Siguen abiertas R14-SERVICIOS-CIERRE (Diego pidió volver a verla) y R14-MARCA-SEMANAS (con el ejemplo detallado que pidió).

| ID | Pregunta | Opciones |
|---|---|---|
| R15-COBRANZA-CUOTA | ¿El cargo de 25.000 se cobra una vez por cada cuota que vence sin quedar pagada a tiempo, medido contra la cuota del periodo? Ejemplo: cuota 2 pagada 1 día tarde → 25.000 una vez; 3 semanas sin pago → 75.000. | (a) Una vez por cuota, contra la cuota del periodo (supuesto). (b) Por cuota, y también si la cuota se paga a tiempo pero queda algo pendiente de antes. (c) Cada periodo en mora. (d) Otra regla. |
| R15-COBRANZA-REEMPLAZA | ¿La cobranza temporal reemplaza a la de 40.000 con 2 cuotas de mora o se suma? | (a) La reemplaza mientras rija; al quitarla vuelve la anterior (supuesto). (b) Se suma (65.000 en esas semanas). (c) La reemplaza para siempre. (d) Otra regla. |
| R15-COBRANZA-FIN | ¿Hasta cuándo rige la política temporal y a qué créditos aplica? | (a) Sin fecha de fin, para todos los créditos vivos (supuesto). (b) Sin fecha de fin, solo para los créditos nuevos. (c) Tiene fecha de fin. (d) Otra regla. |
| R15-BASE-360 | ¿Cómo se convierte la EA con base 360 y a qué cálculos aplica? Supuesto: (1 + EA)^(días/360) − 1 con 7, 15 o 30 días y diaria con 360; la cuota semanal del Excel pasa de 100.406,27 a 100.972,38 y la del ejemplo de 88 cuotas de 103.137,22 a 103.651,56. | (a) Días/360 en la cuota, la mora, el prorrateo y el prepago (supuesto). (b) Solo la cuota. (c) Tasa nominal / 360 × días. (d) Otra fórmula. |
| R14-SERVICIOS-CIERRE | En la dación o la retoma, ¿qué pasa con los servicios causados y nunca recaudados (y con qué asiento y PUC)? | (a) Solo se le paga al tercero lo recaudado (lo que hace el motor). (b) Con el fondo de garantías. (c) Gasto de la financiera. (d) Otra política. (e) Lo consulta con contabilidad. |
| R14-MARCA-SEMANAS | «2 o más semanas de mora» para la marca: ¿el mismo cociente de la cobranza o contar periodos atrasados? Ejemplo: no paga las semanas 1 a 4 (debe 777.590,49, 4,60 cuotas, marcado) y en la 5 paga 800.000: quedan 147.880,29 (0,88 cuotas); el contador sigue en 4 pero la marca se quita. | (a) El mismo cociente (lo que hace el motor). (b) Contar periodos atrasados. (c) Otra regla. |

## Ronda 13 · Respondida (2 nov 2026; las preguntas eran del 1 nov)

Lo que quedó ambiguo en las respuestas de Diego del 1 nov a la ronda 12 (`respuestas-diego-2026-11-01-ronda12.md`, D74 a D83, ADR 0007). Son 5 preguntas; el motor ya aplica el supuesto indicado en cada una (la de congelar no se implementa todavía: es de la fase 3).

| ID | Pregunta | Opciones |
|---|---|---|
| R13-COBRANZA-TRAS-MARCA | Con el crédito ya marcado «listo para recuperar», si abona y el saldo en mora baja de 2 cuotas, ¿se sigue cobrando la cobranza? Ejemplo: no paga las semanas 1 a 3 (marcado al cerrar la 2, la 3 cobra 40.000) y en la 4 paga 600.000. | (a) Solo mientras el saldo en mora siga en 2 cuotas o más; la marca se queda (supuesto: las semanas 5 y 6 no cobran). (b) Mientras esté marcado, hasta que se ponga al día. (c) Otra regla. |
| R13-PRIMERA-CUOTA-INTERES | ¿El capital que la primera cuota proporcional no cobra causa interés hasta la última cuota? Ejemplo semanal, 3 días de 7: quedan 16.299,13 sin cobrar. | (a) Sí, como el resto del saldo; la cuota 104 sube de 100.406,51 a 157.091,51 (supuesto). (b) No; la cuota 104 sería 116.705,64. (c) Otra regla. |
| R13-PRIMERA-CUOTA-LARGA | Si la moto se entrega más de un periodo antes del primer vencimiento (p. ej. 10 días para una cuota semanal), ¿cómo se cobra la primera cuota? | (a) Capital y servicios completos; solo el interés cuenta los días de más: 199.094 (supuesto). (b) Todo proporcional (10/7): unos 240.418. (c) No se permite. (d) Otra regla. |
| R13-SERVICIOS-CIERRE-ASIENTO | En la dación o la retoma, ¿con qué asiento se le paga al tercero lo causado y no recaudado (p. ej. 100.000 que la moto no cubre) y cuál es el PUC de la cuenta de terceros (hoy 2815, provisional)? Hoy lo no cubierto se extingue contra las CxC de cada servicio. | (a) Débito CxC fondo de garantías / crédito cuenta de terceros. (b) Débito gasto de la financiera / crédito cuenta de terceros. (c) Otro asiento. (d) Lo consulta con contabilidad. |
| R13-CONGELAR-CREDITO | Con una justificación que congela el crédito (no se perdonan cargos), ¿qué pasa en el periodo congelado? | (a) Se corre el calendario y el periodo no causa nada. (b) Se corre el calendario pero causa interés y servicios. (c) El calendario sigue; se causa todo, pero no se cobra cobranza ni se marca. (d) Otra regla. |

## Ronda 12 · Respondida (1 nov 2026)

Diego respondió las 11 preguntas de la ronda 12 y las 2 que seguían abiertas de la ronda 10 (`respuestas-diego-2026-11-01-ronda12.md`). Cobranza desde 2 cuotas con la totalidad de lo pendiente (D74); cuota vigente, iguales en las tres periodicidades y giro mensual (D75); servicios después del plazo mientras haya deuda (D76); marca por cociente (D77); el seguro riesgo total como los demás servicios, sin segmentar el IVA (D78, supera a D69); primera cuota completa proporcional, con el capital no cobrado en la última cuota (D79); valor exigible = cuota + la totalidad de lo pendiente (D80, presentación pendiente); servicios no recaudados en el cierre (D81, sin implementar); justificaciones que congelan (D82, fase 3) y valor de la moto reentregada como input (D83).

## Bloque 4 · Cambio de tasa y usura

- ¿El cambio aplica desde la primera cuota del mes o desde una fecha (con prorrateo)?
- ¿"Usura − 1 punto" es punto porcentual de EA? ¿Si la EA es igual a la usura también se baja?
- ¿Qué usura aplica: consumo, bajo monto o microcrédito? (**P5**: ¿87,32 % EA cabe?)
- Si la usura vuelve a subir, ¿se regresa a la tasa pactada?
- Si el cliente está en mora cuando cambia la tasa, ¿la nueva cuota se calcula sobre el saldo total o solo el vigente?

## Bloque 5 · Dación y retoma

- Aparte del signo del residuo, ¿qué diferencia hay entre dación y retoma? ¿Puede haber retoma con faltante o dación con excedente?
- ¿El excedente se devuelve en efectivo? ¿Se descuentan grúa, bodegaje, avalúo, trámites?
- ¿Inventario por avalúo o por valor de venta?
- ¿El interés de la semana del evento se cobra completo o por días? ¿Esa semana cuenta como cuota vencida?

## Bloque 6 · Contabilidad

- El caso 1 acredita "Ingresos por intereses" al recaudar; los casos 8 y 9 acreditan "CxC interés corriente" sin que nadie la cause. ¿Cuál es el modelo (causación semanal o recaudo directo)?
- Códigos PUC de cada cuenta (P9) y cómo se contabiliza la cuota inicial.
- La hoja Validaciones no trae la definición de "cuotas eliminadas" (caso 6) ni de "periodos adicionales" (caso 8): se tomaron como 86 − último periodo y último periodo − 86.

## Bloque 7 · Inconsistencias menores del Excel (para que las corrija)

- La hoja Casos dice que los servicios solo se simulan en el caso 1, pero los casos 3, 4, 8 y 9 sí los tienen.
- Estado final "Amortizado" (casos 1, 2, 7) vs "Cancelado" (resto).
- Inputs B3 se llama "Monto financiado" pero es el valor total de la operación.
- Caso 4: la columna CxC FCC es la constante 0 (en el caso 3 es fórmula).
- La retoma del caso 4 ocurre tras solo 3 semanas sin pago (mismo mes de incumplimiento y de retoma).
