package co.financiera.cartera.api;

import static co.financiera.cartera.api.Decimales.texto;

import co.financiera.cartera.api.Dtos.AsientoDto;
import co.financiera.cartera.api.Dtos.CasoResponse;
import co.financiera.cartera.api.Dtos.CasoResumenDto;
import co.financiera.cartera.api.Dtos.CatalogoResponse;
import co.financiera.cartera.api.Dtos.ClasificacionResponse;
import co.financiera.cartera.api.Dtos.ClasificarRequest;
import co.financiera.cartera.api.Dtos.CreditoRequest;
import co.financiera.cartera.api.Dtos.EjecucionResponse;
import co.financiera.cartera.api.Dtos.EjecutarRequest;
import co.financiera.cartera.api.Dtos.ErrorLote;
import co.financiera.cartera.api.Dtos.FilaPlan;
import co.financiera.cartera.api.Dtos.InstruccionDto;
import co.financiera.cartera.api.Dtos.ProrrateoDto;
import co.financiera.cartera.api.Dtos.ReglasResponse;
import co.financiera.cartera.api.Dtos.ResumenEjecucion;
import co.financiera.cartera.api.Dtos.ResumenSimulacion;
import co.financiera.cartera.api.Dtos.SimulacionResponse;
import co.financiera.cartera.api.PerfilesReglas.Perfil;
import co.financiera.cartera.contabilidad.Contabilizador;
import co.financiera.cartera.nucleo.Calc;
import co.financiera.cartera.nucleo.ClasificacionPago;
import co.financiera.cartera.nucleo.LineaCredito;
import co.financiera.cartera.nucleo.Operacion;
import co.financiera.cartera.nucleo.ParametrosProducto;
import co.financiera.cartera.nucleo.Tasas;
import co.financiera.cartera.nucleo.motor.AbonoMayorQueElSaldoException;
import co.financiera.cartera.nucleo.motor.Escenario;
import co.financiera.cartera.nucleo.motor.Instruccion;
import co.financiera.cartera.nucleo.motor.MotorCartera;
import co.financiera.cartera.nucleo.motor.Movimiento;
import co.financiera.cartera.nucleo.motor.ReglasNegocio;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Lo que hace el API: arma escenarios desde los DTOs, corre el motor y traduce el resultado. */
@Service
public class ServicioCartera {

    private final PerfilesReglas perfiles;
    private final CatalogoServicio catalogo;
    private final MotorCartera motor = new MotorCartera();

    public ServicioCartera(PerfilesReglas perfiles) {
        this.perfiles = perfiles;
        this.catalogo = new CatalogoServicio(perfiles);
    }

    public CatalogoResponse catalogo() {
        return catalogo.catalogo();
    }

    public ReglasResponse reglas() {
        return catalogo.reglas();
    }

    // ---------------------------------------------------------------- Simulación

