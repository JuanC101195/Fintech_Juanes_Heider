package co.financiera.cartera.api;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Tasa efectiva anual real de un crédito (auditoría 2, hallazgo 2): la TIR a días reales (base 365) de lo que paga
 * el cliente por capital e interés corriente, contra el desembolso. Sirve para avisar cuando la tasa pactada pasa
 * la usura una vez aplicados los días reales del calendario (primera cuota corta o larga, base 360). Es una
 * estimación de control, no dinero: va en {@code double} y no entra en ningún asiento.
 */
final class TirEfectiva {

    private static final double DIAS_ANIO = 365.0;

    private TirEfectiva() {
    }

    /** Un pago del cliente en una fecha. */
    record Flujo(LocalDate fecha, double valor) {
    }

    /**
     * TIR anual efectiva por bisección; {@code Double.NaN} si no hay solución en (-99 %, 1.000.000 %).
     *
     * @param desembolso fecha en que sale el capital
     * @param prestado   capital desembolsado
     * @param pagos      lo que paga el cliente (capital + interés corriente) con su fecha
     */
    static double calcular(LocalDate desembolso, double prestado, List<Flujo> pagos) {
        double bajo = -0.99;
        double alto = 10_000.0;
        if (valorPresente(bajo, desembolso, prestado, pagos) * valorPresente(alto, desembolso, prestado, pagos) > 0) {
            return Double.NaN;
        }
        for (int i = 0; i < 200; i++) {
            double medio = (bajo + alto) / 2;
            double vp = valorPresente(medio, desembolso, prestado, pagos);
            if (valorPresente(bajo, desembolso, prestado, pagos) * vp <= 0) {
                alto = medio;
            } else {
                bajo = medio;
            }
        }
        return (bajo + alto) / 2;
    }

    private static double valorPresente(double tasa, LocalDate desembolso, double prestado, List<Flujo> pagos) {
        double vp = -prestado;
        for (Flujo f : pagos) {
            double anios = ChronoUnit.DAYS.between(desembolso, f.fecha()) / DIAS_ANIO;
            vp += f.valor() / Math.pow(1 + tasa, anios);
        }
        return vp;
    }
}
