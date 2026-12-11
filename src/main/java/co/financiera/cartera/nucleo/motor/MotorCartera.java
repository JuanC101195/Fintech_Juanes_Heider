package co.financiera.cartera.nucleo.motor;

import static co.financiera.cartera.nucleo.Calc.CERO;
import static co.financiera.cartera.nucleo.Calc.esCero;
import static co.financiera.cartera.nucleo.Calc.max;
import static co.financiera.cartera.nucleo.Calc.restar;
import static co.financiera.cartera.nucleo.Calc.sumar;

import co.financiera.cartera.nucleo.Amortizacion;
import co.financiera.cartera.nucleo.Calc;
import co.financiera.cartera.nucleo.Calendario;
import co.financiera.cartera.nucleo.ParametrosProducto;
import co.financiera.cartera.nucleo.Servicios;
import co.financiera.cartera.nucleo.Tasas;
import co.financiera.cartera.nucleo.Usura;
import co.financiera.cartera.nucleo.motor.Instruccion.AbonoExtra;
import co.financiera.cartera.nucleo.motor.Instruccion.CambioTasa;
import co.financiera.cartera.nucleo.motor.Instruccion.CierrePorRecuperacion;
import co.financiera.cartera.nucleo.motor.Instruccion.ModalidadCambioTasa;
import co.financiera.cartera.nucleo.motor.Instruccion.PagoContractual;
import co.financiera.cartera.nucleo.motor.Instruccion.PagoParcial;
import co.financiera.cartera.nucleo.motor.Instruccion.PagoValor;
import co.financiera.cartera.nucleo.motor.Instruccion.PrepagoTotal;
import co.financiera.cartera.nucleo.motor.Instruccion.SinPago;
import co.financiera.cartera.nucleo.motor.Instruccion.UsuraVigente;
import co.financiera.cartera.nucleo.motor.Recuperacion.Cierre;
import co.financiera.cartera.nucleo.motor.RepartoPrelacion.Reparto;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.Consumer;
import java.util.function.IntFunction;

/**
 * Motor de reglas de cartera: recorre el crédito periodo a periodo y aplica las reglas de los 12
 * casos del Excel con un solo ciclo.
 *
 * <p>En cada periodo: (1) eventos de tasa, (2) causación de interés corriente, mora, cobranza,
 * capital contractual y servicios, (3) pago aplicado por prelación (Inputs ⑥): cobranza → mora →
 * interés corriente → fondo de garantías → asistencia → seguro → capital, (4) abonos
 * extraordinarios o prepago, (5) cierre por recuperación de la moto con la misma prelación, (6)
 * estado y giro a terceros de lo recaudado.
 */
public final class MotorCartera {

    /**
     * Cronograma completo del escenario, desde el desembolso. Acumula todas las filas en memoria: para lotes grandes,
     * {@link #ejecutar(Escenario, Consumer)}.
     */
    public List<Movimiento> ejecutar(Escenario escenario) {
        List<Movimiento> filas = new ArrayList<>();
        ejecutar(escenario, filas::add);
        return List.copyOf(filas);
    }

    /**
     * Streaming (escala): entrega cada {@link Movimiento} al consumidor apenas se calcula, sin acumular la lista, y
     * devuelve la instantánea final del crédito. Mismas filas, en el mismo orden, que {@link #ejecutar(Escenario)}.
     * Si un periodo lanza una excepción (p. ej. {@link AbonoMayorQueElSaldoException}), el consumidor ya recibió las
     * filas anteriores.
     */
    public Instantanea ejecutar(Escenario escenario, Consumer<Movimiento> consumidor) {
        return ejecutarHasta(escenario, Integer.MAX_VALUE, consumidor);
    }

    /**
     * Corre el escenario desde el desembolso hasta el periodo {@code ultimoPeriodo} inclusive (0 = solo el
     * desembolso), o hasta que termine, y devuelve la instantánea al cierre de ese periodo para reanudar después con
     * {@link #ejecutarDesde}.
     */
    public Instantanea ejecutarHasta(Escenario escenario, int ultimoPeriodo, Consumer<Movimiento> consumidor) {
        Corrida corrida = Corrida.nueva(escenario);
        corrida.correr(ultimoPeriodo, consumidor);
        return corrida.instantanea();
    }