    public SimulacionResponse simular(CreditoRequest c) {
        if (c == null) {
            throw ApiException.datoInvalido("Falta el crédito");
        }
        Perfil perfil = perfil(c.perfilReglas(), Perfil.NEGOCIO);
        ParametrosProducto p = ValidadorCredito.parametros(c, perfiles.reglas(perfil));
        Operacion o = ValidadorCredito.operacion(c);
        FechasCredito fechas = FechasCredito.de(c, p.periodicidad());
        ValidadorCredito.topeCreditoPopular(ValidadorCredito.linea(c), perfil == Perfil.NEGOCIO, o,
                fechas == null ? null : fechas.desembolso().getYear());
        // Con NEGOCIO y fechas, sin tasaEA en el request, el crédito se origina con la usura certificada del mes del
        // desembolso; con EXCEL o sin fechas, con la de la línea (la del Excel).
        TasaCredito.Resuelta tasa = TasaCredito.resolver(c, ValidadorCredito.linea(c),
                fechas == null ? null : fechas.desembolso(), perfil == Perfil.NEGOCIO,
                perfiles.reglas(perfil).margenUsura());
        p = p.conTasaEA(tasa.tasaEA());
        Escenario escenario = new Escenario(o, p).conReglas(perfiles.reglas(perfil)).conCobranzaActiva(ValidadorCredito.cobranzaActiva(c));
        if (fechas != null) {
            fechas.validarContra(perfiles.reglas(perfil), p.periodicidad());
            escenario.conCalendario(fechas.calendario());
        }
        List<Movimiento> movs = motor.ejecutar(escenario);
        List<FilaPlan> plan = new ArrayList<>();
        BigDecimal totalPagado = Calc.CERO;
        BigDecimal totalIntereses = Calc.CERO;
        BigDecimal totalServicios = Calc.CERO;
        for (Movimiento m : movs) {
            if (m.periodo() < 1) {
                continue;
            }
            plan.add(MapeadorDto.filaPlan(m));
            totalPagado = Calc.sumar(totalPagado, m.pagoTotalCliente());
            totalIntereses = Calc.sumar(totalIntereses, m.pagoInteresCorriente());
            totalServicios = Calc.sumar(totalServicios, m.pagoServicios());
        }
        Movimiento primero = periodo(movs, 1);
        ProrrateoDto prorrateo = fechas == null ? null : fechas.prorrateo(escenario, primero);
        // Con fechas la cuota del resumen es la regular (periodo 2): la primera puede venir prorrateada (P5-PRORRATEO).
        Movimiento regular = fechas != null && p.numeroCuotas() > 1 ? periodo(movs, 2) : primero;
        List<String> porConfirmar = new ArrayList<>();
        if (CatalogoServicio.POR_CONFIRMAR.contains(p.periodicidad())) {
            porConfirmar.add(p.periodicidad().name() + ": " + p.periodosPorAnio() + " periodos/año por confirmar con Diego");
        }
        tasa.aviso().ifPresent(porConfirmar::add);
        avisoTirSobreUsura(fechas, tasa, o, movs).ifPresent(porConfirmar::add);
        ResumenSimulacion resumen = new ResumenSimulacion(ValidadorCredito.linea(c).name(), perfil.name(), texto(o.montoFinanciado()),
                texto(p.tasaEA()), texto(Tasas.de(p, perfiles.reglas(perfil).baseDiasAnio()).periodica()), p.numeroCuotas(), texto(regular.cuotaFinanciera()),
                texto(regular.serviciosCausados().total()),
                texto(Calc.sumar(regular.cuotaFinanciera(), regular.serviciosCausados().total())), texto(totalPagado),
                texto(totalIntereses), texto(totalServicios), p.periodicidad().name(), List.copyOf(porConfirmar), prorrateo,
                tasa.origen());
        return new SimulacionResponse(resumen, plan);
    }

    /**
     * Auditoría 2, hallazgo 2: la usura se compara con la EA pactada, pero lo que paga el cliente por capital e interés,
     * a días reales, puede costar más (primera cuota corta, base 360). Si esa TIR supera la usura certificada se avisa
     * en {@code porConfirmar}; no rechaza el crédito (eso es decisión de negocio).
     */
    private static java.util.Optional<String> avisoTirSobreUsura(FechasCredito fechas, TasaCredito.Resuelta tasa,
            Operacion o, List<Movimiento> movs) {
        if (fechas == null || tasa.origen().usuraEA() == null) {
            return java.util.Optional.empty();
        }
        List<TirEfectiva.Flujo> pagos = new ArrayList<>();
        for (Movimiento m : movs) {
            if (m.periodo() >= 1) {
                pagos.add(new TirEfectiva.Flujo(fechas.calendario().vencimiento(m.periodo()),
                        m.pagoCapital().add(m.pagoInteresCorriente()).doubleValue()));
            }
        }
        double tir = TirEfectiva.calcular(fechas.desembolso(), o.montoFinanciado().doubleValue(), pagos);
        double usura = new BigDecimal(tasa.origen().usuraEA()).doubleValue();
        if (Double.isNaN(tir) || tir <= usura + 1e-9) {
            return java.util.Optional.empty();
        }
        return java.util.Optional.of(String.format(java.util.Locale.ROOT,
                "usura: la TIR real de capital e interés a días reales es %.4f y supera la usura certificada de %s;"
                        + " revise la tasaEA o las fechas antes de originar", tir, tasa.origen().usuraEA()));
    }

    // ---------------------------------------------------------------- Escenarios y casos

