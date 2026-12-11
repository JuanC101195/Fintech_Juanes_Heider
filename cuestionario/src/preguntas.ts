import type { Opcion, Pregunta, Respondida } from './tipos'

// Preguntas que salieron de reproducir el Excel "Casos Operaciones V2" celda por celda en el motor.
// Los códigos de opción y las claves de "ajustes" los lee el importador del motor: no cambiarlos
// sin actualizar herramientas/importar_respuestas.py.

export const BLOQUES = [
  'Pagos, mora y cobranza',
  'Servicios complementarios',
  'Abonos y prepago',
  'Cambio de tasa y usura',
  'Dación y retoma',
  'Contabilidad',
  'Roles y parámetros',
  'Ajustes al Excel',
] as const

/** Código estable de la opción común a todas las preguntas: la respuesta real va en el comentario. */
export const CODIGO_PENDIENTE = 'PENDIENTE'

const OPCION_PENDIENTE: Opcion = {
  codigo: CODIGO_PENDIENTE,
  texto: 'Respondo en el comentario / queda pendiente',
  detalle: 'No cambia nada en el motor. Escriba su respuesta en el comentario para que cuente como completa.',
  pideComentario: true,
}

const [PAGOS, SERVICIOS, ABONOS, TASA, RECUPERACION, CONTABILIDAD, ROLES, EXCEL] = BLOQUES