    /**
     * Reanuda un crédito desde su instantánea y devuelve los movimientos de los periodos siguientes (sin el
     * desembolso): los mismos que habría producido la corrida completa con esas instrucciones. Las reglas van aparte
     * (la instantánea solo guarda la referencia {@link Instantanea#versionReglas()}); deben ser las mismas con que se
     * corrió hasta la instantánea para que el resultado sea el de la corrida completa.
     *
     * @param instrucciones instrucciones de cada periodo siguiente (p. ej. {@code escenario::instruccionesDe}); los
     *                      periodos sin instrucción, o con {@code null}, son pagos contractuales a tiempo
     */
    public List<Movimiento> ejecutarDesde(Instantanea desde, ReglasNegocio reglas,
            IntFunction<List<Instruccion>> instrucciones) {
        List<Movimiento> filas = new ArrayList<>();
        ejecutarDesde(desde, reglas, instrucciones, Integer.MAX_VALUE, filas::add);
        return List.copyOf(filas);
    }

    /**
     * Como {@link #ejecutarDesde(Instantanea, ReglasNegocio, IntFunction)}, en streaming y hasta {@code ultimoPeriodo}
     * inclusive; devuelve la instantánea al cierre del último periodo procesado (con la misma referencia de reglas).
     * Un crédito terminado no produce filas.
     */
    public Instantanea ejecutarDesde(Instantanea desde, ReglasNegocio reglas, IntFunction<List<Instruccion>> instrucciones,
            int ultimoPeriodo, Consumer<Movimiento> consumidor) {
        Corrida corrida = Corrida.desde(desde, reglas, instrucciones);
        corrida.correr(ultimoPeriodo, consumidor);
        return corrida.instantanea().conVersionReglas(desde.versionReglas());
    }

    /** Estado mutable de una simulación. */
    private static final class Corrida {
        private final Escenario escenario;
        private final ParametrosProducto p;
        /** Instrucciones por periodo: las del escenario o, al reanudar, las que llegan con la instantánea. */
        private final IntFunction<List<Instruccion>> instrucciones;
        /** Saldos del crédito, compartidos con las piezas extraídas del motor (contexto explícito). */
        private final EstadoCorrida s;

        /** Último periodo procesado (0 = desembolso) y si el crédito ya terminó. */
        private int periodoActual;
        private boolean terminado;
        /** Solo una corrida nueva emite la fila del desembolso; al reanudar ya se emitió. */
        private boolean faltaDesembolso;
        private int cuotasVencidas;
        private Servicios recaudadoDelMes = Servicios.NINGUNO;
        /** Usura publicada la semana anterior: rige desde esta cuota (T1, Diego 2026-10-20). */
        private BigDecimal usuraPorAplicar;
        /** Paso 5 (dación / retoma) y la marca de listo para recuperación (R6-RECUP-AUTO). */
        private final Recuperacion recuperacion;
        /** Paso 4: abono extraordinario y prepago total. */
        private final Abonos abonos;
        /** Paso 3: pago recibido, reparto por prelación y saldos al cierre de la cuota. */
        private final RepartoPrelacion prelacion;
        /** Paso 2: causación de interés, capital contractual, servicios, mora y cobranza. */
        private final Causador causador;

        private Corrida(Escenario escenario, IntFunction<List<Instruccion>> instrucciones, EstadoCorrida s,
                boolean marcadoParaRecuperacion) {
            this.escenario = escenario;
            this.p = escenario.parametros();
            this.instrucciones = instrucciones;
            this.s = s;
            this.recuperacion = new Recuperacion(s, marcadoParaRecuperacion);
            this.abonos = new Abonos(s);
            this.prelacion = new RepartoPrelacion(s);
            this.causador = new Causador(s);
        }

        static Corrida nueva(Escenario escenario) {
            EstadoCorrida s = new EstadoCorrida(escenario, Calendario.numeroCuotas(escenario.parametros()));
            Corrida c = new Corrida(escenario, escenario::instruccionesDe, s, false);
            c.faltaDesembolso = true;
            return c;
        }