    public EjecucionResponse ejecutar(EjecutarRequest r) {
        if (r == null || r.credito() == null) {
            throw ApiException.datoInvalido("Falta el crédito", "credito");
        }
        CreditoRequest c = r.credito();
        Perfil perfil = perfil(r.perfilReglas() != null ? r.perfilReglas() : c.perfilReglas(), Perfil.NEGOCIO);
        ParametrosProducto p = ValidadorCredito.parametros(c, perfiles.reglas(perfil));
        if (c.tasaEA() != null) {
            // En escenarios solo cambia la tasa si el request la trae (la tabla de usura no se aplica por defecto: el
            // backtesting y los casos ya la fijan con CAMBIO_TASA / USURA_VIGENTE).
            FechasCredito f = FechasCredito.de(c, p.periodicidad());
            p = p.conTasaEA(TasaCredito.resolver(c, ValidadorCredito.linea(c), f == null ? null : f.desembolso(), false, null).tasaEA());
        }
        Escenario e = new Escenario(ValidadorCredito.operacion(c), p).conReglas(perfiles.reglas(perfil))
                .conCobranzaActiva(ValidadorCredito.cobranzaActiva(c));
        FechasCredito fechas = FechasCredito.de(c, p.periodicidad());
        if (fechas != null) {
            fechas.validarContra(perfiles.reglas(perfil), p.periodicidad());
            e.conCalendario(fechas.calendario());
        }
        int ultimoPeriodo = Math.max(p.plazoLimitePeriodos(), p.numeroCuotas());
        ValidadorInstrucciones.cargar(e, r.instrucciones(), ultimoPeriodo);
        return correr(e, perfil, r.incluirAsientos() == null || r.incluirAsientos(), fechas);
    }

    /** Máximo de créditos por petición de {@code /escenarios/ejecutar-lote}. */
    public static final int LOTE_MAXIMO = 500;
    public static final String LOTE_DEMASIADO_GRANDE = "LOTE_DEMASIADO_GRANDE";
    private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(ServicioCartera.class);

    /** Valida el tamaño del lote antes de empezar a responder (así el error sale como JSON con su estado HTTP). */
    public void validarLote(List<EjecutarRequest> lote) {
        if (lote == null || lote.isEmpty()) {
            throw ApiException.datoInvalido("El lote debe traer al menos un escenario");
        }
        if (lote.size() > LOTE_MAXIMO) {
            throw new ApiException(HttpStatus.BAD_REQUEST, LOTE_DEMASIADO_GRANDE,
                    "El lote trae " + lote.size() + " escenarios; el máximo es " + LOTE_MAXIMO,
                    Map.of("recibidos", lote.size(), "maximo", LOTE_MAXIMO));
        }
    }

    /**
     * Ejecuta el lote en orden entregando una salida por ítem: el {@link EjecucionResponse} de ese ítem o un
     * {@link ErrorLote} con su índice. Un ítem inválido no tumba el lote. No acumula resultados.
     */
    public void ejecutarLote(List<EjecutarRequest> lote, java.util.function.Consumer<Object> consumidor) {
        for (int i = 0; i < lote.size(); i++) {
            Object salida;
            try {
                salida = ejecutar(lote.get(i));
            } catch (Exception e) {
                salida = errorDeLote(i, e);
            }
            consumidor.accept(salida);
        }
    }

    private static ErrorLote errorDeLote(int indice, Exception e) {
        if (e instanceof ApiException a) {
            return new ErrorLote(indice, a.codigo(), a.getMessage(), a.detalle());
        }
        if (e instanceof AbonoMayorQueElSaldoException a) {
            return new ErrorLote(indice, ManejadorErrores.ABONO_MAYOR_QUE_SALDO, a.getMessage(),
                    Map.of("periodo", a.periodo(), "abono", texto(a.abono()), "saldo", texto(a.saldo())));
        }
        if (e instanceof IllegalArgumentException) {
            return new ErrorLote(indice, ApiException.VALIDACION, e.getMessage(), Map.of());
        }
        if (e instanceof Contabilizador.AsientoDescuadradoException) {
            return new ErrorLote(indice, ManejadorErrores.ASIENTO_DESCUADRADO, e.getMessage(), Map.of());
        }
        String id = java.util.UUID.randomUUID().toString();
        LOG.error("ERROR_INTERNO idCorrelacion={} indice={} tipo={}", id, indice, e.getClass().getName(), e);
        return new ErrorLote(indice, ManejadorErrores.ERROR_INTERNO,
                "Error interno del servidor. Cite el identificador al reportarlo.", Map.of("idCorrelacion", id));
    }

    public List<CasoResumenDto> casos() {
        return CatalogoCasos.CASOS.stream().map(CatalogoCasos.Caso::resumen).toList();
    }

    public CasoResponse caso(int numero, Perfil perfil) {
        return caso(numero, perfil, null, null);
    }

