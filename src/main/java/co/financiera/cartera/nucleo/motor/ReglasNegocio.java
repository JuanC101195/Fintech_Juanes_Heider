package co.financiera.cartera.nucleo.motor;

import java.math.BigDecimal;

/**
 * Reglas que dependen de las respuestas de negocio (docs/preguntas-diego.md). {@link #EXCEL}
 * reproduce el Excel de Diego tal cual; cada opción distinta es la alternativa que se le pregunta.
 * Cuando Diego responda el cuestionario, el importador genera la combinación elegida.
 *
 * @param prelacion                orden de aplicación de un pago (P1)
 * @param formulaMora              cómo se causa el interés de mora (P3)
 * @param baseInteres              sobre qué saldo se causa el interés corriente (doble cobro con la mora)
 * @param topeCobranzaPorPago      máximo de gastos de cobranza por pago; {@code null} = sin tope
 * @param baseServicios            sobre qué se calculan fondo de garantías y seguro (P6)
 * @param serviciosDespuesDelPlazo si se siguen causando servicios después de la última cuota pactada
 *                                 mientras haya saldo
 * @param moraAntesDeRecuperacion  si las semanas sin pago antes de una dación o retoma causan mora
 *                                 y servicios como cualquier atraso (P7). Diego (2026-10-16, P-16):
 *                                 sí. El Excel (casos 3 y 4) solo acumula interés corriente.
 * @param aplicacionAbono          cómo se aplica un abono extra o un prepago cuando hay pendientes de
 *                                 semanas anteriores (A4). El Excel solo modela clientes al día.
 * @param interesPrepagoPorDias    si el prepago total cobra el interés corriente de los días desde la
 *                                 última cuota (A6). El Excel prepaga el mismo día de la cuota.
 * @param margenUsura              puntos porcentuales de EA por debajo de la usura a los que se lleva
 *                                 un crédito que la supera (T2): 1 = 100 pb = 0,01 de EA
 * @param modalidadUsura           qué se conserva cuando la usura obliga a bajar la tasa. Diego (USU-6,
 *                                 ronda 3, 2026-10-20): siempre la misma cuota y baja el plazo
 *                                 ({@code MISMA_CUOTA}, caso 10). {@link #EXCEL} conserva la fecha final y
 *                                 recalcula la cuota ({@code MISMA_FECHA_FINAL}), como el cambio de tasa
 *                                 del caso 2, que es lo que hacía el motor desde el PR #8.
 * @param costoRecuperacionAlFondo en una dación, si el costo real de la recuperación (grúa, bodegaje,
 *                                 avalúo, trámites, con soporte) se suma al faltante que cubre el fondo de
 *                                 garantías ({@code true}) o lo asume la financiera ({@code false}). Diego
 *                                 (R4-R2, ronda 4) pide descontarlo en dación y retoma y confirmó en la ronda 5
 *                                 (P5-COSTO-DACION) que en la dación el costo se suma al faltante que cubre el
 *                                 fondo de garantías ({@code true}). En la retoma el costo siempre reduce el
 *                                 excedente que se devuelve.
 * @param cobranzaIngresoNoOperacional si los gastos de cobranza se contabilizan como ingreso no
 *                                 operacional (PUC clase 42) en lugar de la cuenta "Ingresos por cobranza"
 *                                 del Excel (Diego, R4-COBRANZA-CONTABLE). Lo aplica la contabilidad
 *                                 ({@code Contabilizador.para(reglas)}); el motor no lo usa.
 * @param plazoLimiteMeses         tope del plazo límite de recuperación en meses, que se convierte a periodos del
 *                                 crédito con ROUNDDOWN(meses × ppa / 12) (Diego, R4-PLAZO-LIMITE: 24 meses). El
 *                                 límite de cada crédito es min(plazo propio del crédito, este tope) en periodos
 *                                 (Diego, R6-LIMITE-CORTO: un crédito de 12 meses tiene límite de 12 meses).
 *                                 {@code null} = el que traiga el producto (el Excel: 100 y 120 semanas en
 *                                 los casos 8 y 9). Lo aplica quien crea el crédito (el API, para créditos
 *                                 nuevos y simulaciones, con {@link #plazoLimitePeriodos}), no el motor, para
 *                                 no cambiar los casos del Excel.
 * @param cambioTasaSobreCapitalVigente si, cuando cambia la tasa (CambioTasa o UsuraVigente) con el cliente
 *                                 en mora, la cuota nueva se recalcula solo sobre el capital vigente
 *                                 ({@code true}: lo vencido se sigue cobrando aparte y nunca se capitalizan
 *                                 intereses, prohibido el anatocismo; Diego, R4-T5) o sobre el saldo total con
 *                                 el vencido ({@code false}, el motor desde el PR #8; el Excel solo modela
 *                                 clientes al día, así que da igual en sus casos). Solo afecta la modalidad
 *                                 MISMA_FECHA_FINAL: MISMA_CUOTA ya recalcula el plazo sobre el capital vigente.
 * @param cobranzaDiaria           valor diario de los gastos de cobranza para los créditos nuevos y las
 *                                 simulaciones del API (Diego, COB-6: los 3.000 del Excel son un ejemplo y el
 *                                 valor real puede cambiar en el tiempo). {@code null} = el del producto (3.000,
 *                                 Inputs). Como {@link #plazoLimiteMeses}, lo aplica quien crea el crédito y
 *                                 queda fijo en sus parámetros (la versión del producto con que se originó).
 * @param cuotasVencidasParaRecuperacion cuotas atrasadas (en periodos de la periodicidad pactada) desde las
 *                                 que el crédito queda marcado "listo para recuperación" (dación o retoma) en
 *                                 {@link Movimiento#listoParaRecuperacion()} (Diego, PPER-9: 2 cuotas). El
 *                                 motor NO ejecuta la recuperación: solo marca y una persona decide (Diego,
 *                                 R6-RECUP-AUTO). La marca persiste aunque el cliente se ponga al día, hasta que
 *                                 el crédito termina. {@code null} = no se marca (el Excel).
 * @param cuotasVencidasParaCobranza cuotas atrasadas (en periodos de la periodicidad pactada) que deben haber
 *                                 pasado antes de que se causen gastos de cobranza: con 2, la cobranza empieza en la
 *                                 tercera cuota vencida (Diego, R7-COBRANZA-ACTIVA: regla fija, sin activar crédito por
 *                                 crédito; el director financiero puede exonerar). {@code null} = sin umbral (el Excel).
 * @param prorrateoPrimeraCuota    si el interés corriente de la primera cuota se prorratea por los días reales
 *                                 entre el desembolso y la primera fecha de pago (Diego, P5-PRORRATEO; ADR 0002
 *                                 paso 7): interés = saldo × ((1 + tasa diaria)^días − 1), con los días de
 *                                 {@code CalendarioPagos.diasDelPeriodo(1)} que trae el escenario
 *                                 ({@link Escenario#conCalendario}). Capital y servicios complementarios van
 *                                 completos. Aplica en semanal (primer martes), quincenal (5 y 20) y mensual
 *                                 (día 5). Sin fechas en el escenario no cambia nada. {@code false} en el Excel.
 * @param diasMora                 cuántos días causa de mora el capital vencido en un periodo (Diego, PPER-5 / D27:
 *                                 "en mensual la mora cuenta los días reales del mes"; ADR 0002 paso 8). Con
 *                                 {@link DiasMora#PERIODO_NOMINAL} (el Excel) es vencido × tasa periódica, es decir
 *                                 365/ppa días; con {@link DiasMora#DIAS_CALENDARIO_MENSUAL} un crédito mensual con
 *                                 fechas ({@link Escenario#conCalendario}) causa vencido × ((1 + tasa diaria)^días − 1)
 *                                 con los días reales del periodo (28 a 31). Sin fechas no cambia nada.
 * @param cobranzaPorPeriodo       R8-COBRANZA-PAGO-TARDIO (Diego 2026-10-28): la cobranza no se prorratea por días; es un
 *                                 cobro único y fijo por periodo. En cada periodo en que la regla de días (umbral de
 *                                 {@link #cuotasVencidasParaCobranza}, días de atraso, cobranza activa) causaría
 *                                 cobranza, se causa exactamente este valor, una vez por periodo y sin tope por pago; se
 *                                 repite en cada periodo atrasado hasta que el crédito cierra. Sigue siendo un concepto
 *                                 aparte de la cuota. {@code null} = días × valor diario (el Excel y el NEGOCIO anterior).
 * @param cuotasVencidasParaSuspenderServicios R8-PAGO-INCOMPLETO-EN-FECHA (Diego 2026-10-28): la causación genera
 *                                 siempre fondo, asistencia y seguro, haya o no pago en la fecha (ya no depende de que
 *                                 el periodo se pague al día, D17); desde que el crédito llega al periodo con estas
 *                                 cuotas atrasadas de periodos anteriores se suspenden el fondo y la asistencia y solo
 *                                 se causa el seguro. {@code null} = D17 (fondo y asistencia solo en periodos al día).
 * @param redondeoCuotaAlPeso      R8-REDONDEO-PESO (Diego 2026-10-28): la cuota exigible del periodo (cuota financiera +
 *                                 servicios) se redondea a pesos enteros (HALF_UP, supuesto). El residuo (a lo sumo
 *                                 medio peso) se absorbe en el interés corriente del periodo: el plan de capital y los
 *                                 servicios de terceros no cambian. {@code false} = sin redondeo (el Excel).
 * @param sobranteComoCuentaPorPagar R8-PAGO-MAYOR-EXIGIBLE (Diego 2026-10-28): un {@code PagoValor} mayor que lo exigible
 *                                 se recibe completo y el sobrante queda como cuenta por pagar al cliente para
 *                                 devolverlo ({@link Movimiento#sobranteCliente()}). {@code false} = se recorta a lo
 *                                 exigible sin registrar el sobrante (el Excel, H8).
 * @param umbralesCuentanCuotaEnCurso R9-COBRO-MOMENTO (Diego 2026-10-30, lectura A): {@code true} = los umbrales
 *                                 {@link #cuotasVencidasParaCobranza} y {@link #cuotasVencidasParaSuspenderServicios}
 *                                 cuentan también la cuota del periodo en curso cuando ese periodo queda atrasado
 *                                 ({@code SinPago}, {@code PagoParcial} de menos de la cuota o {@code PagoValor} menor
 *                                 que la cuota total pactada). Con los dos umbrales en 2, la <b>2.ª cuota atrasada</b>
 *                                 ya causa el primer cobro de cobranza y suspende fondo y asistencia en ese mismo
 *                                 periodo, y cada periodo atrasado siguiente vuelve a cobrar. {@code false} = solo
 *                                 cuentan las cuotas atrasadas de periodos anteriores, es decir, desde la 3.ª cuota
 *                                 atrasada (lectura B: el Excel y el NEGOCIO de las rondas 7 y 8). Ver
 *                                 {@code docs/adr/0005-umbral-cuenta-cuota-en-curso.md}.
 * @param seguroTodoRiesgoPorcentajeMensual R9-SEGURO-TODO-RIESGO (Diego 2026-10-30): seguro riesgo total, un servicio
 *                                 NUEVO que se suma al seguro de vida: % mensual sobre el monto financiado inicial
 *                                 (0,003 = 0,3 %), periodizado igual que el seguro de vida (valor mensual × 12 / ppa)
 *                                 y con el IVA de servicios encima ({@code ParametrosProducto.iva}, 19 %), que se
 *                                 muestra aparte ({@code Servicios.ivaSeguroTodoRiesgo}) y en la contabilidad va en un
 *                                 gran total con los demás servicios (D78). {@code 0} o {@code null}
 *                                 = no existe (el Excel).
 * @param causacionServicios       cómo se causan fondo, asistencia y seguros dentro del plazo ({@link CausacionServicios}):
 *                                 {@code SOLO_AL_DIA} = D17, el Excel (fondo y asistencia solo en periodos pagados al día);
 *                                 {@code SUSPENDER_POR_UMBRAL} = rondas 8 y 9 (se causan siempre y se suspenden con
 *                                 {@link #cuotasVencidasParaSuspenderServicios}); {@code SIEMPRE} = R10-CONTADOR-VENCIDAS
 *                                 (Diego 2026-10-31, D70): el cliente siempre paga los servicios en la cuota, al día o
 *                                 atrasado, y solo la dación o la retoma los suspenden (cierran el crédito).
 * @param umbralCocienteCobranza   R10-CONTADOR-VENCIDAS (Diego 2026-10-31, D71): la cobranza se ejecuta cuando saldo en
 *                                 mora / valor total de la cuota supera este cociente (2 en NEGOCIO). Con valor se ignoran
 *                                 {@link #cuotasVencidasParaCobranza} y {@link #umbralesCuentanCuotaEnCurso} para la
 *                                 cobranza. Se evalúa al iniciar cada periodo con los saldos del cierre del anterior (ADR
 *                                 0006). {@code null} = umbral por cuotas vencidas (el Excel y las rondas 7 a 9).
 * @param baseMoraCobranza         qué entra en el saldo en mora del cociente (supuesto provisional {@code TOTAL_PENDIENTE},
 *                                 pregunta R12-COBRANZA-SALDO-MORA)
 * @param comparacionCobranza      si el cociente debe ser estrictamente mayor que el umbral o basta igualarlo. Diego
 *                                 (R12-COBRANZA-SALDO-MORA, 2026-11-01, D74): «aplica desde IGUAL o MAYOR a 2»
 *                                 ({@code MAYOR_O_IGUAL} en NEGOCIO); el Excel no tiene cociente
 * @param marcaPorCociente         R12-MARCA-POR-COCIENTE (Diego 2026-11-01, D77): la marca «listo para recuperación» se
 *                                 mide con el mismo cociente de la cobranza ({@link #umbralCocienteCobranza},
 *                                 {@link #comparacionCobranza} y el saldo en mora de {@link #baseMoraCobranza}) al cerrar
 *                                 cada periodo, en vez de contar cuotas vencidas por eventos
 *                                 ({@link #cuotasVencidasParaRecuperacion}, que se ignora). La marca persiste aunque el
 *                                 cociente baje (R10-MARCA-RECUPERACION, D67). Sin {@link #umbralCocienteCobranza} no aplica
 *                                 (sigue por eventos). {@code false} en el Excel.
 * @param alcanceProrrateoPrimeraCuota qué se prorratea en la primera cuota cuando rige {@link #prorrateoPrimeraCuota}
 *                                 ({@link AlcanceProrrateo}): solo el interés (P5-PRORRATEO, D48) o la cuota completa
 *                                 (R10-PRIMERA-CUOTA y R12-PRIMERA-CUOTA-DETALLE, Diego 2026-11-01, D79)
 * @param cobranzaPorCuotaAtrasada TEMPORAL (Diego 2026-11-05, D88; ADR 0009): «si el cliente paga atrasado así sea 1 día, se
 *                                 le cobra un cargo de cobranza de $25.000». Cargo fijo por CUOTA, una sola vez, causado en el
 *                                 periodo en que esa cuota vence sin quedar completamente pagada a tiempo (pago con días de
 *                                 atraso, parcial o ausente: lo recibido no cubre todo lo exigible a la fecha). Es cobranza
 *                                 como la de siempre (primera en la prelación, mismo asiento, R4-COBRANZA-CONTABLE). Con un
 *                                 valor mayor que 0 REEMPLAZA la cobranza anterior (cociente, cobro por periodo, días × valor
 *                                 diario): para volver a ella basta poner 0. {@code 0} o {@code null} = apagada (el Excel).
 *                                 La marca «listo para recuperación» no cambia.
 * @param baseDiasAnio             base de días del año para convertir la EA (Diego 2026-11-05, D89; ADR 0009): {@code 365}
 *                                 (el Excel) = periódica (1 + EA)^(1/ppa) − 1 y diaria (1 + EA)^(1/365) − 1; {@code 360} =
 *                                 periódica (1 + EA)^(días/360) − 1 con los días nominales del periodo (7, 15, 30) y diaria
 *                                 (1 + EA)^(1/360) − 1. Quincenal y mensual no cambian (15/360 = 1/24, 30/360 = 1/12); la
 *                                 semanal pasa de ^(1/52) a ^(7/360) y siete días de la diaria dan exactamente la semanal.
 * @param alcanceCobranzaPorCuota  cuándo se causa el cargo de {@link #cobranzaPorCuotaAtrasada} (R15-COBRANZA-CUOTA, Diego
 *                                 2026-11-18, D91): solo cuando la cuota del periodo no se cubre a tiempo, o además cuando la
 *                                 cuota se paga a tiempo y queda algo pendiente de antes
 * @param cobranzaDesdeDiaSiguiente R18-COBRANZA-DESDE-CUANDO (Carlos Pareja, 2026-12-10, D102): el cargo de cobranza por
 *                                 cuota atrasada se causa desde el día siguiente al vencimiento, junto con la mora, es decir
 *                                 en la fila del periodo siguiente y no en la del vencimiento; con {@code false} (el Excel)
 *                                 se causa en la fila del vencimiento
 * @param contadorVencidasPorCociente R14-MARCA-SEMANAS (Diego 2026-11-18, D92): «no deberían existir 2 marcaciones diferentes
 *                                 sino solo una que sea el resultado de saldo en mora ÷ cuota total». Con {@code true} las
 *                                 cuotas vencidas de cada periodo son la parte entera de ese cociente al cierre (la misma
 *                                 medida de la marca y de la cobranza); con {@code false} (el Excel) se cuentan periodos.
 */