        static Corrida desde(Instantanea i, ReglasNegocio reglas, IntFunction<List<Instruccion>> instrucciones) {
            Objects.requireNonNull(instrucciones, "instrucciones");
            Escenario escenario = i.escenario(reglas);
            Corrida c = new Corrida(escenario, instrucciones, new EstadoCorrida(escenario, i), i.marcadoParaRecuperacion());
            c.periodoActual = i.periodo();
            c.terminado = i.terminado();
            c.cuotasVencidas = i.cuotasVencidas();
            c.recaudadoDelMes = i.recaudadoDelMes();
            c.usuraPorAplicar = i.usuraPorAplicar();
            return c;
        }

        /**
         * Procesa los periodos siguientes hasta {@code ultimoPeriodo} inclusive, el plazo límite o hasta que el crédito
         * termine (cancelado o cerrado por evento), y entrega cada fila al consumidor.
         */
        void correr(int ultimoPeriodo, Consumer<Movimiento> consumidor) {
            if (faltaDesembolso) {
                faltaDesembolso = false;
                consumidor.accept(desembolso());
            }
            int hasta = Math.min(ultimoPeriodo, p.plazoLimitePeriodos());
            while (!terminado && periodoActual < hasta) {
                int periodo = periodoActual + 1;
                List<Instruccion> delPeriodo = instrucciones.apply(periodo);
                Movimiento fila = procesarPeriodo(periodo, delPeriodo == null ? List.of() : delPeriodo);
                periodoActual = periodo;
                terminado = fila.estado() == EstadoCredito.CANCELADO || fila.estado() == EstadoCredito.CERRADO_POR_EVENTO
                        || periodo >= p.plazoLimitePeriodos();
                consumidor.accept(fila);
            }
        }

        /** El estado al cierre del último periodo procesado, como valor inmutable. */
        Instantanea instantanea() {
            return new Instantanea(periodoActual, terminado, null, escenario.operacion(), p, escenario.cobranzaActiva(),
                    escenario.calendario().orElse(null), s.tasas, s.cuota, s.saldo, s.saldoPlan, s.capitalVencido,
                    s.cxcInteres, s.cxcMora, s.cxcCobranza, s.cxcServicios, s.cuotasVigentes, cuotasVencidas,
                    recaudadoDelMes, usuraPorAplicar, recuperacion.marcadoParaRecuperacion(), s.capitalSinInteres,
                    s.cobranzaDiferida);
        }

        private Movimiento desembolso() {
            return new Movimiento(0, 0, "Desembolso", s.saldo, CERO, CERO, CERO, CERO, CERO, CERO, Servicios.NINGUNO, CERO, CERO,
                    CERO, CERO, CERO, CERO, CERO, CERO, CERO, CERO, CERO, CERO, CERO, s.saldo, s.saldo, 0, CERO, CERO, CERO, CERO,
                    Servicios.NINGUNO, EstadoCredito.DESEMBOLSADO, Servicios.NINGUNO, Servicios.NINGUNO, DeudaExtinguida.NINGUNA,
                    CERO, DeudaExtinguida.NINGUNA, CERO, CERO, CERO, false, CERO);
        }