const BASE: Pregunta[] = [
  // ── Pagos, mora y cobranza ────────────────────────────────────────────────────
  {
    id: 'P1',
    bloque: PAGOS,
    titulo: 'Cuando un pago no alcanza, ¿se pagan primero los servicios o el capital?',
    contexto:
      'Define el orden en que se reparte cualquier pago. Si los servicios van antes, un pago incompleto deja el capital sin abonar y el cliente acumula capital vencido (y mora) más rápido.',
    excelHoy:
      'El texto de la hoja Casos dice "mora → interés corriente → capital" (no menciona servicios). Las fórmulas de los casos 8 y 9 pagan cobranza → mora → interés → servicios → capital.',
    previsualizacion: 'P1',
    opciones: [
      {
        codigo: 'servicios-antes',
        texto: 'Cobranza → mora → interés → servicios → capital',
        detalle: 'Como las fórmulas de los casos 8 y 9.',
        esExcel: true,
        escenario: 'servicios-antes',
        ajustes: { prelacion: 'SERVICIOS_ANTES_DE_CAPITAL' },
      },
      {
        codigo: 'capital-antes',
        texto: 'Cobranza → mora → interés → capital de la cuota → servicios',
        detalle: 'El capital de la cuota se paga antes que los servicios; lo que sobre va a servicios.',
        escenario: 'capital-antes',
        ajustes: { prelacion: 'CAPITAL_ANTES_DE_SERVICIOS' },
      },
      { codigo: 'otra', texto: 'Otro orden', pideTexto: true },
    ],
  },
  {
    id: 'P3',
    bloque: PAGOS,
    titulo: '¿Cómo se calcula el interés de mora?',
    contexto: 'Hoy hay dos fórmulas distintas en el Excel. El motor necesita una sola regla para todos los atrasos.',
    excelHoy:
      'Caso 8: capital vencido × tasa semanal. Caso 9: además suma capital de la cuota × ((1 + tasa diaria)^días de atraso − 1).',
    previsualizacion: 'P3',
    opciones: [
      {
        codigo: 'vencido-mas-dias',
        texto: 'Capital vencido × tasa semanal + días de atraso sobre el capital de la cuota',
        detalle: 'La fórmula del caso 9.',
        esExcel: true,
        escenario: 'vencido-mas-dias',
        ajustes: { formulaMora: 'VENCIDO_MAS_DIAS' },
      },
      {
        codigo: 'solo-vencido',
        texto: 'Solo capital vencido × tasa semanal',
        detalle: 'La fórmula del caso 8.',
        escenario: 'solo-vencido',
        ajustes: { formulaMora: 'SOLO_VENCIDO' },
      },
      { codigo: 'otra', texto: 'Otra fórmula (por ejemplo, tasa de mora distinta a la corriente)', pideTexto: true },
    ],
  },
  {
    id: 'PDOBLE',
    bloque: PAGOS,
    titulo: '¿El capital vencido paga interés corriente además de mora?',
    contexto:
      'En el Excel el interés corriente se calcula sobre el saldo total, incluido el capital vencido, que además paga mora. En el caso 8 el interés corriente de más es exactamente igual a la mora cobrada (99.772,35). Conviene revisarlo frente a la usura.',
    excelHoy: 'Interés corriente = saldo total (vigente + vencido) × tasa semanal; mora = capital vencido × tasa semanal.',
    previsualizacion: 'PDOBLE',
    opciones: [
      {
        codigo: 'saldo-total',
        texto: 'Sí: interés corriente sobre todo el saldo, y mora sobre lo vencido',
        esExcel: true,
        escenario: 'saldo-total',
        ajustes: { baseInteres: 'SALDO_TOTAL' },
      },
      {
        codigo: 'saldo-vigente',
        texto: 'No: interés corriente solo sobre el capital vigente; lo vencido paga solo mora',
        escenario: 'saldo-vigente',
        ajustes: { baseInteres: 'SALDO_VIGENTE' },
      },
    ],
  },
  {
    id: 'PPER',
    bloque: PAGOS,
    titulo: '¿Con qué periodicidades se ofrecen los créditos y cómo se calculan?',
    contexto:
      'Usted dijo que los créditos pueden ser semanales, quincenales o mensuales según la negociación. Esta pregunta cubre: qué periodicidades se ofrecen, cómo se convierte la tasa E.A. a la tasa del periodo y si los servicios mensuales (fondo de garantías, asistencia, seguro) se prorratean al periodo. Escriba esas respuestas en el detalle o en el comentario. Las demás decisiones (vencimientos, plazo, redondeo, mora, prepago…) están en las preguntas PPER-1 a PPER-10. No hace falta un Excel nuevo: el motor generará un plan quincenal y uno mensual de ejemplo para que usted los revise.',
    excelHoy: 'Solo cuotas semanales; el Excel no modela cuotas quincenales ni mensuales.',
    opciones: [
      { codigo: 'solo-semanal', texto: 'Solo semanal, como el Excel', esExcel: true },
      { codigo: 'semanal-quincenal-mensual', texto: 'Semanal, quincenal y mensual según la negociación', detalle: 'Indique en el detalle las periodicidades, la conversión de la tasa y el prorrateo de servicios.', pideTexto: true },
      { codigo: 'otra', texto: 'Otra combinación de periodicidades', pideTexto: true },
    ],
  },
  {
    id: 'PPER-1',
    bloque: PAGOS,
    titulo: '¿En qué día vencen las cuotas quincenales y las mensuales?',
    contexto: 'Define el calendario de vencimientos y desde cuándo corre el atraso.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'quincenal-15-y-ultimo', texto: 'Quincenal: el 15 y el último día del mes; mensual: el mismo día del desembolso' },
      { codigo: 'cada-15-dias', texto: 'Quincenal: cada 15 días desde el desembolso; mensual: el mismo día de cada mes' },
      { codigo: 'cada-2-martes', texto: 'Quincenal: cada 2 martes (o el día fijo de la semana); mensual: un día fijo del mes' },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'PPER-2',
    bloque: PAGOS,
    titulo: '¿El plazo se pacta en meses o en número de cuotas?',
    contexto: 'Con cuotas semanales el plazo es un número de cuotas (104). Con quincenal o mensual hay que saber cuál es el dato que se digita.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'meses', texto: 'En meses; el número de cuotas se calcula' },
      { codigo: 'cuotas', texto: 'En número de cuotas' },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'PPER-3',
    bloque: PAGOS,
    titulo: '¿Cómo se redondea el número de cuotas cuando el plazo se pacta en meses?',
    contexto: 'Hoy el Excel calcula ROUNDDOWN(meses × periodos/12): siempre hacia abajo.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'hacia-abajo', texto: 'Hacia abajo, como el Excel: ROUNDDOWN(meses × periodos/12)' },
      { codigo: 'hacia-arriba', texto: 'Hacia arriba' },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'PPER-4',
    bloque: PAGOS,
    titulo: '¿La periodicidad quincenal entra al catálogo de Inputs? ¿La diaria sigue siendo una opción real?',
    contexto: 'El catálogo de Inputs define qué periodicidades se pueden escoger en B13.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'quincenal-si-diaria-si', texto: 'Quincenal entra y la diaria se mantiene' },
      { codigo: 'quincenal-si-diaria-no', texto: 'Quincenal entra y la diaria se retira' },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'PPER-5',
    bloque: PAGOS,
    titulo: 'En mensual, ¿la mora de un periodo se cuenta por el periodo nominal o por los días reales del mes (28 a 31)? ¿Desde qué día corre el atraso?',
    contexto: 'Cambia el valor de la mora de cada cuota mensual vencida.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'periodo-nominal', texto: 'Por el periodo nominal (30 días)' },
      { codigo: 'dias-reales', texto: 'Por los días reales del mes (28 a 31)' },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'PPER-6',
    bloque: PAGOS,
    titulo: '¿Cómo se expresa el plazo límite de recuperación: en periodos, en meses o en semanas?',
    contexto: 'Hoy el plazo límite se da en semanas (por ejemplo, 120). Con otras periodicidades debe tener una sola unidad.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'periodos', texto: 'En periodos de la periodicidad del crédito' },
      { codigo: 'meses', texto: 'En meses' },
      { codigo: 'semanas', texto: 'En semanas, para todas las periodicidades' },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'PPER-7',
    bloque: PAGOS,
    titulo: 'En un prepago a mitad de periodo, ¿se cobran los días transcurridos?',
    contexto: 'Define si el interés corre hasta la fecha del prepago o hasta el cierre del periodo.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'si-dias-transcurridos', texto: 'Sí, se cobra el interés de los días transcurridos' },
      { codigo: 'no', texto: 'No, solo se liquida la cuota del periodo' },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'PPER-8',
    bloque: PAGOS,
    titulo: 'En mensual, ¿cuándo cuenta una cuota como vencida y cómo se cobra la cobranza?',
    contexto: 'Hoy la cobranza es de 3.000 por cada día de atraso en cuotas semanales.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'dia-siguiente-3000', texto: 'Vencida desde el día siguiente al vencimiento; cobranza de 3.000 por día' },
      { codigo: 'otra', texto: 'Otra regla (vencimiento y cobranza)', pideTexto: true },
    ],
  },
  {
    id: 'PPER-9',
    bloque: PAGOS,
    titulo: 'Los "4 periodos de espera" del caso 11, ¿se cuentan en periodos o en días?',
    contexto: 'Con cuotas semanales 4 periodos son 28 días; con mensuales serían 4 meses.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'periodos', texto: 'En periodos de la periodicidad del crédito' },
      { codigo: 'dias', texto: 'En días (28), sea cual sea la periodicidad' },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'PPER-10',
    bloque: PAGOS,
    titulo: '¿La periodicidad puede cambiar durante la vida del crédito?',
    contexto: 'Si puede cambiar, hay que recalcular el plan restante con la nueva periodicidad.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'no', texto: 'No, queda fija desde el desembolso' },
      { codigo: 'si', texto: 'Sí, por acuerdo con el cliente', pideTexto: true },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'PTOPE',
    bloque: PAGOS,
    titulo: '¿Los gastos de cobranza tienen tope por pago?',
    contexto:
      'Con 14 días de atraso en cada cuota, el Excel cobra 42.000 por pago (24 % de la cuota). El crédito del caso 9 nunca termina: el cliente paga 18,7 millones sobre 5,9 y a la semana 120 aún debe. Un tope cambia eso.',
    excelHoy: '3.000 por cada día de atraso, sin tope (14 días = 42.000 en cada pago).',
    previsualizacion: 'PTOPE',
    opciones: [
      { codigo: 'sin-tope', texto: 'Sin tope: 3.000 por día de atraso', esExcel: true, escenario: 'sin-tope' },
      { codigo: 'con-tope', texto: 'Con tope por pago', pideValor: true },
      { codigo: 'otra', texto: 'Otra regla (por ejemplo, una sola vez por cuota vencida)', pideTexto: true },
    ],
    valor: {
      etiqueta: 'Tope de cobranza por pago',
      unidad: 'COP',
      ajuste: 'topeCobranzaPorPago',
      sugeridos: [
        { valor: 20000, escenario: 'tope-20000' },
        { valor: 10000, escenario: 'tope-10000' },
        { valor: 0, escenario: 'tope-0' },
      ],
    },
  },
  {
    id: 'P7',
    bloque: PAGOS,
    titulo: 'Antes de una dación o retoma, ¿se causan mora y servicios mientras el cliente no paga?',
    contexto:
      'En los casos 3 y 4 el cliente deja de pagar y el Excel solo acumula interés corriente. En los casos 8 y 9, ante el mismo atraso, sí hay capital vencido, mora y servicios por cobrar. Cambia la deuda que se extingue y el faltante que cubre el FCC.',
    excelHoy: 'Casos 3 y 4: sin mora, sin capital vencido, sin servicios. Casos 8 y 9: con todo.',
    previsualizacion: 'P7',
    opciones: [
      { codigo: 'sin-mora', texto: 'No: solo interés corriente, como los casos 3 y 4', esExcel: true, escenario: 'sin-mora', ajustes: { moraAntesDeRecuperacion: 'false' } },
      { codigo: 'con-mora', texto: 'Sí: igual que cualquier atraso (casos 8 y 9)', escenario: 'con-mora', ajustes: { moraAntesDeRecuperacion: 'true' } },
    ],
  },
  {
    id: 'P2',
    bloque: PAGOS,
    titulo: '¿Cómo se redondean los valores?',
    contexto: 'El Excel trabaja con decimales sin redondear (por ejemplo, cuota de 111.014,82187…). Lo que se cobra y se contabiliza debe tener una regla clara.',
    excelHoy: 'No redondea. Las pruebas aceptan 1 peso de diferencia.',
    opciones: [
      { codigo: 'peso-por-concepto', texto: 'Cada concepto (interés, capital, servicios) al peso; la última cuota absorbe la diferencia', ajustes: { redondeo: 'PESO_POR_CONCEPTO' } },
      { codigo: 'cuota-al-peso', texto: 'Solo la cuota total al peso; el desglose interno con centavos', ajustes: { redondeo: 'CUOTA_AL_PESO' } },
      { codigo: 'cuota-a-la-centena', texto: 'Cuota total a la centena superior (más fácil de pagar en efectivo)', ajustes: { redondeo: 'CUOTA_A_LA_CENTENA' } },
      { codigo: 'sin-redondeo', texto: 'Sin redondeo, como el Excel', esExcel: true, ajustes: { redondeo: 'NINGUNO' } },
    ],
  },
  {
    id: 'PCOB',
    bloque: PAGOS,
    titulo: 'Antes de una dación o retoma, ¿cómo se cuentan los días de cobranza si el cliente no paga?',
    contexto:
      'Usted respondió que en dación y retoma sí se cobran mora y cobranza. La mora ya se causa cada semana sin pago, pero la cobranza se calcula por los días de atraso de un pago recibido, y en esas semanas no llega ningún pago.',
    excelHoy: 'Casos 3 y 4: sin cobranza. Caso 9: 3.000 por día de atraso de cada pago.',
    opciones: [
      { codigo: 'siete-por-semana', texto: '7 días por cada semana sin pago (21.000 por semana)' },
      { codigo: 'desde-primer-atraso', texto: 'Los días desde la primera cuota vencida hasta el evento, una sola vez' },
      { codigo: 'no-cobranza', texto: 'Solo mora; la cobranza no aplica sin pago' },
      { codigo: 'otra', texto: 'Otra forma', pideTexto: true },
    ],
  },
  {
    id: 'PDIAS',
    bloque: PAGOS,
    titulo: 'Con cuotas semanales, un atraso de 14 días deja dos cuotas más vencidas. ¿Cómo se cobra?',
    contexto: 'En el caso 9, cuando el cliente paga con 14 días de atraso ya vencieron las dos cuotas siguientes, pero el Excel trata cada semana por separado.',
    excelHoy: 'Cada semana es independiente: un pago por semana, cada uno con su cobranza.',
    opciones: [
      { codigo: 'por-semana', texto: 'Cada semana por separado, como el Excel', esExcel: true },
      { codigo: 'consolidado', texto: 'Consolidar lo vencido: un pago cubre las cuotas atrasadas en orden y la cobranza se cobra una vez' },
      { codigo: 'otra', texto: 'Otra forma', pideTexto: true },
    ],
  },

  // ── Servicios complementarios ─────────────────────────────────────────────────
  {
    id: 'S1',
    bloque: SERVICIOS,
    titulo: '¿FCC y seguro de vida se calculan sobre el monto inicial o sobre el saldo?',
    contexto: 'Si el cliente abona y acorta el plazo, con base en el monto inicial se dejan de cobrar semanas completas; con base en el saldo, cada semana se cobra menos.',
    excelHoy: 'Sobre el monto financiado inicial, fijo en todas las cuotas.',
    previsualizacion: 'S1',
    opciones: [
      { codigo: 'monto-inicial', texto: 'Sobre el monto financiado inicial (fijo)', esExcel: true, escenario: 'monto-inicial', ajustes: { baseServicios: 'MONTO_INICIAL' } },
      { codigo: 'saldo', texto: 'Sobre el saldo de capital de cada semana (decreciente)', escenario: 'saldo', ajustes: { baseServicios: 'SALDO' } },
    ],
  },
  {
    id: 'S2',
    bloque: SERVICIOS,
    titulo: 'Con la cuota inicial del 10 %, ¿sobre qué valor se calculan FCC y seguro?',
    contexto: 'La cuota inicial es el 10 % del valor total de la operación. Si los servicios se calculan sobre lo financiado (90 %), el FCC baja unos 418.000 en el crédito del ejemplo.',
    excelHoy: 'El Excel no tiene cuota inicial.',
    previsualizacion: 'INICIAL',
    opciones: [
      { codigo: 'financiado', texto: 'Sobre el monto financiado (90 % del valor total)', escenario: 'inicial-10', ajustes: { baseServiciosConInicial: 'FINANCIADO' } },
      { codigo: 'valor-total', texto: 'Sobre el valor total de la operación (incluida la inicial)', ajustes: { baseServiciosConInicial: 'VALOR_TOTAL' } },
    ],
  },
  {
    id: 'S3',
    bloque: SERVICIOS,
    titulo: 'Los servicios son mensuales pero se cobran por semana. ¿Cómo se reparten?',
    contexto: 'Valor mensual ÷ 4,333 semanas: los meses con 5 cuotas cobran y giran 25 % más que los de 4.',
    excelHoy: 'Valor mensual ÷ 4,333 en cada cuota semanal.',
    opciones: [
      { codigo: 'mensual-entre-semanas', texto: 'Valor mensual ÷ 4,333 en cada cuota, como el Excel', esExcel: true },
      { codigo: 'primera-semana-del-mes', texto: 'Se cobra completo en la primera cuota de cada mes' },
      { codigo: 'por-dias', texto: 'Prorrateo exacto por días de cada semana' },
    ],
  },
  {
    id: 'S4',
    bloque: SERVICIOS,
    titulo: 'Si el crédito sigue con saldo después de la última cuota pactada, ¿se siguen cobrando servicios?',
    contexto: 'En el caso 8 el crédito sigue con saldo después de la cuota 104, la última pactada, y desde ahí no se causan servicios: por ejemplo, el seguro de vida no tendría prima esas semanas.',
    excelHoy: 'Los servicios se cobran solo hasta la última cuota pactada (104).',
    previsualizacion: 'S4',
    opciones: [
      { codigo: 'no', texto: 'No, solo hasta la última cuota pactada', esExcel: true, escenario: 'no', ajustes: { serviciosDespuesDelPlazo: 'false' } },
      { codigo: 'si', texto: 'Sí, mientras haya saldo', escenario: 'si', ajustes: { serviciosDespuesDelPlazo: 'true' } },
    ],
  },
  {
    id: 'S5',
    bloque: SERVICIOS,
    titulo: '¿A los terceros (FCC, asistencia, aseguradora) se les gira lo causado o lo recaudado?',
    contexto: 'Si se gira lo causado, la financiera adelanta lo que el cliente no paga.',
    excelHoy: 'Se gira lo causado cada mes, aunque el cliente no haya pagado los servicios.',
    opciones: [
      { codigo: 'causado', texto: 'Lo causado, como el Excel', esExcel: true },
      { codigo: 'recaudado', texto: 'Solo lo efectivamente recaudado' },
      { codigo: 'depende', texto: 'Depende del tercero', pideTexto: true },
    ],
  },
  {
    id: 'S6',
    bloque: SERVICIOS,
    titulo: 'Contablemente, ¿los servicios son un pasivo con terceros o un ingreso propio?',
    contexto: 'El caso 1 los registra como "CxP servicios a terceros" y los casos 8 y 9 como "Servicios complementarios".',
    excelHoy: 'Dos nombres distintos según el caso.',
    opciones: [
      { codigo: 'pasivo', texto: 'Pasivo con terceros (se recauda por cuenta de ellos)' },
      { codigo: 'ingreso', texto: 'Ingreso propio' },
      { codigo: 'mixto', texto: 'Mixto (por ejemplo, el FCC es propio y la aseguradora es tercero)', pideTexto: true },
    ],
  },

  // ── Abonos y prepago ──────────────────────────────────────────────────────────
  {
    id: 'A1',
    bloque: ABONOS,
    titulo: '¿Quién elige si un abono extra reduce el plazo o la cuota?',
    contexto: 'El CRM registra abonos todos los días; si el cliente no dice nada, el motor necesita una opción por defecto.',
    excelHoy: 'Dos casos separados (6 y 7); no dice cuál es el defecto.',
    opciones: [
      { codigo: 'cliente-defecto-plazo', texto: 'El cliente elige; si no dice nada, menor plazo', ajustes: { abonoPorDefecto: 'MENOR_PLAZO' } },
      { codigo: 'cliente-defecto-cuota', texto: 'El cliente elige; si no dice nada, menor cuota', ajustes: { abonoPorDefecto: 'MENOR_CUOTA' } },
      { codigo: 'siempre-plazo', texto: 'Siempre menor plazo', ajustes: { abonoPorDefecto: 'MENOR_PLAZO' } },
      { codigo: 'siempre-cuota', texto: 'Siempre menor cuota', ajustes: { abonoPorDefecto: 'MENOR_CUOTA' } },
    ],
  },
  {
    id: 'A2',
    bloque: ABONOS,
    titulo: 'Si un abono es mayor que el saldo, ¿qué pasa con el excedente?',
    contexto: 'Hoy el excedente desaparece: el Excel aplica solo hasta el saldo y no registra el resto.',
    excelHoy: 'Se descarta sin registro.',
    opciones: [
      { codigo: 'devolver', texto: 'Se devuelve al cliente', ajustes: { excedenteAbono: 'DEVOLVER' } },
      { codigo: 'saldo-a-favor', texto: 'Queda como saldo a favor', ajustes: { excedenteAbono: 'SALDO_A_FAVOR' } },
      { codigo: 'rechazar', texto: 'Se rechaza el abono por el excedente', ajustes: { excedenteAbono: 'RECHAZAR' } },
    ],
  },
  {
    id: 'A3',
    bloque: ABONOS,
    titulo: '¿Hay un monto mínimo para un abono extra?',
    contexto:
      'Evita recalcular el plan por abonos de muy bajo valor. Su comentario del 20 de octubre cubre en qué orden se aplica el abono (prelación), pero no dice cuál es el monto mínimo: ¿lo hay o no, y de cuánto?',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'sin-minimo', texto: 'Sin mínimo', ajustes: { abonoMinimo: '0' } },
      { codigo: 'con-minimo', texto: 'Con mínimo', pideValor: true },
    ],
    valor: { etiqueta: 'Abono extra mínimo', unidad: 'COP', ajuste: 'abonoMinimo', sugeridos: [{ valor: 50000 }, { valor: 100000 }, { valor: 174049 }] },
  },
  {
    id: 'A4',
    bloque: ABONOS,
    titulo: 'Si el cliente tiene capital vencido y hace un abono extra, ¿cómo se aplica?',
    contexto: 'El Excel solo modela abonos de clientes al día.',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'primero-vencidos', texto: 'Primero se pagan los vencidos por prelación y el resto va a capital' },
      { codigo: 'rechazar', texto: 'No se acepta abono extra hasta que esté al día' },
      { codigo: 'todo-capital', texto: 'Todo el abono va a capital vigente' },
    ],
  },
  {
    id: 'A5',
    bloque: ABONOS,
    titulo: 'Al recalcular la cuota después de un abono, ¿con qué tasa?',
    contexto: 'Si antes hubo un cambio de tasa (caso 2), usar la tasa original no deja el saldo en cero en la última cuota.',
    excelHoy: 'La tasa original de la hoja Inputs.',
    opciones: [
      { codigo: 'vigente', texto: 'La tasa vigente en ese momento' },
      { codigo: 'original', texto: 'La tasa original pactada', esExcel: true },
    ],
  },
  {
    id: 'A6',
    bloque: ABONOS,
    titulo: 'En un prepago total, ¿se cobra interés por los días desde la última cuota?',
    contexto: 'En el Excel el prepago ocurre el mismo día de la cuota. En la vida real llega cualquier día. La Ley 1555 de 2012 prohíbe penalizar el prepago.',
    excelHoy: 'Prepago el día de la cuota: solo saldo de capital.',
    opciones: [
      { codigo: 'por-dias', texto: 'Sí, interés corriente por los días transcurridos' },
      { codigo: 'no', texto: 'No, solo el saldo de capital' },
    ],
  },

  // ── Cambio de tasa y usura ────────────────────────────────────────────────────
  {
    id: 'T1',
    bloque: TASA,
    titulo: '¿Desde cuándo aplica un cambio de tasa?',
    contexto: 'El Excel ubica el cambio por mes (mes 11 → cuota 44).',
    excelHoy: 'Desde la primera cuota del mes del cambio.',
    opciones: [
      { codigo: 'primera-cuota-del-mes', texto: 'Desde la primera cuota del mes', esExcel: true },
      { codigo: 'siguiente-cuota', texto: 'Desde la cuota siguiente a la fecha del cambio' },
      { codigo: 'fecha-prorrateo', texto: 'Desde la fecha exacta, prorrateando el interés de esa semana' },
    ],
  },
  {
    id: 'T2',
    bloque: TASA,
    titulo: 'Si la tasa supera la usura, ¿cuánto por debajo se ajusta?',
    contexto: 'Lo acordado fue "usura menos 1 punto". Hay que confirmar si es un punto porcentual de la tasa efectiva anual.',
    excelHoy: 'No está en el Excel (acuerdo de la reunión de requisitos).',
    opciones: [
      { codigo: 'puntos-ea', texto: 'Puntos porcentuales de la tasa efectiva anual', pideValor: true },
      { codigo: 'otra', texto: 'Otra forma', pideTexto: true },
    ],
    valor: { etiqueta: 'Margen bajo la usura', unidad: 'pp', ajuste: 'margenUsura', sugeridos: [{ valor: 1 }, { valor: 0.5 }, { valor: 2 }] },
  },
  {
    id: 'T3',
    bloque: TASA,
    titulo: '¿En qué modalidad se registra el crédito y cuál es su tasa de usura vigente?',
    contexto: 'La tasa del Excel es 87,32 % efectivo anual. Hay que confirmar que cabe en la usura de la modalidad.',
    excelHoy: 'No lo dice.',
    opciones: [
      { codigo: 'consumo', texto: 'Consumo y ordinario', pideValor: true },
      { codigo: 'bajo-monto', texto: 'Consumo de bajo monto', pideValor: true },
      { codigo: 'microcredito', texto: 'Microcrédito', pideValor: true },
      { codigo: 'otra', texto: 'Otra', pideTexto: true },
    ],
    valor: { etiqueta: 'Tasa de usura vigente', unidad: '%', ajuste: 'usuraEA' },
  },
  {
    id: 'T4',
    bloque: TASA,
    titulo: 'Si la usura vuelve a subir, ¿el crédito regresa a la tasa pactada?',
    contexto: 'Después de un ajuste por usura, la tasa quedó por debajo de la pactada.',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'regresa', texto: 'Sí, hasta la tasa pactada' },
      { codigo: 'se-queda', texto: 'No, se queda en la tasa ajustada' },
    ],
  },
  {
    id: 'T5',
    bloque: TASA,
    titulo: 'Si el cliente está en mora cuando cambia la tasa, ¿sobre qué saldo se recalcula la cuota?',
    contexto:
      'El Excel solo modela el cambio de tasa con el cliente al día. Usted indicó que hay que investigar las cláusulas aceleratorias: cuando se sepa qué dicen, ¿la cuota se recalcula sobre todo el saldo o solo sobre el capital vigente?',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'saldo-total', texto: 'Sobre el saldo total (vigente + vencido)' },
      { codigo: 'saldo-vigente', texto: 'Solo sobre el capital vigente; lo vencido se cobra aparte' },
    ],
  },

  // ── Dación y retoma ───────────────────────────────────────────────────────────
  {
    id: 'R1',
    bloque: RECUPERACION,
    titulo: '¿Qué diferencia hay entre dación en pago y retoma?',
    contexto: 'En el Excel las dos hojas tienen las mismas fórmulas; solo cambia si la moto vale más o menos que la deuda.',
    excelHoy: 'Dación = faltante a cargo del FCC; retoma = excedente a favor del cliente.',
    opciones: [
      { codigo: 'solo-residuo', texto: 'Solo el signo del residuo, como el Excel', esExcel: true },
      { codigo: 'tramite', texto: 'Son trámites distintos (la dación la ofrece el cliente; la retoma es forzosa)', pideTexto: true },
      { codigo: 'otra', texto: 'Otra diferencia', pideTexto: true },
    ],
  },
  {
    id: 'R2',
    bloque: RECUPERACION,
    titulo: '¿Se descuentan costos de la recuperación (grúa, bodegaje, avalúo, trámites)?',
    contexto:
      'Hoy el valor de la moto se aplica completo a la deuda. Usted dijo que estos costos van dentro de la política de gastos de cobranza, que sigue pendiente: mientras tanto, ¿se descuentan o no del valor de la moto, y de cuánto?',
    excelHoy: 'No se descuenta nada.',
    opciones: [
      { codigo: 'no', texto: 'No', esExcel: true },
      { codigo: 'si', texto: 'Sí, un valor estimado por recuperación', pideValor: true },
    ],
    valor: { etiqueta: 'Costo estimado de una recuperación', unidad: 'COP', ajuste: 'costoRecuperacion' },
  },
  {
    id: 'R3',
    bloque: RECUPERACION,
    titulo: '¿La moto entra al inventario por el avalúo o por el valor de venta?',
    contexto: 'Si se vende por menos que el avalúo, cambia el faltante o el excedente.',
    excelHoy: 'Por el valor de la dación o el avalúo.',
    opciones: [
      { codigo: 'avaluo', texto: 'Por el avalúo; la diferencia en la venta se ajusta después', esExcel: true },
      { codigo: 'venta', texto: 'Por el valor de venta (el cierre espera la venta)' },
    ],
  },
  {
    id: 'R4',
    bloque: RECUPERACION,
    titulo: 'El interés de la semana del evento, ¿se cobra completo o por días?',
    contexto: 'El Excel suma el interés completo de la semana del siniestro a la deuda y cuenta esa semana como cuota vencida.',
    excelHoy: 'Completo.',
    opciones: [
      { codigo: 'completo', texto: 'Completo, como el Excel', esExcel: true },
      { codigo: 'por-dias', texto: 'Por los días hasta la fecha de entrega de la moto' },
    ],
  },

  // ── Contabilidad ──────────────────────────────────────────────────────────────
  {
    id: 'C1',
    bloque: CONTABILIDAD,
    titulo: '¿El interés corriente se causa cada semana o se registra cuando se recauda?',
    contexto: 'El caso 1 acredita "Ingresos por intereses" al recaudar; los casos 8 y 9 acreditan "CxC interés corriente", que nadie causó antes. Son dos modelos contables distintos.',
    excelHoy: 'Mezcla los dos modelos.',
    opciones: [
      { codigo: 'causacion-semanal', texto: 'Causación: cada semana se causa el interés (CxC contra ingreso) y el pago cancela la CxC' },
      { codigo: 'recaudo', texto: 'Recaudo: el interés se registra como ingreso cuando se paga' },
      { codigo: 'mixto', texto: 'Recaudo si se paga a tiempo; causación si queda pendiente' },
    ],
  },
  {
    id: 'C2',
    bloque: CONTABILIDAD,
    titulo: '¿Cuáles son los códigos del plan de cuentas (PUC) de cada cuenta?',
    contexto: 'Caja, cartera vigente y vencida, ingresos por intereses, mora y cobranza, CxC, CxP servicios a terceros, inventario de motos, CxC FCC y CxP deudor.',
    excelHoy: 'El Excel usa nombres, sin códigos.',
    opciones: [
      { codigo: 'adjunto', texto: 'Los envío por correo en un archivo aparte' },
      { codigo: 'texto', texto: 'Los escribo aquí', pideTexto: true },
    ],
  },
  {
    id: 'C3',
    bloque: CONTABILIDAD,
    titulo: '¿Quién recauda el pago inicial y cómo se registra?',
    contexto: 'Usted respondió que el pago inicial es opcional y lo digita el asesor. Falta definir quién lo recibe y cómo se contabiliza.',
    excelHoy: 'El Excel no tiene cuota inicial.',
    opciones: [
      { codigo: 'concesionario', texto: 'La recauda el concesionario y se descuenta del desembolso' },
      { codigo: 'financiera', texto: 'La recauda la financiera antes del desembolso' },
      { codigo: 'otra', texto: 'Otra forma', pideTexto: true },
    ],
  },
  {
    id: 'C5',
    bloque: CONTABILIDAD,
    titulo: 'El pago inicial se resta del total de la operación (moto + alistamiento): ¿el GPS y los gastos comerciales hacen parte del alistamiento?',
    contexto:
      'Usted dijo que "el total de la operación es moto + alistamiento". En su ejemplo la inicial se resta de 6.500.000 + 700.000. El valor total del Excel incluye además GPS y plataforma (80.000) y gastos comerciales (60.000). ¿Esos dos conceptos hacen parte del alistamiento, o quedan fuera del total sobre el que se resta el pago inicial? Hoy el motor la resta del valor total con todo incluido.',
    excelHoy: 'El Excel no tiene pago inicial.',
    opciones: [
      { codigo: 'valor-total', texto: 'GPS y gastos comerciales hacen parte del alistamiento: se resta del valor total (moto + alistamiento + GPS + gastos comerciales)' },
      { codigo: 'moto-alistamiento', texto: 'GPS y gastos comerciales quedan fuera: la inicial se resta solo de moto + alistamiento y ellos se financian siempre' },
      { codigo: 'otra', texto: 'Otra forma', pideTexto: true },
    ],
  },
  {
    id: 'C4',
    bloque: CONTABILIDAD,
    titulo: '¿Son correctas estas definiciones de la hoja Validaciones?',
    contexto: 'La hoja no trae fórmula para dos validaciones. Se tomaron así: "cuotas eliminadas" = 104 − última cuota pagada (caso 6) y "periodos adicionales" = última semana − 104 (caso 8).',
    excelHoy: 'Sin fórmula.',
    opciones: [
      { codigo: 'si', texto: 'Sí, son correctas' },
      { codigo: 'no', texto: 'No', pideTexto: true },
    ],
  },

  // ── Ajustes al Excel ──────────────────────────────────────────────────────────
  {
    id: 'X1',
    bloque: EXCEL,
    titulo: '¿Se corregirán estas inconsistencias en una nueva versión del Excel?',
    contexto:
      '1) La hoja Casos dice que los servicios solo se simulan en el caso 1, pero los casos 3, 4, 8 y 9 los tienen. 2) El estado final es "Amortizado" en los casos 1, 2 y 7 y "Cancelado" en el resto. 3) Inputs B3 se llama "Monto financiado" pero es el valor total. 4) En el caso 4 la CxC FCC es la constante 0 (en el caso 3 es fórmula). 5) En el caso 4 la retoma ocurre tras solo 3 semanas sin pago.',
    excelHoy: 'Como se describe.',
    opciones: [
      { codigo: 'si', texto: 'Sí, enviaré una versión corregida' },
      { codigo: 'algunas', texto: 'Algunas', pideTexto: true },
      { codigo: 'no', texto: 'No, se quedan como están' },
    ],
  },
  {
    id: 'X4',
    bloque: EXCEL,
    titulo: 'En el caso 8 el plazo límite sigue en 100 semanas, pero ahora el crédito tiene 104 cuotas. ¿Cuál debe ser el límite?',
    contexto:
      'Con el límite en 100 semanas (Inputs C65) la tabla se corta antes de la última cuota pactada: el crédito queda en mora con saldo y nunca hay periodos adicionales. En el caso 9 el límite es de 120 semanas.',
    excelHoy: 'Caso 8: límite de 100 semanas con 104 cuotas; el crédito termina en mora en la semana 100.',
    opciones: [
      { codigo: 'ampliar', texto: 'Ampliarlo por encima de las 104 cuotas (por ejemplo, 120 semanas como el caso 9)' },
      { codigo: 'dejar-100', texto: 'Dejarlo en 100: al llegar al límite el crédito pasa a dación o retoma' },
      { codigo: 'otra', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'X3',
    bloque: EXCEL,
    titulo: 'En su respuesta sobre el plazo límite habla de los casos 4 o 5 como dación o retoma. ¿Se refiere a los casos 3 y 4?',
    contexto: 'En el Excel la dación en pago es el caso 3, la retoma el caso 4 y el prepago total el caso 5.',
    excelHoy: 'Caso 3 = dación, caso 4 = retoma, caso 5 = prepago total.',
    opciones: [
      { codigo: 'casos-3-y-4', texto: 'Sí, dación (caso 3) o retoma (caso 4)' },
      { codigo: 'otra', texto: 'Me refería a otra cosa', pideTexto: true },
    ],
  },
]

// ── Ronda 3 (20 de octubre de 2026): reglas que el motor necesita y siguen sin decidir ─────────
// Salen del inventario de docs/completitud-reglas.md. Son preguntas abiertas sin previsualización ni
// ajustes: lo que Diego conteste se anota y después se decide el cambio en el motor. Ids nuevos
// (COB, CAL, SRV, ABN, USU, REC, CON, ROL) para no chocar con los anteriores.
const RONDA_3: Pregunta[] = [
  // ── Pagos, mora y cobranza ────────────────────────────────────────────────────
  {
    id: 'COB-1',
    bloque: PAGOS,
    titulo: 'Política de gastos de cobranza (1 de 6): ¿cuándo se activa el cobro?',
    contexto:
      'Usted dijo que los gastos de cobranza van en una política que enviará. Para que el motor los pueda causar necesita saber desde qué momento corre el cobro. Si prefiere enviar la política completa, elija «Respondo en el comentario» y adjúntela por correo.',
    excelHoy: 'Se cobran desde el primer día de atraso de un pago recibido tarde (caso 9). En semanas sin pago no se causan.',
    opciones: [
      { codigo: 'primer-dia', texto: 'Desde el primer día de atraso', esExcel: true },
      { codigo: 'dias-gracia', texto: 'Después de unos días de gracia', detalle: 'Indique cuántos días.', pideTexto: true },
      { codigo: 'cartera-vencida', texto: 'Solo cuando la cuota pasa a cartera vencida (cuota no pagada en su periodo)' },
      { codigo: 'con-gestion', texto: 'Solo cuando hay una gestión de cobro registrada (llamada, carta, visita)' },
    ],
  },
  {
    id: 'COB-2',
    bloque: PAGOS,
    titulo: 'Política de gastos de cobranza (2 de 6): ¿se cobran por día o por evento?',
    contexto:
      'Define la fórmula. Por día crece con el atraso; por evento (por gestión realizada) no depende de cuánto tarde el cliente. En el caso 9, con 14 días de atraso en cada cuota, el Excel cobra 42.000 por pago.',
    excelHoy: '3.000 por cada día de atraso (días × 3.000), por pago.',
    opciones: [
      { codigo: 'por-dia', texto: 'Un valor fijo por cada día de atraso', detalle: 'Indique el valor (el 3.000 es un ejemplo).', pideTexto: true, esExcel: true },
      { codigo: 'por-evento', texto: 'Un valor fijo por cada gestión de cobro realizada', detalle: 'Indique el valor por gestión.', pideTexto: true },
      { codigo: 'porcentaje', texto: 'Un porcentaje de la cuota vencida o del saldo vencido', detalle: 'Indique el porcentaje y la base.', pideTexto: true },
      { codigo: 'por-tramos', texto: 'Una tabla por tramos de mora (1-30, 31-60, más de 60 días)', detalle: 'Indique el valor de cada tramo.', pideTexto: true },
    ],
  },
  {
    id: 'COB-3',
    bloque: PAGOS,
    titulo: 'Política de gastos de cobranza (3 de 6): ¿cuál es el tope y sobre qué se mide?',
    contexto:
      'Sin tope, un cliente que siempre paga con atraso acumula cobranza sin límite (en el caso 9 el crédito no termina). Aquí interesa la forma del tope; el valor lo puede escribir en el detalle.',
    excelHoy: 'Sin tope.',
    opciones: [
      { codigo: 'sin-tope', texto: 'Sin tope', esExcel: true },
      { codigo: 'tope-por-pago', texto: 'Un tope por pago', detalle: 'Indique el valor.', pideTexto: true },
      { codigo: 'tope-por-mes', texto: 'Un tope por mes', detalle: 'Indique el valor.', pideTexto: true },
      { codigo: 'tope-por-credito', texto: 'Un tope acumulado por crédito', detalle: 'Indique el valor.', pideTexto: true },
      { codigo: 'tope-porcentaje', texto: 'Un porcentaje del capital vencido', detalle: 'Indique el porcentaje.', pideTexto: true },
    ],
  },
  {
    id: 'COB-4',
    bloque: PAGOS,
    titulo: 'Política de gastos de cobranza (4 de 6): ¿se siguen cobrando después de la última cuota pactada?',
    contexto:
      'Si el crédito pasa de la cuota 104 con saldo en mora, hay periodos adicionales. ¿La cobranza sigue corriendo en esos periodos y hasta cuándo?',
    excelHoy: 'Sí: en el caso 9 se cobra hasta el plazo límite (120 semanas).',
    opciones: [
      { codigo: 'hasta-limite', texto: 'Sí, hasta el plazo límite de recuperación', esExcel: true },
      { codigo: 'hasta-ultima-cuota', texto: 'No: se cobra solo hasta la última cuota pactada' },
      { codigo: 'hasta-tope', texto: 'Sí, pero hasta alcanzar el tope acumulado de la pregunta COB-3' },
    ],
  },
  {
    id: 'COB-5',
    bloque: PAGOS,
    titulo: 'Política de gastos de cobranza (5 de 6): ¿quién autoriza que se exonere o se condone un cobro a un cliente?',
    contexto:
      'El valor y el tope los configura solo un administrador (D25). Esta pregunta es aparte: si un cliente concreto pide que no se le cobre, ¿quién puede decidirlo?',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'nadie', texto: 'Nadie: se cobra siempre lo que dice la política' },
      { codigo: 'asesor-con-tope', texto: 'El asesor, hasta un valor máximo', detalle: 'Indique el valor.', pideTexto: true },
      { codigo: 'gerente', texto: 'Solo el gerente, dejando constancia del motivo' },
      { codigo: 'comite', texto: 'Un comité de cartera' },
    ],
  },
  {
    id: 'COB-6',
    bloque: PAGOS,
    titulo: 'Política de gastos de cobranza (6 de 6): ¿el cobro de 3.000 por día es legal en el contrato?',
    contexto:
      'En el documento del equipo quedó en blanco si este cobro está permitido (P-18). El motor puede dejarlo activo, limitado a lo que diga la norma o bloqueado hasta tener el concepto.',
    excelHoy: 'Se cobra sin validación legal.',
    opciones: [
      { codigo: 'legal-confirmado', texto: 'Está permitido: lo respalda el contrato y el concepto jurídico' },
      { codigo: 'limitar-a-norma', texto: 'Se limita al máximo que diga la norma o el jurídico' },
      { codigo: 'bloquear-hasta-concepto', texto: 'Queda desactivado hasta tener el concepto jurídico' },
    ],
  },
  {
    id: 'CAL-1',
    bloque: PAGOS,
    titulo: 'Vencimiento los martes (1 de 3): ¿hasta qué momento del martes se paga a tiempo?',
    contexto:
      'Usted dijo que las cuotas vencen los martes. El motor necesita saber cuándo empieza el atraso: un pago el martes a las 11 p. m., ¿es a tiempo? ¿y el miércoles?',
    excelHoy: 'El Excel no tiene fechas: los días de atraso se digitan.',
    opciones: [
      { codigo: 'martes-fin-de-dia', texto: 'Es a tiempo hasta el fin del martes; el atraso empieza el miércoles (día 1)' },
      { codigo: 'martes-hora-corte', texto: 'Es a tiempo hasta una hora de corte del martes', detalle: 'Indique la hora de corte.', pideTexto: true },
      { codigo: 'dias-de-gracia', texto: 'Hay unos días de gracia sin mora ni cobranza después del martes', detalle: 'Indique cuántos días.', pideTexto: true },
    ],
  },
  {
    id: 'CAL-2',
    bloque: PAGOS,
    titulo: 'Vencimiento los martes (2 de 3): si el martes es festivo, ¿cuándo vence la cuota?',
    contexto: 'Dijo que por ahora no hay manejo de festivos. Confirmar qué hace el motor el día que cae festivo.',
    excelHoy: 'Sin festivos.',
    opciones: [
      { codigo: 'sin-festivos', texto: 'Sin manejo de festivos: vence el martes aunque sea festivo', esExcel: true },
      { codigo: 'siguiente-habil', texto: 'Vence el siguiente día hábil, sin mora por ese día' },
      { codigo: 'anterior-habil', texto: 'Vence el día hábil anterior' },
    ],
  },
  {
    id: 'CAL-3',
    bloque: PAGOS,
    titulo: 'Vencimiento los martes (3 de 3): ¿cuándo vence la primera cuota y el martes es igual para todos los créditos?',
    contexto:
      'Para armar el plan de pagos con fechas hace falta saber cuál es la primera cuota y si el día de pago lo escoge el cliente o es fijo.',
    excelHoy: 'El Excel cuenta periodos, no fechas.',
    opciones: [
      { codigo: 'primer-martes-tras-desembolso', texto: 'El primer martes después del desembolso' },
      { codigo: 'primer-martes-7-dias', texto: 'El primer martes que quede al menos 7 días después del desembolso' },
      { codigo: 'martes-fijo-fecha-pactada', texto: 'El martes es fijo para todos, pero la fecha de la primera cuota se pacta en la oferta' },
      { codigo: 'dia-por-cliente', texto: 'El día de la semana lo escoge cada cliente al firmar' },
    ],
  },

  // ── Servicios complementarios ─────────────────────────────────────────────────
  {
    id: 'SRV-1',
    bloque: SERVICIOS,
    titulo: 'Si el crédito termina a mitad de mes por un prepago, ¿se giran los servicios del mes completo al tercero?',
    contexto:
      'Los servicios se pactan por mes y se cobran por periodo. Cuando el crédito se cancela antes, hay que decidir si se cobra lo causado hasta el día o el mes entero, y si el cliente recupera algo.',
    excelHoy: 'Se cobran los periodos causados hasta la cuota del prepago (caso 5); no hay devolución.',
    opciones: [
      { codigo: 'periodos-causados', texto: 'Solo los periodos causados hasta el prepago, sin devolución', esExcel: true },
      { codigo: 'mes-completo', texto: 'El mes completo de cada servicio' },
      { codigo: 'proporcional-a-dias', texto: 'Proporcional a los días del mes transcurridos' },
      { codigo: 'devolver-anticipado', texto: 'Lo causado hasta el prepago y se devuelve al cliente lo pagado por adelantado, si lo hay' },
    ],
  },
  {
    id: 'SRV-2',
    bloque: SERVICIOS,
    titulo: 'Si un abono acorta el plazo, ¿qué pasa con la cobertura del seguro y del fondo de garantías en las cuotas eliminadas?',
    contexto:
      'En el caso 6 el abono elimina 25 semanas y deja de cobrarse 1.575.854 de servicios. ¿La aseguradora y el fondo aceptan que la cobertura termine antes, o hay que cobrar o devolver algo?',
    excelHoy: 'Se dejan de cobrar los servicios de las cuotas eliminadas.',
    opciones: [
      { codigo: 'termina-con-el-plazo', texto: 'La cobertura termina con el nuevo plazo y no se cobra más', esExcel: true },
      { codigo: 'cobertura-hasta-fecha-original', texto: 'La cobertura sigue hasta la fecha original y la financiera asume el costo' },
      { codigo: 'cobrar-hasta-fecha-original', texto: 'Se siguen cobrando los servicios hasta la fecha original' },
    ],
  },
  {
    id: 'SRV-3',
    bloque: SERVICIOS,
    titulo: 'En la última cuota, ¿se cobran los servicios completos del periodo o se prorratean?',
    contexto:
      'En la última semana del caso 6 el cliente paga la cuota residual de 6.998,93 más los servicios completos de la semana (63.034,17): los servicios son más de nueve veces la cuota.',
    excelHoy: 'Servicios completos del periodo.',
    opciones: [
      { codigo: 'completos', texto: 'Servicios completos del periodo', esExcel: true },
      { codigo: 'prorrateados', texto: 'Prorrateados por los días que realmente cubre el crédito' },
      { codigo: 'sin-servicios-ultima', texto: 'No se cobran servicios en una cuota residual' },
    ],
  },
  {
    id: 'SRV-4',
    bloque: SERVICIOS,
    titulo: '¿La cuenta por pagar de servicios se separa por tercero y por IVA?',
    contexto:
      'Los servicios son ingreso recibido para terceros (2815). Para girarlos y declarar IVA hay que saber si se llevan en una sola cuenta o por tercero (fondo de garantías, asistencia, aseguradora) y si el IVA del 19 % en fondo y asistencia se registra aparte.',
    excelHoy: 'Una sola cuenta «Servicios complementarios» sin separar tercero ni IVA.',
    opciones: [
      { codigo: 'una-cuenta', texto: 'Una sola cuenta para todos los servicios', esExcel: true },
      { codigo: 'auxiliar-por-tercero', texto: 'Una cuenta con auxiliar por tercero (fondo, asistencia, aseguradora)' },
      { codigo: 'cuenta-por-tercero-e-iva', texto: 'Una cuenta distinta por tercero y el IVA generado en su propia cuenta' },
    ],
  },

  // ── Abonos y prepago ──────────────────────────────────────────────────────────
  {
    id: 'ABN-1',
    bloque: ABONOS,
    titulo: 'Caso de validación: abono extra con pendientes. ¿Qué resultado espera?',
    contexto:
      'Ninguno de los 12 casos del Excel tiene un abono extra con pendientes, así que no hay con qué validar la regla A4. Propuesta del equipo (caso 13): crédito de 104 cuotas con el pago inferior del caso 8 en la semana 43; en la semana 47 el cliente aún debe capital vencido, mora y servicios y hace un abono extra de 2.000.000 con modalidad menor plazo. Esperamos que primero se paguen cobranza, mora, interés, fondo, asistencia y seguro causados (sin cobrar adelantado), el excedente baje el capital y se recalcule el plazo con la misma tasa. Necesitamos los valores esperados por usted para comparar.',
    excelHoy: 'No hay caso: el abono extra solo se prueba con el cliente al día (casos 6 y 7).',
    opciones: [
      { codigo: 'caso-propuesto-ok', texto: 'El caso propuesto sirve: el equipo lo arma y yo valido los valores' },
      { codigo: 'enviare-caso-resuelto', texto: 'Enviaré el caso resuelto en el Excel corregido' },
      { codigo: 'otro-caso', texto: 'El caso debe ser otro', detalle: 'Describa el escenario en el detalle.', pideTexto: true },
    ],
  },
  {
    id: 'ABN-2',
    bloque: ABONOS,
    titulo: 'Con capital vencido, ¿el excedente del abono cubre primero el capital vencido y luego el vigente?',
    contexto:
      'Después de pagar los pendientes por prelación, el resto va a capital. Hay dos capitales: el vencido (cuotas atrasadas) y el vigente. De esa elección depende cuánta mora sigue corriendo y qué se recalcula.',
    excelHoy: 'No lo define: aplica el abono al saldo total y recalcula sobre el saldo incluido el vencido.',
    opciones: [
      { codigo: 'vencido-primero', texto: 'Primero el capital vencido (el más antiguo) y después el vigente' },
      { codigo: 'vigente-primero', texto: 'Directo al capital vigente; el vencido sigue vencido hasta pagarse' },
      { codigo: 'solo-si-al-dia', texto: 'El abono extra solo se acepta si el cliente queda sin capital vencido' },
    ],
  },
  {
    id: 'ABN-3',
    bloque: ABONOS,
    titulo: '¿Hay un máximo de abonos extra por mes o por crédito?',
    contexto: 'Cada abono recalcula el plan. Un límite evita recálculos constantes y simplifica el historial.',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'sin-limite', texto: 'Sin límite' },
      { codigo: 'uno-por-mes', texto: 'Uno por mes' },
      { codigo: 'maximo-por-credito', texto: 'Un máximo por crédito', detalle: 'Indique cuántos.', pideTexto: true },
    ],
  },
  {
    id: 'ABN-4',
    bloque: ABONOS,
    titulo: 'Un abono extra recibido entre cuotas, ¿se aplica de una vez o junto con la siguiente cuota?',
    contexto:
      'El CRM puede recibir un abono un jueves, lejos del martes de vencimiento. Aplicarlo de una vez exige cobrar interés por los días; esperar a la cuota lo deja en un saldo transitorio.',
    excelHoy: 'El abono extra siempre va después de la cuota ordinaria de la misma semana.',
    opciones: [
      { codigo: 'despues-de-la-cuota', texto: 'Se guarda y se aplica después de la siguiente cuota ordinaria', esExcel: true },
      { codigo: 'de-una-vez-con-dias', texto: 'Se aplica de una vez, cobrando el interés de los días transcurridos' },
      { codigo: 'de-una-vez-sin-dias', texto: 'Se aplica de una vez y el interés se ajusta en la siguiente cuota' },
    ],
  },
  {
    id: 'ABN-5',
    bloque: ABONOS,
    titulo: 'Con varios abonos a menor cuota, ¿cada uno recalcula la cuota hasta la cuota pactada?',
    contexto: 'Si cada abono recalcula, la cuota baja varias veces durante la vida del crédito; el historial debe guardar cada versión.',
    excelHoy: 'El caso 7 tiene un solo abono; el motor supone que cada uno recalcula.',
    opciones: [
      { codigo: 'cada-abono', texto: 'Sí, cada abono recalcula la cuota sobre las cuotas restantes' },
      { codigo: 'acumulado-mensual', texto: 'Los abonos de un mes se acumulan y se recalcula una vez al cierre del mes' },
    ],
  },
  {
    id: 'ABN-6',
    bloque: ABONOS,
    titulo: 'En un prepago total, ¿hay algún costo y cuándo se entrega el paz y salvo?',
    contexto:
      'La Ley 1555 de 2012 impide cobrar penalidad por prepago en los casos que cubre. Falta la regla operativa: costo del trámite, plazo del paz y salvo y liberación de la prenda.',
    excelHoy: 'Sin costo; no modela paz y salvo ni prenda.',
    opciones: [
      { codigo: 'sin-costo-inmediato', texto: 'Sin costo; paz y salvo y liberación de la prenda el mismo día del pago' },
      { codigo: 'sin-costo-con-plazo', texto: 'Sin costo; paz y salvo y liberación de la prenda dentro de un plazo', detalle: 'Indique el plazo en días.', pideTexto: true },
      { codigo: 'con-costo-tramite', texto: 'Con un costo por el trámite del paz y salvo', detalle: 'Indique el valor.', pideTexto: true },
    ],
  },

  // ── Cambio de tasa y usura ────────────────────────────────────────────────────
  {
    id: 'USU-1',
    bloque: TASA,
    titulo: 'Usura: ¿confirma que el cambio rige desde la cuota siguiente a la publicación, no desde la primera cuota del mes?',
    contexto:
      'Usted respondió que el cambio aplica desde la cuota siguiente (T1). El Excel del caso 2 lo aplica desde la primera cuota del mes (cuota 44), así que las cifras del motor y las del Excel no coincidirán en las cuotas intermedias. Necesitamos saber cuál vale.',
    excelHoy: 'Desde la primera cuota del mes en que cambia la tasa (cuota 44 en el caso 2).',
    opciones: [
      { codigo: 'cuota-siguiente', texto: 'Desde la cuota siguiente a la publicación (el motor se queda así y el Excel se corrige)' },
      { codigo: 'primera-cuota-del-mes', texto: 'Desde la primera cuota del mes, como el Excel', esExcel: true },
      { codigo: 'desde-fecha-prorrateada', texto: 'Desde la fecha de vigencia de la usura, prorrateando el interés de esa cuota' },
    ],
  },
  {
    id: 'USU-2',
    bloque: TASA,
    titulo: 'Alerta mensual de usura (1 de 3): ¿quién es el autorizador que actualiza la usura?',
    contexto:
      'Usted dijo que la alerta mensual para actualizar la usura es obligatoria y la hace un autorizador. Hay que definir quién es y si necesita un segundo firmante.',
    excelHoy: 'La usura es un dato digitado a mano en el escenario.',
    opciones: [
      { codigo: 'gerente', texto: 'El gerente (dueño de producto)' },
      { codigo: 'riesgos-financiera', texto: 'La persona de riesgos o de la dirección financiera' },
      { codigo: 'administrador-del-sistema', texto: 'El administrador del sistema' },
      { codigo: 'dos-firmantes', texto: 'Dos personas: una la carga y otra la aprueba' },
    ],
  },
  {
    id: 'USU-3',
    bloque: TASA,
    titulo: 'Alerta mensual de usura (2 de 3): si nadie autoriza a tiempo, ¿qué hace el sistema?',
    contexto:
      'Si la usura baja y no se actualiza, los créditos seguirían con una tasa por encima del máximo legal. Hay que definir qué pasa a falta de autorizador (y, en el detalle, hasta qué día del mes vence el plazo).',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'seguir-con-la-anterior', texto: 'Sigue con la usura anterior y repite la alerta cada día hasta que se autorice' },
      { codigo: 'bloquear-desembolsos', texto: 'Sigue con la anterior, pero se bloquean los desembolsos nuevos hasta autorizar' },
      { codigo: 'aplicar-publicada', texto: 'Aplica automáticamente la usura publicada y avisa al autorizador para que la revise' },
    ],
  },
  {
    id: 'USU-4',
    bloque: TASA,
    titulo: 'Alerta mensual de usura (3 de 3): ¿qué usura aplica a cada línea de crédito?',
    contexto:
      'La Superfinanciera publica varias tasas máximas: consumo ordinario, consumo de bajo monto, microcrédito. El catálogo por línea debe decir cuál usa cada una (la línea CPPU está en 87,62 % E.A.).',
    excelHoy: 'Una sola usura para todas las líneas.',
    opciones: [
      { codigo: 'consumo-ordinario', texto: 'Todas las líneas con la usura de consumo y ordinario' },
      { codigo: 'bajo-monto-microcredito', texto: 'Todas con la de consumo de bajo monto o microcrédito' },
      { codigo: 'por-linea', texto: 'Una modalidad distinta por línea de crédito', detalle: 'Indique cuál usa cada línea.', pideTexto: true },
    ],
  },
  {
    id: 'USU-5',
    bloque: TASA,
    titulo: '¿Cuando la usura baja se recalculan todos los créditos vigentes o solo los nuevos?',
    contexto:
      'Usted dijo que si la usura baja la tasa sigue bajando con el margen. El documento del equipo dejó en blanco si eso alcanza a todos los créditos ya desembolsados (P-19).',
    excelHoy: 'El caso 2 ajusta un solo crédito en un evento digitado.',
    opciones: [
      { codigo: 'todos-automatico', texto: 'Todos los vigentes, automáticamente en la cuota siguiente' },
      { codigo: 'todos-con-aprobacion', texto: 'Todos los vigentes, después de que el autorizador apruebe el lote' },
      { codigo: 'solo-nuevos', texto: 'Solo los créditos nuevos' },
    ],
  },
  {
    id: 'USU-6',
    bloque: TASA,
    titulo: 'Cambio de tasa en sus dos modalidades: ¿cuál se aplica cuando la tasa baja?',
    contexto:
      'Usted dijo que al cambiar la tasa se recalcula con igual plazo y menor cuota, o con igual cuota y menor plazo. El motor ya tiene las dos (casos 2 y 10); falta saber cuál se usa y quién decide.',
    excelHoy: 'Caso 2: igual plazo, menor cuota. Caso 10: misma cuota, menor plazo.',
    opciones: [
      { codigo: 'siempre-menor-cuota', texto: 'Siempre igual plazo y menor cuota' },
      { codigo: 'siempre-menor-plazo', texto: 'Siempre misma cuota y menor plazo' },
      { codigo: 'cliente-elige', texto: 'El cliente elige; si no responde, igual plazo y menor cuota' },
      { codigo: 'segun-causa', texto: 'Depende de la causa: por usura una modalidad y por otra causa externa la otra', detalle: 'Indique cuál para cada causa.', pideTexto: true },
    ],
  },
  {
    id: 'USU-7',
    bloque: TASA,
    titulo: '¿Qué otras causas externas, además de la usura, pueden cambiar la tasa de un crédito?',
    contexto:
      'Usted dijo que la tasa solo cambia por causas externas. El motor hoy solo conoce el cambio de la hoja del caso 2 y el ajuste por usura.',
    excelHoy: 'Solo el evento de cambio de tasa del caso 2.',
    opciones: [
      { codigo: 'solo-usura', texto: 'Solo la usura' },
      { codigo: 'usura-y-regulacion', texto: 'La usura y cambios de ley o regulación' },
      { codigo: 'usura-e-indice', texto: 'La usura y una tasa de referencia (por ejemplo, DTF o IBR) en líneas futuras' },
    ],
  },
  {
    id: 'USU-8',
    bloque: TASA,
    titulo: 'Tras un cambio de tasa, ¿cambian el fondo de garantías, la asistencia y el seguro? ¿Se avisa al cliente?',
    contexto:
      'Los servicios se calculan sobre el monto financiado inicial. Un cambio de tasa recalcula la cuota; ¿afecta también los servicios? Además, el cambio es una novedad sin asiento contable que conviene registrar.',
    excelHoy: 'Los servicios quedan constantes; no se registra la novedad.',
    opciones: [
      { codigo: 'servicios-constantes-con-aviso', texto: 'Los servicios no cambian y se registra una novedad con aviso al cliente de la nueva cuota' },
      { codigo: 'servicios-constantes-sin-aviso', texto: 'Los servicios no cambian y no se avisa al cliente', esExcel: true },
      { codigo: 'servicios-recalculados', texto: 'Los servicios se recalculan con el nuevo saldo y se avisa al cliente' },
    ],
  },

  // ── Dación y retoma ───────────────────────────────────────────────────────────
  {
    id: 'REC-1',
    bloque: RECUPERACION,
    titulo: 'Dación (1 de 3): ¿cuánto cubre el fondo de garantías del faltante?',
    contexto:
      'Usted dijo que en la dación el diferencial entre el avalúo y el saldo se cobra al fondo de garantías. Hace falta saber hasta cuánto responde el fondo.',
    excelHoy: 'El faltante completo va a «CxC fondo de garantías» sin límite.',
    opciones: [
      { codigo: 'faltante-completo', texto: 'El fondo cubre todo el faltante', esExcel: true },
      { codigo: 'tope-porcentaje-monto', texto: 'Hasta un porcentaje del monto financiado', detalle: 'Indique el porcentaje.', pideTexto: true },
      { codigo: 'lo-aportado-por-el-cliente', texto: 'Hasta lo que ese crédito ha aportado al fondo' },
      { codigo: 'tope-del-fondo-comun', texto: 'Hasta un tope fijado por el fondo común', detalle: 'Indique el tope.', pideTexto: true },
    ],
  },
  {
    id: 'REC-2',
    bloque: RECUPERACION,
    titulo: 'Dación (2 de 3): ¿qué conceptos cubre el fondo: solo capital e intereses, o también mora, servicios y cobranza?',
    contexto:
      'Al recibir la moto hay capital, intereses, mora, servicios y cobranza pendientes. El avalúo se reparte por la prelación; lo que no alcance es el faltante que se cobra al fondo.',
    excelHoy: 'Todo el faltante, sin distinguir conceptos.',
    opciones: [
      { codigo: 'capital-e-intereses', texto: 'Solo capital e intereses corrientes' },
      { codigo: 'capital-intereses-y-mora', texto: 'Capital, intereses corrientes y mora' },
      { codigo: 'todos-los-conceptos', texto: 'Todos: capital, intereses, mora, servicios y cobranza', esExcel: true },
    ],
  },
  {
    id: 'REC-3',
    bloque: RECUPERACION,
    titulo: 'Dación (3 de 3): si el fondo no alcanza, ¿qué pasa con lo que falta?',
    contexto:
      'Hoy el motor supone que el fondo siempre alcanza y cierra el crédito. Si no alcanza, el crédito no puede quedar cerrado sin decidir quién asume el resto.',
    excelHoy: 'El crédito se cierra siempre; no hay caso de fondo insuficiente.',
    opciones: [
      { codigo: 'cobro-al-cliente', texto: 'Queda como cuenta por cobrar al cliente y pasa a cobro jurídico' },
      { codigo: 'perdida-financiera', texto: 'La financiera lo asume como pérdida contra provisión y cierra el crédito' },
      { codigo: 'nuevo-acuerdo', texto: 'Se negocia un nuevo acuerdo de pago con el cliente por el saldo' },
    ],
  },
  {
    id: 'REC-4',
    bloque: RECUPERACION,
    titulo: 'Retoma (1 de 2): ¿cuándo se le devuelve al cliente el excedente?',
    contexto:
      'En la retoma el avalúo es mayor que el saldo y se debe devolver dinero (en el caso 4, 1.185.578). Hay que definir el momento: antes de vender la moto o después.',
    excelHoy: 'Se reconoce como cuenta por pagar al deudor; no dice cuándo se paga.',
    opciones: [
      { codigo: 'plazo-fijo-desde-retoma', texto: 'En un plazo fijo desde la retoma, sin esperar la venta', detalle: 'Indique el plazo en días.', pideTexto: true },
      { codigo: 'tras-la-venta', texto: 'Después de vender la moto, por el menor entre el avalúo y el precio de venta' },
      { codigo: 'compensar-primero', texto: 'Primero se compensa con cualquier otra obligación del cliente y se devuelve el resto' },
    ],
  },
  {
    id: 'REC-5',
    bloque: RECUPERACION,
    titulo: 'Retoma (2 de 2): ¿cómo se paga el excedente y de dónde sale el dinero?',
    contexto:
      'Define el asiento de la devolución y el flujo de caja: si sale de la caja de la financiera o de la venta de la moto, y si se pueden descontar costos (grúa, bodegaje, avalúo, trámites).',
    excelHoy: 'No lo define; los costos no se descuentan (ver R2).',
    opciones: [
      { codigo: 'transferencia-caja-propia', texto: 'Transferencia a la cuenta del cliente, con dinero de la caja de la financiera' },
      { codigo: 'transferencia-con-producto-de-venta', texto: 'Transferencia al cliente con el producto de la venta de la moto' },
      { codigo: 'transferencia-menos-costos', texto: 'Transferencia a la cuenta del cliente descontando los costos de la retoma con soporte' },
    ],
  },
  {
    id: 'REC-6',
    bloque: RECUPERACION,
    titulo: '¿Quién fija el valor de la dación o la retoma?',
    contexto:
      'El avalúo es la base de todo el cierre. Cambia si lo hace un perito externo, una tabla de referencia o un comité interno, y quién responde si luego la moto se vende por menos.',
    excelHoy: 'El valor viene como dato (avalúo) sin fuente.',
    opciones: [
      { codigo: 'perito-externo', texto: 'Un perito externo' },
      { codigo: 'tabla-referencia', texto: 'Una tabla de referencia de mercado, ajustada por estado de la moto' },
      { codigo: 'comite-interno', texto: 'Un comité interno de la financiera' },
    ],
  },
  {
    id: 'REC-7',
    bloque: RECUPERACION,
    titulo: 'Si el cliente nunca se pone al día y llega al plazo límite con saldo, ¿qué ocurre?',
    contexto:
      'En el caso 9 el crédito llega a la semana 120 debiendo 3,3 millones. Usted dijo que el crédito termina antes en dación o retoma; falta el criterio que fuerza ese cierre.',
    excelHoy: 'El crédito queda «En mora» al llegar al límite.',
    opciones: [
      { codigo: 'dacion-o-retoma-obligatoria', texto: 'Se recupera la moto por dación o retoma al llegar al plazo límite' },
      { codigo: 'cobro-juridico', texto: 'Pasa a cobro jurídico manteniendo la moto' },
      { codigo: 'castigo-de-cartera', texto: 'Se castiga la cartera contra provisión' },
    ],
  },
  {
    id: 'REC-8',
    bloque: RECUPERACION,
    titulo: 'La semana del siniestro o de la recuperación, ¿cuenta como cuota vencida?',
    contexto: 'En el caso 3 la dación es en la semana 43 y el Excel cuenta 4 cuotas vencidas (incluye esa semana). Si no cuenta, serían 3.',
    excelHoy: 'La semana del evento cuenta como vencida (4).',
    opciones: [
      { codigo: 'cuenta-como-vencida', texto: 'Sí, cuenta como vencida', esExcel: true },
      { codigo: 'hasta-semana-anterior', texto: 'No: se cuentan las cuotas vencidas hasta la semana anterior' },
    ],
  },

  // ── Contabilidad ──────────────────────────────────────────────────────────────
  {
    id: 'CON-1',
    bloque: CONTABILIDAD,
    titulo: 'Plan de cuentas (PUC): ¿cómo nos entrega los códigos de cada cuenta?',
    contexto:
      'Faltan los códigos de: caja y bancos, cartera vigente, cartera vencida, CxC interés corriente, CxC mora, CxC servicios, CxC cobranza, CxC fondo de garantías, ingresos recibidos para terceros (¿2815?), inventario de motos, cuenta por pagar al deudor, ingresos por intereses, por mora y por cobranza, e IVA generado. Puede adjuntar el PUC en un Excel por correo, escribirlo en el comentario o aceptar una propuesta del equipo para revisión de su contador.',
    excelHoy: 'Las cuentas se identifican por nombre, sin código.',
    opciones: [
      { codigo: 'adjunto-puc-por-correo', texto: 'Envío el PUC completo en un archivo adjunto por correo' },
      { codigo: 'codigos-en-comentario', texto: 'Escribo los códigos cuenta por cuenta en el comentario' },
      { codigo: 'propuesta-del-equipo', texto: 'Que el equipo proponga los códigos del PUC colombiano y los revise mi contador' },
    ],
  },
  {
    id: 'CON-2',
    bloque: CONTABILIDAD,
    titulo: '¿El PUC cambia según la línea de crédito?',
    contexto: 'El documento del equipo preguntó el plan de cuentas «por línea» (P-04). Define si hay un juego de cuentas único o uno por línea.',
    excelHoy: 'Un solo juego de cuentas.',
    opciones: [
      { codigo: 'igual-para-todas', texto: 'Igual para todas las líneas', esExcel: true },
      { codigo: 'auxiliar-por-linea', texto: 'Las mismas cuentas con un auxiliar por línea' },
      { codigo: 'cuentas-distintas-por-linea', texto: 'Cuentas distintas por línea' },
    ],
  },
  {
    id: 'CON-3',
    bloque: CONTABILIDAD,
    titulo: '¿Por cuáles canales llegan los pagos y cómo se sabe a qué crédito pertenecen?',
    contexto: 'Define cómo entra el abono al motor: el documento del equipo dejó en blanco el origen de los pagos (P-22).',
    excelHoy: 'Los pagos son instrucciones por semana, sin canal ni conciliación.',
    opciones: [
      { codigo: 'extracto-bancario-referencia', texto: 'Del extracto bancario, identificando el crédito por la referencia de pago' },
      { codigo: 'crm-clasifica', texto: 'El CRM entrega cada pago ya asociado al crédito' },
      { codigo: 'varios-canales', texto: 'Varios canales (banco, corresponsal, efectivo) con conciliación diaria', detalle: 'Liste los canales.', pideTexto: true },
    ],
  },
  {
    id: 'CON-4',
    bloque: CONTABILIDAD,
    titulo: 'Los gastos de cobranza, ¿son ingreso de la financiera o se giran a un tercero?',
    contexto:
      'Si la cobranza la hace una firma externa, lo recaudado por ese concepto es de un tercero (cuenta por pagar) y no ingreso, con otro asiento y posiblemente IVA.',
    excelHoy: 'Se acredita a la cuenta de cobranza como ingreso propio.',
    opciones: [
      { codigo: 'ingreso-propio', texto: 'Ingreso propio de la financiera', esExcel: true },
      { codigo: 'cuenta-por-pagar-tercero', texto: 'Se gira a un tercero que hace la cobranza' },
      { codigo: 'mixto', texto: 'Una parte es ingreso y otra se gira al tercero', detalle: 'Indique la proporción.', pideTexto: true },
    ],
  },

  // ── Roles y parámetros ────────────────────────────────────────────────────────
  {
    id: 'ROL-1',
    bloque: ROLES,
    titulo: '¿Quién es el «administrador» que puede cambiar la tasa y los gastos de cobranza?',
    contexto:
      'Usted dijo que solo una persona (el administrador) puede cambiar esos parámetros. Para configurar el acceso hace falta definir el rol y si hay suplente.',
    excelHoy: 'No hay roles: los parámetros son celdas de la hoja Inputs.',
    opciones: [
      { codigo: 'una-persona', texto: 'Una sola persona, sin suplente' },
      { codigo: 'una-persona-y-suplente', texto: 'Una persona con un suplente para ausencias' },
      { codigo: 'cargo-con-dos-personas', texto: 'Un cargo que ocupan dos personas con el mismo permiso' },
    ],
  },
  {
    id: 'ROL-2',
    bloque: ROLES,
    titulo: '¿Qué parámetros son sensibles y solo toca el administrador?',
    contexto:
      'Usted ya dijo dos: la tasa y los gastos de cobranza. Podrían serlo también el margen de usura, las tarifas de servicios y el plazo límite.',
    excelHoy: 'Cualquiera que abra el Excel puede cambiarlos.',
    opciones: [
      { codigo: 'tasa-y-cobranza', texto: 'Solo la tasa y los gastos de cobranza (valor, tope y activación)' },
      { codigo: 'tasa-cobranza-usura-servicios', texto: 'Tasa, cobranza, margen de usura y tarifas de los servicios' },
      { codigo: 'todos-los-del-producto', texto: 'Todos los parámetros del producto (incluidos plazo límite y periodicidades)' },
    ],
  },
  {
    id: 'ROL-3',
    bloque: ROLES,
    titulo: 'Cuando el administrador cambia un parámetro, ¿rige para los créditos vigentes o solo para los nuevos?',
    contexto:
      'Usted dijo que el crédito conserva sus condiciones salvo la tasa por causas externas. Falta decidir si un cambio de política de cobranza alcanza a los créditos ya firmados y desde cuándo.',
    excelHoy: 'No hay versionado de parámetros.',
    opciones: [
      { codigo: 'solo-nuevos', texto: 'Solo los créditos nuevos; los vigentes conservan lo firmado' },
      { codigo: 'vigentes-desde-fecha', texto: 'También los vigentes, desde una fecha de vigencia futura que fija el administrador' },
      { codigo: 'segun-parametro', texto: 'Depende del parámetro', detalle: 'Indique cuáles alcanzan a los vigentes.', pideTexto: true },
    ],
  },
  {
    id: 'ROL-4',
    bloque: ROLES,
    titulo: '¿Un cambio de parámetro sensible necesita segundo aprobador y queda en bitácora?',
    contexto: 'Es el control sobre el administrador: quién cambió qué y cuándo, y si otra persona debe aprobarlo antes de que rija.',
    excelHoy: 'Sin control ni historial de cambios.',
    opciones: [
      { codigo: 'bitacora-sola', texto: 'Cambio inmediato del administrador, con bitácora de quién, qué y cuándo' },
      { codigo: 'segundo-aprobador', texto: 'El cambio rige solo cuando un segundo aprobador lo confirma, con bitácora' },
    ],
  },
  {
    id: 'ROL-5',
    bloque: ROLES,
    titulo: 'Después del simulador y el motor de abonos, ¿cuál es el siguiente alcance?',
    contexto:
      'El documento del equipo dejó en blanco el alcance posterior al simulador (P-27). Define el orden de los próximos módulos: desembolso y plan con fechas, cierre diario y contabilidad, e integración con el CRM.',
    excelHoy: 'No aplica.',
    opciones: [
      { codigo: 'plan-con-fechas-y-desembolso', texto: 'Primero el desembolso y el plan de pagos con fechas' },
      { codigo: 'cierre-diario-contabilidad', texto: 'Primero el cierre diario y la contabilidad' },
      { codigo: 'integracion-crm', texto: 'Primero la integración con el CRM y el registro de abonos' },
    ],
  },
]

