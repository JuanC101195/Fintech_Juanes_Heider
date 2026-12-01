package co.financiera.cartera.nucleo;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Día de pago pactado con el cliente (D94, 1 dic 2026, pedido del consumidor del API):
 * <ul>
 *   <li><b>Semanal</b>: un día de lunes a viernes (antes solo martes, CAL-3).</li>
 *   <li><b>Quincenal</b>: el 5 y el 20 de cada mes (PPER-1) o el 15 y el último día del mes.</li>
 *   <li><b>Mensual</b>: el 5 de cada mes (R4-MENSUAL-DIA).</li>
 * </ul>
 * El calendario de vencimientos ({@link CalendarioPagos}) se arma con el día de pago y la primera fecha de pago.
 */
public enum DiaPago {
    LUNES(Periodicidad.SEMANAL, "Lunes", DayOfWeek.MONDAY),
    MARTES(Periodicidad.SEMANAL, "Martes", DayOfWeek.TUESDAY),
    MIERCOLES(Periodicidad.SEMANAL, "Miércoles", DayOfWeek.WEDNESDAY),
    JUEVES(Periodicidad.SEMANAL, "Jueves", DayOfWeek.THURSDAY),
    VIERNES(Periodicidad.SEMANAL, "Viernes", DayOfWeek.FRIDAY),
    CINCO_Y_VEINTE(Periodicidad.QUINCENAL, "El 5 y el 20 de cada mes", null),
    QUINCE_Y_FIN_DE_MES(Periodicidad.QUINCENAL, "El 15 y el último día de cada mes", null),
    CINCO(Periodicidad.MENSUAL, "El 5 de cada mes", null);

    private final Periodicidad periodicidad;
    private final String nombre;
    private final DayOfWeek diaSemana;

    DiaPago(Periodicidad periodicidad, String nombre, DayOfWeek diaSemana) {
        this.periodicidad = periodicidad;
        this.nombre = nombre;
        this.diaSemana = diaSemana;
    }

    public Periodicidad periodicidad() {
        return periodicidad;
    }

    /** Texto para mostrar en un menú. */
    public String nombre() {
        return nombre;
    }

    /** Las opciones de una periodicidad, en el orden en que se muestran. */
    public static List<DiaPago> de(Periodicidad periodicidad) {
        return Arrays.stream(values()).filter(d -> d.periodicidad == periodicidad).toList();
    }

    /** El de siempre cuando el crédito no dice nada: martes, 5 y 20, o 5. */
    public static DiaPago porDefecto(Periodicidad periodicidad) {
        return switch (Objects.requireNonNull(periodicidad, "periodicidad")) {
            case SEMANAL -> MARTES;
            case QUINCENAL -> CINCO_Y_VEINTE;
            case MENSUAL -> CINCO;
        };
    }

    /** El día de pago de la periodicidad en el que cae la fecha, si cae en alguno. */
    public static Optional<DiaPago> deFecha(Periodicidad periodicidad, LocalDate fecha) {
        return de(periodicidad).stream().filter(d -> d.cae(fecha)).findFirst();
    }

    /** Si la fecha es un día de pago de esta opción. */
    public boolean cae(LocalDate fecha) {
        return indice(fecha) >= 0;
    }

    /**
     * La primera fecha de pago estrictamente posterior a {@code fecha} (con el desembolso: la primera cuota, que así
     * siempre cae dentro del primer periodo).
     */
    public LocalDate siguienteDespuesDe(LocalDate fecha) {
        LocalDate d = fecha.plusDays(1);
        while (!cae(d)) {
            d = d.plusDays(1);
        }
        return d;
    }

    /**
     * Posición de la fecha en el mes para la quincenal (0 = primera quincena, 1 = segunda); 0 en las demás si la fecha
     * es un día de pago; −1 si no lo es.
     */
    int indice(LocalDate fecha) {
        return switch (this) {
            case LUNES, MARTES, MIERCOLES, JUEVES, VIERNES -> fecha.getDayOfWeek() == diaSemana ? 0 : -1;
            case CINCO -> fecha.getDayOfMonth() == 5 ? 0 : -1;
            case CINCO_Y_VEINTE -> fecha.getDayOfMonth() == 5 ? 0 : fecha.getDayOfMonth() == 20 ? 1 : -1;
            case QUINCE_Y_FIN_DE_MES -> fecha.getDayOfMonth() == 15 ? 0 : fecha.getDayOfMonth() == fecha.lengthOfMonth() ? 1 : -1;
        };
    }

    /** Día de pago de la quincena {@code i} (0 o 1) en el mes de {@code mes}. */
    LocalDate quincena(LocalDate mes, int i) {
        return switch (this) {
            case CINCO_Y_VEINTE -> mes.withDayOfMonth(i == 0 ? 5 : 20);
            case QUINCE_Y_FIN_DE_MES -> mes.withDayOfMonth(i == 0 ? 15 : mes.lengthOfMonth());
            default -> throw new IllegalStateException(name() + " no es quincenal");
        };
    }
}