        // ADR 0002 paso 4: antes "semana"; el ciclo es por periodo de la periodicidad pactada.
        private Movimiento procesarPeriodo(int periodo, List<Instruccion> instrucciones) {
            Ordenes ordenes = leer(periodo, instrucciones);
            Instruccion pago = ordenes.pago;
            BigDecimal tasa = s.tasas.periodica();
            BigDecimal saldoInicial = s.saldo;
            BigDecimal vencidoInicial = s.capitalVencido;
            // P7 / P-16: con moraAntesDeRecuperacion (el Excel) toda semana sin pago causa mora y seguro.
            boolean sinPagoSinMora = pago instanceof SinPago(boolean causaMora) && !causaMora
                    && !escenario.reglas().moraAntesDeRecuperacion();
            int dias = diasAtraso(pago);

            // 2. Causación del periodo. R9-COBRO-MOMENTO (lectura A): con umbralesCuentanCuotaEnCurso los umbrales de
            // cobranza y de suspensión cuentan también la cuota de este periodo si queda atrasada; como la causación va
            // antes del pago, se decide con la instrucción del periodo (atrasaElPeriodo), no con el pago ya repartido.
            // R10-CONTADOR-VENCIDAS (ADR 0006): con el cociente de cobranza (umbralCocienteCobranza) la cobranza ya no
            // depende de la instrucción del periodo y los umbrales por cuotas no se usan.
            boolean atrasado = escenario.reglas().umbralesCuentanCuotaEnCurso() && !escenario.reglas().cobranzaPorCociente()
                    && atrasaElPeriodo(pago);
            int cuotasParaUmbrales = atrasado ? cuotasVencidas + 1 : cuotasVencidas;
            Causacion causado = causador.causar(
                    new Causador.PeriodoACausar(periodo, saldoInicial, sinPagoSinMora, dias, Causador.alDia(pago, dias)),
                    cuotasParaUmbrales, diasParaCobranza(pago, dias, atrasado), ordenes.cierre != null);

            if (causado.capitalNoCobrado().signum() > 0) {
                s.capitalSinInteres = causado.capitalNoCobrado();   // R13-PRIMERA-CUOTA-INTERES (D84)
            }
            // La fila reporta la cuota que se cobró este periodo: un abono a menor cuota (caso 7) cambia
            // la cuota solo desde el periodo siguiente (Caso7 F46 = MIN(B24, D + E); F47 = PMT(...)). Con el
            // prorrateo de la primera cuota (P5-PRORRATEO) es su capital más el interés de los días reales; con la cuota
            // completa prorrateada (D79) también la última cuota, que recoge el capital que la primera no cobró.
            BigDecimal cuotaDelPeriodo = causado.cuotaPorComponentes()
                    ? sumar(causado.capitalContractual(), causado.interes()) : s.cuota;
            // R8-REDONDEO-PESO: la cuota exigible queda en pesos enteros; el residuo va al interés corriente del periodo.
            BigDecimal residuo = causador.residuoAlPeso(cuotaDelPeriodo, causado);
            if (residuo.signum() != 0) {
                causado = causado.conInteres(sumar(causado.interes(), residuo));
                cuotaDelPeriodo = sumar(cuotaDelPeriodo, residuo);
            }

            // 3. Pago y prelación.
            BigDecimal cuotaTotal = sumar(cuotaDelPeriodo, causado.servicios().total());
            // D88 (temporal, ADR 0009): el cargo por cuota atrasada depende de si el pago del periodo cubre su cuota a
            // tiempo (con la cuota total ya calculada); si se causa, va primero en la prelación.
            // R15-COBRANZA-CUOTA (D91): con CON_PENDIENTES también se causa si lo recibido no cubre todo lo exigible a la
            // fecha (lo pendiente de antes + la cuota), aunque la cuota se pague a tiempo.
            boolean cubreLoExigible = !escenario.reglas().cobranzaPorCuotaConPendientes()
                    || prelacion.recibido(pago, cuotaTotal, cuotaDelPeriodo, saldoInicial, causado)
                            .compareTo(restar(prelacion.exigibleALaFecha(causado), Calc.EPSILON_SALDO)) >= 0;
            BigDecimal cobranzaDelVencimiento = causado.cobranza();
            causado = causador.conCobranzaPorCuotaAtrasada(causado,
                    new Causador.PeriodoACausar(periodo, saldoInicial, sinPagoSinMora, dias, false), pago, cuotaTotal,
                    cubreLoExigible);
            if (escenario.reglas().cobranzaDesdeDiaSiguiente()) {
                // R18-COBRANZA-DESDE-CUANDO (D102): el cargo de la cuota que vence atrasada en este periodo se causa en la fila
                // siguiente, junto con la mora; en esta fila se causa el de la cuota atrasada del periodo anterior.
                BigDecimal nuevo = restar(causado.cobranza(), cobranzaDelVencimiento);
                causado = causado.conCobranza(sumar(cobranzaDelVencimiento, s.cobranzaDiferida));
                s.cobranzaDiferida = esCero(saldoInicial) ? CERO : nuevo;
            }
            BigDecimal recibido = prelacion.recibido(pago, cuotaTotal, cuotaDelPeriodo, saldoInicial, causado);
            Reparto reparto = prelacion.repartir(recibido, saldoInicial, causado);
            prelacion.actualizarSaldos(saldoInicial, causado, reparto, sinPagoSinMora);
            // R16-PRIMERA-CUOTA-EXCEL (D90): tras la primera cuota proporcional la cuota fija se recalcula sobre el saldo del
            // plan que queda, en las cuotas restantes (el plazo no cambia y no hay capital diferido).
            if (periodo == 1 && causado.cuotaPorComponentes() && escenario.reglas().cuotaProporcionalRecalculada()
                    && s.cuotasVigentes > 1) {
                s.cuota = Amortizacion.cuotaFija(s.tasas.periodica(), s.cuotasVigentes - 1, s.saldoPlan);
            }
            boolean pagoCompleto = recibido.compareTo(restar(cuotaTotal, Calc.EPSILON_SALDO)) >= 0;

            // 4. Abono extraordinario o prepago, después de la cuota del periodo. Con PRIMERO_PENDIENTES (A4)
            // pagan antes lo pendiente de semanas anteriores; nunca adelantan intereses ni servicios futuros.
            s.pendientesPagadosExtra = DeudaExtinguida.NINGUNA;
            s.interesPrepago = CERO;
            s.serviciosCorrientesExtra = Servicios.NINGUNO;
            BigDecimal abonoAplicado = ordenes.abono == null ? CERO : abonos.aplicarAbono(periodo, ordenes.abono, tasa, causado);
            BigDecimal prepagoCapital = ordenes.prepago == null ? CERO : abonos.prepagar(periodo, ordenes.prepago);

            // 5. Cierre por recuperación de la moto: su valor extingue lo pendiente por prelación. La fila
            // del cierre reporta el capital vencido que se extinguió (Caso3 Z del evento).
            BigDecimal vencidoReportado = s.capitalVencido;
            Cierre cierre = ordenes.cierre == null ? Cierre.NINGUNO : recuperacion.cerrar(ordenes.cierre);

            // 6. Estado, cuotas vencidas y giro a terceros de lo recaudado.
            BigDecimal pendiente = sumar(s.capitalVencido, s.cxcCobranza, s.cxcMora, s.cxcInteres, s.cxcServicios.total());
            EstadoCredito estado = estado(ordenes.cierre != null, pendiente);
            contarCuotasVencidas(pagoCompleto, pago, pendiente);
            // A4: un abono o prepago que pagó todo lo pendiente deja al cliente al día.
            if (s.pendientesPagadosExtra.total().signum() > 0 && esCero(pendiente)) {
                cuotasVencidas = 0;
            }
            // R14-MARCA-SEMANAS (D92): una sola medida; las cuotas vencidas son la parte entera de saldo en mora ÷ cuota total
            // al cierre, la misma que decide la marca y la cobranza.
            if (escenario.reglas().contadorVencidasPorCociente()) {
                cuotasVencidas = causador.cuotasVencidasPorCociente();
            }
            Servicios recaudado = reparto.servicios().mas(cierre.servicios());
            Servicios giro = girar(periodo, recaudado.mas(s.pendientesPagadosExtra.servicios()), estado);

            String evento = DescriptorEventos.evento(ordenes, periodo, s.cuotasVigentes, pagoCompleto, dias, recibido);
            // R4-CASO13: los servicios del periodo que pagó el excedente del abono también quedan causados.
            Servicios serviciosDelPeriodo = causado.servicios().mas(s.serviciosCorrientesExtra);
            // PPER-9 / R6-RECUP-AUTO: el motor solo marca el crédito; la marca persiste hasta que termina.
            // R12-MARCA-POR-COCIENTE (D77): con marcaPorCociente la marca se mide con el cociente de la cobranza al cierre
            // (los saldos con que arranca el periodo siguiente, el mismo instante en que se decide su cobranza).
            boolean llegaAlUmbral = escenario.reglas().marcaRecuperacionPorCociente()
                    ? escenario.reglas().llegaAlUmbralDeCobranza(causador.saldoEnMora(), causador.valorCuotaParaCobranza())
                    : escenario.reglas().llegaAlUmbralDeRecuperacion(cuotasVencidas);
            boolean listoParaRecuperacion = recuperacion.listoParaRecuperacion(estado, llegaAlUmbral,
                    !escenario.reglas().marcaRecuperacionPorCociente());
            return new Movimiento(periodo, Calendario.mes(periodo, p), evento, saldoInicial, tasa, cuotaDelPeriodo,
                    causado.interes(), causado.mora(), causado.capitalContractual(), causado.cobranza(), serviciosDelPeriodo,
                    recibido, reparto.cobranza(), reparto.mora(), reparto.interes(), reparto.servicios().total(),
                    reparto.capital(), abonoAplicado, prepagoCapital, s.cxcCobranza, s.cxcMora, s.cxcInteres, s.cxcServicios.total(),
                    vencidoReportado, max(CERO, restar(s.saldo, s.capitalVencido)), s.saldo, cuotasVencidas, cierre.deuda(),
                    cierre.inventario(), cierre.cxcFondoGarantias(), cierre.cxpDeudor(), giro, estado, recaudado,
                    s.cxcServicios, cierre.extinguido(), vencidoInicial, s.pendientesPagadosExtra, s.interesPrepago,
                    cierre.costo(), cierre.costoAsumido(), listoParaRecuperacion, s.sobranteCliente);
        }

