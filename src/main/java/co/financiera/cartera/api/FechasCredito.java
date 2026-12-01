package co.financiera.cartera.api;

import static co.financiera.cartera.api.Decimales.texto;

import co.financiera.cartera.api.Dtos.CreditoRequest;
import co.financiera.cartera.api.Dtos.ProrrateoDto;
import co.financiera.cartera.nucleo.Calc;
import co.financiera.cartera.nucleo.CalendarioPagos;
import co.financiera.cartera.nucleo.DiaPago;
import co.financiera.cartera.nucleo.Periodicidad;
import co.financiera.cartera.nucleo.motor.Escenario;
import co.financiera.cartera.nucleo.motor.Movimiento;
import co.financiera.cartera.nucleo.motor.ReglasNegocio;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.format.TextStyle;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import org.springframework.http.HttpStatus;

/** Fechas del crédito validadas y su calendario (ADR 0002 paso 7), con el prorrateo de la primera cuota. */
record FechasCredito(LocalDate desembolso, LocalDate primerVencimiento, CalendarioPagos calendario) {

    private static final String FECHA_DESEMBOLSO = "fechaDesembolso";
    private static final String PRIMER_VENCIMIENTO = "primerVencimiento";
    static final String DIA_PAGO = "diaPago";
    private static final LocalDate FECHA_MINIMA = LocalDate.of(2000, 1, 1);
    private static final LocalDate FECHA_MAXIMA = LocalDate.of(2100, 12, 31);

    static FechasCredito de(CreditoRequest c, Periodicidad per) {
        return de(c.fechaDesembolso(), c.primerVencimiento(), per, diaPago(c.diaPago(), per));
    }

    /** El {@code diaPago} del request (D94), validado contra la periodicidad; {@code null} si no viene. */
    static DiaPago diaPago(String valor, Periodicidad per) {
        DiaPago d = Enumeraciones.leer(DiaPago.class, valor, null, DIA_PAGO);
        if (d != null && d.periodicidad() != per) {
            throw new ApiException(HttpStatus.BAD_REQUEST, ApiException.VALIDACION, "El día de pago " + d.name()
                    + " no es de un crédito " + per.adjetivo(), Map.of("campo", DIA_PAGO, "valoresValidos",
                    DiaPago.de(per).stream().map(Enum::name).toList()));
        }
        return d;
    }

    static FechasCredito de(String fechaDesembolso, String primerVencimiento, Periodicidad per) {
        return de(fechaDesembolso, primerVencimiento, per, null);
    }

    /**
     * P5-PRORRATEO: valida las fechas opcionales del crédito contra la periodicidad y arma su {@link CalendarioPagos}.
     * Sin ninguna de las dos devuelve {@code null} (el comportamiento de siempre, sin fechas). Van juntas: con una sola
     * es un 400. El primer vencimiento cae martes en semanal (D28), el 5 o el 20 en quincenal (D27) y el 5 en mensual
     * (D35), y es posterior al desembolso. El tope a los días del primer periodo depende de las reglas
     * ({@link #validarContra}): con NEGOCIO el primer vencimiento cae dentro del primer periodo (D84).
     */
    static FechasCredito de(String fechaDesembolso, String primerVencimiento, Periodicidad per, DiaPago diaPago) {
        boolean sinDesembolso = fechaDesembolso == null || fechaDesembolso.isBlank();
        boolean sinVencimiento = primerVencimiento == null || primerVencimiento.isBlank();
        if (sinDesembolso && sinVencimiento) {
            return null;
        }
        if (!sinDesembolso && sinVencimiento && diaPago != null) {
            // D94: con el día de pago, la primera fecha es el primer día de pago después del desembolso.
            LocalDate desembolso = fecha(fechaDesembolso, FECHA_DESEMBOLSO);
            LocalDate vencimiento = diaPago.siguienteDespuesDe(desembolso);
            return new FechasCredito(desembolso, vencimiento, CalendarioPagos.de(diaPago, desembolso, vencimiento));
        }
        if (sinDesembolso || sinVencimiento) {
            String falta = sinDesembolso ? FECHA_DESEMBOLSO : PRIMER_VENCIMIENTO;
            throw ApiException.datoInvalido("Las fechas van juntas: falta " + falta
                    + " (mande fechaDesembolso y primerVencimiento, fechaDesembolso y diaPago, o ninguna)", falta);
        }
        LocalDate desembolso = fecha(fechaDesembolso, FECHA_DESEMBOLSO);
        LocalDate vencimiento = fecha(primerVencimiento, PRIMER_VENCIMIENTO);
        if (!vencimiento.isAfter(desembolso)) {
            throw ApiException.datoInvalido("El primer vencimiento (" + vencimiento + ") debe ser posterior a la fecha de "
                    + "desembolso (" + desembolso + ")", PRIMER_VENCIMIENTO);
        }
        if (diaPago != null && !diaPago.cae(vencimiento)) {
            throw ApiException.datoInvalido("El primer vencimiento (" + vencimiento + ") no cae en el día de pago pactado ("
                    + diaPago.nombre().toLowerCase(Locale.ROOT) + ")", PRIMER_VENCIMIENTO);
        }
        return new FechasCredito(desembolso, vencimiento, calendario(per, desembolso, vencimiento));
    }