// Ronda 4: confirmaciones cortas de lo que la ronda 3 dejó contradictorio, incompleto o sin repetir.
const RONDA_4: Pregunta[] = [
  // ── Pagos, mora y cobranza ────────────────────────────────────────────────────
  {
    id: 'R4-QUIN',
    bloque: PAGOS,
    titulo: 'Escribió 104 periodos al año para la quincena. Una quincena son 24 periodos al año (2 por mes). ¿Confirma 24?',
    contexto:
      'En el detalle de PPER escribió "quincena se toman 104 periodos año". Con 104 periodos habría un pago cada 3,5 días, que no es una quincena; el 104 es el número de cuotas semanales del caso 8. El motor ya lo implementa con 24 (tasa del periodo = (1+EA)^(1/24) − 1).',
    excelHoy: 'El Excel solo modela cuotas semanales (52 periodos al año).',
    opciones: [
      { codigo: 'si-24', texto: 'Sí, 24' },
      { codigo: 'otro-valor', texto: 'No, otro valor', detalle: 'Indique el valor y por qué.', pideTexto: true },
    ],
  },
  {
    id: 'R4-MENSUAL-DIA',
    bloque: PAGOS,
    titulo: 'Para la cuota mensual escribió "el 5 o el primer día del mes". ¿Es una fecha fija para todos o se elige por crédito?',
    contexto: 'Para la quincena ya quedó el 5 y el 20. Falta saber si el motor usa un solo día mensual para todos los créditos o lo guarda en cada uno.',
    excelHoy: 'El Excel solo modela cuotas semanales.',
    opciones: [
      { codigo: 'dia-5-todos', texto: 'Fija para todos: el día 5 de cada mes' },
      { codigo: 'dia-1-todos', texto: 'Fija para todos: el primer día de cada mes' },
      { codigo: 'por-credito', texto: 'Se elige por crédito (1 o 5) y se pacta en la oferta' },
    ],
  },

  // ── Abonos y prepago ──────────────────────────────────────────────────────────
  {
    id: 'R4-A3',
    bloque: ABONOS,
    titulo: '¿Se acepta cualquier abono extra o hay un valor mínimo?',
    contexto:
      'Esta pregunta (antes A3) quedó igual: su respuesta del 20 de octubre habló solo del orden de la prelación y no dijo si hay un mínimo, así que no alcanzó para decidir. Basta responder: sin mínimo, o el valor mínimo en pesos.',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'sin-minimo', texto: 'Sin mínimo: se acepta cualquier valor', ajustes: { abonoMinimo: '0' } },
      { codigo: 'con-minimo', texto: 'Con mínimo', pideValor: true },
    ],
    valor: { etiqueta: 'Abono extra mínimo', unidad: 'COP', ajuste: 'abonoMinimo', sugeridos: [{ valor: 50000 }, { valor: 100000 }, { valor: 174049 }] },
  },

  // ── Cambio de tasa y usura ────────────────────────────────────────────────────
  {
    id: 'R4-T5',
    bloque: TASA,
    titulo: 'Si el cliente está en mora cuando cambia la tasa, ¿sobre qué saldo se recalcula la cuota?',
    contexto:
      'Esta pregunta (antes T5) quedó igual: su respuesta fue "investigar las cláusulas aceleratorias", lo que no dice qué saldo usar mientras tanto. Proponemos tres reglas concretas para que escoja una; si luego la cláusula dice otra cosa, se ajusta.',
    excelHoy: 'El Excel solo modela el cambio de tasa con el cliente al día.',
    opciones: [
      { codigo: 'saldo-vigente', texto: 'Solo sobre el capital vigente; lo vencido se cobra aparte' },
      { codigo: 'saldo-total', texto: 'Sobre el saldo total (vigente + vencido)' },
      { codigo: 'acelerar', texto: 'El crédito se acelera: se exige todo el saldo y no se recalcula la cuota' },
    ],
  },
  {
    id: 'R4-USURA-PLAZO',
    bloque: TASA,
    titulo: 'Si nadie autoriza la nueva usura, ¿a los cuántos días hábiles de su publicación se aplica sola? ¿Vale lo mismo para el lote de créditos vigentes?',
    contexto:
      'USU-3 dijo que si nadie autoriza la usura se aplica sola, pero USU-5 dijo que el recálculo de los vigentes espera la aprobación del lote. Para que no se contradigan, proponemos que se aplique sola al vencer un plazo de aprobación. Falta el plazo y si ese plazo cubre también el lote.',
    excelHoy: 'No hay alerta ni plazo: la tasa la digita quien arma el caso.',
    opciones: [
      { codigo: 'sola-plazo-y-lote', texto: 'Se aplica sola al vencer el plazo, también para el lote de vigentes', pideValor: true },
      { codigo: 'sola-plazo-lote-espera', texto: 'Sola al vencer el plazo para los nuevos; el lote de vigentes siempre espera la aprobación', pideValor: true },
    ],
    valor: { etiqueta: 'Días hábiles desde la publicación', unidad: 'días', sugeridos: [{ valor: 1 }, { valor: 3 }, { valor: 5 }] },
  },
  {
    id: 'R4-AVISO-CLIENTE',
    bloque: TASA,
    titulo: 'Dijo que no se avisa al cliente cuando cambia la tasa. ¿Lo confirma o lo valida antes con legal?',
    contexto:
      'Los servicios (fondo, asistencia, seguro) no cambian con la tasa: eso ya quedó. Lo que preocupa es el aviso: la protección al consumidor financiero suele exigir informar los cambios de condiciones del crédito, y aquí cambia la cuota o el plazo.',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'no-se-avisa', texto: 'Confirmo: no se avisa al cliente' },
      { codigo: 'se-avisa', texto: 'Sí se avisa al cliente cuando cambia la tasa', detalle: 'Indique por qué medio y con cuánta anticipación.', pideTexto: true },
      { codigo: 'valida-legal', texto: 'Lo valido con legal y respondo después', detalle: 'Queda pendiente el concepto de legal.' },
    ],
  },

  // ── Dación y retoma ───────────────────────────────────────────────────────────
  {
    id: 'R4-R2',
    bloque: RECUPERACION,
    titulo: 'Al recuperar la moto, ¿se descuenta el costo real (grúa, bodegaje, avalúo, trámites) con su soporte?',
    contexto:
      'Esta pregunta (antes R2) quedó igual: respondió que aún no tiene definido el valor. No hace falta el valor, solo la regla: en la retoma (REC-5) ya dijo que se descuentan los costos con soporte. Falta saber si en la dación también y si hay un valor fijo mientras se define la política.',
    excelHoy: 'No se descuenta nada.',
    opciones: [
      { codigo: 'no', texto: 'No se descuenta nada', esExcel: true },
      { codigo: 'costo-real', texto: 'Sí, el costo real con soporte, tanto en dación como en retoma' },
      { codigo: 'si', texto: 'Sí, un valor estimado fijo por recuperación mientras se define la política', pideValor: true },
    ],
    valor: { etiqueta: 'Costo estimado de una recuperación', unidad: 'COP', ajuste: 'costoRecuperacion' },
  },
  {
    id: 'R4-PERITO',
    bloque: RECUPERACION,
    titulo: 'El valor de la dación o la retoma es la guía Fasecolda × 65 %. ¿Cuándo se usa el perito externo?',
    contexto: 'Dijo que el perito es la segunda opción. Para programarlo hay que saber cuándo entra: solo cuando falta la referencia, también si el cliente objeta el valor, o en otros casos.',
    excelHoy: 'El avalúo es un dato de entrada del caso.',
    opciones: [
      { codigo: 'sin-referencia', texto: 'Solo si la moto no tiene referencia en la guía Fasecolda' },
      { codigo: 'sin-referencia-u-objecion', texto: 'Si no hay referencia Fasecolda o el cliente objeta el valor' },
      { codigo: 'otros-casos', texto: 'En otros casos', detalle: 'Indique cuáles.', pideTexto: true },
    ],
  },

  // ── Contabilidad ──────────────────────────────────────────────────────────────
  {
    id: 'R4-C5',
    bloque: CONTABILIDAD,
    titulo: '¿El GPS y los gastos comerciales son parte del alistamiento? Sí o no.',
    contexto:
      'Esta pregunta (antes C5) quedó igual: marcó la opción "incluye GPS y gastos comerciales", pero su detalle decía "total = moto + alistamiento", que los deja fuera; las dos respuestas se contradicen. En su ejemplo la inicial se resta de 6.500.000 + 700.000; el valor total del Excel suma además GPS y plataforma (80.000) y gastos comerciales (60.000).',
    excelHoy: 'El Excel no tiene pago inicial.',
    opciones: [
      { codigo: 'valor-total', texto: 'Sí: la inicial se resta del valor total (moto + alistamiento + GPS + gastos comerciales)' },
      { codigo: 'moto-alistamiento', texto: 'No: se resta solo de moto + alistamiento y el GPS y los gastos comerciales se financian siempre' },
    ],
  },
  {
    id: 'R4-COBRANZA-CONTABLE',
    bloque: CONTABILIDAD,
    titulo: 'Los gastos de cobranza son una compensación de gastos reales, no un ingreso. ¿Cómo se registran?',
    contexto: 'Si no son ingreso, el asiento cambia: o la financiera paga el gasto y le cobra al cliente el reembolso (cuenta por cobrar), o recibe el dinero para terceros.',
    excelHoy: 'El Excel los trata como un concepto más del pago.',
    opciones: [
      { codigo: 'cxc-reembolsable', texto: 'Cuenta por cobrar reembolsable contra el gasto real' },
      { codigo: 'ingreso-para-terceros', texto: 'Ingreso recibido para terceros (cuenta por pagar)' },
      { codigo: 'otro-tratamiento', texto: 'Otro tratamiento', pideTexto: true },
    ],
  },

  // ── Roles y parámetros ────────────────────────────────────────────────────────
  {
    id: 'R4-SUPLENTE',
    bloque: ROLES,
    titulo: 'Hay un solo administrador y ningún suplente. ¿Qué pasa si no está?',
    contexto: 'Sin él nadie puede cambiar la tasa, la usura ni los gastos de cobranza, y la usura vence cada mes.',
    excelHoy: 'No aplica.',
    opciones: [
      { codigo: 'suplente', texto: 'Se nombra un suplente con los mismos permisos y misma bitácora' },
      { codigo: 'contingencia', texto: 'Procedimiento de contingencia: la dirección financiera designa a alguien por escrito mientras falte', pideTexto: true },
      { codigo: 'esperar', texto: 'Se espera a que vuelva; no se prevé reemplazo' },
    ],
  },

  {
    id: 'R4-PLAZO-LINEA',
    bloque: PAGOS,
    titulo: 'Dijo "máximo 24 meses" de plazo. ¿El tope de 24 vale para todas las líneas o cada línea tiene el suyo?',
    contexto: 'El catálogo de Inputs tiene la línea ORDINARIO con 36 meses. Si el tope es 24 para todas, esa línea se recorta; si no, el motor guarda el tope en cada línea.',
    excelHoy: 'El catálogo de Inputs trae el plazo de cada línea (ORDINARIO: 36 meses).',
    opciones: [
      { codigo: 'todas-24', texto: '24 meses para todas las líneas' },
      { codigo: 'por-linea', texto: 'Cada línea con su tope (ORDINARIO 36)', detalle: 'Si algún tope del catálogo cambia, indíquelo.', pideTexto: true },
    ],
  },
  {
    id: 'R4-PLAZO-LIMITE',
    bloque: PAGOS,
    titulo: 'El plazo límite de recuperación va en periodos. ¿Cuántos?',
    contexto: 'Ya quedó que se expresa en periodos de la periodicidad del crédito (PPER-6), pero falta el valor. Hoy el motor usa el equivalente a 120 semanas (casos 8 y 9: 100 y 120 semanas).',
    excelHoy: 'Plazo límite de 100 semanas en el caso 8 y 120 en el caso 9.',
    opciones: [
      { codigo: 'equivalente-120', texto: 'Mantener el equivalente a 120 semanas (≈ 27 meses)' },
      { codigo: 'meses', texto: 'Otro plazo, en meses', pideValor: true },
    ],
    valor: { etiqueta: 'Plazo límite', unidad: 'meses', sugeridos: [{ valor: 24 }, { valor: 27 }, { valor: 36 }] },
  },
  {
    id: 'R4-PAGO-SIN-CUOTA',
    bloque: ABONOS,
    titulo: 'Si un pago llega cuando todavía no hay cuota causada, ¿todo cuenta como abono extra?',
    contexto: 'Pasa antes de la primera cuota o justo después de pagar al día. Hoy el motor lo trata todo como abono extra (recalcula plazo o cuota); la otra lectura es guardarlo como saldo a favor para la próxima cuota.',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'todo-abono-extra', texto: 'Sí, todo es abono extra' },
      { codigo: 'saldo-a-favor', texto: 'Se guarda como saldo a favor para la próxima cuota' },
    ],
  },
  {
    id: 'R4-CASO13',
    bloque: ABONOS,
    titulo: 'Caso 13 (abono extra con pendientes): ¿los valores son correctos?',
    contexto:
      'Armado por el equipo con sus reglas. En la semana 42 el cliente tiene pendientes por 317.354,81 (cobranza, mora, interés, seguro y capital vencido) y trae un abono de 1.500.000: se pagan los pendientes y 1.182.645,20 van a capital vigente; el saldo queda en 3.169.909,34. Con menor plazo la cuota sigue en 100.406,27 y el crédito termina en la semana 83; con menor cuota baja a 73.124,59 y termina en la 104. El detalle semana a semana está en docs/reglas/caso-13.md.',
    excelHoy: 'No hay hoja en el Excel: lo arma el equipo.',
    opciones: [
      { codigo: 'correctos', texto: 'Los valores son correctos' },
      { codigo: 'diferencias', texto: 'Hay diferencias', detalle: 'Indique cuáles valores y cuáles esperaba.', pideTexto: true },
    ],
  },
  {
    id: 'R4-FONDO-TOPE',
    bloque: RECUPERACION,
    titulo: 'El fondo de garantías cubre todo el faltante de una dación. ¿Tiene un tope que el motor deba controlar?',
    contexto: 'Con REC-1 el fondo cubre el faltante completo. Si tuviera un tope (por crédito o global), el resto quedaría como cuenta por cobrar al cliente (REC-3).',
    excelHoy: 'El faltante de la dación se carga al fondo sin tope.',
    opciones: [
      { codigo: 'sin-tope', texto: 'Sin tope por crédito' },
      { codigo: 'tope-aportado', texto: 'Tope = lo aportado por el cliente al fondo' },
      { codigo: 'otro', texto: 'Otro tope', detalle: 'Indique cuál y si es por crédito o global.', pideTexto: true },
    ],
  },
]

// Ronda 5: confirmaciones cortas de lo que la ronda 4 dejó abierto o cambió.
// Cifras del caso 13 calculadas por el motor con aplicacionAbono=PRELACION_COMPLETA (docs/reglas/caso-13.md).
export const CIFRAS_CASO13 =
  'Ahora el motor paga lo vencido (317.354,81) y con el sobrante cobra también el fondo de garantías (48.643,17) y la asistencia (10.984,62) de la semana 42, que no se habían causado por estar en atraso: en total 376.982,59. ' +
  'A capital vigente van 1.123.017,41 y el saldo queda en 3.229.537,12. A menor cuota, la cuota desde la semana 43 es 74.500,11 (termina en la 104); a menor plazo, el crédito termina en la semana 84 (última cuota 69.406,12). ' +
  'Nunca se cobran conceptos de la semana 43 en adelante.'

const RONDA_5: Pregunta[] = [
  // ── Pagos, mora y cobranza ────────────────────────────────────────────────────
  {
    id: 'P5-PRORRATEO',
    bloque: PAGOS,
    titulo: 'La primera cuota mensual se prorratea entre el desembolso y el próximo día 5. ¿Qué se prorratea y en qué periodicidades?',
    contexto:
      'Dijo que la mensual vence el día 5 y que la primera cuota se prorratea según lo corrido entre el desembolso y el próximo 5. Falta saber qué parte de la cuota se prorratea. Por ejemplo, con el desembolso el día 20, la primera cuota cubre 15 días reales: el interés se calcula por esos días; la pregunta es si el capital y los servicios (fondo, asistencia, seguro) van completos o también proporcionales. Y si lo mismo vale para la quincenal (5 y 20) y la semanal (primer martes).',
    excelHoy: 'El Excel solo modela cuotas semanales con periodos completos; no prorratea la primera cuota.',
    opciones: [
      { codigo: 'solo-interes-todas', texto: 'Solo el interés, por los días reales; capital y servicios completos. En las tres periodicidades' },
      { codigo: 'solo-interes-mensual', texto: 'Solo el interés por días reales, y solo en la mensual', detalle: 'En la quincenal y la semanal la primera cuota es un periodo completo.' },
      { codigo: 'todo-proporcional', texto: 'Todo proporcional a los días: interés, capital y servicios', detalle: 'Indique en el comentario si vale también para la quincenal y la semanal.' },
      { codigo: 'otro', texto: 'Otra forma', pideTexto: true },
    ],
  },

  {
    id: 'P5-LIMITE-DESDE',
    bloque: PAGOS,
    titulo: 'El plazo límite de recuperación es de 24 meses. ¿Desde cuándo se cuenta?',
    contexto:
      'Para un crédito de 24 meses, contar desde el desembolso hace coincidir el límite con el fin del crédito; contarlo desde el primer atraso daría más tiempo. En un crédito de 12 meses hay que decidir si el límite sigue siendo de 24 meses o es el plazo del crédito.',
    excelHoy: 'El Excel fija el límite en semanas (100 en el caso 8), sin una fecha de partida.',
    opciones: [
      { codigo: 'desde-desembolso-24', texto: 'Desde el desembolso: 24 meses para cualquier plazo del crédito' },
      { codigo: 'desde-desembolso-plazo', texto: 'Desde el desembolso, y es el plazo pactado', detalle: 'Un crédito de 12 meses tiene límite de 12 meses.' },
      { codigo: 'desde-primer-atraso', texto: 'Desde el primer atraso: 24 meses' },
    ],
  },

  // ── Abonos y prepago ──────────────────────────────────────────────────────────
  {
    id: 'P5-PAGO-ANTES-PRIMERA',
    bloque: ABONOS,
    titulo: 'Si llega un pago antes de la primera cuota (cuando aún no hay cuota causada), ¿qué se hace con él?',
    contexto:
      'Dijo que solo antes de la primera cuota no hay cuota causada; después, un pago siempre cubre la cuota causada y lo que sobre es abono extra. Falta ese único caso: el pago que llega entre el desembolso y la primera cuota.',
    excelHoy: 'No lo define.',
    opciones: [
      { codigo: 'abono-extra', texto: 'Es abono extra a capital', detalle: 'Se aplica de una vez y el cliente elige menor plazo o menor cuota.' },
      { codigo: 'se-guarda', texto: 'Se guarda y se aplica a la primera cuota cuando se cause' },
    ],
  },
  {
    id: 'P5-CASO13',
    bloque: ABONOS,
    titulo: 'Caso 13 recalculado: el sobrante del abono pasa por la prelación. ¿Las cifras nuevas son correctas?',
    contexto:
      'Antes: en la semana 42 el cliente tenía pendientes por 317.354,81 y traía un abono de 1.500.000; se pagaban los pendientes y los 1.182.645,20 sobrantes iban directo a capital vigente (el saldo quedaba en 3.169.909,34). Ahora, con su respuesta de la ronda 4: se paga todo lo vencido como en el ejemplo y el sobrante de 1.182.645,20 vuelve a pasar por la prelación (cobranza, mora, interés corriente, fondo, asistencia, seguro, capital) sobre lo ya causado del periodo; solo el resto va a capital. Cifras nuevas: ' +
      CIFRAS_CASO13 +
      ' El detalle semana a semana está en docs/reglas/caso-13.md.',
    excelHoy: 'No hay hoja en el Excel: lo arma el equipo.',
    opciones: [
      { codigo: 'correctos', texto: 'Las cifras nuevas son correctas' },
      { codigo: 'diferencias', texto: 'Hay diferencias', detalle: 'Indique cuáles valores y cuáles esperaba.', pideTexto: true },
    ],
  },

  // ── Cambio de tasa y usura ────────────────────────────────────────────────────
  {
    id: 'P5-USURA-DIA',
    bloque: TASA,
    titulo: 'Si nadie autoriza la nueva usura, ¿confirma que se aplica sola a 1 día hábil de su publicación?',
    contexto:
      'En la ronda 4 el campo de días traía "1 días". Entendemos 1 día hábil después de la publicación de la usura, también para el lote de créditos vigentes. Basta confirmar o dar el número correcto.',
    excelHoy: 'No hay alerta ni plazo: la tasa la digita quien arma el caso.',
    opciones: [
      { codigo: 'un-dia-habil', texto: 'Sí, 1 día hábil' },
      { codigo: 'otro-plazo', texto: 'No, otro plazo', pideValor: true },
    ],
    valor: { etiqueta: 'Días hábiles desde la publicación', unidad: 'días', sugeridos: [{ valor: 2 }, { valor: 3 }, { valor: 5 }] },
  },

  // ── Dación y retoma ───────────────────────────────────────────────────────────
  {
    id: 'P5-COSTO-DACION',
    bloque: RECUPERACION,
    titulo: 'En la dación, el costo real de la recuperación (grúa, bodegaje, avalúo, trámites), ¿lo cubre el fondo de garantías o la financiera?',
    contexto:
      'Dijo que en dación y en retoma se descuenta el costo real con soporte. En la retoma sale del excedente del cliente, pero en la dación no hay excedente: el fondo de garantías cubre el faltante de la deuda. Falta saber si el costo se suma a ese faltante (lo paga el fondo) o lo asume la financiera.',
    excelHoy: 'El Excel no descuenta costos de recuperación.',
    opciones: [
      { codigo: 'suma-al-faltante', texto: 'Se suma al faltante: lo cubre el fondo de garantías' },
      { codigo: 'financiera', texto: 'Lo asume la financiera; el fondo cubre solo el faltante de la deuda' },
      { codigo: 'otro', texto: 'Otro tratamiento', pideTexto: true },
    ],
  },
]