        /** 1. Lee las instrucciones del periodo; el cambio de tasa se aplica al leerlo (casos 2 y 10). */
        private Ordenes leer(int periodo, List<Instruccion> instrucciones) {
            Ordenes ordenes = new Ordenes();
            // T1/T2/T4 (Diego 2026-10-20): la usura publicada la semana anterior rige desde esta cuota.
            if (usuraPorAplicar != null) {
                ordenes.cambioTasa = ajustarPorUsura(periodo, usuraPorAplicar);
                usuraPorAplicar = null;
            }
            boolean pagoExplicito = false;
            boolean usuraLeida = false;
            for (Instruccion i : instrucciones) {
                switch (i) {
                    case CambioTasa(BigDecimal nuevaTasaEA, ModalidadCambioTasa modalidad) -> {
                        cambiarTasa(periodo, nuevaTasaEA, modalidad);
                        ordenes.cambioTasa = true;
                    }
                    case UsuraVigente(BigDecimal usuraEA) -> {
                        unaSola(periodo, usuraLeida, "publicación de usura");
                        usuraLeida = true;
                        usuraPorAplicar = usuraEA;
                    }
                    case AbonoExtra a -> {
                        unaSola(periodo, ordenes.abono != null, "abono extraordinario");
                        ordenes.abono = a;
                    }
                    case PrepagoTotal t -> {
                        unaSola(periodo, ordenes.prepago != null, "orden de prepago total");
                        ordenes.prepago = t;
                    }
                    case CierrePorRecuperacion c -> {
                        unaSola(periodo, ordenes.cierre != null, "orden de cierre por recuperación");
                        ordenes.cierre = c;
                    }
                    default -> {
                        unaSola(periodo, pagoExplicito, "instrucción de pago");
                        ordenes.pago = i;
                        pagoExplicito = true;
                    }
                }
            }
            // REC-8 (Diego, ronda 3, 2026-10-20): la semana de la dación o la retoma cuenta como vencida. Si el
            // escenario no dice cómo paga esa semana, no se supone un pago a tiempo: se trata como sin pago, y
            // moraAntesDeRecuperacion decide si causa mora y servicios (los casos 3, 4 y 11 ya lo hacían explícito).
            if (ordenes.cierre != null && !pagoExplicito) {
                ordenes.pago = new SinPago(false);
            }
            return ordenes;
        }