    /**
     * R13-PRIMERA-CUOTA-LARGA (Diego 2026-11-02, D84): con las reglas de NEGOCIO el primer vencimiento siempre cae dentro del
     * primer periodo; una entrega a más días que el periodo (7, 15 o 30) no se permite. Con el Excel no hay tope.
     */
    FechasCredito validarContra(ReglasNegocio reglas, Periodicidad per) {
        int nominales = per.diasNominales();
        if (reglas.primerVencimientoDentroDelPeriodo() && calendario.diasDelPeriodo(1) > nominales) {
            throw ApiException.datoInvalido("El primer vencimiento (" + primerVencimiento + ") debe caer dentro del primer "
                    + "periodo: hay " + calendario.diasDelPeriodo(1) + " días desde el desembolso (" + desembolso
                    + ") y el periodo es de " + nominales, PRIMER_VENCIMIENTO);
        }
        return this;
    }

    private static CalendarioPagos calendario(Periodicidad per, LocalDate desembolso, LocalDate vencimiento) {
        if (DiaPago.deFecha(per, vencimiento).isEmpty()) {
            String cuando = switch (per) {
                case SEMANAL -> "En un crédito semanal la cuota vence un día de lunes a viernes; el " + vencimiento + " es "
                        + vencimiento.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.of("es", "CO"));
                case QUINCENAL -> "En un crédito quincenal la cuota vence el 5 y el 20, o el 15 y el último día de cada mes; el "
                        + vencimiento + " no es ninguno";
                case MENSUAL -> "En un crédito mensual la cuota vence el día " + CalendarioPagos.DIA_PAGO_MENSUAL
                        + " de cada mes; el " + vencimiento + " no lo es";
            };
            throw ApiException.datoInvalido(cuando, PRIMER_VENCIMIENTO);
        }
        return CalendarioPagos.de(per, desembolso, vencimiento);
    }

    private static LocalDate fecha(String valor, String campo) {
        LocalDate fecha;
        try {
            fecha = LocalDate.parse(valor.trim());
        } catch (DateTimeParseException e) {
            throw ApiException.datoInvalido(campo + " debe ser una fecha con formato yyyy-MM-dd (por ejemplo 2026-11-03)",
                    campo);
        }
        if (fecha.isBefore(FECHA_MINIMA) || fecha.isAfter(FECHA_MAXIMA)) {
            throw ApiException.datoInvalido(campo + " debe estar entre el año 2000 y el 2100", campo);
        }
        return fecha;
    }

    /**
     * P5-PRORRATEO visible en la respuesta: el interés que causó el motor en el periodo 1 contra el de un periodo
     * completo (saldo inicial × tasa del periodo, como lo causa el motor sin fechas).
     */
    ProrrateoDto prorrateo(Escenario e, Movimiento primero) {
        boolean aplicado = e.reglas().prorrateoPrimeraCuota();
        BigDecimal causado = Objects.requireNonNull(primero.interesCorriente(), "interesCorriente");
        BigDecimal completo = aplicado ? Calc.multiplicar(primero.saldoInicial(), primero.tasaPeriodica()) : causado;
        return new ProrrateoDto(desembolso.toString(), primerVencimiento.toString(), calendario.diasDelPeriodo(1),
                e.parametros().periodicidad().diasNominales(), aplicado, texto(completo), texto(causado),
                texto(Calc.restar(causado, completo)), calendario.diaPago().name());
    }
}