    /**
     * El caso con fechas opcionales (P5-PRORRATEO). Los casos son semanales: el primer vencimiento debe ser martes.
     * Sin fechas es el caso del Excel tal cual.
     */
    public CasoResponse caso(int numero, Perfil perfil, String fechaDesembolso, String primerVencimiento) {
        CatalogoCasos.Caso caso = CatalogoCasos.buscar(numero).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                ApiException.CASO_INEXISTENTE, "No existe el caso " + numero + "; los casos van del 1 al "
                        + CatalogoCasos.CASOS.size(),
                Map.of("numero", numero)));
        ParametrosProducto p = ParametrosProducto.replicaExcel();
        ReglasNegocio reglas = perfiles.reglas(perfil);
        Escenario e = caso.escenario().apply(p, reglas).conReglas(reglas);
        FechasCredito fechas = FechasCredito.de(fechaDesembolso, primerVencimiento, p.periodicidad());
        if (fechas != null) {
            fechas.validarContra(reglas, p.periodicidad());
            e.conCalendario(fechas.calendario());
        }
        EjecucionResponse r = correr(e, perfil, true, fechas);
        List<InstruccionDto> instrucciones = new ArrayList<>();
        for (int periodo = 1; periodo <= r.resumen().periodoFinal(); periodo++) {
            for (Instruccion i : e.instruccionesDe(periodo)) {
                instrucciones.add(Instrucciones.aDto(periodo, i));
            }
        }
        Operacion o = e.operacion();
        CreditoRequest credito = new CreditoRequest(LineaCredito.CPPU.name(), p.periodicidad().name(), p.numeroCuotas(),
                null, texto(o.valorMoto()), texto(o.pagoInicial()), perfil.name(), texto(o.matriculaRunt()),
                texto(o.soat()), texto(o.prenda()), texto(o.gpsPlataforma()), texto(o.gastosComerciales()),
                e.parametros().plazoLimitePeriodos(), e.cobranzaActiva(),
                fechas == null ? null : fechas.desembolso().toString(),
                fechas == null ? null : fechas.primerVencimiento().toString(), null, null);
        return new CasoResponse(caso.resumen(), perfil.name(), credito, instrucciones, r.resumen(), r.movimientos(),
                r.asientos());
    }

    /** Corre el escenario y lo traduce. Público en el paquete para comparar con el motor directo. */
    EjecucionResponse correr(Escenario e, Perfil perfil, boolean incluirAsientos) {
        return correr(e, perfil, incluirAsientos, null);
    }

    private EjecucionResponse correr(Escenario e, Perfil perfil, boolean incluirAsientos, FechasCredito fechas) {
        List<Movimiento> movs = motor.ejecutar(e);
        Movimiento ultimo = movs.getLast();
        BigDecimal totalPagado = Calc.CERO;
        int vencidasMax = 0;
        Integer periodoListo = null;
        for (Movimiento m : movs) {
            totalPagado = Calc.sumar(totalPagado, m.pagoTotalCliente());
            vencidasMax = Math.max(vencidasMax, m.cuotasVencidas());
            if (periodoListo == null && m.listoParaRecuperacion()) {
                periodoListo = m.periodo();
            }
        }
        ResumenEjecucion resumen = new ResumenEjecucion(ultimo.periodo(), ultimo.estado().name(), texto(ultimo.saldoFinal()),
                texto(totalPagado), vencidasMax, texto(e.operacion().montoFinanciado()), perfil.name(),
                ultimo.listoParaRecuperacion(), periodoListo,
                fechas == null ? null : fechas.prorrateo(e, periodo(movs, 1)));
        List<AsientoDto> asientos = incluirAsientos
                ? Contabilizador.para(e.reglas()).contabilizar(movs).stream().map(MapeadorDto::asiento).toList()
                : List.of();
        return new EjecucionResponse(resumen, movs.stream().map(MapeadorDto::movimiento).toList(), asientos);
    }

    // ---------------------------------------------------------------- Pagos

    public ClasificacionResponse clasificar(ClasificarRequest r) {
        if (r == null) {
            throw ApiException.datoInvalido("Faltan valorRecibido y valorAdeudado");
        }
        ClasificacionPago c = ClasificacionPago.clasificar(Decimales.dineroObligatorio(r.valorRecibido(), "valorRecibido", false),
                Decimales.dineroObligatorio(r.valorAdeudado(), "valorAdeudado", false));
        return new ClasificacionResponse(texto(c.pagoCorriente()), texto(c.abonoExtra()));
    }

    // ---------------------------------------------------------------- Request → núcleo

    static Perfil perfil(String valor, Perfil porDefecto) {
        return Enumeraciones.leer(Perfil.class, valor, porDefecto, "perfilReglas");
    }

    private static Movimiento periodo(List<Movimiento> movs, int periodo) {
        return movs.stream().filter(m -> m.periodo() == periodo).findFirst().orElseThrow();
    }
}