        /**
         * Auditoría 2026-10-23 (H5): antes la segunda instrucción del mismo tipo en un periodo reemplazaba a la
         * primera y el dinero de la primera se perdía sin aviso. Decisión conservadora: no se suman ni se elige
         * una; se rechaza el escenario y quien lo arma decide.
         */
        private static void unaSola(int periodo, boolean yaHabia, String que) {
            if (yaHabia) {
                throw new IllegalArgumentException("El periodo " + periodo + " tiene más de una " + que
                        + "; el motor acepta una sola por periodo (no las suma). Unifíquelas en una instrucción.");
            }
        }

        /**
         * Ajuste por usura como evento de tasa: la EA vigente baja a usura − margen solo si la supera
         * ({@link Usura#tasaAjustada(BigDecimal, BigDecimal, BigDecimal)}). Lo que se conserva lo decide
         * {@code ReglasNegocio.modalidadUsura}: con MISMA_CUOTA (Diego, USU-6, ronda 3) la cuota se mantiene y
         * baja el plazo como en el caso 10; con MISMA_FECHA_FINAL (EXCEL) la cuota se recalcula como en el
         * caso 2. Devuelve si la tasa cambió.
         */
        private boolean ajustarPorUsura(int periodo, BigDecimal usuraEA) {
            BigDecimal actual = s.tasas.efectivaAnual();
            BigDecimal nueva = Usura.tasaAjustada(actual, usuraEA, escenario.reglas().margenUsura());
            if (nueva.compareTo(actual) == 0) {
                return false;
            }
            cambiarTasa(periodo, nueva, escenario.reglas().modalidadUsura());
            return true;
        }