public record ReglasNegocio(
        OrdenPrelacion prelacion,
        FormulaMora formulaMora,
        BaseInteres baseInteres,
        BigDecimal topeCobranzaPorPago,
        BaseServicios baseServicios,
        boolean serviciosDespuesDelPlazo,
        boolean moraAntesDeRecuperacion,
        AplicacionAbono aplicacionAbono,
        boolean interesPrepagoPorDias,
        BigDecimal margenUsura,
        Instruccion.ModalidadCambioTasa modalidadUsura,
        boolean costoRecuperacionAlFondo,
        boolean cobranzaIngresoNoOperacional,
        Integer plazoLimiteMeses,
        boolean cambioTasaSobreCapitalVigente,
        BigDecimal cobranzaDiaria,
        Integer cuotasVencidasParaRecuperacion,
        Integer cuotasVencidasParaCobranza,
        boolean prorrateoPrimeraCuota,
        DiasMora diasMora,
        BigDecimal cobranzaPorPeriodo,
        Integer cuotasVencidasParaSuspenderServicios,
        boolean redondeoCuotaAlPeso,
        boolean sobranteComoCuentaPorPagar,
        boolean umbralesCuentanCuotaEnCurso,
        BigDecimal seguroTodoRiesgoPorcentajeMensual,
        CausacionServicios causacionServicios,
        BigDecimal umbralCocienteCobranza,
        BaseMoraCobranza baseMoraCobranza,
        ComparacionCobranza comparacionCobranza,
        boolean marcaPorCociente,
        AlcanceProrrateo alcanceProrrateoPrimeraCuota,
        BigDecimal cobranzaPorCuotaAtrasada,
        int baseDiasAnio,
        AlcanceCobranzaPorCuota alcanceCobranzaPorCuota,
        boolean contadorVencidasPorCociente,
        boolean cobranzaDesdeDiaSiguiente) {

    /** Clave de {@link #diasMora}; se repite en la validación y en {@link #desde}. */
    private static final String DIAS_MORA = "diasMora";
    /** Clave de {@link #modalidadUsura}; se repite en la validación y en {@link #desde}. */
    private static final String MODALIDAD_USURA = "modalidadUsura";
    /** Claves de las enumeraciones de la ronda 10; se repiten en la validación y en {@link #desde}. */
    private static final String CAUSACION_SERVICIOS = "causacionServicios";
    private static final String BASE_MORA_COBRANZA = "baseMoraCobranza";
    private static final String COMPARACION_COBRANZA = "comparacionCobranza";
    /** Clave de {@link #alcanceProrrateoPrimeraCuota}; se repite en la validación y en {@link #desde}. */
    private static final String ALCANCE_PRORRATEO = "alcanceProrrateoPrimeraCuota";

    /**
     * Único punto de validación: todo pasa por aquí (el {@link Constructor}, los métodos {@code conX} y
     * {@link #desde}). Los chequeos van en el orden de los componentes para que, con varios valores inválidos, falle
     * primero el mismo que fallaba cuando cada {@code conX} validaba por su cuenta.
     */
    public ReglasNegocio {
        java.util.Objects.requireNonNull(diasMora, DIAS_MORA);
        java.util.Objects.requireNonNull(modalidadUsura, MODALIDAD_USURA);
        if (margenUsura == null || margenUsura.signum() < 0) {
            throw new IllegalArgumentException("El margen bajo la usura debe ser cero o positivo: " + margenUsura);
        }
        if (plazoLimiteMeses != null && plazoLimiteMeses < 1) {
            throw new IllegalArgumentException("El plazo límite debe ser de al menos 1 mes: " + plazoLimiteMeses);
        }
        if (cobranzaDiaria != null && cobranzaDiaria.signum() < 0) {
            throw new IllegalArgumentException("La cobranza diaria no puede ser negativa: " + cobranzaDiaria);
        }
        if (cuotasVencidasParaCobranza != null && cuotasVencidasParaCobranza < 0) {
            throw new IllegalArgumentException("El umbral de cobranza no puede ser negativo: " + cuotasVencidasParaCobranza);
        }
        if (cuotasVencidasParaRecuperacion != null && cuotasVencidasParaRecuperacion < 1) {
            throw new IllegalArgumentException("El umbral de recuperación debe ser de al menos 1 cuota: "
                    + cuotasVencidasParaRecuperacion);
        }
        if (cobranzaPorPeriodo != null && cobranzaPorPeriodo.signum() < 0) {
            throw new IllegalArgumentException("La cobranza por periodo no puede ser negativa: " + cobranzaPorPeriodo);
        }
        if (cuotasVencidasParaSuspenderServicios != null && cuotasVencidasParaSuspenderServicios < 0) {
            throw new IllegalArgumentException("El umbral de suspensión de servicios no puede ser negativo: "
                    + cuotasVencidasParaSuspenderServicios);
        }
        if (seguroTodoRiesgoPorcentajeMensual != null && seguroTodoRiesgoPorcentajeMensual.signum() < 0) {
            throw new IllegalArgumentException("El porcentaje del seguro todo riesgo no puede ser negativo: "
                    + seguroTodoRiesgoPorcentajeMensual);
        }
        validarRonda10(causacionServicios, umbralCocienteCobranza, baseMoraCobranza, comparacionCobranza);
        java.util.Objects.requireNonNull(alcanceProrrateoPrimeraCuota, ALCANCE_PRORRATEO);
        java.util.Objects.requireNonNull(alcanceCobranzaPorCuota, "alcanceCobranzaPorCuota");
        if (cobranzaPorCuotaAtrasada != null && cobranzaPorCuotaAtrasada.signum() < 0) {
            throw new IllegalArgumentException("La cobranza por cuota atrasada no puede ser negativa: " + cobranzaPorCuotaAtrasada);
        }
        if (baseDiasAnio != co.financiera.cartera.nucleo.Tasas.BASE_365 && baseDiasAnio != co.financiera.cartera.nucleo.Tasas.BASE_360) {
            throw new IllegalArgumentException("La base de días del año debe ser 365 o 360: " + baseDiasAnio);
        }
    }

    /** Validación de las claves de la ronda 10 (D70, D71), aparte para no complicar la del constructor. */
    private static void validarRonda10(CausacionServicios causacionServicios, BigDecimal umbralCocienteCobranza,
            BaseMoraCobranza baseMoraCobranza, ComparacionCobranza comparacionCobranza) {
        java.util.Objects.requireNonNull(causacionServicios, CAUSACION_SERVICIOS);
        if (umbralCocienteCobranza != null && umbralCocienteCobranza.signum() < 0) {
            throw new IllegalArgumentException("El umbral del cociente de cobranza no puede ser negativo: "
                    + umbralCocienteCobranza);
        }
        java.util.Objects.requireNonNull(baseMoraCobranza, BASE_MORA_COBRANZA);
        java.util.Objects.requireNonNull(comparacionCobranza, COMPARACION_COBRANZA);
    }

    /** Margen bajo la usura acordado con negocio y confirmado por Diego (T2, 2026-10-20): 1 punto de EA. */
    public static final BigDecimal MARGEN_USURA_POR_DEFECTO = BigDecimal.ONE;

    /**
     * Comportamiento del Excel de Diego (versión del 11 de octubre): interés corriente sobre el capital
     * vigente (P-03) y mora y servicios en las semanas sin pago antes de una dación o retoma (P-16). El
     * abono extra va 100 % a capital (en el Excel nadie abona con pendientes) y el prepago se hace el día
     * de la cuota (sin días).
     */
    public static final ReglasNegocio EXCEL = new Constructor()
            .prelacion(OrdenPrelacion.SERVICIOS_ANTES_DE_CAPITAL)
            .formulaMora(FormulaMora.VENCIDO_MAS_DIAS)
            .baseInteres(BaseInteres.SALDO_VIGENTE)
            .topeCobranzaPorPago(null)
            .baseServicios(BaseServicios.MONTO_INICIAL)
            .serviciosDespuesDelPlazo(false)
            .moraAntesDeRecuperacion(true)
            .aplicacionAbono(AplicacionAbono.SOLO_CAPITAL)
            .interesPrepagoPorDias(false)
            .margenUsura(MARGEN_USURA_POR_DEFECTO)
            .modalidadUsura(Instruccion.ModalidadCambioTasa.MISMA_FECHA_FINAL)
            .costoRecuperacionAlFondo(true)
            .cobranzaIngresoNoOperacional(false)
            .plazoLimiteMeses(null)
            .cambioTasaSobreCapitalVigente(false)
            .cobranzaDiaria(null)
            .cuotasVencidasParaRecuperacion(null)
            .cuotasVencidasParaCobranza(null)
            .prorrateoPrimeraCuota(false)
            .diasMora(DiasMora.PERIODO_NOMINAL)
            .cobranzaPorPeriodo(null)
            .cuotasVencidasParaSuspenderServicios(null)
            .redondeoCuotaAlPeso(false)
            .sobranteComoCuentaPorPagar(false)
            .umbralesCuentanCuotaEnCurso(false)
            .seguroTodoRiesgoPorcentajeMensual(BigDecimal.ZERO)
            .causacionServicios(CausacionServicios.SOLO_AL_DIA)
            .umbralCocienteCobranza(null)
            .baseMoraCobranza(BaseMoraCobranza.TOTAL_PENDIENTE)
            .comparacionCobranza(ComparacionCobranza.MAYOR)
            .marcaPorCociente(false)
            .alcanceProrrateoPrimeraCuota(AlcanceProrrateo.SOLO_INTERES)
            .cobranzaPorCuotaAtrasada(BigDecimal.ZERO)
            .baseDiasAnio(co.financiera.cartera.nucleo.Tasas.BASE_365)
            .alcanceCobranzaPorCuota(AlcanceCobranzaPorCuota.CUOTA_DEL_PERIODO)
            .contadorVencidasPorCociente(false)
            .cobranzaDesdeDiaSiguiente(false)
            .construir();

    /** R15-COBRANZA-CUOTA (D91): cuándo causa el cargo de cobranza por cuota atrasada (D88). */
    public enum AlcanceCobranzaPorCuota {
        /** Supuesto de la ronda 15: solo si la cuota del periodo no se cubre a tiempo (atraso, parcial o sin pago). */
        CUOTA_DEL_PERIODO,
        /**
         * Diego (2026-11-18): una vez por cada cuota, «pero también cuando la cuota se paga a tiempo y queda algo pendiente
         * de antes»: lo recibido en el periodo no cubre todo lo exigible a la fecha (lo pendiente de antes + la cuota).
         */
        CON_PENDIENTES
    }

    /** Cómo se causan el fondo de garantías, la asistencia y los seguros en los periodos dentro del plazo (D17, D60, D70). */
    public enum CausacionServicios {
        /** D17 (el Excel, Inputs ⑥): fondo y asistencia solo en periodos pagados al día; en los demás solo los seguros. */
        SOLO_AL_DIA,
        /**
         * Rondas 8 y 9 (D60, D62): se causan siempre y, desde {@link ReglasNegocio#cuotasVencidasParaSuspenderServicios}
         * cuotas atrasadas, solo los seguros. Se conserva para que las pruebas de esas rondas sigan documentándolas.
         */
        SUSPENDER_POR_UMBRAL,
        /**
         * R10-CONTADOR-VENCIDAS (Diego 2026-10-31, D70): el cliente siempre paga los servicios en la cuota, al día o
         * atrasado; no hay suspensión por atraso. Solo la dación o la retoma los suspenden por completo: el periodo del
         * cierre no causa servicios.
         */
        SIEMPRE
    }

    /** Qué entra en el saldo en mora del cociente de cobranza (D71; supuesto provisional, R12-COBRANZA-SALDO-MORA). */
    public enum BaseMoraCobranza {
        /** Solo lo que fue cuota: capital vencido + interés corriente pendiente + servicios pendientes. */
        CUOTAS_VENCIDAS,
        /** la totalidad de lo pendiente: capital vencido + interés corriente + servicios + interés de mora + cobranza (supuesto). */
        TOTAL_PENDIENTE
    }

    /** Cómo se compara el cociente de cobranza con el umbral (D71, D74). */
    public enum ComparacionCobranza {
        /** Estrictamente mayor: «&gt; 2» (lo que escribió Diego en la ronda 10; supuesto hasta la ronda 12). */
        MAYOR,
        /** Mayor o igual: «aplica desde IGUAL o MAYOR a 2» (Diego, R12-COBRANZA-SALDO-MORA, D74; NEGOCIO). */
        MAYOR_O_IGUAL
    }

    /** Qué se prorratea en la primera cuota por los días reales desde el desembolso (D48, D79). */
    public enum AlcanceProrrateo {
        /** P5-PRORRATEO (D48): solo el interés corriente; capital y servicios van completos. */
        SOLO_INTERES,
        /**
         * R10-PRIMERA-CUOTA + R12-PRIMERA-CUOTA-DETALLE (Diego 2026-11-01, D79): la cuota completa. El interés va por
         * los días reales (como {@link #SOLO_INTERES}); el capital contractual y los servicios se cobran en proporción
         * días reales / días nominales del periodo (como máximo la cuota entera). El capital no cobrado queda en el
         * saldo, causa interés corriente y lo recoge la última cuota del plan (la cuota fija no cambia); los servicios no
         * cobrados se pierden.
         */
        CUOTA_COMPLETA,
        /**
         * R13-PRIMERA-CUOTA-INTERES y R13-PRIMERA-CUOTA-LARGA (Diego 2026-11-02, D84): como {@link #CUOTA_COMPLETA}, pero el
         * capital que la primera cuota no cobra NO causa interés (el plan sigue como si la primera cuota hubiera sido
         * completa) y la última cuota solo suma ese capital. Además la entrega no puede ser más de un periodo antes del
         * primer vencimiento: el primer vencimiento siempre cae dentro del primer periodo.
         */
        CUOTA_COMPLETA_SIN_INTERES,
        /**
         * R16-PRIMERA-CUOTA-EXCEL (Diego 2026-11-19, D90, Excel «logica para 1ra cuota parcial mejorado»): la cuota
         * financiera de la primera cuota es la cuota fija (PMT sobre el monto, la tasa del periodo y el plazo) × días reales
         * / días nominales; se aplica primero al interés de los días ((1 + tasa del periodo)^(días/nominales) − 1) y el
         * sobrante va a capital. Los servicios van en la misma proporción. Desde la segunda cuota la cuota fija se recalcula
         * con PMT sobre el saldo que queda, en plazo − 1 periodos: no hay capital diferido y la última cuota cierra el
         * saldo. Como con {@link #CUOTA_COMPLETA_SIN_INTERES}, el primer vencimiento cae dentro del primer periodo.
         */
        CUOTA_PROPORCIONAL_RECALCULADA
    }

    public enum OrdenPrelacion {
        /** Cobranza → mora → interés corriente → servicios → capital (fórmulas de los casos 8 y 9). */
        SERVICIOS_ANTES_DE_CAPITAL,
        /** Cobranza → mora → interés corriente → capital → servicios (texto de la hoja Casos, con servicios al final). */
        CAPITAL_ANTES_DE_SERVICIOS
    }

    public enum FormulaMora {
        /** Capital vencido × tasa semanal + capital de la cuota × ((1 + tasa diaria)^días − 1) (caso 9). */
        VENCIDO_MAS_DIAS,
        /** Solo capital vencido × tasa semanal (caso 8). */
        SOLO_VENCIDO
    }

    /**
     * Días de mora del capital vencido en un periodo (PPER-5, D27; ADR 0002 paso 8). Diego solo decidió la mensual:
     * la quincenal (13 a 16 días reales) y la semanal (7) siguen con el periodo nominal hasta que lo diga.
     */
    public enum DiasMora {
        /**
         * Vencido × tasa periódica: con base 365 el periodo dura 365/ppa días (30,42 en mensual), como el Excel; con base
         * 360 (D89) dura los días nominales 7, 15 o 30.
         */
        PERIODO_NOMINAL,
        /**
         * En un crédito mensual con fechas, vencido × ((1 + tasa diaria)^días − 1) con los días reales del mes
         * ({@code CalendarioPagos.diasDelPeriodo}: del 5 al 5, de 28 a 31). Quincenal, semanal o sin fechas: nominal.
         */
        DIAS_CALENDARIO_MENSUAL
    }

    public enum BaseInteres {
        /** Saldo total, incluido el capital vencido (el vencido paga interés corriente y mora). */
        SALDO_TOTAL,
        /** Solo el capital vigente: el vencido paga únicamente mora. */
        SALDO_VIGENTE
    }

    public enum BaseServicios {
        /** Fondo de garantías y seguro fijos sobre el monto financiado inicial (Diego, P-07). */
        MONTO_INICIAL,
        /** Fondo de garantías y seguro sobre el saldo de capital de cada semana. */
        SALDO
    }

    public enum AplicacionAbono {
        /** Todo el abono va a capital; lo pendiente sigue pendiente (el motor con el Excel, que no tiene el caso). */
        SOLO_CAPITAL,
        /**
         * Diego (A4, 2026-10-20): primero los pendientes de semanas anteriores por la prelación de Inputs ⑥
         * (cobranza → mora → interés corriente → fondo → asistencia → seguro → capital vencido) y el resto a
         * capital vigente. Nunca se adelantan intereses ni servicios de cuotas futuras.
         */
        PRIMERO_PENDIENTES,
        /**
         * Diego (R4-CASO13, ronda 4, 2026-10-21): como {@link #PRIMERO_PENDIENTES}, y además el excedente
         * que queda después de pagar todo lo vencido vuelve a pasar por la prelación de 7 conceptos sobre lo
         * causado del periodo corriente; solo el resto va a capital vigente. En un periodo que no se pagó al
         * día solo se causó el seguro (Inputs ⑥, D17): con el abono la cuota corriente queda pagada en su
         * periodo, así que el excedente cubre también su fondo de garantías y su asistencia. Nunca se cobran
         * conceptos de periodos futuros (A4).
         */
        PRELACION_COMPLETA;

        /** Si el abono paga primero lo pendiente (A4): todas menos {@link #SOLO_CAPITAL}. */
        public boolean pagaPendientes() {
            return this != SOLO_CAPITAL;
        }
    }

    /**
     * Periodos del plazo límite según {@link #plazoLimiteMeses}: min(cuotas pactadas, ROUNDDOWN(meses × ppa /
     * 12)). R4-PLAZO-LIMITE fija el tope en 24 meses y R6-LIMITE-CORTO (Diego) dice que un crédito más corto
     * tiene como límite su propio plazo (12 meses → 12 meses en periodos). Antes era el máximo de los dos: un
     * crédito mensual de 12 cuotas proyectaba 24. Vacío si el perfil no lo fija (queda el del producto).
     */
    public java.util.OptionalInt plazoLimitePeriodos(co.financiera.cartera.nucleo.Periodicidad periodicidad,
            int cuotasPactadas) {
        if (plazoLimiteMeses == null) {
            return java.util.OptionalInt.empty();
        }
        return java.util.OptionalInt.of(Math.min(cuotasPactadas, periodicidad.cuotasEnMeses(plazoLimiteMeses)));
    }

    /**
     * Claves que el motor ya sabe aplicar; las demás respuestas del cuestionario esperan desarrollo. Son los nombres
     * de los componentes del record, en su orden (el mismo de {@code /reglas}), así que una regla nueva entra sola.
     */
    public static final java.util.Set<String> CLAVES = nombresDeComponentes();

    private static java.util.Set<String> nombresDeComponentes() {
        java.util.Set<String> nombres = new java.util.LinkedHashSet<>();
        for (java.lang.reflect.RecordComponent c : ReglasNegocio.class.getRecordComponents()) {
            nombres.add(c.getName());
        }
        return java.util.Collections.unmodifiableSet(nombres);
    }

    /**
     * Reglas a partir de la configuración que genera herramientas/importar_respuestas.py
     * (config/reglas-negocio.properties). Lo que no venga queda como en el Excel. Las claves que el motor no conoce
     * se ignoran (son respuestas que esperan desarrollo); {@link #clavesDesconocidas} las lista y
     * {@link #desdeEstricto} las rechaza.
     */
    public static ReglasNegocio desde(java.util.Map<String, String> config) {
        Constructor c = EXCEL.copia();
        for (Clave clave : TABLA) {
            String valor = config.get(clave.nombre());
            if (valor != null) {
                clave.aplicar().accept(c, valor);
            }
        }
        return c.construir();
    }

    /** Como {@link #desde}, pero una clave que el motor no conoce (p. ej. mal escrita) es un error. */
    public static ReglasNegocio desdeEstricto(java.util.Map<String, String> config) {
        java.util.List<String> desconocidas = clavesDesconocidas(config);
        if (!desconocidas.isEmpty()) {
            throw new IllegalArgumentException("Claves de reglas desconocidas: " + desconocidas
                    + ". Las conocidas son " + CLAVES);
        }
        return desde(config);
    }

    /** Claves de {@code config} que no son reglas del motor, en orden alfabético. */
    public static java.util.List<String> clavesDesconocidas(java.util.Map<String, String> config) {
        return config.keySet().stream().filter(k -> !CLAVES.contains(k)).sorted().toList();
    }

    /** Una clave de la configuración: su nombre y cómo se lee el texto y se aplica al {@link Constructor}. */
    private record Clave(String nombre, java.util.function.BiConsumer<Constructor, String> aplicar) {
    }

    /** Enumeración: {@code valueOf} del texto sin espacios (vacío es un error, como antes). */
    private static <E extends Enum<E>> Clave enumerada(String nombre, Class<E> tipo,
            java.util.function.BiConsumer<Constructor, E> setter) {
        return new Clave(nombre, (c, v) -> setter.accept(c, Enum.valueOf(tipo, v.trim())));
    }

    /** Booleano: {@code Boolean.parseBoolean} (vacío o cualquier otro texto = {@code false}, como antes). */
    private static Clave booleana(String nombre, java.util.function.BiConsumer<Constructor, Boolean> setter) {
        return new Clave(nombre, (c, v) -> setter.accept(c, Boolean.parseBoolean(v.trim())));
    }

    /** Decimal: vacío se ignora (queda el valor del Excel). */
    private static Clave decimal(String nombre, java.util.function.BiConsumer<Constructor, BigDecimal> setter) {
        return new Clave(nombre, (c, v) -> {
            if (!v.isBlank()) {
                setter.accept(c, new BigDecimal(v.trim()));
            }
        });
    }

    /** Entero: vacío se ignora (queda el valor del Excel). */
    private static Clave entera(String nombre, java.util.function.ObjIntConsumer<Constructor> setter) {
        return new Clave(nombre, (c, v) -> {
            if (!v.isBlank()) {
                setter.accept(c, Integer.parseInt(v.trim()));
            }
        });
    }

    /**
     * Cómo se lee cada clave, en el orden de los componentes. Una regla nueva agrega aquí su línea; si falta, la
     * clase no carga ({@link #verificarTabla}) y fallan todas las pruebas con el nombre de la clave.
     */
    private static final java.util.List<Clave> TABLA = java.util.List.of(
            enumerada("prelacion", OrdenPrelacion.class, Constructor::prelacion),
            enumerada("formulaMora", FormulaMora.class, Constructor::formulaMora),
            enumerada("baseInteres", BaseInteres.class, Constructor::baseInteres),
            decimal("topeCobranzaPorPago", Constructor::topeCobranzaPorPago),
            enumerada("baseServicios", BaseServicios.class, Constructor::baseServicios),
            booleana("serviciosDespuesDelPlazo", Constructor::serviciosDespuesDelPlazo),
            booleana("moraAntesDeRecuperacion", Constructor::moraAntesDeRecuperacion),
            enumerada("aplicacionAbono", AplicacionAbono.class, Constructor::aplicacionAbono),
            booleana("interesPrepagoPorDias", Constructor::interesPrepagoPorDias),
            decimal("margenUsura", Constructor::margenUsura),
            enumerada(MODALIDAD_USURA, Instruccion.ModalidadCambioTasa.class, Constructor::modalidadUsura),
            booleana("costoRecuperacionAlFondo", Constructor::costoRecuperacionAlFondo),
            booleana("cobranzaIngresoNoOperacional", Constructor::cobranzaIngresoNoOperacional),
            entera("plazoLimiteMeses", Constructor::plazoLimiteMeses),
            booleana("cambioTasaSobreCapitalVigente", Constructor::cambioTasaSobreCapitalVigente),
            decimal("cobranzaDiaria", Constructor::cobranzaDiaria),
            entera("cuotasVencidasParaRecuperacion", Constructor::cuotasVencidasParaRecuperacion),
            entera("cuotasVencidasParaCobranza", Constructor::cuotasVencidasParaCobranza),
            booleana("prorrateoPrimeraCuota", Constructor::prorrateoPrimeraCuota),
            enumerada(DIAS_MORA, DiasMora.class, Constructor::diasMora),
            decimal("cobranzaPorPeriodo", Constructor::cobranzaPorPeriodo),
            entera("cuotasVencidasParaSuspenderServicios", Constructor::cuotasVencidasParaSuspenderServicios),
            booleana("redondeoCuotaAlPeso", Constructor::redondeoCuotaAlPeso),
            booleana("sobranteComoCuentaPorPagar", Constructor::sobranteComoCuentaPorPagar),
            booleana("umbralesCuentanCuotaEnCurso", Constructor::umbralesCuentanCuotaEnCurso),
            decimal("seguroTodoRiesgoPorcentajeMensual", Constructor::seguroTodoRiesgoPorcentajeMensual),
            enumerada(CAUSACION_SERVICIOS, CausacionServicios.class, Constructor::causacionServicios),
            decimal("umbralCocienteCobranza", Constructor::umbralCocienteCobranza),
            enumerada(BASE_MORA_COBRANZA, BaseMoraCobranza.class, Constructor::baseMoraCobranza),
            enumerada(COMPARACION_COBRANZA, ComparacionCobranza.class, Constructor::comparacionCobranza),
            booleana("marcaPorCociente", Constructor::marcaPorCociente),
            enumerada(ALCANCE_PRORRATEO, AlcanceProrrateo.class, Constructor::alcanceProrrateoPrimeraCuota),
            decimal("cobranzaPorCuotaAtrasada", Constructor::cobranzaPorCuotaAtrasada),
            entera("baseDiasAnio", Constructor::baseDiasAnio),
            enumerada("alcanceCobranzaPorCuota", AlcanceCobranzaPorCuota.class, Constructor::alcanceCobranzaPorCuota),
            booleana("contadorVencidasPorCociente", Constructor::contadorVencidasPorCociente),
            booleana("cobranzaDesdeDiaSiguiente", Constructor::cobranzaDesdeDiaSiguiente));

    static {
        verificarTabla();
    }

    /** La tabla debe tener exactamente las claves de {@link #CLAVES}, en el mismo orden. */
    private static void verificarTabla() {
        java.util.List<String> nombres = TABLA.stream().map(Clave::nombre).toList();
        if (!nombres.equals(java.util.List.copyOf(CLAVES))) {
            throw new IllegalStateException("La tabla de claves de ReglasNegocio no coincide con sus componentes: tabla "
                    + nombres + ", componentes " + CLAVES);
        }
    }

    /** Constructor con todos los valores de estas reglas, para cambiar los que haga falta con su nombre. */
    public Constructor copia() {
        return new Constructor(this);
    }

    public ReglasNegocio conPrelacion(OrdenPrelacion valor) {
        return copia().prelacion(valor).construir();
    }

    public ReglasNegocio conFormulaMora(FormulaMora valor) {
        return copia().formulaMora(valor).construir();
    }

    public ReglasNegocio conBaseInteres(BaseInteres valor) {
        return copia().baseInteres(valor).construir();
    }

    public ReglasNegocio conTopeCobranza(BigDecimal valor) {
        return copia().topeCobranzaPorPago(valor).construir();
    }

    public ReglasNegocio conBaseServicios(BaseServicios valor) {
        return copia().baseServicios(valor).construir();
    }

    public ReglasNegocio conServiciosDespuesDelPlazo(boolean valor) {
        return copia().serviciosDespuesDelPlazo(valor).construir();
    }

    public ReglasNegocio conMoraAntesDeRecuperacion(boolean valor) {
        return copia().moraAntesDeRecuperacion(valor).construir();
    }

    public ReglasNegocio conAplicacionAbono(AplicacionAbono valor) {
        return copia().aplicacionAbono(valor).construir();
    }

    public ReglasNegocio conInteresPrepagoPorDias(boolean valor) {
        return copia().interesPrepagoPorDias(valor).construir();
    }

    /** Margen bajo la usura en puntos porcentuales de EA (1 = 100 pb); no puede ser negativo. */
    public ReglasNegocio conMargenUsura(BigDecimal valor) {
        return copia().margenUsura(valor).construir();
    }

    /** Qué se conserva cuando la usura obliga a bajar la tasa (USU-6): la cuota o la fecha final. */
    public ReglasNegocio conModalidadUsura(Instruccion.ModalidadCambioTasa valor) {
        return copia().modalidadUsura(valor).construir();
    }

    /** R4-R2 / P5-COSTO-DACION: en la dación, si el costo de la recuperación se suma al faltante que cubre el fondo. */
    public ReglasNegocio conCostoRecuperacionAlFondo(boolean valor) {
        return copia().costoRecuperacionAlFondo(valor).construir();
    }

    /** R4-COBRANZA-CONTABLE: gastos de cobranza como ingreso no operacional (PUC clase 42). */
    public ReglasNegocio conCobranzaIngresoNoOperacional(boolean valor) {
        return copia().cobranzaIngresoNoOperacional(valor).construir();
    }

    /** R4-PLAZO-LIMITE: plazo límite de recuperación en meses; {@code null} = el del producto. */
    public ReglasNegocio conPlazoLimiteMeses(Integer valor) {
        return copia().plazoLimiteMeses(valor).construir();
    }

    /** R4-T5: con el cliente en mora, la cuota nueva de un cambio de tasa va solo sobre el capital vigente. */
    public ReglasNegocio conCambioTasaSobreCapitalVigente(boolean valor) {
        return copia().cambioTasaSobreCapitalVigente(valor).construir();
    }

    /** COB-6: valor diario de la cobranza para los créditos nuevos; {@code null} = el del producto. */
    public ReglasNegocio conCobranzaDiaria(BigDecimal valor) {
        return copia().cobranzaDiaria(valor).construir();
    }

    /** PPER-9: cuotas atrasadas desde las que el crédito queda listo para recuperación; {@code null} = no se marca. */
    public ReglasNegocio conCuotasVencidasParaRecuperacion(Integer valor) {
        return copia().cuotasVencidasParaRecuperacion(valor).construir();
    }

    /** R7-COBRANZA-ACTIVA: cuotas atrasadas que deben haber pasado antes de causar cobranza; {@code null} = sin umbral. */
    public ReglasNegocio conCuotasVencidasParaCobranza(Integer valor) {
        return copia().cuotasVencidasParaCobranza(valor).construir();
    }

    /** P5-PRORRATEO: si el interés de la primera cuota se prorratea por los días reales desde el desembolso. */
    public ReglasNegocio conProrrateoPrimeraCuota(boolean valor) {
        return copia().prorrateoPrimeraCuota(valor).construir();
    }

    /** PPER-5 / D27: días de mora del capital vencido (nominales o reales del mes en mensual). */
    public ReglasNegocio conDiasMora(DiasMora valor) {
        return copia().diasMora(valor).construir();
    }

    /** R8-COBRANZA-PAGO-TARDIO: cobro fijo de cobranza por periodo; {@code null} = días × valor diario. */
    public ReglasNegocio conCobranzaPorPeriodo(BigDecimal valor) {
        return copia().cobranzaPorPeriodo(valor).construir();
    }

    /** R8-PAGO-INCOMPLETO-EN-FECHA: cuotas atrasadas previas desde las que solo se causa el seguro; {@code null} = D17. */
    public ReglasNegocio conCuotasVencidasParaSuspenderServicios(Integer valor) {
        return copia().cuotasVencidasParaSuspenderServicios(valor).construir();
    }

    /** R8-REDONDEO-PESO: si la cuota exigible se redondea a pesos enteros (el residuo va al interés corriente). */
    public ReglasNegocio conRedondeoCuotaAlPeso(boolean valor) {
        return copia().redondeoCuotaAlPeso(valor).construir();
    }

    /** R8-PAGO-MAYOR-EXIGIBLE: si el sobrante de un pago mayor que lo exigible queda como cuenta por pagar al cliente. */
    public ReglasNegocio conSobranteComoCuentaPorPagar(boolean valor) {
        return copia().sobranteComoCuentaPorPagar(valor).construir();
    }

    /** R9-COBRO-MOMENTO: si los umbrales de cobranza y de suspensión cuentan la cuota atrasada del periodo en curso. */
    public ReglasNegocio conUmbralesCuentanCuotaEnCurso(boolean valor) {
        return copia().umbralesCuentanCuotaEnCurso(valor).construir();
    }

    /** R9-SEGURO-TODO-RIESGO: % mensual del seguro riesgo total sobre el monto financiado; 0 o {@code null} = no existe. */
    public ReglasNegocio conSeguroTodoRiesgoPorcentajeMensual(BigDecimal valor) {
        return copia().seguroTodoRiesgoPorcentajeMensual(valor).construir();
    }

    /** R10-CONTADOR-VENCIDAS: cómo se causan los servicios (D17, rondas 8 y 9, o siempre). */
    public ReglasNegocio conCausacionServicios(CausacionServicios valor) {
        return copia().causacionServicios(valor).construir();
    }

    /** R10-CONTADOR-VENCIDAS: cociente saldo en mora / cuota total desde el que se cobra; {@code null} = por cuotas. */
    public ReglasNegocio conUmbralCocienteCobranza(BigDecimal valor) {
        return copia().umbralCocienteCobranza(valor).construir();
    }

    /** Qué entra en el saldo en mora del cociente de cobranza. */
    public ReglasNegocio conBaseMoraCobranza(BaseMoraCobranza valor) {
        return copia().baseMoraCobranza(valor).construir();
    }

    /** Si el cociente de cobranza debe ser mayor que el umbral o basta igualarlo. */
    public ReglasNegocio conComparacionCobranza(ComparacionCobranza valor) {
        return copia().comparacionCobranza(valor).construir();
    }

    /** R12-MARCA-POR-COCIENTE: si la marca de recuperación se mide con el cociente de la cobranza. */
    public ReglasNegocio conMarcaPorCociente(boolean valor) {
        return copia().marcaPorCociente(valor).construir();
    }

    /** R12-PRIMERA-CUOTA-DETALLE: qué se prorratea en la primera cuota (solo el interés o la cuota completa). */
    public ReglasNegocio conAlcanceProrrateoPrimeraCuota(AlcanceProrrateo valor) {
        return copia().alcanceProrrateoPrimeraCuota(valor).construir();
    }

    /** D88 (temporal): cargo de cobranza por cuota atrasada; 0 = apagado y rige la cobranza anterior. */
    public ReglasNegocio conCobranzaPorCuotaAtrasada(BigDecimal valor) {
        return copia().cobranzaPorCuotaAtrasada(valor).construir();
    }

    /** D89: base de días del año (365 o 360) con que se convierte la EA a la tasa periódica y a la diaria. */
    public ReglasNegocio conBaseDiasAnio(int valor) {
        return copia().baseDiasAnio(valor).construir();
    }

    /** D91 (R15-COBRANZA-CUOTA): cuándo causa el cargo de cobranza por cuota atrasada. */
    public ReglasNegocio conAlcanceCobranzaPorCuota(AlcanceCobranzaPorCuota valor) {
        return copia().alcanceCobranzaPorCuota(valor).construir();
    }

    /** D102 (R18-COBRANZA-DESDE-CUANDO): si el cargo de cobranza por cuota atrasada se causa desde el día siguiente. */
    public ReglasNegocio conCobranzaDesdeDiaSiguiente(boolean valor) {
        return copia().cobranzaDesdeDiaSiguiente(valor).construir();
    }

    /** D92 (R14-MARCA-SEMANAS): si las cuotas vencidas se miden con el cociente saldo en mora ÷ cuota total. */
    public ReglasNegocio conContadorVencidasPorCociente(boolean valor) {
        return copia().contadorVencidasPorCociente(valor).construir();
    }

    /** D91: si el cargo por cuota atrasada también se causa cuando la cuota se paga a tiempo y queda algo pendiente. */
    public boolean cobranzaPorCuotaConPendientes() {
        return cobranzaPorCuotaAtrasadaActiva() && alcanceCobranzaPorCuota == AlcanceCobranzaPorCuota.CON_PENDIENTES;
    }

    /**
     * D88 (temporal, ADR 0009): si rige el cargo de cobranza por cuota atrasada. Mientras rige, reemplaza la cobranza
     * anterior (cociente, cobro por periodo, días × valor diario).
     */
    public boolean cobranzaPorCuotaAtrasadaActiva() {
        return cobranzaPorCuotaAtrasada != null && cobranzaPorCuotaAtrasada.signum() > 0;
    }

    /** El % mensual del seguro riesgo total, con {@code null} como 0 (no existe). */
    public BigDecimal porcentajeTodoRiesgo() {
        return seguroTodoRiesgoPorcentajeMensual == null ? BigDecimal.ZERO : seguroTodoRiesgoPorcentajeMensual;
    }

    /**
     * Arma unas reglas por nombre de componente, sin depender del orden de los argumentos (dos booleanos cruzados
     * compilan). Es el único sitio, aparte de la cabecera del record, que lista los componentes en orden.
     */
    public static final class Constructor {

        private OrdenPrelacion prelacion;
        private FormulaMora formulaMora;
        private BaseInteres baseInteres;
        private BigDecimal topeCobranzaPorPago;
        private BaseServicios baseServicios;
        private boolean serviciosDespuesDelPlazo;
        private boolean moraAntesDeRecuperacion;
        private AplicacionAbono aplicacionAbono;
        private boolean interesPrepagoPorDias;
        private BigDecimal margenUsura;
        private Instruccion.ModalidadCambioTasa modalidadUsura;
        private boolean costoRecuperacionAlFondo;
        private boolean cobranzaIngresoNoOperacional;
        private Integer plazoLimiteMeses;
        private boolean cambioTasaSobreCapitalVigente;
        private BigDecimal cobranzaDiaria;
        private Integer cuotasVencidasParaRecuperacion;
        private Integer cuotasVencidasParaCobranza;
        private boolean prorrateoPrimeraCuota;
        private DiasMora diasMora;
        private BigDecimal cobranzaPorPeriodo;
        private Integer cuotasVencidasParaSuspenderServicios;
        private boolean redondeoCuotaAlPeso;
        private boolean sobranteComoCuentaPorPagar;
        private boolean umbralesCuentanCuotaEnCurso;
        private BigDecimal seguroTodoRiesgoPorcentajeMensual;
        private CausacionServicios causacionServicios;
        private BigDecimal umbralCocienteCobranza;
        private BaseMoraCobranza baseMoraCobranza;
        private ComparacionCobranza comparacionCobranza;
        private boolean marcaPorCociente;
        private AlcanceProrrateo alcanceProrrateoPrimeraCuota;
        private BigDecimal cobranzaPorCuotaAtrasada;
        private int baseDiasAnio;
        private AlcanceCobranzaPorCuota alcanceCobranzaPorCuota;
        private boolean contadorVencidasPorCociente;
        private boolean cobranzaDesdeDiaSiguiente;

        /** Vacío: hay que fijar todo (los booleanos quedan en {@code false}); para partir de algo, {@link #copia()}. */
        public Constructor() {
            // sin valores
        }

        private Constructor(ReglasNegocio r) {
            prelacion = r.prelacion;
            formulaMora = r.formulaMora;
            baseInteres = r.baseInteres;
            topeCobranzaPorPago = r.topeCobranzaPorPago;
            baseServicios = r.baseServicios;
            serviciosDespuesDelPlazo = r.serviciosDespuesDelPlazo;
            moraAntesDeRecuperacion = r.moraAntesDeRecuperacion;
            aplicacionAbono = r.aplicacionAbono;
            interesPrepagoPorDias = r.interesPrepagoPorDias;
            margenUsura = r.margenUsura;
            modalidadUsura = r.modalidadUsura;
            costoRecuperacionAlFondo = r.costoRecuperacionAlFondo;
            cobranzaIngresoNoOperacional = r.cobranzaIngresoNoOperacional;
            plazoLimiteMeses = r.plazoLimiteMeses;
            cambioTasaSobreCapitalVigente = r.cambioTasaSobreCapitalVigente;
            cobranzaDiaria = r.cobranzaDiaria;
            cuotasVencidasParaRecuperacion = r.cuotasVencidasParaRecuperacion;
            cuotasVencidasParaCobranza = r.cuotasVencidasParaCobranza;
            prorrateoPrimeraCuota = r.prorrateoPrimeraCuota;
            diasMora = r.diasMora;
            cobranzaPorPeriodo = r.cobranzaPorPeriodo;
            cuotasVencidasParaSuspenderServicios = r.cuotasVencidasParaSuspenderServicios;
            redondeoCuotaAlPeso = r.redondeoCuotaAlPeso;
            sobranteComoCuentaPorPagar = r.sobranteComoCuentaPorPagar;
            umbralesCuentanCuotaEnCurso = r.umbralesCuentanCuotaEnCurso;
            seguroTodoRiesgoPorcentajeMensual = r.seguroTodoRiesgoPorcentajeMensual;
            causacionServicios = r.causacionServicios;
            umbralCocienteCobranza = r.umbralCocienteCobranza;
            baseMoraCobranza = r.baseMoraCobranza;
            comparacionCobranza = r.comparacionCobranza;
            marcaPorCociente = r.marcaPorCociente;
            alcanceProrrateoPrimeraCuota = r.alcanceProrrateoPrimeraCuota;
            cobranzaPorCuotaAtrasada = r.cobranzaPorCuotaAtrasada;
            baseDiasAnio = r.baseDiasAnio;
            alcanceCobranzaPorCuota = r.alcanceCobranzaPorCuota;
            contadorVencidasPorCociente = r.contadorVencidasPorCociente;
            cobranzaDesdeDiaSiguiente = r.cobranzaDesdeDiaSiguiente;
        }

        public Constructor prelacion(OrdenPrelacion valor) {
            prelacion = valor;
            return this;
        }

        public Constructor formulaMora(FormulaMora valor) {
            formulaMora = valor;
            return this;
        }

        public Constructor baseInteres(BaseInteres valor) {
            baseInteres = valor;
            return this;
        }

        public Constructor topeCobranzaPorPago(BigDecimal valor) {
            topeCobranzaPorPago = valor;
            return this;
        }

        public Constructor baseServicios(BaseServicios valor) {
            baseServicios = valor;
            return this;
        }

        public Constructor serviciosDespuesDelPlazo(boolean valor) {
            serviciosDespuesDelPlazo = valor;
            return this;
        }

        public Constructor moraAntesDeRecuperacion(boolean valor) {
            moraAntesDeRecuperacion = valor;
            return this;
        }

        public Constructor aplicacionAbono(AplicacionAbono valor) {
            aplicacionAbono = valor;
            return this;
        }

        public Constructor interesPrepagoPorDias(boolean valor) {
            interesPrepagoPorDias = valor;
            return this;
        }

        public Constructor margenUsura(BigDecimal valor) {
            margenUsura = valor;
            return this;
        }

        public Constructor modalidadUsura(Instruccion.ModalidadCambioTasa valor) {
            modalidadUsura = valor;
            return this;
        }

        public Constructor costoRecuperacionAlFondo(boolean valor) {
            costoRecuperacionAlFondo = valor;
            return this;
        }

        public Constructor cobranzaIngresoNoOperacional(boolean valor) {
            cobranzaIngresoNoOperacional = valor;
            return this;
        }

        public Constructor plazoLimiteMeses(Integer valor) {
            plazoLimiteMeses = valor;
            return this;
        }

        public Constructor cambioTasaSobreCapitalVigente(boolean valor) {
            cambioTasaSobreCapitalVigente = valor;
            return this;
        }

        public Constructor cobranzaDiaria(BigDecimal valor) {
            cobranzaDiaria = valor;
            return this;
        }

        public Constructor cuotasVencidasParaRecuperacion(Integer valor) {
            cuotasVencidasParaRecuperacion = valor;
            return this;
        }

        public Constructor cuotasVencidasParaCobranza(Integer valor) {
            cuotasVencidasParaCobranza = valor;
            return this;
        }

        public Constructor prorrateoPrimeraCuota(boolean valor) {
            prorrateoPrimeraCuota = valor;
            return this;
        }

        public Constructor diasMora(DiasMora valor) {
            diasMora = valor;
            return this;
        }

        public Constructor cobranzaPorPeriodo(BigDecimal valor) {
            cobranzaPorPeriodo = valor;
            return this;
        }

        public Constructor cuotasVencidasParaSuspenderServicios(Integer valor) {
            cuotasVencidasParaSuspenderServicios = valor;
            return this;
        }

        public Constructor redondeoCuotaAlPeso(boolean valor) {
            redondeoCuotaAlPeso = valor;
            return this;
        }

        public Constructor sobranteComoCuentaPorPagar(boolean valor) {
            sobranteComoCuentaPorPagar = valor;
            return this;
        }

        public Constructor umbralesCuentanCuotaEnCurso(boolean valor) {
            umbralesCuentanCuotaEnCurso = valor;
            return this;
        }

        public Constructor seguroTodoRiesgoPorcentajeMensual(BigDecimal valor) {
            seguroTodoRiesgoPorcentajeMensual = valor;
            return this;
        }

        public Constructor causacionServicios(CausacionServicios valor) {
            causacionServicios = valor;
            return this;
        }

        public Constructor umbralCocienteCobranza(BigDecimal valor) {
            umbralCocienteCobranza = valor;
            return this;
        }

        public Constructor baseMoraCobranza(BaseMoraCobranza valor) {
            baseMoraCobranza = valor;
            return this;
        }

        public Constructor comparacionCobranza(ComparacionCobranza valor) {
            comparacionCobranza = valor;
            return this;
        }

        public Constructor marcaPorCociente(boolean valor) {
            marcaPorCociente = valor;
            return this;
        }

        public Constructor alcanceProrrateoPrimeraCuota(AlcanceProrrateo valor) {
            alcanceProrrateoPrimeraCuota = valor;
            return this;
        }

        public Constructor cobranzaPorCuotaAtrasada(BigDecimal valor) {
            cobranzaPorCuotaAtrasada = valor;
            return this;
        }

        public Constructor baseDiasAnio(int valor) {
            baseDiasAnio = valor;
            return this;
        }

        public Constructor alcanceCobranzaPorCuota(AlcanceCobranzaPorCuota valor) {
            alcanceCobranzaPorCuota = valor;
            return this;
        }

        public Constructor contadorVencidasPorCociente(boolean valor) {
            contadorVencidasPorCociente = valor;
            return this;
        }

        public Constructor cobranzaDesdeDiaSiguiente(boolean valor) {
            cobranzaDesdeDiaSiguiente = valor;
            return this;
        }

        public ReglasNegocio construir() {
            return new ReglasNegocio(
                    prelacion, formulaMora, baseInteres, topeCobranzaPorPago, baseServicios,
                    serviciosDespuesDelPlazo, moraAntesDeRecuperacion, aplicacionAbono,
                    interesPrepagoPorDias, margenUsura, modalidadUsura, costoRecuperacionAlFondo,
                    cobranzaIngresoNoOperacional, plazoLimiteMeses, cambioTasaSobreCapitalVigente,
                    cobranzaDiaria, cuotasVencidasParaRecuperacion, cuotasVencidasParaCobranza, prorrateoPrimeraCuota, diasMora,
                    cobranzaPorPeriodo, cuotasVencidasParaSuspenderServicios, redondeoCuotaAlPeso, sobranteComoCuentaPorPagar,
                    umbralesCuentanCuotaEnCurso, seguroTodoRiesgoPorcentajeMensual, causacionServicios,
                    umbralCocienteCobranza, baseMoraCobranza, comparacionCobranza, marcaPorCociente,
                    alcanceProrrateoPrimeraCuota, cobranzaPorCuotaAtrasada, baseDiasAnio,
                    alcanceCobranzaPorCuota, contadorVencidasPorCociente, cobranzaDesdeDiaSiguiente);
        }
    }

    /**
     * Si, con estas cuotas atrasadas, el periodo en curso ya debe causar cobranza. El motor pasa las de periodos
     * anteriores y, con {@link #umbralesCuentanCuotaEnCurso} (R9-COBRO-MOMENTO), suma la del periodo en curso si queda
     * atrasado.
     */
    public boolean llegaAlUmbralDeCobranza(int cuotasVencidasPrevias) {
        return cuotasVencidasParaCobranza == null || cuotasVencidasPrevias >= cuotasVencidasParaCobranza;
    }

    /**
     * R8-PAGO-INCOMPLETO-EN-FECHA: si, con estas cuotas atrasadas, el periodo solo causa los seguros (fondo y asistencia
     * suspendidos). Con 2 y sin {@link #umbralesCuentanCuotaEnCurso}, desde la tercera cuota vencida, como la cobranza;
     * con esa clave (R9-COBRO-MOMENTO) el motor suma la cuota en curso si queda atrasada y la suspensión empieza en la
     * segunda. Siempre {@code false} sin la clave o si {@link #causacionServicios} no es
     * {@link CausacionServicios#SUSPENDER_POR_UMBRAL} (D70).
     */
    public boolean suspendeServicios(int cuotasVencidasPrevias) {
        return causacionServicios == CausacionServicios.SUSPENDER_POR_UMBRAL && cuotasVencidasParaSuspenderServicios != null
                && cuotasVencidasPrevias >= cuotasVencidasParaSuspenderServicios;
    }

    /** R10-CONTADOR-VENCIDAS: si la cobranza se decide por el cociente saldo en mora / cuota total (D71). */
    public boolean cobranzaPorCociente() {
        return umbralCocienteCobranza != null;
    }

    /**
     * R10-CONTADOR-VENCIDAS (Diego 2026-10-31, D71): si el cociente {@code saldoEnMora / valorCuota} supera el umbral
     * ({@link #umbralCocienteCobranza}) con la comparación de {@link #comparacionCobranza}. Compara sin dividir (saldo
     * frente a umbral × cuota) y con la tolerancia de medio centavo de los saldos ({@code Calc.EPSILON_SALDO}): un cliente
     * que debe exactamente 2 cuotas no queda "por encima" por un residuo DECIMAL128. Sin umbral de cociente, o con cuota
     * 0, devuelve {@code false} (la cobranza sigue por cuotas vencidas, {@link #llegaAlUmbralDeCobranza(int)}).
     */
    public boolean llegaAlUmbralDeCobranza(BigDecimal saldoEnMora, BigDecimal valorCuota) {
        if (umbralCocienteCobranza == null || valorCuota.signum() <= 0) {
            return false;
        }
        BigDecimal exceso = co.financiera.cartera.nucleo.Calc.restar(saldoEnMora,
                co.financiera.cartera.nucleo.Calc.multiplicar(valorCuota, umbralCocienteCobranza));
        BigDecimal epsilon = co.financiera.cartera.nucleo.Calc.EPSILON_SALDO;
        return comparacionCobranza == ComparacionCobranza.MAYOR
                ? exceso.compareTo(epsilon) > 0
                : exceso.compareTo(epsilon.negate()) >= 0;
    }

    /** R12-MARCA-POR-COCIENTE (D77): si la marca de recuperación se decide con el cociente (y hay umbral de cociente). */
    public boolean marcaRecuperacionPorCociente() {
        return marcaPorCociente && umbralCocienteCobranza != null;
    }

    /** R12-PRIMERA-CUOTA-DETALLE (D79): si la primera cuota prorrateada prorratea también capital y servicios. */
    public boolean prorrateaCuotaCompleta() {
        return prorrateoPrimeraCuota && (alcanceProrrateoPrimeraCuota == AlcanceProrrateo.CUOTA_COMPLETA
                || alcanceProrrateoPrimeraCuota == AlcanceProrrateo.CUOTA_COMPLETA_SIN_INTERES);
    }

    /** R16-PRIMERA-CUOTA-EXCEL (D90): primera cuota fija proporcional a los días y cuota recalculada desde la segunda. */
    public boolean cuotaProporcionalRecalculada() {
        return prorrateoPrimeraCuota && alcanceProrrateoPrimeraCuota == AlcanceProrrateo.CUOTA_PROPORCIONAL_RECALCULADA;
    }

    /** D84 y D90: si el primer vencimiento debe caer dentro del primer periodo (no se permite una entrega más larga). */
    public boolean primerVencimientoDentroDelPeriodo() {
        return capitalNoCobradoSinInteres() || cuotaProporcionalRecalculada();
    }

    /** R13-PRIMERA-CUOTA-INTERES (D84): si el capital que la primera cuota no cobra queda sin causar interés. */
    public boolean capitalNoCobradoSinInteres() {
        return prorrateoPrimeraCuota && alcanceProrrateoPrimeraCuota == AlcanceProrrateo.CUOTA_COMPLETA_SIN_INTERES;
    }

    /** PPER-9: si con {@code cuotasVencidas} el crédito llega al umbral de recuperación. */
    public boolean llegaAlUmbralDeRecuperacion(int cuotasVencidas) {
        return cuotasVencidasParaRecuperacion != null && cuotasVencidas >= cuotasVencidasParaRecuperacion;
    }
}
