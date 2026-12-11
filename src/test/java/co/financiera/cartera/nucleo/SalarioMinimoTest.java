package co.financiera.cartera.nucleo;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** R18-SMMLV (Carlos Pareja, 2026-12-10): el salario mínimo sale de la tabla por año. */
class SalarioMinimoTest {

    @Test
    void en2026RigeElValorConfirmado() {
        assertThat(SalarioMinimo.de(2026)).isEqualByComparingTo("1750905");
    }

    @Test
    void sinAnioOConUnAnioSinPublicarRigeElUltimoConocido() {
        assertThat(SalarioMinimo.de(null)).isEqualByComparingTo("1750905");
        assertThat(SalarioMinimo.de(2027)).isEqualByComparingTo("1750905");
        assertThat(SalarioMinimo.de(2020)).isEqualByComparingTo("1750905");
    }
}