        /**
         * Caso 2: conserva la fecha final y recalcula la cuota. Caso 10: conserva la cuota y recalcula
         * el número de cuotas hasta saldo cero, NPER = −ln(1 − r·S/C) / ln(1 + r); la última se ajusta.
         */
        private void cambiarTasa(int periodo, BigDecimal nuevaTasaEA, ModalidadCambioTasa modalidad) {
            // D89: la tasa nueva se convierte con la misma base de días del año del crédito (365 en el Excel, 360 en NEGOCIO).
            s.tasas = Tasas.desdeEA(nuevaTasaEA, p.periodicidad(), escenario.reglas().baseDiasAnio());
            s.saldoPlan = restar(s.saldo, s.capitalVencido);
            if (periodo > s.cuotasVigentes) {
                // Auditoría 2026-10-23 (H6): después de la última cuota pactada no quedan cuotas por recalcular
                // (PMT con 0 o menos periodos lanzaba excepción y tumbaba, p. ej., un lote de usura con créditos en
                // mora fuera de plazo). Decisión conservadora, pendiente de Diego: la tasa nueva queda registrada
                // (rige el interés y la mora desde este periodo), pero ni la cuota ni el plazo cambian: lo que
                // queda es capital vencido y se sigue cobrando por prelación.
                return;
            }
            if (modalidad == ModalidadCambioTasa.MISMA_FECHA_FINAL) {
                // R4-T5 (Diego 2026-10-22): con el cliente en mora la cuota nueva va solo sobre el capital vigente;
                // el vencido se sigue cobrando aparte (prelación) y los intereses pendientes nunca entran a la base
                // (no hay anatocismo). Sin vencido las dos bases son iguales, como en el Excel.
                BigDecimal base = escenario.reglas().cambioTasaSobreCapitalVigente() && !esCero(s.capitalVencido)
                        ? s.saldoPlan : s.saldo;
                s.cuota = Amortizacion.cuotaFija(s.tasas.periodica(), s.cuotasVigentes - periodo + 1, base);
                return;
            }
            s.cuotasVigentes = periodo - 1 + s.cuotasHastaSaldoCero(s.saldoPlan);
        }

        private EstadoCredito estado(boolean cerrado, BigDecimal pendiente) {
            if (cerrado) {
                return EstadoCredito.CERRADO_POR_EVENTO;
            }
            if (esCero(sumar(s.saldo, pendiente))) {
                return EstadoCredito.CANCELADO;
            }
            return esCero(pendiente) ? EstadoCredito.VIGENTE_AL_DIA : EstadoCredito.EN_MORA;
        }

        private void contarCuotasVencidas(boolean pagoCompleto, Instruccion pago, BigDecimal pendiente) {
            if (!pagoCompleto && !(pago instanceof PagoContractual)) {
                cuotasVencidas++;
            } else if (esCero(pendiente)) {
                cuotasVencidas = 0;
            }
        }

