package co.financiera.cartera.nucleo;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Objects;

/**
 * Calendario de vencimientos de un crédito (ADR 0002, decisión 7): función pura que da la fecha de
 * vencimiento de cada periodo, los días de atraso de un pago y los días reales de cada periodo. El
 * motor sigue indexado por número de periodo y recibe los días de atraso como entero; este
 * calendario es el que los calcula a partir de fechas (lo usará el módulo de abonos).
 *
 * <ul>
 *   <li><b>Semanal</b>: cada semana el día pactado, de lunes a viernes, sin festivos (CAL-2; D94 amplía CAL-3,
 *       que era solo martes). La primera fecha la fija la oferta y cae ese día.</li>
 *   <li><b>Quincenal</b>: el 5 y el 20 de cada mes (Diego, PPER-1) o el 15 y el último día del mes (D94).</li>
 *   <li><b>Mensual</b>: el día 5 de cada mes, fijo para todos (Diego, R4-MENSUAL-DIA, ronda 4,
 *       2026-10-21). La opción del día 1 se retiró.</li>
 * </ul>
 *
 * <p>En las tres periodicidades la primera cuota se prorratea por {@link #diasDelPeriodo(int) diasDelPeriodo(1)}
 * (Diego, P5-PRORRATEO): solo el interés, por los días reales; capital y servicios van completos. Lo aplica el
 * motor con {@code ReglasNegocio.prorrateoPrimeraCuota} cuando el escenario trae este calendario.</p>
 *
 * <p>Una cuota es a tiempo hasta el fin del día de vencimiento; el atraso empieza el día siguiente
 * como día 1 (CAL-1). En mensual la mora se cuenta por los días reales del mes (PPER-5): para eso
 * está {@link #diasDelPeriodo(int)}, que el motor usa con {@code ReglasNegocio.diasMora} en
 * {@code DIAS_CALENDARIO_MENSUAL} (paso 8 del ADR). El prepago con fecha cuenta sus días desde el
 * vencimiento de la cuota con {@link #diasAtraso(int, LocalDate)} (PPER-7).
 */
public final class CalendarioPagos {

    /** Día de pago de los créditos mensuales: el 5, fijo para todos (Diego, R4-MENSUAL-DIA). */
    public static final int DIA_PAGO_MENSUAL = 5;

    private final Periodicidad periodicidad;
    private final DiaPago diaPago;
    private final LocalDate desembolso;
    private final LocalDate primerVencimiento;

    private CalendarioPagos(DiaPago diaPago, LocalDate desembolso, LocalDate primerVencimiento) {
        this.diaPago = Objects.requireNonNull(diaPago, "diaPago");
        this.periodicidad = diaPago.periodicidad();
        this.desembolso = Objects.requireNonNull(desembolso, "La fecha de desembolso es obligatoria");
        this.primerVencimiento = Objects.requireNonNull(primerVencimiento, "La primera fecha de pago es obligatoria");
        if (!primerVencimiento.isAfter(desembolso)) {
            throw new IllegalArgumentException("La primera fecha de pago (" + primerVencimiento
                    + ") debe ser posterior al desembolso (" + desembolso + ")");
        }
    }

    /** Semanal: la primera fecha la fija la oferta y cae de lunes a viernes; ese es el día de pago (D94). */
    public static CalendarioPagos semanal(LocalDate desembolso, LocalDate primerVencimiento) {
        Objects.requireNonNull(primerVencimiento, "La primera fecha de pago es obligatoria");
        return new CalendarioPagos(inferir(Periodicidad.SEMANAL, primerVencimiento), desembolso, primerVencimiento);
    }

    /** Quincenal: la primera fecha es un 5 o un 20 (5 y 20) o un 15 o un último día del mes (15 y fin de mes). */
    public static CalendarioPagos quincenal(LocalDate desembolso, LocalDate primerVencimiento) {
        Objects.requireNonNull(primerVencimiento, "La primera fecha de pago es obligatoria");
        return new CalendarioPagos(inferir(Periodicidad.QUINCENAL, primerVencimiento), desembolso, primerVencimiento);
    }

    /** Mensual: vence el día 5 de cada mes (R4-MENSUAL-DIA); la primera fecha debe ser un 5. */
    public static CalendarioPagos mensual(LocalDate desembolso, LocalDate primerVencimiento) {
        Objects.requireNonNull(primerVencimiento, "La primera fecha de pago es obligatoria");
        return new CalendarioPagos(inferir(Periodicidad.MENSUAL, primerVencimiento), desembolso, primerVencimiento);
    }

