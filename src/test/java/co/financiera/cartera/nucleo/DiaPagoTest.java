package co.financiera.cartera.nucleo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.DayOfWeek;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** D94: día de pago pactado (lunes a viernes; 5 y 20 o 15 y fin de mes; 5) y el calendario que arma. */
class DiaPagoTest {

    static LocalDate f(String s) {
        return LocalDate.parse(s);
    }

    @Test
    void lasOpcionesPorPeriodicidadYLasDeSiempre() {
        assertThat(DiaPago.de(Periodicidad.SEMANAL)).containsExactly(DiaPago.LUNES, DiaPago.MARTES, DiaPago.MIERCOLES,
                DiaPago.JUEVES, DiaPago.VIERNES);
        assertThat(DiaPago.de(Periodicidad.QUINCENAL)).containsExactly(DiaPago.CINCO_Y_VEINTE, DiaPago.QUINCE_Y_FIN_DE_MES);
        assertThat(DiaPago.de(Periodicidad.MENSUAL)).containsExactly(DiaPago.CINCO);
        assertThat(DiaPago.porDefecto(Periodicidad.SEMANAL)).isEqualTo(DiaPago.MARTES);
        assertThat(DiaPago.porDefecto(Periodicidad.QUINCENAL)).isEqualTo(DiaPago.CINCO_Y_VEINTE);
        assertThat(DiaPago.porDefecto(Periodicidad.MENSUAL)).isEqualTo(DiaPago.CINCO);
    }

    @Test
    void semanalUnJuevesVenceTodosLosJueves() {
        // Desembolso el lunes 2 de noviembre de 2026; el primer jueves es el 5.
        LocalDate primero = DiaPago.JUEVES.siguienteDespuesDe(f("2026-11-02"));
        assertThat(primero).isEqualTo(f("2026-11-05"));
        CalendarioPagos c = CalendarioPagos.de(DiaPago.JUEVES, f("2026-11-02"), primero);
        assertThat(c.diaPago()).isEqualTo(DiaPago.JUEVES);
        assertThat(c.vencimiento(2)).isEqualTo(f("2026-11-12"));
        assertThat(c.vencimiento(104).getDayOfWeek()).isEqualTo(DayOfWeek.THURSDAY);
        assertThat(c.diasDelPeriodo(1)).isEqualTo(3);
        assertThat(c.diasDelPeriodo(2)).isEqualTo(7);
        // Si el desembolso es el mismo jueves, la primera cuota es el jueves siguiente.
        assertThat(DiaPago.JUEVES.siguienteDespuesDe(f("2026-11-05"))).isEqualTo(f("2026-11-12"));
    }

    @Test
    void quincenalDel15YFinDeMesRespetaFebreroYLosMesesDe31() {
        CalendarioPagos c = CalendarioPagos.de(DiaPago.QUINCE_Y_FIN_DE_MES, f("2027-01-08"), f("2027-01-15"));
        assertThat(c.vencimiento(1)).isEqualTo(f("2027-01-15"));
        assertThat(c.vencimiento(2)).isEqualTo(f("2027-01-31"));
        assertThat(c.vencimiento(3)).isEqualTo(f("2027-02-15"));
        assertThat(c.vencimiento(4)).isEqualTo(f("2027-02-28"));
        assertThat(c.vencimiento(5)).isEqualTo(f("2027-03-15"));
        assertThat(c.vencimiento(6)).isEqualTo(f("2027-03-31"));
        assertThat(c.vencimiento(8)).isEqualTo(f("2027-04-30"));
        assertThat(c.diasDelPeriodo(2)).isEqualTo(16);
        assertThat(c.diasDelPeriodo(4)).isEqualTo(13);
        // Empezando en un fin de mes (febrero bisiesto de 2028).
        CalendarioPagos fin = CalendarioPagos.quincenal(f("2028-02-20"), f("2028-02-29"));
        assertThat(fin.diaPago()).isEqualTo(DiaPago.QUINCE_Y_FIN_DE_MES);
        assertThat(fin.vencimiento(2)).isEqualTo(f("2028-03-15"));
        assertThat(fin.vencimiento(3)).isEqualTo(f("2028-03-31"));
    }

    @Test
    void quincenalDel5Y20SigueIgual() {
        CalendarioPagos c = CalendarioPagos.quincenal(f("2026-10-23"), f("2026-11-05"));
        assertThat(c.diaPago()).isEqualTo(DiaPago.CINCO_Y_VEINTE);
        assertThat(c.vencimiento(2)).isEqualTo(f("2026-11-20"));
        assertThat(c.vencimiento(3)).isEqualTo(f("2026-12-05"));
        assertThat(DiaPago.CINCO_Y_VEINTE.siguienteDespuesDe(f("2026-11-05"))).isEqualTo(f("2026-11-20"));
        assertThat(DiaPago.QUINCE_Y_FIN_DE_MES.siguienteDespuesDe(f("2026-11-20"))).isEqualTo(f("2026-11-30"));
    }

    @Test
    void laFechaDebeCaerEnElDiaPactado() {
        assertThatThrownBy(() -> CalendarioPagos.de(DiaPago.LUNES, f("2026-11-01"), f("2026-11-03")))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("lunes");
        assertThatThrownBy(() -> CalendarioPagos.mensual(f("2026-11-01"), f("2026-11-15")))
                .hasMessageContaining("día 5");
        assertThat(DiaPago.deFecha(Periodicidad.SEMANAL, f("2026-11-07"))).isEmpty(); // sábado
        assertThat(DiaPago.deFecha(Periodicidad.QUINCENAL, f("2026-11-30"))).contains(DiaPago.QUINCE_Y_FIN_DE_MES);
    }
}