        /**
         * 6. Lo recaudado de cada servicio se gira al tercero al cerrar el mes o en el último periodo
         * del crédito (Caso8 AD = SUMIF del mes de "Pago FCC+IVA (4)").
         */
        private Servicios girar(int periodo, Servicios recaudado, EstadoCredito estado) {
            recaudadoDelMes = recaudadoDelMes.mas(recaudado);
            boolean terminaMes = Calendario.mes(periodo + 1, p) > Calendario.mes(periodo, p);
            boolean termina = estado == EstadoCredito.CANCELADO || estado == EstadoCredito.CERRADO_POR_EVENTO
                    || periodo == p.plazoLimitePeriodos();
            if (!terminaMes && !termina) {
                return Servicios.NINGUNO;
            }
            Servicios giro = recaudadoDelMes;
            recaudadoDelMes = Servicios.NINGUNO;
            return giro;
        }

        /**
         * R7-COBRANZA-ACTIVA: un periodo sin pago (o con pago parcial sin días de atraso) no trae días de atraso,
         * pero con umbral de cobranza el cliente que ya lo superó debe el periodo completo; se cuentan los días
         * nominales de la periodicidad. Con el Excel (sin umbral) todo sigue igual.
         */
        private int diasParaCobranza(Instruccion pago, int dias, boolean atrasado) {
            // R9-COBRO-MOMENTO: con la cuota en curso en los umbrales, un PagoValor menor que la cuota también deja el
            // periodo sin cubrir (cada periodo atrasado cobra); sin esa clave todo sigue como en la ronda 8.
            boolean periodoSinCubrir = pago instanceof SinPago || pago instanceof PagoParcial || atrasado;
            if (dias == 0 && periodoSinCubrir && escenario.reglas().cuotasVencidasParaCobranza() != null) {
                return s.p.periodicidad().diasNominales();
            }
            return dias;
        }

        /**
         * R9-COBRO-MOMENTO (Diego 2026-10-30, lectura A): si la cuota del periodo en curso queda atrasada, decidido
         * con la instrucción antes de causar (la causación va antes del pago y lo que se cause cambia la cuota):
         * {@code SinPago} siempre; {@code PagoParcial} y {@code PagoValor} si lo que entregan no alcanza ni la cuota
         * mínima del periodo (ver {@link #cuotaMinimaDelPeriodo}); {@code PagoContractual} y {@code PagoAlDia} cubren la
         * cuota. Decisión conservadora (ADR 0005): un pago que cubre la cuota con los servicios suspendidos pero no la
         * completa queda en una zona en la que ninguna de las dos lecturas es coherente (si se suspenden, el pago la
         * cubre; si no, no); ahí no se adelanta el cobro ni la suspensión y el periodo se cuenta como hasta la ronda 8
         * (el contador de cuotas vencidas no cambia).
         */
        private boolean atrasaElPeriodo(Instruccion pago) {
            return switch (pago) {
                case SinPago x -> true;
                case PagoParcial x -> noAlcanza(Calc.multiplicar(x.fraccion(), sumar(s.cuota, s.serviciosPorCuota.total())));
                case PagoValor x -> noAlcanza(x.valor());
                default -> false;
            };
        }

        private boolean noAlcanza(BigDecimal entregado) {
            return entregado.compareTo(restar(cuotaMinimaDelPeriodo(), Calc.EPSILON_SALDO)) < 0;
        }

        /**
         * La cuota total más baja que puede exigir el periodo: cuota financiera pactada + servicios por cuota, con fondo y
         * asistencia suspendidos si la suspensión aplicaría al contar esta cuota como atrasada; al peso si rige el
         * redondeo.
         */
        private BigDecimal cuotaMinimaDelPeriodo() {
            Servicios servicios = escenario.reglas().suspendeServicios(cuotasVencidas + 1)
                    ? s.serviciosPorCuota.soloSeguro() : s.serviciosPorCuota;
            BigDecimal total = sumar(s.cuota, servicios.total());
            return escenario.reglas().redondeoCuotaAlPeso() ? total.setScale(0, java.math.RoundingMode.HALF_UP) : total;
        }

        private int diasAtraso(Instruccion pago) {
            return switch (pago) {
                case PagoContractual c -> c.diasAtraso();
                case PagoParcial c -> c.diasAtraso();
                case PagoValor c -> c.diasAtraso();
                default -> 0;
            };
        }
    }
}