    /** Con el día de pago pactado: la primera fecha debe caer en él. */
    public static CalendarioPagos de(DiaPago diaPago, LocalDate desembolso, LocalDate primerVencimiento) {
        Objects.requireNonNull(diaPago, "diaPago");
        Objects.requireNonNull(primerVencimiento, "La primera fecha de pago es obligatoria");
        if (!diaPago.cae(primerVencimiento)) {
            throw new IllegalArgumentException("La primera fecha de pago (" + primerVencimiento + ") no cae en el día de pago "
                    + diaPago.nombre().toLowerCase(java.util.Locale.ROOT));
        }
        return new CalendarioPagos(diaPago, desembolso, primerVencimiento);
    }

    private static DiaPago inferir(Periodicidad periodicidad, LocalDate primerVencimiento) {
        return DiaPago.deFecha(periodicidad, primerVencimiento).orElseThrow(() -> new IllegalArgumentException(
                switch (periodicidad) {
                    case SEMANAL -> "La cuota semanal vence de lunes a viernes; " + primerVencimiento + " es "
                            + primerVencimiento.getDayOfWeek();
                    case QUINCENAL -> "La cuota quincenal vence el 5 y el 20, o el 15 y el último día del mes; "
                            + primerVencimiento + " no es ninguno";
                    case MENSUAL -> "La cuota mensual vence el día " + DIA_PAGO_MENSUAL + "; " + primerVencimiento
                            + " no cae ese día";
                }));
    }

    public Periodicidad periodicidad() {
        return periodicidad;
    }

    /** Día de pago pactado (deducido de la primera fecha si no se dio). */
    public DiaPago diaPago() {
        return diaPago;
    }

    /** Fecha del desembolso. La usa el formato de la instantánea del motor para guardar y reconstruir el calendario. */
    public LocalDate desembolso() {
        return desembolso;
    }

    /** Primera fecha de pago (vencimiento de la cuota 1). */
    public LocalDate primerVencimiento() {
        return primerVencimiento;
    }

    /** Reconstruye el calendario con la fábrica de su periodicidad (y sus mismas validaciones). */
    public static CalendarioPagos de(Periodicidad periodicidad, LocalDate desembolso, LocalDate primerVencimiento) {
        Objects.requireNonNull(periodicidad, "periodicidad");
        return switch (periodicidad) {
            case SEMANAL -> semanal(desembolso, primerVencimiento);
            case QUINCENAL -> quincenal(desembolso, primerVencimiento);
            case MENSUAL -> mensual(desembolso, primerVencimiento);
        };
    }

    /** Fecha de vencimiento de la cuota {@code periodo} (1, 2, …). */
    public LocalDate vencimiento(int periodo) {
        if (periodo < 1) {
            throw new IllegalArgumentException("El periodo empieza en 1; se pidió " + periodo);
        }
        int adelante = periodo - 1;
        return switch (periodicidad) {
            case SEMANAL -> primerVencimiento.plusWeeks(adelante);
            case MENSUAL -> primerVencimiento.plusMonths(adelante);
            case QUINCENAL -> {
                int n = diaPago.indice(primerVencimiento) + adelante;
                yield diaPago.quincena(primerVencimiento.withDayOfMonth(1).plusMonths(n / 2L), n % 2);
            }
        };
    }

    /**
     * Días de atraso de un pago de la cuota {@code periodo} hecho en {@code fechaPago}: 0 si paga hasta
     * el día de vencimiento inclusive; el día siguiente es el día 1 (CAL-1).
     */
    public int diasAtraso(int periodo, LocalDate fechaPago) {
        long dias = ChronoUnit.DAYS.between(vencimiento(periodo), fechaPago);
        return (int) Math.max(0, dias);
    }

    /**
     * Días reales del periodo: desde el vencimiento anterior (o el desembolso, en la primera cuota)
     * hasta el vencimiento de esta cuota. En mensual va de 28 a 31 (PPER-5); en quincenal 15 o el
     * resto del mes (del 20 al 5 siguiente); en semanal siempre 7, salvo la primera cuota.
     */
    public int diasDelPeriodo(int periodo) {
        LocalDate inicio = periodo == 1 ? desembolso : vencimiento(periodo - 1);
        return (int) ChronoUnit.DAYS.between(inicio, vencimiento(periodo));
    }
}