// Ronda 6 (22 oct 2026): lo NO seguro de las respuestas por documento de Diego. Confirmaciones cortas con opciones concretas.
const RONDA_6: Pregunta[] = [
  // ── Pagos, mora y cobranza ────────────────────────────────────────────────────
  {
    id: 'R6-COBRANZA-ACTIVA',
    bloque: PAGOS,
    titulo: '¿Quién decide a qué créditos se les activa la cobranza, y se activa crédito por crédito o por regla?',
    contexto:
      'Dijo que los gastos de cobranza solo se cobran en mora, que el valor puede cambiar en el tiempo y que hace falta "un ente regulador que active a qué créditos se les inicia dicho cobro o no". Falta saber quién es ese responsable y si decide caso por caso o con una regla general (por ejemplo, todos los créditos que lleguen a cierta mora). Según su respuesta el motor guarda una marca de activación por crédito con quién la puso y cuándo, o aplica la regla sola.',
    excelHoy: 'El Excel cobra 3.000 por día de atraso a todo crédito en mora, sin activación.',
    opciones: [
      { codigo: 'administrador-credito', texto: 'El administrador activa crédito por crédito' },
      { codigo: 'director-credito', texto: 'El director financiero o el gerente activan crédito por crédito' },
      { codigo: 'comite-credito', texto: 'Un comité decide crédito por crédito' },
      { codigo: 'regla-mora', texto: 'Se activa sola por regla (al llegar a cierta mora) y un responsable puede exonerar', detalle: 'Indique en el comentario a qué mora y quién exonera.' },
      { codigo: 'otro', texto: 'Otra forma', pideTexto: true },
    ],
  },
  {
    id: 'R6-LIMITE-CORTO',
    bloque: PAGOS,
    titulo: 'En un crédito de menos de 24 meses, ¿el plazo límite de recuperación es su propio plazo o los 24 meses?',
    contexto:
      'Para el caso 8 dijo "ampliarlo hasta 104 cuotas", es decir 24 meses contados desde el desembolso, y que el límite coincide con el plazo del crédito. Falta el caso de un crédito más corto: uno de 12 meses puede tener el límite en 12 meses (su plazo) o seguir en 24 meses (más tiempo para recuperar antes de la recuperación obligatoria).',
    excelHoy: 'El Excel fija el límite en semanas (100 en el caso 8, 104 según su respuesta), sin distinguir plazos.',
    opciones: [
      { codigo: 'plazo-del-credito', texto: 'Su propio plazo: un crédito de 12 meses tiene límite de 12 meses' },
      { codigo: 'siempre-24', texto: 'Siempre 24 meses, sea cual sea el plazo del crédito' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },

  // ── Dación y retoma ───────────────────────────────────────────────────────────
  {
    id: 'R6-RECUP-AUTO',
    bloque: RECUPERACION,
    titulo: 'Al llegar a 2 cuotas atrasadas, ¿el motor ejecuta la dación o la retoma solo, o solo marca el crédito para que una persona la ordene?',
    contexto:
      'Dijo que "la política es ejecutar dación o retoma luego de 2 cuotas atrasadas". La dación y la retoma terminan el crédito y mueven la moto y el dinero, así que conviene saber si el motor las hace solo o si apenas avisa. También falta qué pasa si el cliente se pone al día después de las 2 cuotas pero antes de que se ejecute.',
    excelHoy: 'El Excel ejecuta la recuperación en la semana que dice la instrucción del caso; no hay un umbral automático.',
    opciones: [
      { codigo: 'marca-persona', texto: 'El motor solo marca "listo para recuperación"; una persona la ordena. Si el cliente se pone al día antes, la marca se quita y el crédito sigue' },
      { codigo: 'marca-persona-sigue', texto: 'El motor solo marca; una persona la ordena. Aunque el cliente se ponga al día, la persona decide si se ejecuta' },
      { codigo: 'automatica', texto: 'El motor la ejecuta solo al llegar a 2 cuotas atrasadas', detalle: 'Indique en el comentario si el cliente puede evitarla pagando antes de la ejecución.' },
      { codigo: 'otro', texto: 'Otra forma', pideTexto: true },
    ],
  },
  {
    id: 'R6-RECUP-VS-CASO11',
    bloque: RECUPERACION,
    titulo: 'El caso 11 espera 4 periodos antes de la dación. Con la política de 2 cuotas atrasadas, ¿se corrige el caso 11 a 2?',
    contexto:
      'El caso 11 del Excel (pago inferior y luego dación) espera 4 periodos. Su respuesta fija el umbral en 2 cuotas atrasadas. Si el caso 11 se ajusta a 2, el Excel queda corregido y el motor reproduce la política; si se deja en 4, el caso es un ejemplo de otra situación.',
    excelHoy: 'El caso 11 espera 4 periodos de atraso antes de la dación.',
    opciones: [
      { codigo: 'ajustar-a-2', texto: 'Sí, el caso 11 se ajusta a 2 cuotas atrasadas (el Excel se corrige)' },
      { codigo: 'dejar-4', texto: 'No, el caso 11 se queda en 4 como ejemplo', detalle: 'Indique en el comentario por qué el caso 11 no sigue la política de 2.' },
    ],
  },
]

// Ronda 7 (22 oct 2026, respondida el 27 oct): las dos preguntas que Diego marcó pendientes en la ronda 6, reformuladas con opciones concretas.
const RONDA_7: Pregunta[] = [
  {
    id: 'R7-COBRANZA-ACTIVA',
    bloque: PAGOS,
    titulo: '¿Quién activa el cobro de los gastos de cobranza en un crédito, y se hace crédito por crédito o por una regla fija?',
    contexto:
      'En la ronda 6 quedó pendiente de la política de cobranza. Ya sabemos que la cobranza solo se causa mientras el cliente esté en mora, que el valor puede cambiar en el tiempo y que la activa un responsable por crédito. Para que el motor guarde la activación (quién la puso, cuándo y desde qué mora) necesitamos saber dos cosas. Primero, quién tiene el permiso de activarla: el director financiero, el gerente o un comité. Segundo, cómo se decide: crédito por crédito (una persona mira cada caso) o por regla (por ejemplo, la cobranza arranca sola cuando el crédito llega a N días de mora y quien tiene el permiso puede exonerarla). Si es por regla, indique en el comentario cuántos días de mora.',
    excelHoy: 'El Excel cobra 3.000 por día de atraso a todo crédito en mora, sin activación ni responsable.',
    opciones: [
      { codigo: 'director-credito', texto: 'El director financiero activa, crédito por crédito' },
      { codigo: 'gerente-credito', texto: 'El gerente activa, crédito por crédito' },
      { codigo: 'comite-credito', texto: 'Un comité decide, crédito por crédito' },
      { codigo: 'regla-director', texto: 'Por regla: se activa sola tras N días de mora y el director financiero puede exonerar', detalle: 'Indique en el comentario cuántos días de mora (N).' },
      { codigo: 'regla-gerente', texto: 'Por regla: se activa sola tras N días de mora y el gerente puede exonerar', detalle: 'Indique en el comentario cuántos días de mora (N).' },
      { codigo: 'otro', texto: 'Otra forma', pideTexto: true },
    ],
  },
  {
    id: 'R7-RECUP-VS-CASO11',
    bloque: RECUPERACION,
    titulo: 'El caso 11 espera 4 periodos antes de la dación. Con el umbral de 2 cuotas atrasadas, ¿se corrige el caso 11 a 2 periodos o se deja en 4?',
    contexto:
      'En la ronda 6 quedó pendiente de la política de ejecución de la dación. Ya decidió que a las 2 cuotas atrasadas el motor marca el crédito para recuperación y una persona ordena la dación o la retoma. El caso 11 del Excel (pago inferior y luego dación) espera 4 periodos. Si se corrige a 2, el Excel y el motor siguen la misma política y las pruebas del caso 11 se rehacen con 2 periodos de espera. Si se deja en 4, el caso 11 queda como ejemplo de un crédito en el que la persona esperó más de lo que marca el umbral; el motor lo reproduce igual, porque quien ordena decide cuándo.',
    excelHoy: 'El caso 11 espera 4 periodos de atraso antes de la dación.',
    opciones: [
      { codigo: 'corregir-a-2', texto: 'Se corrige el caso 11 a 2 periodos de espera (el Excel se corrige)' },
      { codigo: 'dejar-4-ejemplo', texto: 'Se deja en 4 como ejemplo de un crédito en el que se esperó más del umbral', esExcel: true },
    ],
  },
]

// Ronda 8 (27 oct 2026, respondida el 28 oct): cuatro huecos que dejó la regla nueva de cobranza (D56) y los pendientes técnicos H2, H7 y H8.
const RONDA_8: Pregunta[] = [
  // ── Pagos, mora y cobranza ────────────────────────────────────────────────────
  {
    id: 'R8-COBRANZA-PAGO-TARDIO',
    bloque: PAGOS,
    titulo: 'Si el cliente paga la cuota completa pero tarde, ¿se cobra cobranza por los días de atraso?',
    contexto:
      'Con la regla nueva, la cobranza empieza tras 2 periodos en mora (tercera cuota vencida) y solo cuenta las cuotas que quedan sin cubrir. Un cliente que paga cada cuota completa pero con retraso nunca suma cuotas vencidas, así que ya no genera cobranza. En el caso 9 (todas las cuotas pagadas con 14 días de atraso en semanal) el motor pasó de 121 a 107 filas en NEGOCIO porque desapareció esa cobranza. Falta saber si la cobranza debe cobrarse por los días de atraso aunque el pago sea completo (por ejemplo, desde la tercera cuota atrasada, contando también los pagos completos tardíos) o solo cuando la cuota queda sin cubrir.',
    excelHoy: 'El Excel cobra 3.000 por día de atraso en cada cuota tardía, aunque el pago sea completo (caso 9).',
    opciones: [
      { codigo: 'cobrar-dias-atraso', texto: 'Sí: se cobra días de atraso × valor diario desde la tercera cuota atrasada, contando también los pagos completos tardíos', esExcel: true },
      { codigo: 'solo-cuotas-vencidas', texto: 'No: solo cuenta cuando la cuota queda sin cubrir (como está hoy en el motor)' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R8-REDONDEO-PESO',
    bloque: PAGOS,
    titulo: 'Si el cliente paga en pesos enteros y la cuota tiene centavos, ¿se acepta el pago como completo?',
    contexto:
      'La cuota total del ejemplo es 163.440,4465. Un cliente que paga en pesos enteros (163.440) queda cada periodo como "pago inferior" por 0,45 COP, acumula mora sobre ese residuo y, a la segunda cuota, el crédito se marca para recuperación. Como en la práctica los pagos llegan en pesos enteros, conviene decidir si se acepta una tolerancia, si la cuota exigible se redondea al peso o si el motor sigue exigiendo el valor exacto.',
    excelHoy: 'El Excel no redondea la cuota (P2): el cálculo conserva los decimales y solo el formato los oculta.',
    opciones: [
      { codigo: 'tolerancia-1-peso', texto: 'Se acepta como pago completo el que difiera menos de 1 peso de la cuota' },
      { codigo: 'redondear-cuota-al-peso', texto: 'La cuota exigible se redondea a pesos enteros' },
      { codigo: 'sin-tolerancia', texto: 'Sin tolerancia: se exige el valor exacto (como hoy)', esExcel: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },

  // ── Servicios complementarios ─────────────────────────────────────────────────
  {
    id: 'R8-PAGO-INCOMPLETO-EN-FECHA',
    bloque: SERVICIOS,
    titulo: 'Un pago incompleto hecho en la fecha, ¿cuenta como "al día" para el fondo y la asistencia?',
    contexto:
      'Ya decidió que el fondo de garantías y la asistencia solo se causan en los periodos pagados al día; en mora o con pago parcial se causa solo el seguro (D17). Hoy el motor trata distinto dos situaciones parecidas: un pago parcial declarado como tal causa solo el seguro, pero un pago incompleto hecho en la fecha (0 días de atraso) causa los tres servicios, como si estuviera al día. Falta definir si un pago incompleto en la fecha es "al día" o no.',
    excelHoy: 'El Excel solo simula servicios en una operación; no distingue un pago incompleto hecho en la fecha.',
    opciones: [
      { codigo: 'incompleto-no-al-dia', texto: 'No es "al día": se causa solo el seguro, igual que un pago parcial' },
      { codigo: 'incompleto-al-dia', texto: 'Sí es "al día": se causan los tres servicios (fondo, asistencia y seguro)' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },

  // ── Abonos y prepago ──────────────────────────────────────────────────────────
  {
    id: 'R8-PAGO-MAYOR-EXIGIBLE',
    bloque: ABONOS,
    titulo: 'Si el cliente paga más de lo exigible, ¿qué se hace con el sobrante?',
    contexto:
      'Hoy, cuando llega un pago mayor que lo exigible en ese momento (por ejemplo, 99.000.000 contra una deuda mucho menor), el motor lo recorta a lo exigible sin dar aviso y el sobrante no queda registrado en ninguna parte. Ya decidió que nunca se recibe más dinero que el saldo del crédito (A2) y que lo que supere la cuota causada es abono extra (ABN-4). Falta definir qué pasa con lo que sobra: rechazar el pago, devolverlo al cliente o aplicarlo como abono extraordinario a capital.',
    excelHoy: 'El Excel no contempla pagos mayores que lo exigible.',
    opciones: [
      { codigo: 'rechazar', texto: 'Se rechaza el pago: solo se recibe lo exigible' },
      { codigo: 'devolver-cxp', texto: 'Se recibe y el sobrante queda como cuenta por pagar al cliente para devolverlo' },
      { codigo: 'abono-extra', texto: 'El sobrante se aplica como abono extraordinario a capital, con las reglas de los abonos (D11, D12, D30 y D36)' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

// Ronda 9 (28 oct 2026): tres huecos que dejaron las respuestas de la ronda 8 (cobranza fija por periodo, servicios suspendidos tras 2 periodos atrasados).
const RONDA_9: Pregunta[] = [
  // ── Pagos, mora y cobranza ────────────────────────────────────────────────────
  {
    id: 'R9-COBRO-MOMENTO',
    bloque: PAGOS,
    titulo: 'El primer cobro de cobranza y la suspensión del fondo y la asistencia, ¿ocurren al cumplirse la 2.ª cuota atrasada o al llegar a la 3.ª?',
    contexto:
      'En la ronda 8 nos dijo que la cobranza es un cobro fijo por periodo (no por días) y que el fondo de garantías y la asistencia se suspenden junto con la cobranza. Hoy el motor cobra desde la tercera cuota vencida (regla de la ronda 7: tras 2 periodos en mora). Su ejemplo dice "luego de 2 cuotas atrasadas se genera el cobro" y "si llega a la 3.ª cuota se vuelve a cobrar". Con 40.000 por periodo en un crédito semanal, hay dos lecturas. Lectura A: el cliente deja de pagar desde la semana 1; al terminar la semana 2 ya tiene 2 cuotas atrasadas y ahí se cobran 40.000 y se suspenden fondo y asistencia; al llegar a la semana 3 se cobran otros 40.000 (80.000 en total), y así cada semana. Lectura B: se cobra al llegar a la 3.ª cuota atrasada (semana 3), 40.000 la primera vez, 80.000 en total a la semana 4. Cambia en un periodo cuándo empieza la cobranza y cuándo se dejan de causar fondo y asistencia.',
    excelHoy: 'El Excel cobra 3.000 por día de atraso en cada cuota tardía; no tiene un cobro fijo por periodo ni suspende servicios.',
    opciones: [
      { codigo: 'segunda-cuota', texto: 'Al cumplirse la 2.ª cuota atrasada: primer cobro y suspensión de fondo y asistencia desde ahí (lectura A)' },
      { codigo: 'tercera-cuota', texto: 'Al llegar a la 3.ª cuota atrasada, como hoy en el motor (lectura B)' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },

  // ── Servicios complementarios ─────────────────────────────────────────────────
  {
    id: 'R9-SEGURO-TODO-RIESGO',
    bloque: SERVICIOS,
    titulo: 'El seguro todo riesgo, ¿es el mismo seguro que ya causa el motor o uno nuevo? ¿Cuál es su valor, su base y su periodicidad?',
    contexto:
      'En la ronda 8 nos dijo que después de 2 periodos atrasados solo se causa el seguro, y pidió incluir el concepto "seguro todo riesgo" con IVA del 19 % como el fondo y las asistencias. Hoy el motor causa un seguro (el de vida, sobre el monto financiado) con los mismos servicios. Necesitamos saber si el todo riesgo reemplaza a ese seguro, se suma a él o es el mismo con otro nombre. Si es uno nuevo, indique en el comentario el valor (monto fijo o porcentaje), sobre qué se calcula (monto financiado, saldo o valor de la moto) y cada cuánto se cobra (con cada cuota de la periodicidad del crédito o por mes). Confirme también si el IVA del 19 % va sobre todo el valor del seguro.',
    excelHoy: 'El Excel solo tiene el seguro de vida; no incluye un seguro todo riesgo.',
    opciones: [
      { codigo: 'mismo-seguro', texto: 'Es el mismo seguro que ya causa el motor', detalle: 'Indique en el comentario si el IVA del 19 % va sobre todo el valor.' },
      { codigo: 'seguro-nuevo-reemplaza', texto: 'Es uno nuevo que reemplaza al seguro actual', detalle: 'Indique en el comentario valor, base de cálculo, periodicidad e IVA.' },
      { codigo: 'seguro-nuevo-se-suma', texto: 'Es uno nuevo que se suma al seguro actual', detalle: 'Indique en el comentario valor, base de cálculo, periodicidad e IVA.' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R9-SERVICIOS-AL-PONERSE-AL-DIA',
    bloque: SERVICIOS,
    titulo: 'Si el cliente se pone al día después de la suspensión, ¿los fondos y asistencias de los periodos suspendidos se pierden o se cobran después?',
    contexto:
      'Tras 2 periodos atrasados el motor deja de causar el fondo de garantías y la asistencia y causa solo el seguro. Si el cliente se pone al día (paga lo vencido), falta definir qué pasa con esos servicios de los periodos suspendidos. Por ejemplo, con 4 periodos suspendidos: si se pierden, el cliente retoma los servicios desde el periodo siguiente y no paga nada por esos 4; si se cobran de forma retroactiva, se le suman los 4 periodos de fondo y asistencia a lo que debe para quedar al día.',
    excelHoy: 'El Excel no suspende servicios por atraso; no contempla este caso.',
    opciones: [
      { codigo: 'se-pierden', texto: 'Se pierden: los servicios se retoman desde el periodo siguiente y los suspendidos no se cobran' },
      { codigo: 'cobro-retroactivo', texto: 'Se cobran de forma retroactiva: el cliente paga el fondo y la asistencia de los periodos suspendidos al ponerse al día' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

// Ronda 10 (29 oct 2026): preguntas que salieron del backtesting del motor con el historial real de pagos de Motos del Caribe (~4.500 contratos). Aún no tienen clave de motor.
const RONDA_10: Pregunta[] = [
  // ── Pagos, mora y cobranza ────────────────────────────────────────────────────
  {
    id: 'R10-PERIODO-ATRASADO',
    bloque: PAGOS,
    titulo: '¿Qué cuenta como un periodo atrasado?',
    contexto:
      'Probamos el motor con el historial real de pagos de unos 4.500 contratos, como si hubieran entrado por la financiera con las reglas actuales. Hoy cualquier cuota con saldo pendiente cuenta como atrasada, por pequeño que sea el saldo. Aplicado así, cerca del 34 % de los clientes que terminaron pagando todo quedaría marcado "listo para recuperar" alguna vez, y cerca del 29 % pagaría cobranza. Entre los clientes vigentes, cerca del 30 % quedaría marcado. (Cifras de la corrida corregida del 29-oct, donde el motor recibe exactamente lo que pagó el cliente.)',
    excelHoy: 'El Excel cuenta como atrasada cualquier cuota que no se pagó completa; no tiene tolerancia ni días de gracia.',
    opciones: [
      { codigo: 'cualquier-saldo', texto: 'Cualquier saldo pendiente, aunque sea pequeño (como funciona hoy)', esExcel: true },
      { codigo: 'porcentaje-cuota', texto: 'Solo si falta más de un porcentaje de la cuota (por ejemplo, el 10 %)', detalle: 'Indique el porcentaje en el comentario.', pideTexto: true },
      { codigo: 'dias-gracia', texto: 'Solo pasados unos días de gracia después del vencimiento', detalle: 'Indique cuántos días en el comentario.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R10-VALOR-COBRANZA',
    bloque: PAGOS,
    titulo: '¿Cuál es el valor real del gasto de cobranza por periodo atrasado y quién lo define?',
    contexto:
      'El valor que usa el motor hoy es 40.000 por periodo atrasado, un número provisional de ejemplo que usted dio en la ronda 8. Con ese valor, en la prueba con el historial real la cobranza media por cliente sale cerca de 1 millón. Necesitamos el valor real y quién lo define.',
    excelHoy: 'El Excel cobra 3.000 por día de atraso; no tiene un valor por periodo.',
    opciones: [
      { codigo: 'director-financiero', texto: 'Lo define el director financiero', detalle: 'Escriba el valor por periodo atrasado.', pideValor: true },
      { codigo: 'otro', texto: 'Lo define otra persona o instancia', detalle: 'Escriba el valor y quién lo define en el comentario.', pideValor: true, pideTexto: true },
    ],
    valor: {
      etiqueta: 'Gasto de cobranza por periodo atrasado',
      unidad: 'COP',
      ayuda: 'Hoy el motor usa 40.000 de ejemplo.',
      sugeridos: [{ valor: 40000 }],
    },
  },
  {
    id: 'R10-JUSTIFICACIONES',
    bloque: PAGOS,
    titulo: 'Cuando un cliente tiene una justificación aprobada, ¿qué se perdona mientras dura?',
    contexto:
      'Las justificaciones aprobadas son enfermedad, familiar fallecido, moto varada, accidentada, en taller, en garantía o en fiscalía. Hoy el motor no las tiene en cuenta. Escoja la opción que describe qué se perdona durante el tiempo que dura la justificación. Si necesita combinar conceptos distintos, use "Otra combinación" y escríbalos. Dos temas más para el comentario. Uno: si la moto retirada temporalmente (en oficina, en realquiler o pendiente de triage) debe congelar el crédito. Dos: qué hacer con los "permisos de geocerca" y las "motos varadas".',
    excelHoy: 'El Excel no contempla justificaciones.',
    opciones: [
      { codigo: 'todo', texto: 'Se perdona todo: la mora, la cobranza, los servicios y que el periodo cuente como atrasado para la marca de recuperación' },
      { codigo: 'mora-y-cobranza', texto: 'Se perdonan la mora y la cobranza; los servicios se siguen causando' },
      { codigo: 'mora-cobranza-servicios', texto: 'Se perdonan la mora, la cobranza y los servicios (fondo, asistencia y seguro)' },
      { codigo: 'solo-marca', texto: 'Solo se perdona que el periodo cuente como atrasado para la marca de recuperación' },
      { codigo: 'nada', texto: 'No se perdona nada' },
      { codigo: 'otro', texto: 'Otra combinación de conceptos', detalle: 'Mora, cobranza, servicios (fondo, asistencia, seguro) o marca de recuperación: escriba cuáles.', pideTexto: true },
    ],
  },
  {
    id: 'R10-PRIMERA-CUOTA',
    bloque: PAGOS,
    titulo: '¿Cómo se cobra la primera cuota cuando el vencimiento cae a pocos días de la entrega de la moto?',
    contexto:
      'Hoy el sistema cobra la primera cuota proporcional a los días entre la entrega y el primer vencimiento. Por ejemplo, con 3 días de 7 el cliente paga 3/7 de la cuota: 96.000 de 225.000. El motor de la financiera, en cambio, espera una cuota completa y solo prorratea el interés si se le dan las fechas. Por eso un primer pago proporcional se lee como un pago incompleto y el crédito queda "en mora" desde la primera semana. En la prueba con el historial real de unos 4.500 contratos, el 68 % pagó menos del 90 % de la cuota en la primera semana, y en 4 de cada 10 de esos casos el valor coincide con los días proporcionales.',
    excelHoy: 'El Excel no define cómo se cobra la primera cuota cuando el vencimiento cae a pocos días de la entrega.',
    opciones: [
      { codigo: 'proporcional-dias', texto: 'Proporcional a los días: la cuota entera (capital, interés y servicios), como se hace hoy en el sistema actual' },
      { codigo: 'cuota-completa-interes-prorrateado', texto: 'Cuota completa, con solo el interés prorrateado por días (como calcula el motor hoy)' },
      { codigo: 'cuota-completa', texto: 'Cuota completa, sin prorrateo' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R10-CONTADOR-VENCIDAS',
    bloque: PAGOS,
    titulo: '¿Cómo debe contarse el número de cuotas vencidas de un crédito?',
    contexto:
      'Hoy el motor cuenta las cuotas vencidas por eventos: el contador sube 1 con cada pago incompleto o sin pago, y solo vuelve a cero cuando todo lo pendiente (capital vencido, mora, cobranza y servicios) queda exactamente en cero. Una puesta al día parcial nunca lo baja. Con dos eventos, aunque estén separados por meses, el crédito pasa a cobranza (40.000 por periodo), se suspenden el fondo y la asistencia y queda marcado "listo para recuperar". Esa marca no se quita aunque el cliente se ponga al día. Un cliente que paga todas sus cuotas con 1 a 3 días de atraso termina con restos de pocos pesos de mora pendientes, y el contador no se reinicia. En la prueba con el historial real de unos 4.500 contratos, cerca de 34 % de los que terminaron pagando quedaron marcados con el contador actual, pero midiendo el atraso con el efectivo acumulado solo cerca de 17 % llegó alguna vez a 2 cuotas de atraso real (cifras del backtesting corregido del 29-oct). Además: ¿la marca "listo para recuperar" debe poder quitarse cuando el cliente se pone al día? Si su respuesta es distinta a la opción elegida, aclárela en "Otra regla".',
    excelHoy: 'El Excel no define cómo se cuentan las cuotas vencidas ni si la marca de recuperación se puede quitar.',
    opciones: [
      { codigo: 'por-deuda-acumulada', texto: 'Por deuda acumulada: cuotas vencidas = deuda vencida pendiente dividida entre la cuota (baja cuando el cliente paga de más o se pone al día)' },
      { codigo: 'por-eventos-sin-reinicio', texto: 'Por eventos, sin reinicio (como hoy): sube con cada pago incompleto y solo vuelve a cero cuando todo queda en cero' },
      { codigo: 'eventos-con-reinicio-al-pagar-completo', texto: 'Por eventos, con reinicio: el contador vuelve a cero cuando el cliente paga una cuota completa más lo vencido o se pone al día' },
      { codigo: 'otro', texto: 'Otra regla', detalle: 'Aclare también si la marca "listo para recuperar" se puede quitar al ponerse al día.', pideTexto: true },
    ],
  },

  // ── Dación y retoma ───────────────────────────────────────────────────────────
  {
    id: 'R10-MARCA-RECUPERACION',
    bloque: RECUPERACION,
    titulo: '¿Cuándo un crédito queda "listo para recuperar" (dación o retoma)?',
    contexto:
      'Hoy el crédito queda marcado "listo para recuperar" cuando llega a 2 periodos atrasados, aunque después se ponga al día. En la prueba con el historial real, esa marca distingue poco entre quienes terminan pagando y quienes se retiran: entre el 11 % y el 51 % de los retirados quedan marcados, según el motivo del retiro, y también cerca del 34 % de los que terminan pagando todo.',
    excelHoy: 'El Excel no marca créditos; la dación y la retoma se deciden caso por caso.',
    opciones: [
      { codigo: 'primera-vez', texto: 'La primera vez que llega a 2 periodos atrasados, aunque luego se ponga al día (como funciona hoy)', esExcel: true },
      { codigo: 'se-mantiene', texto: 'Solo si se mantienen 2 periodos atrasados seguidos o más de una semana' },
      { codigo: 'sin-justificacion', texto: 'Solo si hay 2 periodos atrasados y no hay una justificación vigente' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R10-VALOR-MOTO-REENTREGADA',
    bloque: RECUPERACION,
    titulo: 'Cuando una moto se entrega a un segundo cliente, ¿cuál es el valor que se financia?',
    contexto:
      'Al recuperar una moto (dación o retoma) y entregarla a otro cliente, hay que definir sobre qué valor se hace el nuevo crédito. Cada opción cambia el monto financiado, la cuota y los servicios del segundo cliente. En el comentario cuéntenos cómo se calcula hoy.',
    excelHoy: 'El Excel no contempla la entrega de una moto recuperada a un segundo cliente.',
    opciones: [
      { codigo: 'avaluo', texto: 'El valor de la moto usada según el avalúo' },
      { codigo: 'valor-libros', texto: 'El valor en libros (costo menos depreciación)' },
      { codigo: 'no-recuperado', texto: 'Lo no recuperado de la inversión original' },
      { codigo: 'reacondicionar', texto: 'Solo el costo de reacondicionarla' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

// Respuestas de Diego del 16 de octubre de 2026 (documento Preguntas-PO-Financiera).
const RESPONDIDAS_16_OCT: Record<string, Omit<Respondida, 'fecha'>> = {
  P1: { referencia: 'P-02', respuesta: 'Excel del 11 de octubre (Inputs ⑥): cobranza → mora → interés corriente → fondo de garantías → asistencia → seguro → capital.' },
  P3: { referencia: 'P-03', respuesta: 'Mora = capital vencido × tasa periódica (la misma corriente); en pagos tardíos se suman los días de atraso de la cuota (caso 9).' },
  PDOBLE: { referencia: 'P-03', respuesta: 'No: el interés corriente va sobre el capital vigente y el capital vencido paga solo mora.' },
  P7: { referencia: 'P-16', respuesta: 'Sí: en dación y retoma se cobran mora y cobranza.' },
  P2: { referencia: 'P-05', respuesta: 'Sin redondeo en el cálculo, como el Excel; solo el formato se muestra sin decimales.' },
  S1: { referencia: 'P-07', respuesta: 'Sobre el monto financiado inicial. En mora o no pago el fondo y la asistencia no se cobran; solo el seguro.' },
  S2: { referencia: 'P-07 · P-09', respuesta: 'Sobre el monto financiado, que ya descuenta el pago inicial. La inicial es opcional y la digita el asesor.' },
  S4: { referencia: 'P-17', respuesta: 'No aplica: antes del plazo límite el crédito termina en dación o retoma.' },
  A1: { referencia: 'P-13', respuesta: 'El cliente elige; si no responde, se reduce el plazo.' },
  A2: { referencia: 'P-14', respuesta: 'No es posible: nunca se recibe más dinero que el saldo del crédito.' },
  T3: { referencia: 'P-01', respuesta: 'Tasa según el catálogo por línea de crédito: la máxima legal publicada cada mes, con actualización obligatoria por un autorizador.' },
  C4: { referencia: 'P-24', respuesta: 'No tener en cuenta la hoja Validaciones.' },
  S5: { referencia: 'Excel 11 oct', respuesta: 'Se gira lo recaudado de cada servicio: el Pago FCC del mes es la suma de lo aplicado al fondo.' },
}

// Respondidas el 20 de octubre de 2026 con respuestas consistentes. El detalle de cada una está en
// el documento de respuestas de Diego. PTOPE, PCOB y PDIAS dependen de la política de gastos de
// cobranza: se contestaron, pero la política sigue pendiente.
const NOTA_COBRANZA = 'Pendiente: política de gastos de cobranza.'
const REF_20_OCT = 'Respuestas 20 oct'
const RESPONDIDAS_20_OCT: Record<string, Omit<Respondida, 'fecha'>> = {
  PTOPE: { referencia: REF_20_OCT, nota: NOTA_COBRANZA, respuesta: 'Los gastos de cobranza dependen de una política que enviará Diego; el valor (3.000 por día) es un ejemplo, debe ser configurable y solo lo puede tocar un administrador.' },
  PCOB: { referencia: REF_20_OCT, nota: NOTA_COBRANZA, respuesta: 'Cómo se cuentan los días de cobranza sin pago va dentro de la política de cobranza que enviará Diego.' },
  PDIAS: { referencia: REF_20_OCT, nota: NOTA_COBRANZA, respuesta: 'Todo depende de la periodicidad (semanal, quincenal o mensual) y se negocia por crédito: no se encaja en un solo periodo.' },
  S3: { referencia: REF_20_OCT, respuesta: 'Los servicios no se cobran por semana: se cobran según la configuración (periodicidad) del crédito; el ejemplo semanal es solo eso.' },
  S6: { referencia: REF_20_OCT, respuesta: 'Se maneja como ingreso recibido para terceros: una cuenta por pagar contra el banco, porque la financiera recauda el dinero. Código del PUC por confirmar.' },
  A4: { referencia: REF_20_OCT, respuesta: 'Siempre se respeta la prelación de Inputs; los ítems 1 a 6 (cobranza, mora, interés, fondo, asistencia, seguro) no se cobran por adelantado y el excedente va solo a capital.' },
  A5: { referencia: REF_20_OCT, respuesta: 'Un abono extra recalcula la cuota o el plazo, pero no altera la tasa del crédito.' },
  A6: { referencia: REF_20_OCT, respuesta: 'El prepago total cobra interés corriente por los días transcurridos desde la última cuota (sin comentario; por confirmar).' },
  T1: { referencia: REF_20_OCT, respuesta: 'El cambio de tasa aplica desde la cuota siguiente, respetando la periodicidad del crédito.' },
  T2: { referencia: REF_20_OCT, respuesta: 'El margen de usura se da en puntos porcentuales de la E.A.: 1 % equivale a 100 puntos básicos.' },
  T4: { referencia: REF_20_OCT, respuesta: 'La tasa no vuelve a la pactada: si la usura baja, la tasa sigue bajando respetando el margen; si sube, se queda como está.' },
  R1: { referencia: REF_20_OCT, respuesta: 'Es un tema de terminología: dación es cuando el avalúo es menor al saldo (el diferencial se cobra al fondo de garantías); retoma, cuando es mayor y se devuelve dinero.' },
  R3: { referencia: REF_20_OCT, respuesta: 'La moto entra al inventario por el avalúo y la diferencia se ajusta después (sin comentario; por confirmar).' },
  R4: { referencia: REF_20_OCT, respuesta: 'Interés completo en la semana del evento, como el Excel (sin comentario; por confirmar).' },
  C1: { referencia: REF_20_OCT, respuesta: 'La causación sigue el plan normal (caso 1), respetando la periodicidad pactada.' },
  C2: { referencia: REF_20_OCT, nota: 'Pendiente: PUC que enviará por correo (ver CON-1).', respuesta: 'Los códigos del PUC los enviará por correo; quedan pendientes.' },
  C3: { referencia: REF_20_OCT, respuesta: 'El pago inicial lo recauda el concesionario y no afecta a la fábrica de crédito; se guarda para auditoría y para la simulación de la oferta comercial.' },
  X3: { referencia: REF_20_OCT, respuesta: 'Se refería a dación (caso 3) o retoma (caso 4).' },
}

// Respondidas en la ronda 3 (Diego, 20 de octubre de 2026, 15:54), ya contrastadas. Cuando hay comentario,
// el resumen es el del comentario. Las que dependen de un documento de Diego llevan nota y no cuentan como
// cerradas; las que se volvieron a preguntar en la ronda 4 quedan como reemplazadas.
const REF_RONDA_3 = 'Ronda 3'
const RESPONDIDAS_RONDA_3: Record<string, Omit<Respondida, 'fecha'>> = {
  'PPER': { referencia: REF_RONDA_3, respuesta: 'Se ofrecen semanal, quincenal y mensual según la negociación; la tasa del periodo es la conversión financiera de la E.A. (mensual 12, semanal 52, quincenal 24; el 24 se confirma en R4-QUIN).' },
  'PPER-2': { referencia: REF_RONDA_3, respuesta: 'El plazo se pacta en número de cuotas según la periodicidad, con un máximo de 24 meses.' },
  'PPER-3': { referencia: REF_RONDA_3, respuesta: 'Si se pacta en meses, el número de cuotas se redondea hacia abajo: ROUNDDOWN(meses × periodos/12).' },
  'PPER-4': { referencia: REF_RONDA_3, respuesta: 'Quincenal y mensual entran al catálogo; la periodicidad diaria se retira.' },
  'PPER-5': { referencia: REF_RONDA_3, respuesta: 'En mensual, la mora se cuenta por los días reales del mes.' },
  'PPER-6': { referencia: REF_RONDA_3, respuesta: 'El plazo límite se expresa en periodos de la periodicidad del crédito.' },
  'PPER-7': { referencia: REF_RONDA_3, respuesta: 'En un prepago a mitad de periodo se cobran los días transcurridos.' },
  'PPER-10': { referencia: REF_RONDA_3, respuesta: 'La periodicidad no cambia durante el crédito; si hace falta, se liquida y se abre uno nuevo.' },
  'CAL-1': { referencia: REF_RONDA_3, respuesta: 'La cuota es a tiempo hasta el fin del martes; el atraso empieza el miércoles (día 1).' },
  'CAL-2': { referencia: REF_RONDA_3, respuesta: 'Sin manejo de festivos.' },
  'CAL-3': { referencia: REF_RONDA_3, respuesta: 'El martes es fijo para todos los créditos; la primera fecha se pacta en la oferta.' },
  'SRV-1': { referencia: REF_RONDA_3, respuesta: 'En un prepago se giran a los terceros solo los periodos causados, sin devolución.' },
  'SRV-2': { referencia: REF_RONDA_3, respuesta: 'Si un abono acorta el plazo, la cobertura de seguro y fondo termina con el nuevo plazo.' },
  'SRV-3': { referencia: REF_RONDA_3, respuesta: 'La última cuota lleva los servicios completos.' },
  'SRV-4': { referencia: REF_RONDA_3, respuesta: 'Una cuenta por pagar por tercero y el IVA en su propia cuenta.' },
  'ABN-1': { referencia: REF_RONDA_3, respuesta: 'El equipo arma el caso 13 (abono extra con pendientes) y Diego valida los valores.' },
  'ABN-2': { referencia: REF_RONDA_3, respuesta: 'El excedente del abono cubre primero el capital vencido más antiguo y después el vigente.' },
  'ABN-3': { referencia: REF_RONDA_3, respuesta: 'Sin límite de abonos extra.' },
  'ABN-4': { referencia: REF_RONDA_3, respuesta: 'Pagar antes del martes el valor exacto de una cuota ya causada es pago corriente, no anticipo; lo que supere ese valor es abono extra.' },
  'ABN-5': { referencia: REF_RONDA_3, respuesta: 'Cada abono a menor cuota recalcula la cuota sobre las cuotas restantes.' },
  'ABN-6': { referencia: REF_RONDA_3, respuesta: 'El prepago no tiene costo; paz y salvo y liberación de la prenda en 30 días.' },
  'USU-1': { referencia: REF_RONDA_3, respuesta: 'La nueva usura rige desde la cuota siguiente a la publicación; se corrige el Excel.' },
  'USU-2': { referencia: REF_RONDA_3, respuesta: 'La actualiza alguien de riesgos o de la dirección financiera.' },
  'USU-4': { referencia: REF_RONDA_3, respuesta: 'Hay una usura por línea de crédito: la que publica la Superfinanciera el último día hábil de cada mes.' },
  'USU-5': { referencia: REF_RONDA_3, respuesta: 'Se recalculan todos los créditos vigentes, con aprobación del lote.' },
  'USU-6': { referencia: REF_RONDA_3, respuesta: 'Cuando la tasa baja, siempre se mantiene la misma cuota y baja el plazo (modalidad del caso 10).' },
  'USU-7': { referencia: REF_RONDA_3, respuesta: 'Solo cambian la tasa la usura y la ley o regulación.' },
  'REC-1': { referencia: REF_RONDA_3, respuesta: 'El fondo de garantías cubre todo el faltante de la dación.' },
  'REC-2': { referencia: REF_RONDA_3, respuesta: 'El fondo cubre todos los conceptos: capital, intereses, mora, servicios y cobranza.' },
  'REC-3': { referencia: REF_RONDA_3, respuesta: 'Si el fondo no alcanza, queda una cuenta por cobrar al cliente y pasa a cobro jurídico.' },
  'REC-4': { referencia: REF_RONDA_3, respuesta: 'En la retoma, primero se compensan otras obligaciones del cliente y se le devuelve el resto.' },
  'REC-5': { referencia: REF_RONDA_3, respuesta: 'El excedente se transfiere menos los costos de la retoma, con soporte.' },
  'REC-7': { referencia: REF_RONDA_3, respuesta: 'Al llegar al plazo límite con saldo, la recuperación (dación o retoma) es obligatoria.' },
  'REC-8': { referencia: REF_RONDA_3, respuesta: 'La semana del evento cuenta como vencida.' },
  'CON-2': { referencia: REF_RONDA_3, respuesta: 'Mismas cuentas del PUC con un auxiliar por línea de crédito.' },
  'CON-3': { referencia: REF_RONDA_3, respuesta: 'El CRM entrega cada pago asociado a su crédito.' },
  'ROL-2': { referencia: REF_RONDA_3, respuesta: 'Todos los parámetros del producto son sensibles.' },
  'ROL-3': { referencia: REF_RONDA_3, respuesta: 'Un cambio de parámetro rige solo para créditos nuevos, salvo la usura, que recalcula los vigentes desde la cuota siguiente.' },
  'ROL-4': { referencia: REF_RONDA_3, respuesta: 'El administrador cambia de inmediato, con bitácora (quién, qué, cuándo), sin segundo aprobador.' },
  'ROL-5': { referencia: REF_RONDA_3, respuesta: 'El siguiente alcance es el motor de scoring, antes de la fábrica de créditos.' },
  'COB-1': { referencia: REF_RONDA_3, nota: 'Pendiente: política de gastos de cobranza.', respuesta: 'Diego enviará la política completa de gastos de cobranza; esta decisión va dentro de ella.' },
  'COB-2': { referencia: REF_RONDA_3, nota: 'Pendiente: política de gastos de cobranza.', respuesta: 'Diego enviará la política completa de gastos de cobranza; esta decisión va dentro de ella.' },
  'COB-3': { referencia: REF_RONDA_3, nota: 'Pendiente: política de gastos de cobranza.', respuesta: 'Diego enviará la política completa de gastos de cobranza; esta decisión va dentro de ella.' },
  'CON-1': { referencia: REF_RONDA_3, nota: 'Pendiente: PUC en Excel.', respuesta: 'Diego enviará el plan de cuentas (PUC) en un Excel por correo.' },
  'PPER-1': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-MENSUAL-DIA', nota: 'Reemplazada por R4-MENSUAL-DIA.', respuesta: 'Quincenal: se paga el 5 y el 20. Mensual: "el 5 o el primer día del mes"; falta saber si es fija para todos o por crédito.' },
  'USU-3': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-USURA-PLAZO', nota: 'Reemplazada por R4-USURA-PLAZO.', respuesta: 'Si nadie autoriza, la usura se aplica sola; choca con USU-5 (el lote espera aprobación), así que falta el plazo.' },
  'USU-8': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-AVISO-CLIENTE', nota: 'Reemplazada por R4-AVISO-CLIENTE.', respuesta: 'Los servicios (fondo, asistencia, seguro) no cambian con la tasa. Dijo que no se avisa al cliente; falta confirmarlo con legal.' },
  'CON-4': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-COBRANZA-CONTABLE', nota: 'Reemplazada por R4-COBRANZA-CONTABLE.', respuesta: 'Los gastos de cobranza no son ingreso: son compensación de gastos reales; falta el tratamiento contable.' },
  'REC-6': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-PERITO', nota: 'Reemplazada por R4-PERITO.', respuesta: 'Valor de dación o retoma = guía Fasecolda × 65 %, con perito externo como segunda opción; falta cuándo aplica el perito.' },
  'ROL-1': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-SUPLENTE', nota: 'Reemplazada por R4-SUPLENTE.', respuesta: 'Un solo administrador, sin suplente; falta qué pasa si no está.' },
  'A3': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-A3', nota: 'Reemplazada por R4-A3.', respuesta: 'Habló solo de la prelación; no dijo si hay un mínimo.' },
  'T5': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-T5', nota: 'Reemplazada por R4-T5.', respuesta: 'Pidió investigar las cláusulas aceleratorias; no escogió un saldo.' },
  'R2': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-R2', nota: 'Reemplazada por R4-R2.', respuesta: 'Dijo que aún no tiene definido el valor.' },
  'C5': { referencia: REF_RONDA_3, reemplazadaPor: 'R4-C5', nota: 'Reemplazada por R4-C5.', respuesta: 'Marcó "incluye GPS y gastos comerciales" pero su detalle dice "moto + alistamiento"; se contradicen.' },
}

// Respondidas en la ronda 4 (Diego, 21 de octubre de 2026, 17:21), ya contrastadas. El resumen es la respuesta
// VÁLIDA (el comentario o detalle manda sobre la opción marcada). R4-T5 la contestó Diego por documento (RESPONDIDAS_22_OCT); R4-CASO13 cambió la regla y se vuelve a validar en la ronda 5 (P5-CASO13).
const REF_RONDA_4 = 'Ronda 4'
const RESPONDIDAS_RONDA_4: Record<string, Omit<Respondida, 'fecha'>> = {
  'R4-QUIN': { referencia: REF_RONDA_4, respuesta: 'La quincena tiene 24 periodos al año (el 104 era un error).' },
  'R4-MENSUAL-DIA': { referencia: REF_RONDA_4, respuesta: 'La mensual vence el día 5 de cada mes, igual para todos; la primera cuota se prorratea entre el desembolso y el próximo 5 (el cómo, en la ronda 5).' },
  'R4-PLAZO-LINEA': { referencia: REF_RONDA_4, respuesta: 'Tope de 24 meses para todas las líneas en la primera versión, parametrizable; a futuro puede crecer.' },
  'R4-PLAZO-LIMITE': { referencia: REF_RONDA_4, respuesta: 'El plazo límite de recuperación es de 24 meses, convertidos a periodos según la periodicidad (desde cuándo se cuenta, en la ronda 5).' },
  'R4-A3': { referencia: REF_RONDA_4, respuesta: 'No hay valor mínimo para el abono extra.' },
  'R4-PAGO-SIN-CUOTA': { referencia: REF_RONDA_4, respuesta: 'Solo antes de la primera cuota no hay cuota causada; después un pago cubre la cuota causada y lo que sobre es abono extra (ABN-4).' },
  'R4-CASO13': { referencia: REF_RONDA_4, reemplazadaPor: 'P5-CASO13', nota: 'Reemplazada por P5-CASO13.', respuesta: 'Se paga todo lo vencido, pero el sobrante (1.182.645,20) vuelve a pasar por la prelación de las 7 líneas; solo el resto va a capital. Cambia D21/D30.' },
  'R4-USURA-PLAZO': { referencia: REF_RONDA_4, respuesta: 'Si nadie autoriza, la usura se aplica sola 1 día hábil después de su publicación, también al lote de vigentes.' },
  'R4-AVISO-CLIENTE': { referencia: REF_RONDA_4, respuesta: 'No se avisa al cliente cuando cambia la tasa (decisión del dueño de producto; conviene validarla con legal).' },
  'R4-R2': { referencia: REF_RONDA_4, respuesta: 'En la recuperación se descuenta el costo real con soporte (grúa, bodegaje, avalúo, trámites), en dación y en retoma.' },
  'R4-PERITO': { referencia: REF_RONDA_4, respuesta: 'El perito externo se usa cuando la moto está en Fasecolda pero su estado real es de alto deterioro; en lo demás, Fasecolda × 65 %.' },
  'R4-FONDO-TOPE': { referencia: REF_RONDA_4, respuesta: 'El fondo de garantías no tiene tope por crédito.' },
  'R4-C5': { referencia: REF_RONDA_4, respuesta: 'El pago inicial se resta del valor total (moto + alistamiento + GPS + gastos comerciales); el GPS y los gastos comerciales son parte del alistamiento.' },
  'R4-COBRANZA-CONTABLE': { referencia: REF_RONDA_4, respuesta: 'Los gastos de cobranza se registran como ingresos no operacionales, para que no se imputen como mayor interés de financiación (PUC clase 42).' },
  'R4-SUPLENTE': { referencia: REF_RONDA_4, respuesta: 'Se nombra un suplente con los mismos permisos y la misma bitácora.' },
}

// Respondidas por documento (Diego, 22 de octubre de 2026, "rptas software.docx"), fuera del cuestionario. El resumen
// es la respuesta VÁLIDA. PPER-8 sigue pendiente de la política de gastos de cobranza. P5-LIMITE-DESDE queda
// reemplazada por R6-LIMITE-CORTO porque X4 la contesta solo en parte. Lo no seguro va a la ronda 6.
const REF_22_OCT = 'Documento 22 oct'
const RESPONDIDAS_22_OCT: Record<string, Omit<Respondida, 'fecha'>> = {
  'R4-T5': { referencia: REF_22_OCT, respuesta: 'La cuota se recalcula sobre el capital vigente; lo vencido se cobra aparte (está prohibido liquidar intereses sobre intereses).' },
  X1: { referencia: REF_22_OCT, respuesta: 'Todas las operaciones tienen servicios complementarios; el Excel solo los simuló en una operación como ejemplo.' },
  'COB-4': { referencia: REF_22_OCT, respuesta: 'Los gastos de cobranza solo se cobran mientras el cliente esté en mora; si se pone al día o termina de pagar, no se liquidan.' },
  'COB-5': { referencia: REF_22_OCT, respuesta: 'Los exonera el director financiero o el gerente, con justificación y aprobando directamente en el software.' },
  'COB-6': { referencia: REF_22_OCT, respuesta: 'La tarifa no está regulada: el cobro vale si el contrato de mutuo dice cuándo se causa y cuánto. Los 3.000 son un ejemplo; el valor real está pendiente y cambia en el tiempo. Un responsable activa la cobranza crédito por crédito (cerrada en la ronda 7: R7-COBRANZA-ACTIVA, D56).' },
  'PPER-8': { referencia: REF_22_OCT, nota: 'Pendiente: política de gastos de cobranza.', respuesta: 'Sin respuesta: dijo que este tema está pendiente de definir y es de los gastos de cobranza.' },
  'PPER-9': { referencia: REF_22_OCT, respuesta: 'No hay días específicos: la política es ejecutar la dación o la retoma luego de 2 cuotas atrasadas, en periodos de la periodicidad pactada (D54: el motor solo marca; el caso 11 se cerró en la ronda 7: R7-RECUP-VS-CASO11, D57).' },
  X4: { referencia: REF_22_OCT, respuesta: 'El plazo límite del caso 8 se amplía a 104 cuotas (24 meses), según el recálculo; en cualquier momento puede darse la retoma o la dación.' },
  'P5-LIMITE-DESDE': { referencia: REF_22_OCT, reemplazadaPor: 'R6-LIMITE-CORTO', nota: 'Reemplazada por R6-LIMITE-CORTO.', respuesta: 'X4 la contesta en parte: el límite es de 104 cuotas (24 meses) desde el desembolso; falta el caso de un crédito de menos de 24 meses.' },
}

// Ronda 11 (30 oct 2026): cuatro huecos que dejaron las respuestas de la ronda 9 (seguro todo riesgo y suspensión de servicios). Aún no tienen clave de motor.
const RONDA_11: Pregunta[] = [
  // ── Servicios complementarios ─────────────────────────────────────────────────
  {
    id: 'R11-SEGUROS-TRAS-SUSPENSION',
    bloque: SERVICIOS,
    titulo: 'Tras 2 periodos atrasados, cuando "solo se causa el seguro", ¿se siguen causando los dos seguros (vida y todo riesgo) o solo uno?',
    contexto:
      'En la ronda 8 nos dijo que después de 2 periodos atrasados solo se causa el seguro, y en la ronda 9 que el seguro todo riesgo es uno nuevo que se suma al seguro de vida. Ahora hay dos seguros y falta saber cuál sigue causándose cuando se suspenden el fondo de garantías y la asistencia. Mientras usted responde, el motor causará los dos seguros (supuesto provisional).',
    excelHoy: 'El Excel no suspende servicios por atraso y no tiene seguro todo riesgo.',
    opciones: [
      { codigo: 'ambos-seguros', texto: 'Se siguen causando los dos seguros: el de vida y el todo riesgo' },
      { codigo: 'solo-vida', texto: 'Solo se sigue causando el seguro de vida' },
      { codigo: 'solo-todo-riesgo', texto: 'Solo se sigue causando el seguro todo riesgo' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R11-BASE-FINANCIACION-INICIAL',
    bloque: SERVICIOS,
    titulo: 'El 0,3 % mensual del seguro todo riesgo es "sobre la financiación inicial": ¿qué monto es esa base?',
    contexto:
      'Usted pactó el seguro todo riesgo como un porcentaje mensual de 0,3 % sobre la financiación inicial. Hoy el motor calcula los servicios sobre el monto financiado. Falta saber si la base es el monto financiado a secas (valor de la moto menos la cuota inicial) o si incluye los servicios y gastos que también se financian. Con una base mayor, el seguro cobra más cada mes. Ejemplo ilustrativo: si la moto vale 6.000.000 y la cuota inicial es 1.000.000, el monto financiado es 5.000.000 y el 0,3 % da 15.000 al mes; si además se financian 400.000 de servicios y gastos, la base es 5.400.000 y el 0,3 % da 16.200 al mes (sin IVA).',
    excelHoy: 'El Excel no tiene seguro todo riesgo; el seguro de vida se calcula sobre el monto financiado.',
    opciones: [
      { codigo: 'monto-financiado', texto: 'El monto financiado a secas (valor de la moto menos la cuota inicial)', detalle: 'Es la base con que el motor calcula hoy el seguro de vida.' },
      { codigo: 'incluye-servicios-gastos', texto: 'El monto financiado más los servicios y gastos que se financian', detalle: 'Indique en el comentario cuáles conceptos se suman.' },
      { codigo: 'otro', texto: 'Otra base', pideTexto: true },
    ],
  },
  {
    id: 'R11-CONTABILIDAD-SEGURO-IVA',
    bloque: SERVICIOS,
    titulo: 'En la contabilidad, ¿el seguro todo riesgo es ingreso propio o un pasivo a pagar a la aseguradora? ¿Y el IVA es IVA generado?',
    contexto:
      'Usted indicó que si el seguro da $10.000 el cobro al cliente es $11.900, y que la contabilidad debe segmentar el seguro y el IVA. Para armar los asientos falta saber a qué cuenta va cada parte: el seguro puede ser un ingreso de la financiera o un valor que se debe a la aseguradora (cuenta por pagar a terceros), y el IVA puede ser IVA generado por pagar a la DIAN. Hoy el motor deja las cuentas de los servicios como provisionales hasta tener el PUC.',
    excelHoy: 'El Excel no segmenta el IVA; el caso 1 llama a los servicios "CxP servicios a terceros" y los casos 8 y 9 "Servicios complementarios".',
    opciones: [
      { codigo: 'pasivo-aseguradora-iva-generado', texto: 'El seguro es un pasivo a pagar a la aseguradora y el IVA es IVA generado' },
      { codigo: 'ingreso-propio-iva-generado', texto: 'El seguro es ingreso propio de la financiera y el IVA es IVA generado' },
      { codigo: 'otro', texto: 'Otro tratamiento contable', detalle: 'Indique las cuentas en el comentario.', pideTexto: true },
      { codigo: 'consulto-contabilidad', texto: 'Lo consulto con contabilidad y respondo después', detalle: 'El motor deja las cuentas provisionales hasta tener la respuesta.' },
    ],
  },
  {
    id: 'R11-PERIODIZACION-SEGURO',
    bloque: SERVICIOS,
    titulo: 'El 0,3 % es mensual y "se paga igual que el de vida": ¿se convierte a semanal y quincenal de la misma forma que el seguro de vida?',
    contexto:
      'Los servicios se pactan por mes pero se cobran por periodo del crédito. El motor convierte el seguro de vida de mensual a semanal o quincenal de una forma fija. Entendemos que el seguro todo riesgo usa la misma conversión, de modo que el 0,3 % mensual se reparte igual que el seguro de vida en créditos semanales, quincenales y mensuales. Necesitamos su confirmación.',
    excelHoy: 'El Excel convierte el seguro de vida de mensual a semanal dividiendo entre 4,333; no tiene seguro todo riesgo.',
    opciones: [
      { codigo: 'igual-que-vida', texto: 'Sí: el 0,3 % mensual se convierte a semanal y quincenal igual que el seguro de vida' },
      { codigo: 'otra-conversion', texto: 'No: tiene otra forma de conversión', detalle: 'Explique la conversión en el comentario.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

// Ronda 12 (31 oct 2026): detalles que dejaron las respuestas de Diego a las rondas 10 y 11 (docs/respuestas-diego-2026-10-31-ronda10-11.md).
const RONDA_12: Pregunta[] = [
  {
    id: 'R12-PRIMERA-CUOTA-DETALLE',
    bloque: PAGOS,
    titulo: 'Primera cuota proporcional a los días: ¿qué pasa con el capital y los servicios que esa cuota no cobra?',
    contexto:
      'Usted indicó que la primera cuota se cobra proporcional a los días, entera (capital, interés y servicios), como en el sistema actual. Ejemplo: con 3 días de 7, el cliente paga 3/7 de la cuota, 96.000 de 225.000. Hoy el motor prorratea solo el interés y cobra completos el capital y los servicios. Si la cuota entera se prorratea, quedan sin cobrar 4/7 del capital y de los servicios de esa primera cuota (129.000 en el ejemplo). Necesitamos saber qué se hace con ellos para no cambiar el plan de pagos sin querer.',
    excelHoy: 'El Excel no prorratea la primera cuota; el motor prorratea solo el interés (D48).',
    opciones: [
      { codigo: 'se-pierden', texto: 'No se cobran después: el cliente solo paga la parte proporcional y el plan sigue igual (la última cuota queda con el saldo)', detalle: 'El capital no cobrado queda en el saldo y se paga en la última cuota.' },
      { codigo: 'se-difieren', texto: 'Se reparten en las cuotas siguientes: el capital no cobrado se suma al saldo y se recalcula la cuota' },
      { codigo: 'solo-interes-y-servicios', texto: 'Se prorratean el interés y los servicios, pero el capital va completo' },
      { codigo: 'otro', texto: 'Otra regla', detalle: 'Aclare también qué pasa si la entrega es más de un periodo antes del primer vencimiento.', pideTexto: true },
    ],
  },
  {
    id: 'R12-IVA-FONDO-ASISTENCIAS',
    bloque: SERVICIOS,
    titulo: 'El IVA del fondo de garantías y de las asistencias, ¿también se segmenta en la contabilidad como el del seguro?',
    contexto:
      'Para el seguro todo riesgo usted indicó que la contabilidad segmenta el seguro (10.000), el IVA por pagar por seguros (1.900) y la deuda con la aseguradora (11.900), y que el IVA nunca es responsabilidad de la financiera frente a la DIAN. Hoy el fondo de garantías y las asistencias llevan el 19 % de IVA incluido en su valor, en una sola cuenta ("IVA incl."), sin separar el IVA. Necesitamos saber si esos dos servicios se tratan igual que el seguro.',
    excelHoy: 'El Excel deja el IVA del fondo y de las asistencias incluido en su valor, en una sola cuenta.',
    opciones: [
      { codigo: 'igual-que-seguro', texto: 'Sí: se segmenta el servicio y su IVA, y el IVA nunca es de la financiera frente a la DIAN' },
      { codigo: 'iva-incluido', texto: 'No: el IVA sigue incluido en su cuenta, como hoy' },
      { codigo: 'otro', texto: 'Otro tratamiento', detalle: 'Indique las cuentas en el comentario.', pideTexto: true },
    ],
  },
  // Detalles de R10-CONTADOR-VENCIDAS (servicios siempre y cobranza por cociente, D70 a D72). El motor ya aplica el
  // supuesto indicado en cada una; la respuesta lo confirma o lo cambia.
  {
    id: 'R12-COBRANZA-SALDO-MORA',
    bloque: PAGOS,
    titulo: 'Cobranza por cociente: ¿qué entra en el "saldo total en mora", es estrictamente más de 2 y cuándo se mide?',
    contexto:
      'Usted indicó que la cobranza se ejecuta cuando el saldo total en mora dividido entre el valor total de la cuota es mayor que 2, y que con abonos parciales que no llegan a 2 cuotas no hay cobranza pero sí interés de mora. Para calcularlo el motor supone tres cosas: (1) el saldo en mora es todo lo pendiente: capital vencido, interés corriente, servicios, interés de mora y la cobranza ya cobrada; (2) debe ser estrictamente mayor que 2: quien debe exactamente 2 cuotas no paga cobranza; (3) se mide al cierre de cada periodo (que es el inicio del siguiente) y la cobranza se cobra en ese periodo siguiente, sin mirar si el cliente paga o no. Ejemplo: si deja de pagar desde la semana 1, al cerrar la semana 2 debe 2 cuotas más la mora de la semana 2 (más de 2): la semana 3 cobra 40.000 y la 4 otros 40.000. Si el saldo en mora fuera solo lo de las cuotas (sin mora ni cobranza), con exactamente 2 cuotas no cobraría hasta la semana 4.',
    excelHoy: 'El Excel cobra 3.000 por día de atraso en cada pago tardío; no usa un cociente.',
    opciones: [
      { codigo: 'todo-pendiente-estricto', texto: 'Todo lo pendiente (con mora y cobranza), estrictamente más de 2, medido al cierre de cada periodo (lo que hace el motor)' },
      { codigo: 'solo-cuotas-estricto', texto: 'Solo lo que fue cuota (capital, interés y servicios vencidos), estrictamente más de 2' },
      { codigo: 'todo-pendiente-desde-2', texto: 'Todo lo pendiente, desde 2 cuotas (2 o más)' },
      { codigo: 'otro', texto: 'Otra regla', detalle: 'Aclare qué entra en el saldo, si es más de 2 o desde 2, y cuándo se mide.', pideTexto: true },
    ],
  },
  {
    id: 'R12-COBRANZA-DENOMINADOR',
    bloque: PAGOS,
    titulo: 'Cobranza por cociente: ¿cuál es el "valor total de la cuota" cuando la cuota cambia?',
    contexto:
      'El motor divide entre la cuota vigente del periodo más los servicios por cuota (fondo, asistencia y seguros), redondeada al peso. Si el cliente hizo un abono a menor cuota o cambió la tasa, la cuota baja o sube y con ella el umbral: con una cuota menor, la misma deuda pesa más cuotas y la cobranza llega antes. Falta saber si se usa la cuota vigente (supuesto del motor) o la cuota pactada al originar el crédito.',
    excelHoy: 'El Excel no usa un cociente para la cobranza.',
    opciones: [
      { codigo: 'cuota-vigente', texto: 'La cuota vigente del periodo más los servicios (lo que hace el motor)' },
      { codigo: 'cuota-pactada', texto: 'La cuota pactada al originar el crédito más los servicios, aunque la cuota cambie después' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R12-COBRANZA-PERIODICIDADES',
    bloque: PAGOS,
    titulo: 'Cobranza por cociente: ¿el umbral de 2 cuotas es el mismo en créditos semanales, quincenales y mensuales?',
    contexto:
      'Con el umbral de 2 cuotas, un crédito semanal llega a cobranza con unas 2 semanas de atraso, uno quincenal con un mes y uno mensual con dos meses. El motor usa 2 en las tres periodicidades y cobra 40.000 por periodo en las tres (el valor lo define el director financiero). Falta saber si el umbral o el valor cambian según la periodicidad.',
    excelHoy: 'El Excel solo modela créditos semanales.',
    opciones: [
      { codigo: 'igual-en-todas', texto: 'Igual en las tres: más de 2 cuotas y el mismo valor por periodo (lo que hace el motor)' },
      { codigo: 'por-dias', texto: 'El umbral se mide en días de atraso, igual para todas', detalle: 'Indique los días en el comentario.', pideTexto: true },
      { codigo: 'otro', texto: 'Otro umbral o valor por periodicidad', pideTexto: true },
    ],
  },
  {
    id: 'R12-MARCA-POR-COCIENTE',
    bloque: RECUPERACION,
    titulo: 'La marca "listo para recuperar", ¿se sigue dando por eventos o también por el cociente de 2 cuotas?',
    contexto:
      'La cobranza ahora se decide con el cociente saldo en mora / cuota total. La marca "listo para recuperar" sigue como usted la confirmó: la primera vez que el crédito llega a 2 periodos atrasados, contando eventos (cada pago incompleto o sin pago suma 1) y aunque luego se ponga al día. Con dos pagos casi completos el contador llega a 2 y el crédito queda marcado aunque deba mucho menos de 2 cuotas, y entonces la marca y la cobranza ya no coinciden.',
    excelHoy: 'El Excel no marca créditos para recuperación.',
    opciones: [
      { codigo: 'por-eventos', texto: 'Por eventos, como hoy: 2 periodos atrasados, aunque deba menos de 2 cuotas' },
      { codigo: 'por-cociente', texto: 'Por el cociente: se marca cuando el saldo en mora supera 2 cuotas totales, igual que la cobranza' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R12-SERVICIOS-CIERRE',
    bloque: RECUPERACION,
    titulo: 'En la dación o la retoma, ¿qué pasa con los servicios del periodo del cierre y con los cobrados que nunca se recaudaron?',
    contexto:
      'Usted indicó que en la dación o la retoma se suspenden por completo los servicios porque se cierra el crédito. El motor supone que el periodo en que se recibe la moto ya no causa fondo, asistencia ni seguros. De los servicios que quedaron pendientes de periodos anteriores, la parte que alcanza a cubrir el valor de la moto se registra como recaudo efectivo para terceros; la parte que no alcanza (la cubre el faltante a cargo del fondo de garantías) se extingue contra la cuenta por cobrar de cada servicio, como en el Excel. Falta saber si el periodo del cierre causa servicios y si los no recaudados se llevan a cuentas de orden o se le pagan igual al tercero.',
    excelHoy: 'El Excel causa el seguro en la semana del cierre y extingue todos los servicios pendientes contra sus cuentas por cobrar.',
    opciones: [
      { codigo: 'sin-servicios-cierre-cuentas-orden', texto: 'El periodo del cierre no causa servicios; los no recaudados van a cuentas de orden y no se le pagan al tercero' },
      { codigo: 'sin-servicios-cierre-se-pagan', texto: 'El periodo del cierre no causa servicios; los no recaudados se le pagan igual al tercero (con el fondo de garantías)' },
      { codigo: 'cierre-causa-servicios', texto: 'El periodo del cierre sí causa los servicios; se suspenden desde el siguiente' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R12-SERVICIOS-DESPUES-PLAZO',
    bloque: SERVICIOS,
    titulo: '"El cliente siempre paga los servicios": ¿también después de la última cuota pactada, mientras siga debiendo?',
    contexto:
      'Un cliente atrasado puede seguir debiendo después de la fecha de su última cuota. Hoy el motor causa los servicios solo dentro del plazo pactado: después de la última cuota sigue la mora sobre el capital vencido, pero no se causan más fondo, asistencia ni seguros. Si los servicios siguen mientras haya deuda, el cliente paga más por cada periodo adicional y el tercero recibe más.',
    excelHoy: 'El Excel no causa servicios después de la última cuota.',
    opciones: [
      { codigo: 'solo-dentro-del-plazo', texto: 'Solo dentro del plazo pactado (lo que hace el motor)' },
      { codigo: 'mientras-haya-deuda', texto: 'Mientras el crédito siga con deuda, también después de la última cuota' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R12-VALOR-EXIGIBLE',
    bloque: PAGOS,
    titulo: 'El valor a pagar que se le muestra al cliente, ¿incluye lo que tiene pendiente o solo la cuota del periodo?',
    contexto:
      'Usted confirmó que el capital no cubierto queda vencido, se suma a la cuota siguiente y genera mora. El motor aplica cada pago primero a lo pendiente (cobranza, mora, interés, servicios y capital vencido) y después a la cuota del periodo. Falta saber qué se le muestra al cliente como valor a pagar en el periodo: la cuota del periodo más todo lo pendiente (lo que necesita para quedar al día) o solo la cuota del periodo.',
    excelHoy: 'El Excel muestra la cuota del periodo; lo pendiente va en columnas aparte.',
    opciones: [
      { codigo: 'cuota-mas-pendiente', texto: 'La cuota del periodo más todo lo pendiente: lo que necesita para quedar al día' },
      { codigo: 'solo-cuota', texto: 'Solo la cuota del periodo, y lo pendiente aparte' },
      { codigo: 'otro', texto: 'Otra forma de mostrarlo', pideTexto: true },
    ],
  },
  {
    id: 'R12-GIRO-TERCEROS',
    bloque: SERVICIOS,
    titulo: '¿Cada cuánto se gira a los terceros (fondo, asistencia, aseguradoras) lo recaudado por sus servicios?',
    contexto:
      'Con la regla de que la cuenta con el tercero solo nace cuando hay recaudo efectivo, el motor acumula lo recaudado de cada servicio y lo gira al tercero al cerrar cada mes (o al terminar el crédito), como el Excel. Falta saber si el giro es mensual para todos los terceros o tiene otra frecuencia.',
    excelHoy: 'El Excel gira al cerrar cada mes lo recaudado del fondo de garantías en el mes.',
    opciones: [
      { codigo: 'mensual', texto: 'Mensual, al cerrar cada mes, para todos los terceros (lo que hace el motor)' },
      { codigo: 'por-tercero', texto: 'Depende del tercero', detalle: 'Indique la frecuencia de cada uno en el comentario.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra frecuencia', pideTexto: true },
    ],
  },
  {
    id: 'R12-CUENTA-TERCEROS',
    bloque: CONTABILIDAD,
    titulo: '¿En qué cuenta del PUC se registran los servicios recaudados por cuenta de terceros?',
    contexto:
      'Usted indicó que la cuenta por pagar a los terceros solo se registra cuando hay recaudo efectivo. El motor registra el fondo de garantías, la asistencia y el seguro de vida recaudados en "Ingresos recibidos para terceros" (PUC 2815, provisional); el seguro todo riesgo y su IVA siguen en "CxP seguros" e "IVA por pagar por seguros", como usted indicó en la ronda 11. El Excel usaba "CxP servicios a terceros". Necesitamos la cuenta definitiva.',
    excelHoy: 'El Excel usa "CxP servicios a terceros" (caso 1) y "Servicios complementarios" (casos 8 y 9).',
    opciones: [
      { codigo: 'ingresos-recibidos-para-terceros', texto: 'Ingresos recibidos para terceros (PUC 2815)' },
      { codigo: 'cxp-terceros', texto: 'Una cuenta por pagar a terceros (PUC 23)', detalle: 'Indique la subcuenta en el comentario.' },
      { codigo: 'otro', texto: 'Otra cuenta', pideTexto: true },
      { codigo: 'consulto-contabilidad', texto: 'Lo consulto con contabilidad y respondo después' },
    ],
  },
]

// Ronda 13 (1 nov 2026): lo que quedó ambiguo en las respuestas de Diego a la ronda 12 (docs/respuestas-diego-2026-11-01-ronda12.md).
// El motor ya aplica el supuesto indicado en cada una ("lo que hace el motor"); la respuesta lo confirma o lo cambia.
const RONDA_13: Pregunta[] = [
  {
    id: 'R13-COBRANZA-TRAS-MARCA',
    bloque: PAGOS,
    titulo: 'Crédito ya marcado "listo para recuperar": si abona y baja de 2 cuotas, ¿se sigue cobrando la cobranza?',
    contexto:
      'Usted indicó que la marca se da cuando el saldo en mora llega a 2 cuotas totales o más, igual que la cobranza, y que la marca es lo que activa el cobro de cobranza. También confirmó (ronda 10) que la marca no se quita aunque el cliente se ponga al día. Ejemplo con la operación del Excel (cuota total 168.305 semanal): no paga las semanas 1, 2 y 3; al cerrar la semana 2 queda marcado y la semana 3 cobra 40.000. En la semana 4 paga 600.000: sigue debiendo, pero menos de 2 cuotas. Supuesto provisional del motor: el crédito sigue marcado, pero la cobranza solo se cobra mientras el saldo en mora siga en 2 cuotas o más, así que las semanas 5 y 6 no cobran. Si la cobranza debe seguir mientras el crédito esté marcado, el cliente pagaría 40.000 cada semana hasta ponerse al día o cerrar.',
    excelHoy: 'El Excel no marca créditos ni usa un cociente para la cobranza.',
    opciones: [
      { codigo: 'solo-mientras-cociente', texto: 'Solo mientras el saldo en mora siga en 2 cuotas o más; la marca se queda aunque baje (lo que hace el motor)' },
      { codigo: 'mientras-este-marcado', texto: 'Mientras el crédito esté marcado, aunque el saldo en mora baje de 2 cuotas, hasta que se ponga al día' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R13-PRIMERA-CUOTA-INTERES',
    bloque: PAGOS,
    titulo: 'Primera cuota proporcional: ¿el capital que no se cobra en la primera cuota causa interés hasta la última?',
    contexto:
      'Usted indicó que el cliente solo paga la parte proporcional de la primera cuota y que el plan sigue igual, con la última cuota quedando con el saldo. Ejemplo semanal con la operación del Excel y 3 días de 7: la primera semana paga 71.940 en vez de 168.305 y quedan 16.299,13 de capital sin cobrar. Supuesto provisional del motor: ese capital sigue en el saldo y causa interés corriente como el resto. Como la cuota fija no cambia, cada cuota amortiza un poco menos y la cuota 104 sube de 100.406,51 a 157.091,51 (más servicios): el cliente termina pagando unos 40.386 más que si ese capital no causara interés. Si ese capital no causara interés, la cuota 104 sería 116.705,64 (100.406,51 + 16.299,13).',
    excelHoy: 'El Excel no prorratea la primera cuota.',
    opciones: [
      { codigo: 'causa-interes', texto: 'Sí: causa interés como el resto del saldo y la última cuota recoge todo (lo que hace el motor; 157.091,51 en el ejemplo)' },
      { codigo: 'sin-interes', texto: 'No: ese capital no causa interés y la última cuota solo suma lo no cobrado (116.705,64 en el ejemplo)' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R13-PRIMERA-CUOTA-LARGA',
    bloque: PAGOS,
    titulo: 'Si la moto se entrega más de un periodo antes del primer vencimiento, ¿cómo se cobra la primera cuota?',
    contexto:
      'La primera cuota proporcional cubre el caso en que el primer vencimiento cae a pocos días de la entrega. Falta el caso contrario: por ejemplo, entrega el sábado 3 de octubre y primer martes el 13, 10 días para una cuota semanal de 7. Supuesto provisional del motor: capital y servicios van completos (28.523,48 y 67.898,48) y solo el interés cuenta los 10 días (102.672,02 en vez de 71.882,79): la primera semana paga 199.094. Si capital y servicios también fueran proporcionales (10/7), pagaría unos 240.418.',
    excelHoy: 'El Excel no prorratea la primera cuota.',
    opciones: [
      { codigo: 'completa-mas-interes-dias', texto: 'Capital y servicios completos; solo el interés cuenta los días de más (lo que hace el motor)' },
      { codigo: 'proporcional-mayor', texto: 'Todo proporcional a los días, también capital y servicios (10/7 en el ejemplo)' },
      { codigo: 'no-se-permite', texto: 'No se permite: el primer vencimiento siempre cae dentro del primer periodo' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R13-SERVICIOS-CIERRE-ASIENTO',
    bloque: CONTABILIDAD,
    titulo: 'Dación o retoma: ¿con qué asiento se le paga al tercero lo que se causó y nunca se recaudó?',
    contexto:
      'Usted indicó que en el cierre los servicios no recaudados se le pagan igual al tercero, con el fondo de garantías. Hoy el motor registra la cuenta con el tercero solo cuando hay recaudo efectivo (ronda 10): de los servicios pendientes, la parte que cubre el valor de la moto es recaudo y va a "Ingresos recibidos para terceros"; la parte que no cubre se extingue contra la cuenta por cobrar de cada servicio y nunca se le paga al tercero. Para cambiarlo necesitamos el asiento exacto y de dónde sale el dinero. Ejemplo: quedan 121.465 de servicios pendientes y la moto solo cubre 21.465; faltan 100.000. Indique también, si ya lo tiene, el código PUC de la cuenta de terceros (hoy 2815, provisional).',
    excelHoy: 'El Excel extingue todos los servicios pendientes contra sus cuentas por cobrar y no le paga nada al tercero.',
    opciones: [
      { codigo: 'cxc-fondo-garantias', texto: 'Débito a "CxC fondo de garantías" y crédito a la cuenta de terceros por los 100.000: los paga el fondo junto con el faltante de la dación' },
      { codigo: 'gasto-financiera', texto: 'Débito a un gasto de la financiera y crédito a la cuenta de terceros: la financiera los asume' },
      { codigo: 'otro', texto: 'Otro asiento', detalle: 'Indique las cuentas débito y crédito y el PUC.', pideTexto: true },
      { codigo: 'consulto-contabilidad', texto: 'Lo consulto con contabilidad y respondo después' },
    ],
  },
  {
    id: 'R13-CONGELAR-CREDITO',
    bloque: PAGOS,
    titulo: 'Crédito congelado por una justificación: ¿qué significa "congelar" en el día a día?',
    contexto:
      'Usted indicó que en la fábrica de créditos habrá "Justificaciones que congelan el crédito" (enfermedad, familiar fallecido, moto varada, accidentada, en taller, en garantía o en fiscalía; solo CPPU y CPPR), que se congela por un periodo que se revisa cada vez, y que se congela el crédito pero NO se perdonan cargos. Falta saber qué hace el motor en ese periodo. Ejemplo: crédito semanal congelado la semana 20. Si el calendario se corre, la cuota 20 se paga una semana después y el plan termina una semana más tarde. Si el calendario sigue, la cuota 20 queda pendiente igual y lo que cambia es que no se cobra cobranza ni se marca para recuperar. Esto no se implementa todavía (es de la fase 3); lo preguntamos para diseñarlo bien.',
    excelHoy: 'El Excel no contempla justificaciones.',
    opciones: [
      { codigo: 'corre-calendario', texto: 'Se corre el calendario: ese periodo no causa cuota, interés, servicios, mora ni cobranza y el plan termina un periodo después' },
      { codigo: 'corre-calendario-con-interes', texto: 'Se corre el calendario, pero el periodo sí causa interés y servicios, que quedan pendientes' },
      { codigo: 'calendario-sigue-sin-cobranza', texto: 'El calendario sigue: se causa la cuota con su interés, servicios y mora, pero no se cobra cobranza ni se marca para recuperar' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

// Ronda 14 (2 nov 2026): lo que dejó abierto la ronda 13 (docs/respuestas-diego-2026-11-02-ronda13.md).
const RONDA_14: Pregunta[] = [
  {
    id: 'R14-SERVICIOS-CIERRE',
    bloque: CONTABILIDAD,
    titulo: 'Dación o retoma: ¿qué pasa con los servicios que se causaron y nunca se recaudaron?',
    contexto:
      'Usted pidió volver a verla en esta sesión. En la ronda 12 se entendió que, en el cierre, los servicios no recaudados se le pagan igual al tercero con el fondo de garantías. En su comentario de la ronda 13 usted indicó que esa apreciación del enunciado se corrige y que se corregirá la política. Hoy el motor registra la cuenta con el tercero solo cuando hay recaudo efectivo: de los servicios pendientes, la parte que cubre el valor de la moto es recaudo y se gira al tercero; el resto se extingue contra las cuentas por cobrar de cada servicio y el motor no le paga nada al tercero por lo no recaudado. ¿Cuál es la política correcta?',
    excelHoy: 'El Excel extingue todos los servicios pendientes contra sus cuentas por cobrar y no le paga nada al tercero.',
    opciones: [
      { codigo: 'no-se-paga-lo-no-recaudado', texto: 'Al tercero solo se le paga lo que se recaudó; los servicios no recaudados se extinguen y no se le pagan (lo que hace el motor)' },
      { codigo: 'cxc-fondo-garantias', texto: 'Se le pagan al tercero con el fondo de garantías, junto con el faltante de la dación (la lectura de la ronda 12, que usted corrige)' },
      { codigo: 'gasto-financiera', texto: 'Los asume la financiera como gasto y se le pagan al tercero' },
      { codigo: 'otro', texto: 'Otra política', detalle: 'Indique qué se le paga al tercero, con qué asiento y con qué cuentas (incluido el PUC).', pideTexto: true },
      { codigo: 'consulto-contabilidad', texto: 'Lo consulto con contabilidad y respondo después' },
    ],
  },
  {
    id: 'R14-MARCA-SEMANAS',
    bloque: PAGOS,
    titulo: '"2 o más semanas de mora": ¿es el mismo cociente de la cobranza o cuenta semanas atrasadas?',
    contexto:
      'Usted indicó (ronda 13) que la marca "listo para recuperar" se activa solo con 2 o más semanas de mora y se desactiva cuando el crédito baja de ahí, y pidió un ejemplo detallado. Hoy el motor lo mide con el mismo cociente de la cobranza (D74): saldo en mora (todo lo pendiente, con mora y cobranza) dividido en la cuota total del periodo, igual o mayor a 2, al cerrar cada periodo. Con esa medida un cliente puede tener 4 periodos atrasados por el contador de cuotas vencidas y aun así quedar sin marca si en la semana pagó casi todo lo pendiente. Ejemplo calculado por el motor (operación del Excel, crédito semanal, cuota total 168.871 con la base 360 y la cobranza de 25.000 por cuota atrasada): el cliente no paga las semanas 1, 2, 3 y 4. Al cerrar la semana 4 debe 777.590,49 (4 cuotas de 168.871, 4 cargos de cobranza de 25.000 y 2.106,49 de mora), que son 4,60 cuotas: está marcado. En la semana 5 paga 800.000: se aplican primero los 100.000 de cobranza, la mora y los intereses, y queda debiendo 147.880,29, es decir 0,88 cuotas. El contador de cuotas vencidas sigue en 4 (solo vuelve a 0 cuando paga todo), pero con el cociente la marca se quita en la semana 5. Si "2 semanas de mora" se midiera contando periodos atrasados, el crédito seguiría marcado (4 periodos atrasados) hasta ponerse al día.',
    excelHoy: 'El Excel no marca créditos ni usa un cociente para la cobranza.',
    opciones: [
      { codigo: 'mismo-cociente', texto: 'El mismo cociente de la cobranza: saldo en mora ÷ cuota total ≥ 2 al cerrar el periodo (lo que hace el motor)' },
      { codigo: 'periodos-atrasados', texto: 'Contar periodos atrasados (semanas, quincenas o meses sin cubrir completos) y marcar desde 2; se quita cuando quedan menos de 2' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

// Ronda 15 (6 nov 2026): los supuestos con que se implementaron las instrucciones de Diego del 5 nov (D88, temporal, y D89;
// docs/respuestas-diego-2026-11-05-ronda14-y-nuevas.md, ADR 0009). R14-SERVICIOS-CIERRE y R14-MARCA-SEMANAS siguen abiertas
// (Diego pidió volver a verlas). El motor ya aplica el supuesto indicado en cada una; la respuesta lo confirma o lo cambia.
const RONDA_15: Pregunta[] = [
  {
    id: 'R15-COBRANZA-CUOTA',
    bloque: PAGOS,
    titulo: 'Cobranza temporal de 25.000: ¿se cobra una vez por cada cuota atrasada?',
    contexto:
      'Usted indicó: "si el cliente paga atrasado así sea 1 día, se le cobra un cargo de cobranza de $25.000 (se conserva su posición en la prelación)". Supuesto provisional del motor: el cargo es de 25.000 por CUOTA, una sola vez, y se causa en el periodo en que esa cuota vence sin quedar pagada a tiempo (pago con 1 día de atraso o más, pago parcial, pago menor que la cuota o sin pago); nunca por día. Se mide contra la cuota del periodo: si después el cliente paga su cuota completa a tiempo no se vuelve a cobrar, aunque siga debiendo algo de antes. Ejemplo con la operación del Excel (cuota total 168.871 semanal): paga la cuota 2 un día tarde: se cobran 25.000 una vez (y 50,09 de mora) y, como la prelación cobra primero el cargo, quedan unos 25.050 pendientes que se pagan con lo siguiente. Si no paga las semanas 1, 2 y 3, se cobran 75.000 (25.000 por cuota). Si el cargo se midiera contra todo lo pendiente, el cliente que pagó un día tarde y luego paga su cuota a tiempo volvería a pagar 25.000 cada semana mientras le quede algo pendiente.',
    excelHoy: 'El Excel cobra 3.000 por día de atraso (caso 9).',
    opciones: [
      { codigo: 'por-cuota-una-vez', texto: 'Una vez por cada cuota que vence sin quedar pagada a tiempo, medido contra la cuota del periodo (lo que hace el motor)' },
      { codigo: 'por-cuota-con-pendientes', texto: 'Una vez por cada cuota, pero también cuando la cuota se paga a tiempo y queda algo pendiente de antes' },
      { codigo: 'por-periodo-en-mora', texto: 'Cada periodo que el crédito siga en mora, aunque esa cuota se pague' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R15-COBRANZA-REEMPLAZA',
    bloque: PAGOS,
    titulo: 'Cobranza temporal: ¿reemplaza a la cobranza de 40.000 con 2 cuotas de mora o se suma?',
    contexto:
      'Hasta ahora la cobranza de NEGOCIO era de 40.000 por periodo cuando el saldo en mora llega a 2 cuotas o más (D71, D74), con 3.000 diarios como valor de referencia. Supuesto provisional del motor: mientras rija la política temporal de 25.000 por cuota atrasada, REEMPLAZA a la anterior (no se cobran los 40.000) y, al quitarla, vuelve la anterior. Ejemplo con la operación del Excel: sin pago las semanas 1 a 6, con la política temporal se cobran 6 × 25.000 = 150.000; con la anterior se cobraban 40.000 en cada semana con 2 cuotas de mora o más. Si se sumaran, esas semanas cobrarían 65.000.',
    excelHoy: 'El Excel no tiene la cobranza por cociente ni la de 25.000.',
    opciones: [
      { codigo: 'reemplaza', texto: 'La reemplaza mientras rija; al quitarla vuelve la de 40.000 (lo que hace el motor)' },
      { codigo: 'se-suma', texto: 'Se suma: 25.000 por cuota atrasada y además 40.000 por periodo con 2 cuotas de mora o más' },
      { codigo: 'reemplaza-definitiva', texto: 'La reemplaza para siempre: la de 40.000 deja de existir' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R15-COBRANZA-FIN',
    bloque: PAGOS,
    titulo: 'Cobranza temporal: ¿hasta cuándo rige y a qué créditos aplica?',
    contexto:
      'Usted indicó que el cambio de la política de cobranza es temporal. Supuesto provisional del motor: rige desde la versión de reglas del 6 de noviembre de 2026, sin fecha de fin, hasta que se apague (se cambia el parámetro y queda una versión nueva de reglas). Falta saber si tiene fecha de fin y si aplica a todos los créditos vivos desde ya o solo a los que se originen mientras rige (cada crédito guarda la versión de reglas con que se originó).',
    excelHoy: 'El Excel no tiene vigencias de reglas.',
    opciones: [
      { codigo: 'hasta-nuevo-aviso-todos', texto: 'Sin fecha de fin, hasta nuevo aviso, para todos los créditos vivos (lo que hace el motor)' },
      { codigo: 'hasta-nuevo-aviso-nuevos', texto: 'Sin fecha de fin, solo para los créditos que se originen mientras rige' },
      { codigo: 'fecha-fin', texto: 'Tiene fecha de fin', detalle: 'Escriba la fecha y a qué créditos aplica.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R15-BASE-360',
    bloque: TASA,
    titulo: 'Base 360: ¿cómo se convierte la tasa y a qué cálculos aplica?',
    contexto:
      'Usted indicó: "cambiaremos la base 365 a base 360 para el cálculo de las cuotas". Hoy la tasa del periodo es (1 + EA)^(1/52) − 1 en semanal, ^(1/24) en quincenal y ^(1/12) en mensual, y la tasa diaria usa 365 días. Supuesto provisional del motor: tasa del periodo = (1 + EA)^(días/360) − 1 con 7 días (semanal), 15 (quincenal) o 30 (mensual), y tasa diaria (1 + EA)^(1/360) − 1. Quincenal y mensual quedan iguales (15/360 = 1/24 y 30/360 = 1/12); solo cambia la semanal. Con la operación del Excel (5.904.400, EA 87,62 %, 104 semanas) la cuota semanal pasa de 100.406,27 a 100.972,38; con un crédito de 88 cuotas de 5.533.760 y EA 88,44 %, de 103.137,22 a 103.651,56. La tasa diaria de 360 también rige el prorrateo de la primera cuota, la mora por días y el interés del prepago por días; los servicios (valor mensual × 12 / periodos del año) no cambian.',
    excelHoy: 'El Excel usa (1 + EA)^(1/52) − 1 y la tasa diaria con 365.',
    opciones: [
      { codigo: 'dias-sobre-360', texto: 'La tasa del periodo con días/360 y la diaria con 360, en la cuota, la mora, el prorrateo y el prepago (lo que hace el motor)' },
      { codigo: 'solo-cuota', texto: 'Solo la cuota usa 360; la mora, el prorrateo y el prepago por días siguen con la diaria de 365' },
      { codigo: 'nominal-360', texto: 'Tasa nominal: la tasa anual nominal se divide en 360 y se multiplica por los días del periodo', detalle: 'Indique de dónde sale la tasa nominal (por ejemplo, la nominal equivalente a la EA).' },
      { codigo: 'otro', texto: 'Otra fórmula', detalle: 'Escriba la fórmula de la tasa del periodo y de la tasa diaria.', pideTexto: true },
    ],
  },
]

// Ronda 16 (11 nov 2026): el Excel que Diego mandó el 11 de noviembre ("logica para 1ra cuota parcial.xlsx") cambia la regla de la
// primera cuota parcial que respondió en las rondas 10, 12 y 13 (D66, D79, D84). El motor sigue aplicando la regla anterior hasta que responda.
const RONDA_16: Pregunta[] = [
  {
    id: 'R16-PRIMERA-CUOTA-EXCEL',
    bloque: PAGOS,
    titulo: 'Primera cuota parcial: ¿el motor pasa a la lógica de su Excel (cuota fija completa, última cuota menor)?',
    contexto:
      'Usted mandó un Excel con la lógica que aplicó en el simulador: la cuota fija de capital más interés se calcula desde el inicio sobre todo el plazo y no cambia; en la primera cuota (parcial) el interés y los servicios se cobran solo por los días transcurridos, pero se cobra la cuota fija completa de capital más interés, así que se abona más capital y no queda capital diferido; la última cuota queda menor porque solo cobra el saldo pendiente. Hoy el motor aplica lo que usted respondió en las rondas 10, 12 y 13: la primera cuota es proporcional en todo (también el capital), el capital no cobrado no causa interés y la última cuota lo recoge. Ejemplo con el crédito de su Excel (5.603.760, 64 cuotas semanales, primera cuota de 5 días de 7, EA 88,44 %, servicios semanales de 65.000,55): con su lógica la primera cuota es de 173.292 (interés 48.985, capital 77.879, servicios 46.429) y la última de 149.387; con la regla actual del motor la primera es de 136.960 (capital 41.546) y la última de 208.482 (incluye 16.619 de capital no cobrado). Los intereses totales son 2.473.018 con su lógica y 2.495.781 con la actual: unos 22.800 menos. Una cuota regular es de 191.864. Nota: su Excel traía la EA en 89,77 %; usamos 88,44 %, que es el tope certificado de noviembre de 2026 y la tasa que ya maneja el motor.',
    excelHoy: 'El Excel de casos no prorratea la primera cuota.',
    opciones: [
      { codigo: 'reemplaza-todos', texto: 'Sí: su Excel reemplaza la regla actual de primera cuota parcial (D66, D79 y D84) en todos los créditos' },
      { codigo: 'reemplaza-nuevos', texto: 'Sí, pero solo para los créditos que se originen desde que la regla nueva entre en vigencia', detalle: 'Los créditos ya originados siguen con la regla anterior (cada crédito guarda la versión de reglas con que se originó).' },
      { codigo: 'solo-simulador', texto: 'No: era solo para el simulador; el motor mantiene la regla actual (D66, D79 y D84)' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

// Respondidas por el cuestionario (Diego, 2 de noviembre de 2026, 11:00): la ronda 13, 5 de 5 (docs/respuestas-diego-2026-11-02-ronda13.md). Quedan decididas D84 a D86; lo que dejó abierto va a la ronda 14.
const REF_RONDA_13 = 'Ronda 13'
const RESPONDIDAS_RONDA_13: Record<string, Omit<Respondida, 'fecha'>> = {
  'R13-COBRANZA-TRAS-MARCA': { referencia: REF_RONDA_13, respuesta: 'La marca se activa solo con 2 o más semanas de mora; si el crédito baja de ahí, la marca SÍ se desactiva y no se genera la cobranza (40.000 en el ejemplo) (D85). Cómo se mide "2 o más semanas" se confirma en R14-MARCA-SEMANAS.' },
  'R13-PRIMERA-CUOTA-INTERES': { referencia: REF_RONDA_13, respuesta: 'No: el capital que no se cobra en la primera cuota no causa interés y la última cuota solo suma lo no cobrado (116.705,64 en el ejemplo) (D84).' },
  'R13-PRIMERA-CUOTA-LARGA': { referencia: REF_RONDA_13, respuesta: 'No se permite: el primer vencimiento siempre cae dentro del primer periodo (D84).' },
  'R13-SERVICIOS-CIERRE-ASIENTO': { referencia: REF_RONDA_13, reemplazadaPor: 'R14-SERVICIOS-CIERRE', nota: 'Pendiente: Diego corrige la apreciación del enunciado y la política. Se vuelve a preguntar en R14-SERVICIOS-CIERRE.', respuesta: 'Pendiente, con comentario: se corrige esta apreciación del enunciado y con seguridad se corregirá la política (en el cierre los servicios no recaudados se le pagan igual al tercero, con el fondo de garantías).' },
  'R13-CONGELAR-CREDITO': { referencia: REF_RONDA_13, respuesta: 'Se corre el calendario: ese periodo no causa cuota, interés, servicios, mora ni cobranza y el plan termina un periodo después (D86).' },
}

// Respondidas por el cuestionario (Diego, 1 de noviembre de 2026): las 11 de la ronda 12 y las 2 que seguían abiertas de la
// ronda 10 (docs/respuestas-diego-2026-11-01-ronda12.md). Quedan decididas D74 a D83; lo que dejó ambiguo va a la ronda 13.
const REF_RONDA_12 = 'Ronda 12'
const RESPONDIDAS_RONDA_12: Record<string, Omit<Respondida, 'fecha'>> = {
  'R12-COBRANZA-SALDO-MORA': { referencia: REF_RONDA_12, respuesta: 'La totalidad de lo pendiente (con mora y cobranza) y desde IGUAL o MAYOR a 2; el ejemplo es correcto en la lógica matemática (D74).' },
  'R12-COBRANZA-DENOMINADOR': { referencia: REF_RONDA_12, respuesta: 'La cuota vigente del periodo más los servicios (lo que hace el motor) (D75).' },
  'R12-COBRANZA-PERIODICIDADES': { referencia: REF_RONDA_12, respuesta: 'Igual en las tres periodicidades: el mismo umbral y el mismo valor por periodo (D75).' },
  'R12-GIRO-TERCEROS': { referencia: REF_RONDA_12, respuesta: 'Mensual, al cerrar cada mes, para todos los terceros (D75).' },
  'R12-SERVICIOS-DESPUES-PLAZO': { referencia: REF_RONDA_12, respuesta: 'Mientras el crédito siga con deuda, también después de la última cuota (D76).' },
  'R12-VALOR-EXIGIBLE': { referencia: REF_RONDA_12, respuesta: 'La cuota del periodo más la totalidad de lo pendiente: lo que necesita para quedar al día (D80). No cambia el cálculo; mostrarlo en el API es un pendiente técnico.' },
  'R12-MARCA-POR-COCIENTE': { referencia: REF_RONDA_12, respuesta: 'Por el cociente: se marca cuando el saldo en mora llega a 2 cuotas totales o más, igual que la cobranza; la marca es lo que activa el cobro de cobranza (D77).' },
  'R12-PRIMERA-CUOTA-DETALLE': { referencia: REF_RONDA_12, respuesta: 'No se cobran después: el cliente solo paga la parte proporcional y el plan sigue igual (la última cuota queda con el saldo); los servicios no cobrados se pierden (D79).' },
  'R12-IVA-FONDO-ASISTENCIAS': { referencia: REF_RONDA_12, respuesta: 'Se corrige la política del seguro: recibe el tratamiento de los fondos y las asistencias, un gran total como cuenta por pagar, sin segmentar el IVA (D78, supera a D69).' },
  'R12-CUENTA-TERCEROS': { referencia: REF_RONDA_12, nota: 'Falta el código PUC definitivo de la cuenta de terceros (sigue 2815, provisional; se pregunta en R14-SERVICIOS-CIERRE).', respuesta: 'El seguro riesgo total recibe el mismo tratamiento que los otros servicios (D78).' },
  'R12-SERVICIOS-CIERRE': { referencia: REF_RONDA_12, nota: 'Diego corrigió su apreciación en la ronda 13: la política de servicios no recaudados al cierre se vuelve a preguntar en R14-SERVICIOS-CIERRE.', respuesta: 'El periodo del cierre no causa servicios; los no recaudados se le pagan igual al tercero, con el fondo de garantías (D81).' },
  'R10-JUSTIFICACIONES': { referencia: REF_RONDA_12, respuesta: 'En el setup de la fábrica de créditos habrá "Justificaciones que congelan el crédito", definidas por el director financiero; solo con una de ellas se congela, por un periodo que se revisa cada vez; se congela el crédito pero NO se perdonan cargos. Inicialmente: enfermedad, familiar fallecido, moto varada, accidentada, en taller, en garantía o en fiscalía. Solo CPPU y CPPR (D82).' },
  'R10-VALOR-MOTO-REENTREGADA': { referencia: REF_RONDA_12, respuesta: 'El motor no calcula ningún valor: se trata como un crédito nuevo y el asesor comercial ingresa el valor de la moto; ese valor sale de un proceso administrativo fuera del motor (D83).' },
}

// Respondidas por el cuestionario (Diego, 31 de octubre de 2026): de las rondas 10 y 11, 9 de 11 (docs/respuestas-diego-2026-10-31-ronda10-11.md). Quedan decididas D65 a D73 de decisiones.md; lo que dejó abierto va a la ronda 12.
const REF_RONDA_10_11 = 'Rondas 10 y 11'
const RESPONDIDAS_RONDA_10_11: Record<string, Omit<Respondida, 'fecha'>> = {
  'R10-VALOR-COBRANZA': { referencia: REF_RONDA_10_11, respuesta: 'Lo define el director financiero, como parámetro configurable con vigencias; los 3.000 diarios y los 40.000 por periodo quedan solo como valores provisionales de ejemplo (D65).' },
  'R10-PRIMERA-CUOTA': { referencia: REF_RONDA_10_11, respuesta: 'Proporcional a los días: la cuota entera (capital, interés y servicios), como se hace hoy en el sistema actual (D66).' },
  'R10-MARCA-RECUPERACION': { referencia: REF_RONDA_10_11, respuesta: 'La primera vez que llega a 2 periodos atrasados, aunque luego se ponga al día (como funciona hoy) (D67).' },
  'R11-BASE-FINANCIACION-INICIAL': { referencia: REF_RONDA_10_11, respuesta: 'El monto financiado a secas (valor de la moto menos la cuota inicial), la misma base del seguro de vida (D68).' },
  'R11-PERIODIZACION-SEGURO': { referencia: REF_RONDA_10_11, respuesta: 'Sí: el 0,3 % mensual se convierte a semanal y quincenal igual que el seguro de vida (D68).' },
  'R11-CONTABILIDAD-SEGURO-IVA': { referencia: REF_RONDA_10_11, reemplazadaPor: 'R12-IVA-FONDO-ASISTENCIAS', nota: 'Superada en la ronda 12 (D78): el seguro y su IVA van en un gran total con los demás servicios, sin segmentar.', respuesta: 'La contabilidad segmenta CxP seguros 10.000 / IVA por pagar por seguros 1.900 / CxP aseguradoras 11.900; el IVA nunca es responsabilidad de la financiera frente a la DIAN (D69).' },
  // Rediseño de servicios y cobranza (D70 a D73, ADR 0006): respondidas en la misma fecha, implementadas aparte.
  'R10-CONTADOR-VENCIDAS': { referencia: REF_RONDA_10_11, respuesta: 'Otra regla: el cliente siempre paga los servicios (fondo, asistencia y seguros) en la cuota, al día o atrasado; la cuenta con terceros solo nace con el recaudo efectivo; la cobranza se ejecuta cuando saldo total en mora / valor total de la cuota > 2 (con abonos parciales que no llegan a 2 cuotas no hay cobranza, pero sí interés de mora); en dación o retoma se suspenden por completo los servicios (D70 a D72).' },
  'R10-PERIODO-ATRASADO': { referencia: REF_RONDA_10_11, respuesta: 'El capital no cubierto queda vencido, se suma a la cuota siguiente y genera mora (como funciona hoy) (D73).' },
  'R11-SEGUROS-TRAS-SUSPENSION': { referencia: REF_RONDA_10_11, respuesta: 'Ya no hay suspensión por atraso: el cliente siempre paga los servicios, así que los dos seguros (vida y todo riesgo) se causan siempre; solo la dación o la retoma los suspenden (D70).' },
}

// Respondidas por el cuestionario (Diego, 22 de octubre de 2026, 19:53): las rondas 5 y 6, 9 de 9 con la opción y el
// comentario coincidentes (docs/respuestas-diego-2026-10-22-ronda5-6.md). 7 quedan decididas (D48 a D54). Las dos que
// marcó pendientes (política de cobranza) se reformularon en la ronda 7 (ya respondida) y no cuentan en el total: las cuenta la nueva.
const REF_RONDA_5 = 'Ronda 5'
const REF_RONDA_6 = 'Ronda 6'
const RESPONDIDAS_RONDA_5_6: Record<string, Omit<Respondida, 'fecha'>> = {
  'P5-PRORRATEO': { referencia: REF_RONDA_5, respuesta: 'Se prorratea solo el interés por los días reales, sumándole los días previos a la primera cuota; capital y servicios completos; en las tres periodicidades.' },
  'P5-PAGO-ANTES-PRIMERA': { referencia: REF_RONDA_5, respuesta: 'Un pago antes de la primera cuota es abono extra a capital.' },
  'P5-CASO13': { referencia: REF_RONDA_5, respuesta: 'Las cifras nuevas son correctas: capital vigente 1.123.017,41 y saldo 3.229.537,12.' },
  'P5-USURA-DIA': { referencia: REF_RONDA_5, respuesta: 'Sí, 1 día hábil; es un requisito del proceso de usura, no del motor.' },
  'P5-COSTO-DACION': { referencia: REF_RONDA_5, respuesta: 'En la dación el costo real se suma al faltante y lo cubre el fondo de garantías (deja de ser provisional).' },
  'R6-LIMITE-CORTO': { referencia: REF_RONDA_6, respuesta: 'El plazo límite es el propio plazo del crédito (un crédito de 12 meses tiene límite de 12).' },
  'R6-RECUP-AUTO': { referencia: REF_RONDA_6, respuesta: 'El motor solo marca el crédito para recuperación; una persona ordena la dación o la retoma, y decide si se ejecuta aunque el cliente se ponga al día.' },
  'R6-COBRANZA-ACTIVA': { referencia: REF_RONDA_6, reemplazadaPor: 'R7-COBRANZA-ACTIVA', nota: 'Pendiente: política de cobranza. Reformulada en R7-COBRANZA-ACTIVA.', respuesta: 'Sin respuesta: "pendiente de definir política de cobranza".' },
  'R6-RECUP-VS-CASO11': { referencia: REF_RONDA_6, reemplazadaPor: 'R7-RECUP-VS-CASO11', nota: 'Pendiente: política por definir. Reformulada en R7-RECUP-VS-CASO11.', respuesta: 'Sin respuesta: "política por definir".' },
}

// Respondidas por el cuestionario (Diego, 27 de octubre de 2026): la ronda 7. Las dos quedan decididas (D56 y D57 de decisiones.md).
const REF_RONDA_7 = 'Ronda 7'
const RESPONDIDAS_RONDA_7: Record<string, Omit<Respondida, 'fecha'>> = {
  'R7-COBRANZA-ACTIVA': { referencia: REF_RONDA_7, respuesta: 'Por regla: la cobranza se activa sola tras 2 periodos en mora (tercera cuota vencida), en periodos de la periodicidad pactada; el director financiero puede exonerar. La dación o retoma también inicia tras 2 cuotas vencidas y desde ahí aplican todos los costos de cobranza (D56).' },
  'R7-RECUP-VS-CASO11': { referencia: REF_RONDA_7, respuesta: 'El caso 11 se corrige a 2 periodos de espera (el Excel se corrige) (D57).' },
}

// Respondidas por el cuestionario (Diego, 28 de octubre de 2026, 11:56): la ronda 8, 4 de 4 (docs/respuestas-diego-2026-10-28-ronda8.md). Quedan decididas (D58 a D61 de decisiones.md); lo que dejó abierto va a la ronda 9.
const REF_RONDA_8 = 'Ronda 8'
const RESPONDIDAS_RONDA_8: Record<string, Omit<Respondida, 'fecha'>> = {
  'R8-COBRANZA-PAGO-TARDIO': { referencia: REF_RONDA_8, respuesta: 'Otra regla: la cobranza no se prorratea por días. Al llegar a 2 periodos atrasados se cobra un valor fijo por periodo (concepto aparte, valor a definir por el director financiero; ejemplo 40.000), y se repite cada periodo hasta que cierre por dación, retoma o pago. El pago completo pero tardío no genera cobranza (D58). El momento exacto del primer cobro: R9-COBRO-MOMENTO.' },
  'R8-REDONDEO-PESO': { referencia: REF_RONDA_8, respuesta: 'La cuota exigible se redondea a pesos enteros (D59).' },
  'R8-PAGO-INCOMPLETO-EN-FECHA': { referencia: REF_RONDA_8, respuesta: 'Otra regla: la causación siempre genera servicios + interés + capital; un pago incompleto en la fecha no quita fondo y asistencia. Tras 2 periodos atrasados solo se causa el seguro (suspensión de fondo y asistencia, junto con la cobranza). Incluir el seguro todo riesgo con IVA del 19 % (D60). Falta: R9-SEGURO-TODO-RIESGO y R9-SERVICIOS-AL-PONERSE-AL-DIA.' },
  'R8-PAGO-MAYOR-EXIGIBLE': { referencia: REF_RONDA_8, respuesta: 'El sobrante queda como cuenta por pagar al cliente para devolverlo (D61).' },
}

// Respondidas por el cuestionario (Diego, 30 de octubre de 2026): la ronda 9, 3 de 3 (docs/respuestas-diego-2026-10-30-ronda9.md). Quedan decididas (D62 a D64 de decisiones.md); lo que dejó abierto va a la ronda 11.
const REF_RONDA_9 = 'Ronda 9'
const RESPONDIDAS_RONDA_9: Record<string, Omit<Respondida, 'fecha'>> = {
  'R9-COBRO-MOMENTO': { referencia: REF_RONDA_9, respuesta: 'Al cumplirse la 2.ª cuota atrasada: primer cobro y suspensión de fondo y asistencia desde ahí (lectura A) (D62).' },
  'R9-SEGURO-TODO-RIESGO': { referencia: REF_RONDA_9, respuesta: 'Es un seguro nuevo que se suma al actual: 0,3 % mensual sobre la financiación inicial, se paga igual que el de vida, más 19 % de IVA; la contabilidad segmenta el seguro y el IVA (D63).' },
  'R9-SERVICIOS-AL-PONERSE-AL-DIA': { referencia: REF_RONDA_9, respuesta: 'Se pierden: los servicios se retoman desde el periodo siguiente y los suspendidos no se cobran (D64).' },
}

/** Todas las preguntas llevan la opción común "Respondo en el comentario / queda pendiente". */
function conPendiente(p: Pregunta): Pregunta {
  return p.opciones.some((o) => o.codigo === CODIGO_PENDIENTE) ? p : { ...p, opciones: [...p.opciones, OPCION_PENDIENTE] }
}

// Ronda 17 (30 nov 2026): lo que dejaron abierto las respuestas de Diego del 18 y 19 de noviembre (D90 a D92) y lo que pide la guía
// para consumidores del API (cómo convertir pagos con fecha en periodos). R14-SERVICIOS-CIERRE se vuelve a preguntar, como pidió Diego.
const RONDA_17: Pregunta[] = [
  {
    id: 'R17-ESPIRAL-COBRANZA',
    bloque: PAGOS,
    titulo: 'Cobranza de 25.000: un cliente que paga su cuota exacta cada semana tras un solo día de atraso, ¿debe quedar en mora para siempre?',
    contexto:
      'En la ronda 15 usted respondió que el cargo de 25.000 se cobra una vez por cada cuota, pero también cuando la cuota se paga a tiempo y queda algo pendiente de antes. Así lo aplica hoy el motor (D91) y tiene un efecto que queremos confirmar con usted. Como la prelación cobra primero lo pendiente, cuando el cliente paga solo la cuota exacta, esa plata cubre primero el cargo y la mora de antes y vuelve a faltar un pedazo de la cuota del periodo. Ese faltante genera otro cargo de 25.000, y así cada semana. Ejemplo calculado por el motor (operación del Excel, crédito semanal, cuota total 168.871): el cliente paga la cuota 2 un día tarde y desde la semana 3 paga 168.871 cada martes, a tiempo y sin falta. Resultado: le cobran 25.000 todas las semanas (103 cargos, 2.575.000 en total) y 2.555.501 de mora; lo pendiente crece unos 25.000 por semana (75.978 en la semana 4, 236.459 en la 10); en la semana 14 el crédito queda marcado "listo para recuperar" y al terminar las 104 semanas sigue en mora debiendo 5.130.501. Si en la semana 3 hubiera pagado 26.000 más (194.871), se pone al día y no vuelve a pagar cargos.',
    excelHoy: 'El Excel cobra 3.000 por día de atraso (caso 9) y no tiene el cargo de 25.000.',
    opciones: [
      { codigo: 'mantener-espiral', texto: 'Es correcto: mientras no se ponga al día, se le cobran 25.000 cada semana (lo que hace el motor)' },
      { codigo: 'solo-cuota-propia', texto: 'El cargo se cobra solo cuando la cuota de ese periodo no se paga completa y a tiempo; lo pendiente de antes sigue causando mora pero no genera un cargo nuevo' },
      { codigo: 'cuota-antes-que-pendiente', texto: 'El pago del periodo se aplica primero a la cuota del periodo y el resto a lo pendiente: si paga la cuota completa a tiempo no hay cargo nuevo' },
      { codigo: 'tope-cargos', texto: 'Se mantiene, pero con un tope de cargos por un mismo atraso', detalle: 'Indique el tope (número de cargos o valor máximo).', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R17-PAGO-PERIODO',
    bloque: PAGOS,
    titulo: 'Pago con fecha: ¿a qué periodo (cuota) se le asigna?',
    contexto:
      'Los sistemas que se conectan al motor registran pagos con fecha y valor ("el cliente pagó 150.000 el 19 de noviembre") y el motor los recibe por periodo. La guía para esos sistemas dice hoy: el pago va al periodo de la última cuota vencida a la fecha del pago; si la cuota de ese periodo ya estaba pagada, es un adelanto de la siguiente cuota y va al periodo siguiente. Ejemplo (crédito semanal con vencimientos los martes 3, 10, 17 y 24 de noviembre): un pago del jueves 12 de noviembre va a la cuota del 10 (2 días de atraso); un pago del lunes 9, si la cuota del 3 ya estaba pagada, es adelanto de la cuota del 10 y llega a tiempo. Necesitamos confirmar que esa es la regla de la financiera.',
    excelHoy: 'El Excel trabaja por periodos y no tiene fechas de pago.',
    opciones: [
      { codigo: 'ultima-vencida-o-adelanto', texto: 'Al periodo de la última cuota vencida a la fecha del pago; si ya estaba pagada, adelanto de la siguiente (lo que dice la guía)' },
      { codigo: 'cuota-mas-antigua', texto: 'Siempre a la cuota pendiente más antigua, sin importar la fecha del pago' },
      { codigo: 'proxima-a-vencer', texto: 'A la próxima cuota por vencer a la fecha del pago (lo atrasado se cobra por prelación dentro de ese periodo)' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R17-VARIOS-PAGOS-PERIODO',
    bloque: PAGOS,
    titulo: 'Varios pagos dentro de un mismo periodo: ¿se suman o se aplica cada uno por separado?',
    contexto:
      'Un cliente puede pagar la cuota en partes. Ejemplo (cuota total 168.871, vence el martes): paga 100.000 el lunes y 68.871 el miércoles. Si los pagos del periodo se suman, la cuota queda completa con 1 día de atraso: se cobra un cargo de 25.000 y la mora de ese día. Si cada pago se aplica por separado en su fecha, el lunes se abonan 100.000 a tiempo, el martes vence la cuota con 68.871 sin pagar y el miércoles ese pago cubre lo atrasado: el cargo es el mismo (si finalmente se cobra desde el primer día de mora, ver R18-COBRANZA-DESDE-CUANDO), pero cambia lo que se ve día a día (estado, mora por días) y cómo se reporta. El caso que más cambia: si el segundo pago llega el mismo martes, sumados son la cuota completa y a tiempo (sin cargo). Hoy la guía les pide a los sistemas consultar con la financiera antes de enviar varios pagos de un mismo periodo.',
    excelHoy: 'El Excel registra un solo pago por periodo.',
    opciones: [
      { codigo: 'se-suman', texto: 'Se suman todos los pagos del periodo y se aplican como uno solo; el atraso es el del pago que completa la cuota' },
      { codigo: 'cada-uno-en-su-fecha', texto: 'Cada pago se aplica por separado en su fecha, por prelación, con los días de atraso de cada uno' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R17-SERVICIOS-CIERRE',
    bloque: CONTABILIDAD,
    titulo: 'Dación o retoma: ¿qué pasa con los servicios que se causaron y nunca se recaudaron? (ya validado)',
    contexto:
      'En la ronda 14 usted marcó "al tercero solo se le paga lo que se recaudó; los servicios no recaudados se extinguen y no se le pagan" y pidió volver a preguntarla en esta sesión, una vez validada. Así lo hace hoy el motor: de los servicios pendientes, la parte que cubre el valor de la moto es recaudo y se gira al tercero; el resto se extingue contra las cuentas por cobrar de cada servicio. Ejemplo: quedan 121.465 de servicios pendientes y la moto solo cubre 21.465; al tercero se le giran 21.465 y los 100.000 restantes se extinguen. Indique también, si ya lo tiene, el código PUC de la cuenta de terceros (hoy 2815, provisional).',
    excelHoy: 'El Excel extingue todos los servicios pendientes contra sus cuentas por cobrar y no le paga nada al tercero.',
    opciones: [
      { codigo: 'no-se-paga-lo-no-recaudado', texto: 'Confirmado: al tercero solo se le paga lo que se recaudó; lo no recaudado se extingue (lo que hace el motor)' },
      { codigo: 'cxc-fondo-garantias', texto: 'Se le pagan al tercero con el fondo de garantías, junto con el faltante de la dación' },
      { codigo: 'gasto-financiera', texto: 'Los asume la financiera como gasto y se le pagan al tercero' },
      { codigo: 'otro', texto: 'Otra política', detalle: 'Indique qué se le paga al tercero, con qué asiento y con qué cuentas (incluido el PUC).', pideTexto: true },
    ],
  },
]

// Ronda 18 (6 dic 2026): lo que quedó abierto en la reunión del 2 de diciembre con Carlos Pareja (D95 a D101) y en la auditoría legal.
// Quien responde ahora es Carlos. En cada opción, la marcada «lo que hace el motor hoy» es lo que ya está desplegado; ninguna produce
// ajustes todavía: la respuesta decide qué se implementa después.
const RONDA_18: Pregunta[] = [
  {
    id: 'R18-COBRANZA-DESDE-CUANDO',
    bloque: PAGOS,
    titulo: 'Cobranza de 25.000: ¿se cobra el día del vencimiento o desde el primer día de mora?',
    contexto:
      'En la reunión del 2 de diciembre usted indicó que la cobranza no se cobra desde el día cero: mínimo 1 día de mora, con el valor y la periodicidad escritos en el contrato, y sin espiral (ya aplicado, D98). Falta confirmar qué es ese «primer día». Hoy el motor causa los 25.000 en la misma fila del vencimiento de la cuota, apenas no se paga completa y a tiempo, antes de que corra un solo día de mora. Ejemplo calculado por el motor (crédito semanal de 10 cuotas, cuota total 686.946): si el cliente no paga la cuota 1, esa misma fila ya trae 25.000 de cobranza y 0 de mora. Su respuesta debe ir en la misma línea que R18-MORA-INICIO, porque ambas dependen del mismo momento. Además, según la auditoría legal, la norma sobre gastos de cobranza no permite cobrarlos de forma automática: debe haber una gestión real.',
    excelHoy: 'El Excel cobra 3.000 por día de atraso (caso 9) y no tiene el cargo de 25.000.',
    opciones: [
      { codigo: 'dia-del-vencimiento', texto: 'En la fila del vencimiento, apenas la cuota no se paga completa y a tiempo (lo que hace el motor hoy)' },
      { codigo: 'primer-dia-de-mora', texto: 'Desde el día siguiente al vencimiento, junto con la mora: es el «mínimo 1 día de mora» de la reunión' },
      { codigo: 'con-gestion-registrada', texto: 'Solo después de una gestión de cobro registrada y comunicada al cliente', detalle: 'Indique qué cuenta como gestión (llamada, mensaje, visita) y cuántos días después del vencimiento.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R18-MORA-INICIO',
    bloque: PAGOS,
    titulo: 'Mora desde el día 1: ¿en qué fila del cronograma debe verse?',
    contexto:
      'Se acordó que la mora corre desde el día siguiente al vencimiento, sin días de gracia. El motor ya lo hace: si no se paga la cuota 1, la mora de esos días (tasa periódica sobre el capital vencido) aparece en la fila del periodo 2. Ejemplo calculado por el motor: capital vencido 549.346 → mora 6.688 en la semana siguiente. La tasa es la misma; solo cambia en qué fila se ve y desde qué día se reporta. Responda en la misma línea que R18-COBRANZA-DESDE-CUANDO: ambas dependen del mismo momento.',
    excelHoy: 'El Excel calcula la mora por periodo sobre el capital vencido.',
    opciones: [
      { codigo: 'periodo-siguiente', texto: 'La mora se causa desde el día siguiente al vencimiento y se muestra en el periodo siguiente (lo que hace el motor hoy)' },
      { codigo: 'misma-fila', texto: 'La mora debe verse en la misma fila del vencimiento, por los días transcurridos hasta el cierre del periodo' },
      { codigo: 'con-gracia', texto: 'Con días de gracia antes de causar mora', detalle: 'Indique cuántos días.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R18-ACELERACION',
    bloque: PAGOS,
    titulo: 'Cláusula aceleratoria: ¿cuándo se da por vencido todo el plazo?',
    contexto:
      'En la reunión se habló de mora desde el día 1 «con cláusula aceleratoria». Hoy el motor solo cobra mora sobre el capital de las cuotas vencidas; el resto del plan sigue vigente hasta la dación o la retoma. Con la cláusula, al cumplirse una condición todo el saldo pasaría a vencido y la mora correría sobre el total. Es una regla del contrato: necesitamos saber qué dice el contrato firmado y desde cuándo se aplica. El umbral debe quedar después de la marca «listo para recuperar» (2 cuotas, D67) y antes de la cartera perdida (R18-CARTERA-PERDIDA).',
    excelHoy: 'El Excel no tiene cláusula aceleratoria.',
    opciones: [
      { codigo: 'sin-aceleracion', texto: 'No se acelera: la mora corre solo sobre las cuotas vencidas (lo que hace el motor hoy)' },
      { codigo: 'por-cuotas-vencidas', texto: 'Se da por vencido todo el saldo cuando hay un número de cuotas vencidas', detalle: 'Indique cuántas cuotas.', pideTexto: true },
      { codigo: 'por-decision', texto: 'Solo cuando la financiera lo declara (decisión registrada, no automática)', detalle: 'Indique quién lo declara y con qué soporte.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R18-RETOMA-FASECOLDA',
    bloque: RECUPERACION,
    titulo: 'Retoma a Fasecolda × 65 %: si la moto vale más que la deuda, ¿qué se hace con el excedente?',
    contexto:
      'El valor de la moto en la retoma ya quedó decidido en la ronda 4 (Fasecolda × 65 %, con perito externo si la moto está muy deteriorada). En la reunión del 2 de diciembre se agregó que, si ese valor supera lo que el cliente debe, el excedente se le devuelve al deudor. Hoy el motor recibe el valor de la moto ya calculado por quien lo envía y, si cubre más que la deuda, no registra ningún excedente. Para aplicarlo el motor necesita recibir el valor Fasecolda y registrar la diferencia como cuenta por pagar al deudor. Ejemplo: deuda de 3.000.000 y moto valorada en 3.500.000 → se extingue la deuda y quedan 500.000 por devolver. Responda igual que en R18-EXCEDENTE-ULTIMA-CUOTA: es el mismo excedente.',
    excelHoy: 'El Excel extingue la deuda con el valor de la moto y no tiene excedente.',
    opciones: [
      { codigo: 'devolver-al-deudor', texto: 'El excedente queda como cuenta por pagar al deudor, íntegro, para devolverlo' },
      { codigo: 'aplicar-otras-obligaciones', texto: 'Se aplica primero a otras obligaciones del mismo deudor y lo que sobre se devuelve' },
      { codigo: 'sin-excedente', texto: 'No hay excedente: la financiera ajusta el valor de la retoma a la deuda (lo que hace el motor hoy)' },
      { codigo: 'otro', texto: 'Otra regla', detalle: 'Indique el plazo de devolución y el tratamiento contable.', pideTexto: true },
    ],
  },
  {
    id: 'R18-CARTERA-PERDIDA',
    bloque: RECUPERACION,
    titulo: 'Cartera perdida: ¿cuándo se declara y qué asientos se hacen?',
    contexto:
      'Se acordó que, al declarar un crédito como cartera perdida, se suspende la causación de interés, cobranza y servicios, y la deuda se cobra al fondo de garantías. El motor no tiene esta instrucción: seguiría causando mora, cobranza y servicios sin límite. Para construirla necesitamos el criterio (cuándo se declara) y los asientos contables (qué se debita y acredita al declarar, y cuando el fondo paga). Los cargos que ya se causaron antes de declararla no se reversan. Depende de R18-FONDO-USURA (si no hay contrato con el fondo, no hay a quién cobrarle) y su umbral debe ir después del de R18-ACELERACION.',
    excelHoy: 'El Excel no tiene cartera perdida.',
    opciones: [
      { codigo: 'por-dias-mora', texto: 'Se declara por días de mora', detalle: 'Indique los días y el asiento (cuentas, PUC) al declarar y cuando el fondo paga.', pideTexto: true },
      { codigo: 'por-cuotas-vencidas', texto: 'Se declara por número de cuotas vencidas', detalle: 'Indique cuántas y el asiento (cuentas, PUC).', pideTexto: true },
      { codigo: 'por-decision', texto: 'Solo por decisión registrada de la financiera', detalle: 'Indique quién la declara y el asiento (cuentas, PUC).', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R18-IVA-COBRANZA',
    bloque: CONTABILIDAD,
    titulo: 'Cobranza de 25.000: ¿lleva IVA?',
    contexto:
      'En la reunión quedó pendiente verificar si los gastos de cobranza causan IVA. Hoy el motor cobra 25.000 sin IVA. Si causa IVA, el cliente pagaría 29.750 (25.000 + 19 %) o se descontaría del valor, y cambia el asiento (IVA por pagar).',
    excelHoy: 'El Excel no tiene el cargo de 25.000 ni su IVA.',
    opciones: [
      { codigo: 'sin-iva', texto: 'No causa IVA: 25.000 es el total (lo que hace el motor hoy)' },
      { codigo: 'iva-adicional', texto: 'Causa IVA del 19 % adicional: el cliente paga 29.750' },
      { codigo: 'iva-incluido', texto: 'El IVA va incluido: el cliente paga 25.000 y la financiera registra el IVA dentro' },
      { codigo: 'otro', texto: 'Otro tratamiento', detalle: 'Indique la cuenta y el tratamiento del contador.', pideTexto: true },
    ],
  },
  {
    id: 'R18-FONDO-USURA',
    bloque: TASA,
    titulo: 'Fondo de garantías: ¿existe el contrato de mandato que lo sustenta?',
    contexto:
      'La auditoría legal marcó el fondo de garantías (3 % mensual + IVA sobre el valor inicial) como el riesgo más alto: si cubre el faltante del propio acreedor, la ley lo cuenta como interés y el costo efectivo supera la usura. En la reunión se explicó que el fondo es un mandatario con NIT propio y que por eso no cuenta como interés. Esa explicación solo protege a la financiera si hay un contrato de mandato firmado, un NIT propio, cobro separado y soporte de cada pago. Un abogado debe confirmarlo; antes de eso necesitamos saber qué documentos existen.',
    excelHoy: 'El Excel suma el fondo de garantías como un servicio más.',
    opciones: [
      { codigo: 'mandato-documentado', texto: 'Existe contrato de mandato y NIT propio del fondo; lo enviamos al abogado' },
      { codigo: 'sin-documento', texto: 'Hoy no existe el contrato: hay que hacerlo' },
      { codigo: 'contar-como-interes', texto: 'Aceptamos contarlo como interés para la usura y validar el costo total de cada crédito' },
      { codigo: 'otro', texto: 'Otra situación', pideTexto: true },
    ],
  },
  {
    id: 'R18-SERVICIOS-TRAS-PLAZO',
    bloque: SERVICIOS,
    titulo: 'Servicios después del plazo: ¿hasta cuándo se cobran?',
    contexto:
      'Hoy los servicios (fondo, asistencia y seguros) se siguen causando después de la última cuota mientras el crédito tenga saldo de capital (D76), y en la reunión se mantuvo. La auditoría legal lo marcó como riesgo alto: cobrar servicios sobre un plazo que ya terminó puede no tener contrato que lo respalde. Necesitamos saber si el contrato firmado los autoriza más allá del plazo pactado y sobre qué valor. No se pregunta para revertir lo decidido, sino para confirmar que tiene respaldo.',
    excelHoy: 'El Excel deja de causar servicios al terminar el plazo.',
    opciones: [
      { codigo: 'mientras-haya-deuda', texto: 'Se siguen cobrando mientras haya saldo de capital, sobre el valor inicial (lo que hace el motor hoy)' },
      { codigo: 'hasta-plazo-pactado', texto: 'Solo hasta el plazo pactado: después no se causan servicios' },
      { codigo: 'segun-contrato', texto: 'Solo si el contrato firmado lo autoriza expresamente', detalle: 'Indique la cláusula y sobre qué valor se calculan.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R18-SMMLV',
    bloque: TASA,
    titulo: 'Tope de 6 SMMLV: ¿cuál es el salario mínimo que debemos usar?',
    contexto:
      'Para validar el crédito popular productivo urbano (tope de 6 salarios mínimos) el motor usa 1.750.905 como salario mínimo de 2026. Ese valor no se ha verificado contra el decreto. Con él, el tope queda en 10.505.430 de monto financiado (valor de la moto menos pago inicial, más el alistamiento): por encima se rechaza la simulación.',
    excelHoy: 'El Excel no valida el tope.',
    opciones: [
      { codigo: 'valor-correcto', texto: 'Correcto: 1.750.905 (lo que usa el motor hoy)' },
      { codigo: 'otro', texto: 'El salario mínimo de 2026 es otro', detalle: 'Indique el valor mensual, en pesos.', pideTexto: true },
    ],
  },
  {
    id: 'R18-EXCEDENTE-ULTIMA-CUOTA',
    bloque: ABONOS,
    titulo: 'Si el cliente paga de más en la última cuota, ¿qué se hace con el excedente?',
    contexto:
      'Se acordó que el excedente de la última cuota vaya íntegro a una cuenta por pagar al cliente, sin redondeo. El motor ya lo hace: el crédito queda cancelado y el sobrante se registra como cuenta por pagar. Ejemplo calculado por el motor (crédito semanal de 10 cuotas): el cliente paga 9.000.000 en la última cuota, se toman los 686.946 exigibles y quedan 8.313.054 por devolver. Falta saber en qué plazo se devuelve y si se puede aplicar a otras obligaciones del mismo cliente.',
    excelHoy: 'El Excel recorta el pago a lo exigible y no registra el sobrante.',
    opciones: [
      { codigo: 'cuenta-por-pagar', texto: 'Cuenta por pagar al cliente, íntegra, para devolverla (lo que hace el motor hoy)' },
      { codigo: 'aplicar-otras-obligaciones', texto: 'Se aplica primero a otras obligaciones del mismo cliente y lo que sobre se devuelve' },
      { codigo: 'otro', texto: 'Otra regla', detalle: 'Indique el plazo de devolución y el tratamiento.', pideTexto: true },
    ],
  },
]

// Ronda 19 (10 de diciembre de 2026): lo que Carlos Pareja dejó pendiente o contradictorio al responder la ronda 18 (formulario y audios).
// Quien responde es Carlos. En cada pregunta la opción «lo que hace el motor hoy» es lo ya desplegado; ninguna produce ajustes todavía.
const RONDA_19: Pregunta[] = [
  {
    id: 'R19-ACELERACION-CUOTAS',
    bloque: PAGOS,
    titulo: 'Cláusula aceleratoria: ¿con cuántas cuotas vencidas se da por vencido todo el saldo?',
    contexto:
      'En la ronda 18 usted marcó «cuando hay un número de cuotas vencidas» y en el comentario escribió «a partir de un día de mora»; ambas lecturas no coinciden y el motor necesita un solo número. Con la cláusula, al cumplirse la condición todo el saldo de capital pasa a vencido y la mora corre sobre el 100 % del capital (hoy solo sobre el capital de las cuotas vencidas). Hoy el motor no tiene la cláusula: el resto del plan sigue vigente hasta la dación o la retoma. El umbral debe quedar después de la marca «listo para recuperar» (2 cuotas, D67) o junto a ella, y antes de la cartera perdida. Aviso: sobre el 100 % del capital la mora sube mucho; la auditoría legal pide que el contrato lo diga con claridad.',
    excelHoy: 'El Excel no tiene cláusula aceleratoria.',
    opciones: [
      { codigo: 'sin-clausula', texto: 'Sin cláusula en el motor por ahora: la mora sigue sobre el capital de las cuotas vencidas (lo que hace el motor hoy)' },
      { codigo: 'primer-dia-de-mora', texto: 'Desde el primer día de mora, sobre el 100 % del capital' },
      { codigo: 'n-cuotas', texto: 'Con un número de cuotas vencidas', detalle: 'Indique cuántas cuotas (por ejemplo 2, igual que la marca de recuperación).', pideTexto: true },
      { codigo: 'decision-registrada', texto: 'Solo cuando una persona la ejerce y registra la fecha', detalle: 'El Código General del Proceso (art. 431) pide precisar desde qué fecha se ejerce la cláusula; así la mora sobre el 100 % del capital corre desde esa fecha y no antes.' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R19-HOLGURA-DIAS',
    bloque: PAGOS,
    titulo: '¿Habrá días de holgura antes de causar la mora o la cobranza?',
    contexto:
      'En el audio de la ronda 18 usted dijo que sería importante definir «niveles de holgura de días de atraso» para causar intereses de mora y cobrar gastos de cobranza. Pero en R18-MORA-INICIO marcó que la mora corre desde el día siguiente al vencimiento, sin días de gracia, y en R18-COBRANZA-DESDE-CUANDO que la cobranza va desde el día siguiente junto con la mora. Hoy el motor no tiene holgura: un día de atraso ya causa mora y el cargo de 25.000. Con holgura, un pago dentro de esos días no causaría ni mora ni cobranza.',
    excelHoy: 'El Excel no tiene días de holgura.',
    opciones: [
      { codigo: 'sin-holgura', texto: 'Sin holgura: mora y cobranza desde el día siguiente al vencimiento (lo que hace el motor hoy)' },
      { codigo: 'holgura-cobranza', texto: 'Holgura solo para la cobranza (la mora corre desde el día siguiente)', detalle: 'Indique cuántos días.', pideTexto: true },
      { codigo: 'holgura-mora-y-cobranza', texto: 'Holgura para la mora y la cobranza', detalle: 'Indique cuántos días.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R19-CARTERA-PERDIDA-POLITICA',
    bloque: PAGOS,
    titulo: 'Cartera perdida: ¿cuándo se declara un crédito como perdido?',
    contexto:
      'Usted marcó «solo por decisión registrada de la financiera» y aclaró que falta la política interna: puede definirse por días de mora, número de cuotas, semanas u otra medida. Mientras no se declare, la mora sigue causándose (por la cláusula aceleratoria) y entra al saldo total. Al declararlo se suspende la causación de interés, cobranza y servicios, y se cobra al fondo de garantías (R19-CARTERA-PERDIDA-COBRO-FONDO). Hoy el motor no declara cartera perdida ni suspende nada: sigue causando sin límite. Depende de que exista un contrato vigente con el fondo (R18-FONDO-USURA).',
    excelHoy: 'El Excel no tiene cartera perdida.',
    opciones: [
      { codigo: 'sin-declaracion', texto: 'El motor no la declara: sigue causando hasta la dación o la retoma (lo que hace el motor hoy)' },
      { codigo: 'solo-decision-registrada', texto: 'Solo cuando una persona la registra; el motor suspende la causación desde esa fecha' },
      { codigo: 'por-dias-de-mora', texto: 'Automática al llegar a un número de días de mora', detalle: 'Indique cuántos días.', pideTexto: true },
      { codigo: 'por-cuotas-vencidas', texto: 'Automática al llegar a un número de cuotas vencidas', detalle: 'Indique cuántas cuotas.', pideTexto: true },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R19-CARTERA-PERDIDA-COBRO-FONDO',
    bloque: PAGOS,
    titulo: 'Cartera perdida: ¿qué se le cobra al fondo de garantías?',
    contexto:
      'En el formulario escribió que el cobro al fondo es el capital en mora más los intereses corrientes y de mora causados desde el inicio de la mora hasta la declaración; en el audio dijo el 100 % del capital adeudado hasta el último pago, más los intereses de mora desde el último pago, «y cualquier otro cargo de la operación». Hay que fijar una sola lista. Cuando el fondo paga, se da de baja la cuenta por cobrar y entra el dinero a caja, y el deudor queda sin deuda. Hoy el motor no registra este cobro (solo calcula lo que cubre el fondo en la dación).',
    excelHoy: 'El Excel no tiene cobro al fondo por cartera perdida.',
    opciones: [
      { codigo: 'capital-e-interes-mora', texto: '100 % del capital y los intereses de mora desde el último pago' },
      { codigo: 'capital-interes-corriente-y-mora', texto: '100 % del capital y los intereses corrientes y de mora desde el inicio de la mora' },
      { codigo: 'todo-lo-adeudado', texto: 'Todo lo adeudado: capital, intereses corrientes y de mora, cobranza y los demás cargos de la operación' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R19-IVA-COBRANZA',
    bloque: CONTABILIDAD,
    titulo: 'Cobranza de 25.000: ¿la empresa es responsable de IVA y cómo se fija la tarifa?',
    contexto:
      'Usted dejó pendiente dos definiciones: (1) si la empresa es responsable de IVA (depende del tipo de compañía y de si pertenece al régimen simple); (2) si la tarifa es 25.000 más IVA o 25.000 con IVA incluido. Quedó firme que los intereses corrientes y de mora no llevan IVA y que los gastos de cobranza por gestión propia sí, si la empresa es responsable. Con IVA adicional el cliente pagaría 29.750 (25.000 + 19 %) y el asiento suma IVA por pagar; con IVA incluido paga 25.000 y 4.000 son IVA. Hoy el motor cobra 25.000 sin IVA.',
    excelHoy: 'El Excel no tiene el cargo de 25.000 ni su IVA.',
    opciones: [
      { codigo: 'sin-iva', texto: 'La empresa no es responsable de IVA: 25.000 es el total (lo que hace el motor hoy)' },
      { codigo: 'iva-adicional', texto: 'Responsable de IVA, tarifa de 25.000 más IVA: el cliente paga 29.750' },
      { codigo: 'iva-incluido', texto: 'Responsable de IVA, tarifa de 25.000 con IVA incluido' },
      { codigo: 'otro', texto: 'Aún sin verificar con el contador', detalle: 'Indique quién lo confirma y cuándo.', pideTexto: true },
    ],
  },
  {
    id: 'R19-SERVICIOS-TERCEROS',
    bloque: CONTABILIDAD,
    titulo: 'Servicios de terceros (fondo, seguros y asistencia): ¿se causan o solo se reconoce lo recaudado?',
    contexto:
      'Usted dejó pendiente R17-SERVICIOS-CIERRE y explicó el fondo: son servicios de terceros contratados por el deudor, la financiera no debe causarlos como ingreso ni como cuenta por cobrar, solo trasladar a la aseguradora, al proveedor de asistencias y al fondo lo efectivamente recaudado («si no se recaudó, no se reconoce»), con un pasivo de ingreso recibido para terceros. Hoy el motor causa los servicios como cuenta por cobrar de cada servicio, el cliente los paga por prelación y, en la dación o la retoma, lo no recaudado se extingue sin pagarse al tercero. El cambio sería contable (las cuentas y el PUC, hoy 2815 provisional). Usted indicó que se valide con Diego, que gestiona los contratos de seguros y asistencias.',
    excelHoy: 'El Excel causa los servicios como cuenta por cobrar y cuenta por pagar a terceros.',
    opciones: [
      { codigo: 'causa-y-extingue', texto: 'Se causan como cuenta por cobrar y lo no recaudado se extingue sin pagar al tercero (lo que hace el motor hoy)' },
      { codigo: 'solo-lo-recaudado', texto: 'No se causan: solo se registra lo recaudado como pasivo para terceros y se gira lo recaudado' },
      { codigo: 'por-contrato', texto: 'Depende del contrato de cada tercero (fondo, seguros, asistencias)', detalle: 'Indique qué dice cada contrato y el PUC de cada cuenta.', pideTexto: true },
      { codigo: 'otro', texto: 'Otro tratamiento', pideTexto: true },
    ],
  },
  {
    id: 'R19-EXCEDENTE-DEVOLUCION',
    bloque: ABONOS,
    titulo: 'Excedentes por devolver (última cuota y retoma): ¿en qué plazo y con varias operaciones?',
    contexto:
      'Usted confirmó que el excedente de la última cuota y el de la retoma son cuenta por pagar íntegra al cliente (la financiera no puede quedarse con ese dinero: enriquecimiento sin causa), con una única operación. Faltan dos datos: el plazo en que se devuelve y qué pasa si el cliente tiene otros créditos vigentes (el contrato tendría que autorizar aplicarlo a ellos). Hoy el motor registra la cuenta por pagar y no tiene plazo ni la aplicación a otras obligaciones.',
    excelHoy: 'El Excel recorta el pago a lo exigible y no registra el sobrante.',
    opciones: [
      { codigo: 'solo-cuenta-por-pagar', texto: 'Solo cuenta por pagar, sin plazo definido ni aplicación a otras obligaciones (lo que hace el motor hoy)' },
      { codigo: 'plazo-de-devolucion', texto: 'Cuenta por pagar con un plazo máximo de devolución', detalle: 'Indique cuántos días.', pideTexto: true },
      { codigo: 'aplicar-otros-creditos', texto: 'Con varias operaciones, se aplica a las obligaciones vigentes del cliente (el contrato lo autoriza) y lo que sobre se devuelve' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

// Respondidas por Carlos Pareja (10 de diciembre de 2026): formulario de la ronda 18 y tres audios. Lo pendiente o contradictorio pasa a la ronda 19.
const REF_R18 = 'Ronda 18 (10 dic)'
const RESPONDIDAS_10_DIC: Record<string, Omit<Respondida, 'fecha'>> = {
  'R17-PAGO-PERIODO': { referencia: REF_R18, respuesta: 'Al periodo de la última cuota vencida a la fecha del pago; si ya estaba pagada, adelanto de la siguiente (D104).' },
  'R17-VARIOS-PAGOS-PERIODO': { referencia: REF_R18, respuesta: 'Cada pago se aplica por separado en su fecha, por prelación, con los días de atraso de cada uno (D104).' },
  'R17-SERVICIOS-CIERRE': { referencia: REF_R18, reemplazadaPor: 'R19-SERVICIOS-TERCEROS', nota: 'Quedó pendiente: solo se reconoce lo recaudado; falta el modelo contable (R19-SERVICIOS-TERCEROS).', respuesta: 'Pendiente de definición contractual con el proveedor de seguros y asistencias; del fondo de garantías solo se cobran los servicios efectivamente recaudados.' },
  'R18-COBRANZA-DESDE-CUANDO': { referencia: REF_R18, respuesta: 'Desde el día siguiente al vencimiento, junto con la mora (D102).' },
  'R18-MORA-INICIO': { referencia: REF_R18, respuesta: 'La mora se causa desde el día siguiente al vencimiento y se muestra en el periodo siguiente (lo que hace el motor).' },
  'R18-ACELERACION': { referencia: REF_R18, reemplazadaPor: 'R19-ACELERACION-CUOTAS', nota: 'Marcó «número de cuotas vencidas» y escribió «a partir de un día de mora»: se repregunta con el número.', respuesta: 'Se da por vencido todo el saldo con un número de cuotas vencidas; la mora corre sobre el 100 % del capital.' },
  'R18-RETOMA-FASECOLDA': { referencia: REF_R18, nota: 'Falta validar legalmente el valor Fasecolda × 65 % y el plazo de devolución (R19-EXCEDENTE-DEVOLUCION).', respuesta: 'El excedente queda como cuenta por pagar al deudor, íntegro (D104).' },
  'R18-CARTERA-PERDIDA': { referencia: REF_R18, reemplazadaPor: 'R19-CARTERA-PERDIDA-POLITICA', nota: 'Falta la política (días, cuotas o semanas) y qué se cobra al fondo.', respuesta: 'Solo por decisión registrada de la financiera.' },
  'R18-IVA-COBRANZA': { referencia: REF_R18, reemplazadaPor: 'R19-IVA-COBRANZA', nota: 'Quedó pendiente: si la empresa es responsable de IVA y si la tarifa es 25.000 más IVA o con IVA incluido.', respuesta: 'Queda pendiente.' },
  'R18-FONDO-USURA': { referencia: REF_R18, nota: 'Los contratos los construyen y revisan abogados; sigue abierto el riesgo de usura (D101).', respuesta: 'Existe contrato de mandato y NIT propio del fondo; lo enviamos al abogado.' },
  'R18-SERVICIOS-TRAS-PLAZO': { referencia: REF_R18, respuesta: 'Se siguen cobrando mientras haya saldo de capital, sobre el valor inicial; con saldo 0 dejan de causarse (lo que hace el motor).' },
  'R18-SMMLV': { referencia: REF_R18, respuesta: '1.750.905 es correcto; el motor lo toma de una tabla oficial por año (D103).' },
  'R18-EXCEDENTE-ULTIMA-CUOTA': { referencia: REF_R18, nota: 'Solo con una única operación; falta el plazo y el caso de varias (R19-EXCEDENTE-DEVOLUCION).', respuesta: 'Cuenta por pagar al cliente, íntegra, para devolverla.' },
}

// Respondida en la reunión con Carlos Pareja (2 de diciembre de 2026): D98. Lo que falta (desde cuándo se cobra) va en R18-COBRANZA-DESDE-CUANDO.
const RESPONDIDAS_2_DIC: Record<string, Omit<Respondida, 'fecha'>> = {
  'R17-ESPIRAL-COBRANZA': { referencia: 'Reunión 2 dic', reemplazadaPor: 'R18-COBRANZA-DESDE-CUANDO', nota: 'La cobranza ya no se acumula; falta definir desde qué atraso se cobra: R18-COBRANZA-DESDE-CUANDO.', respuesta: 'La cobranza de 25.000 se cobra solo por la cuota del periodo, sin acumular lo pendiente de antes: se acaba la espiral (D98).' },
}

// Respondidas por el cuestionario (Diego, 18 de noviembre de 2026, 23:24): rondas 14 y 15. Quedan decididas D89, D91 y D92;
// R14-SERVICIOS-CIERRE la marcó pero pidió volver a preguntarla (R17-SERVICIOS-CIERRE).
const REF_RONDAS_14_15 = 'Rondas 14 y 15'
const RESPONDIDAS_18_NOV: Record<string, Omit<Respondida, 'fecha'>> = {
  'R14-SERVICIOS-CIERRE': { referencia: REF_RONDAS_14_15, reemplazadaPor: 'R17-SERVICIOS-CIERRE', nota: 'Diego pidió volver a preguntarla una vez validada: R17-SERVICIOS-CIERRE.', respuesta: 'Marcó: al tercero solo se le paga lo recaudado y lo no recaudado se extingue (lo que hace el motor); pidió confirmarlo en la siguiente sesión.' },
  'R14-MARCA-SEMANAS': { referencia: REF_RONDAS_14_15, respuesta: 'Una sola medida: saldo en mora ÷ cuota total; con 2 o más se activa la recepción del activo y las cuotas vencidas son la parte entera del cociente (D92).' },
  'R15-COBRANZA-CUOTA': { referencia: REF_RONDAS_14_15, respuesta: 'Una vez por cada cuota, pero también cuando la cuota se paga a tiempo y queda algo pendiente de antes (D91). El efecto sobre quien paga solo la cuota se confirma en R17-ESPIRAL-COBRANZA.' },
  'R15-COBRANZA-REEMPLAZA': { referencia: REF_RONDAS_14_15, respuesta: 'La reemplaza para siempre: la cobranza de 40.000 deja de existir (D91).' },
  'R15-COBRANZA-FIN': { referencia: REF_RONDAS_14_15, respuesta: 'Rige permanentemente, para los créditos vivos y los futuros (D91).' },
  'R15-BASE-360': { referencia: REF_RONDAS_14_15, respuesta: 'Tasa del periodo (1 + EA)^(días/360) − 1 y diaria con 360, en la cuota, la mora, el prorrateo y el prepago (D89).' },
}

// Respondida por documento (Diego, 19 de noviembre de 2026, "logica para 1ra cuota parcial mejorado.xlsx"): D90.
const RESPONDIDAS_19_NOV: Record<string, Omit<Respondida, 'fecha'>> = {
  'R16-PRIMERA-CUOTA-EXCEL': { referencia: 'Documento 19 nov', respuesta: 'Se carga la lógica de su Excel mejorado: primera cuota = cuota fija × días reales / días nominales (primero el interés de los días, el resto a capital) y desde la segunda se recalcula la cuota fija con el saldo y las cuotas restantes; sin capital diferido (D90).' },
}

const RONDA_19B: Pregunta[] = [
  {
    id: 'R19-RESIDUO-TRAS-PLAZO',
    bloque: PAGOS,
    titulo: 'Si al llegar al plazo límite (24 meses) queda deuda sin cobrar, ¿qué hace el motor?',
    contexto:
      'Hoy el motor deja de correr en el plazo límite. Un crédito mensual con un atraso llega a ese punto con deuda pendiente (por ejemplo, un pago un día tarde puede dejar unos 70.000 de mora y cobranza), el estado queda EN_MORA y nada la cobra. Debe decidirse qué ocurre con ese saldo. Este caso aparece sobre todo en créditos mensuales.',
    excelHoy: 'El Excel no proyecta más allá del plazo.',
    opciones: [
      { codigo: 'sigue-hasta-saldar', texto: 'El motor sigue generando periodos hasta saldar lo pendiente' },
      { codigo: 'recuperacion', texto: 'Pasa a recuperación (dación o retoma) con lo pendiente' },
      { codigo: 'castigo-fondo', texto: 'Se declara cartera perdida y se cobra al fondo' },
      { codigo: 'queda-como-hoy', texto: 'Queda como hoy: EN_MORA con residuo, sin más periodos' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

const RONDA_20: Pregunta[] = [
  {
    id: 'R20-ACELERACION-FECHA',
    bloque: PAGOS,
    titulo: 'Cláusula aceleratoria: ¿desde qué momento se ejerce?',
    contexto:
      'En la ronda 19 usted marcó «desde el primer día de mora, sobre el 100 % del capital» y aclaró que debe definirse internamente a partir de cuándo y documentarse en el contrato de crédito. Para programarla el motor necesita una sola regla. Dos aclaraciones: (1) sobre el 100 % del capital la mora sube mucho (la auditoría ya encontró mora implícita sobre la usura en 31 de 222 simulaciones sin cláusula), así que conviene saber con qué condición se aplica; (2) el Código General del Proceso (art. 431) pide precisar desde qué fecha se ejerce, por eso hay una opción de decisión registrada con fecha. Hoy el motor no tiene la cláusula y no la aplica hasta tener esta respuesta.',
    excelHoy: 'El Excel no tiene cláusula aceleratoria.',
    opciones: [
      { codigo: 'automatica-dia-1', texto: 'Automática desde el primer día de mora, sobre el 100 % del capital' },
      { codigo: 'automatica-n-dias', texto: 'Automática al llegar a un número de días de mora', detalle: 'Indique cuántos días.', pideTexto: true },
      { codigo: 'decision-registrada', texto: 'Solo cuando una persona la ejerce y registra la fecha; la mora sobre el 100 % corre desde esa fecha' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
  {
    id: 'R20-EXCEDENTE-DIAS',
    bloque: CONTABILIDAD,
    titulo: 'Excedentes por devolver: ¿en cuántos días se le devuelven al cliente?',
    contexto:
      'En la ronda 19 usted marcó una cuenta por pagar con plazo máximo de devolución y dejó los días pendientes de definir. El excedente de la última cuota y el de la retoma (cuando la moto vale más que la deuda) quedan hoy como cuenta por pagar al cliente, íntegros y sin plazo. Con un plazo el motor puede marcar cuándo vence esa cuenta y avisar si se pasa.',
    excelHoy: 'El Excel no tiene excedentes por devolver.',
    opciones: [
      { codigo: 'dias-calendario', texto: 'Un número de días calendario desde que se genera el excedente', detalle: 'Indique cuántos días.', pideTexto: true },
      { codigo: 'dias-habiles', texto: 'Un número de días hábiles desde que se genera el excedente', detalle: 'Indique cuántos días.', pideTexto: true },
      { codigo: 'sin-plazo-por-ahora', texto: 'Sin plazo en el motor por ahora: queda como cuenta por pagar' },
      { codigo: 'otro', texto: 'Otra regla', pideTexto: true },
    ],
  },
]

// Respuestas de Carlos Pareja a la ronda 19 (11 de diciembre de 2026, 13:57): D106.
const REF_R19 = 'Ronda 19 (11 dic)'
const RESPONDIDAS_11_DIC: Record<string, Omit<Respondida, 'fecha'>> = {
  'R19-ACELERACION-CUOTAS': { referencia: REF_R19, reemplazadaPor: 'R20-ACELERACION-FECHA', nota: 'Marcó «desde el primer día de mora» pero dijo que debe definirse internamente a partir de cuándo y documentarse en el contrato: se repregunta el momento (R20-ACELERACION-FECHA).', respuesta: 'Desde el primer día de mora, sobre el 100 % del capital; el momento exacto lo define la financiera y va en el contrato.' },
  'R19-HOLGURA-DIAS': { referencia: REF_R19, respuesta: 'No es obligatoria; puede definirse como estrategia de recuperación. El motor sigue sin holgura (D106).' },
  'R19-CARTERA-PERDIDA-POLITICA': { referencia: REF_R19, nota: 'Falta la política interna de la financiera; el motor no declara cartera perdida.', respuesta: 'Pendiente de definición por la financiera.' },
  'R19-CARTERA-PERDIDA-COBRO-FONDO': { referencia: REF_R19, nota: 'Se programa cuando exista la política de declaración (R19-CARTERA-PERDIDA-POLITICA).', respuesta: 'Todo lo adeudado (capital, intereses corrientes y de mora, cobranza y demás cargos) restando el valor de retoma de la moto si existe.' },
  'R19-IVA-COBRANZA': { referencia: REF_R19, nota: 'Se cierra con la respuesta de Diego y del contador; hoy la cobranza va sin IVA.', respuesta: 'Aún sin verificar con el contador; pendiente de validación con Diego.' },
  'R19-SERVICIOS-TERCEROS': { referencia: REF_R19, nota: 'El tratamiento contable espera los contratos de cada tercero.', respuesta: 'Depende del contrato de cada tercero; pendiente de definición contractual con cada proveedor.' },
  'R19-EXCEDENTE-DEVOLUCION': { referencia: REF_R19, reemplazadaPor: 'R20-EXCEDENTE-DIAS', nota: 'Marcó plazo máximo pero dejó los días pendientes: R20-EXCEDENTE-DIAS.', respuesta: 'Cuenta por pagar con un plazo máximo de devolución; los días están pendientes de definir.' },
  'R19-RESIDUO-TRAS-PLAZO': { referencia: REF_R19, respuesta: 'Queda como hoy: EN_MORA con residuo, sin más periodos (D106).' },
}

export const TODAS: Pregunta[] = [...BASE, ...RONDA_3, ...RONDA_4, ...RONDA_5, ...RONDA_6, ...RONDA_7, ...RONDA_8, ...RONDA_9, ...RONDA_10, ...RONDA_11, ...RONDA_12, ...RONDA_13, ...RONDA_14, ...RONDA_15, ...RONDA_16, ...RONDA_17, ...RONDA_18, ...RONDA_19, ...RONDA_19B, ...RONDA_20].map((p) => {
  if (RESPONDIDAS_11_DIC[p.id]) return { ...p, respondida: { fecha: '11 dic 2026', ...RESPONDIDAS_11_DIC[p.id] } }
  if (RESPONDIDAS_10_DIC[p.id]) return { ...p, respondida: { fecha: '10 dic 2026', ...RESPONDIDAS_10_DIC[p.id] } }
  if (RESPONDIDAS_2_DIC[p.id]) return { ...p, respondida: { fecha: '2 dic 2026', ...RESPONDIDAS_2_DIC[p.id] } }
  if (RESPONDIDAS_19_NOV[p.id]) return { ...p, respondida: { fecha: '19 nov 2026', ...RESPONDIDAS_19_NOV[p.id] } }
  if (RESPONDIDAS_18_NOV[p.id]) return { ...p, respondida: { fecha: '18 nov 2026', ...RESPONDIDAS_18_NOV[p.id] } }
  if (RESPONDIDAS_RONDA_13[p.id]) return { ...p, respondida: { fecha: '2 nov 2026', ...RESPONDIDAS_RONDA_13[p.id] } }
  if (RESPONDIDAS_RONDA_12[p.id]) return { ...p, respondida: { fecha: '1 nov 2026', ...RESPONDIDAS_RONDA_12[p.id] } }
  if (RESPONDIDAS_RONDA_10_11[p.id]) return { ...p, respondida: { fecha: '31 oct 2026', ...RESPONDIDAS_RONDA_10_11[p.id] } }
  if (RESPONDIDAS_RONDA_9[p.id]) return { ...p, respondida: { fecha: '30 oct 2026', ...RESPONDIDAS_RONDA_9[p.id] } }
  if (RESPONDIDAS_RONDA_8[p.id]) return { ...p, respondida: { fecha: '28 oct 2026', ...RESPONDIDAS_RONDA_8[p.id] } }
  if (RESPONDIDAS_RONDA_7[p.id]) return { ...p, respondida: { fecha: '27 oct 2026', ...RESPONDIDAS_RONDA_7[p.id] } }
  if (RESPONDIDAS_RONDA_5_6[p.id]) return { ...p, respondida: { fecha: '22 oct 2026', ...RESPONDIDAS_RONDA_5_6[p.id] } }
  if (RESPONDIDAS_22_OCT[p.id]) return { ...p, respondida: { fecha: '22 oct 2026', ...RESPONDIDAS_22_OCT[p.id] } }
  if (RESPONDIDAS_16_OCT[p.id]) return { ...p, respondida: { fecha: '16 oct 2026', ...RESPONDIDAS_16_OCT[p.id] } }
  if (RESPONDIDAS_20_OCT[p.id]) return { ...p, respondida: { fecha: '20 oct 2026', ...RESPONDIDAS_20_OCT[p.id] } }
  if (RESPONDIDAS_RONDA_3[p.id]) return { ...p, respondida: { fecha: '20 oct 2026', ...RESPONDIDAS_RONDA_3[p.id] } }
  if (RESPONDIDAS_RONDA_4[p.id]) return { ...p, respondida: { fecha: '21 oct 2026', ...RESPONDIDAS_RONDA_4[p.id] } }
  return p
}).map(conPendiente)

/** Las que siguen abiertas: son las que se le preguntan a negocio. */
export const PREGUNTAS = TODAS.filter((p) => !p.respondida)

export const RESPONDIDAS = TODAS.filter((p) => p.respondida)

/** Bloques que aún tienen preguntas abiertas: los demás ya quedaron respondidos. */
export const BLOQUES_ABIERTOS: string[] = BLOQUES.filter((b) => PREGUNTAS.some((p) => p.bloque === b))

/**
 * Completitud de reglas: cerradas sobre el total inventariado (respondidas + abiertas), por bloque.
 * Una respondida con salvedad vigente (`nota`, p. ej. la política de cobranza) aún no cuenta como cerrada.
 * El detalle regla por regla está en docs/completitud-reglas.md.
 */
export function completitudPorBloque(): { bloque: string; cerradas: number; total: number }[] {
  return BLOQUES.map((bloque) => {
    // Las reemplazadas por una pregunta de una ronda posterior no cuentan: la cuenta la nueva.
    const delBloque = TODAS.filter((p) => p.bloque === bloque && !p.respondida?.reemplazadaPor)
    return { bloque, total: delBloque.length, cerradas: delBloque.filter((p) => p.respondida && !p.respondida.nota).length }
  })
}
