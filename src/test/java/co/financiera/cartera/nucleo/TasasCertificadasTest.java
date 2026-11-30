package co.financiera.cartera.nucleo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.StringReader;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** La tabla de usura certificada: usura = 1,5 × IBC con 4 decimales, búsqueda por fecha y validaciones. */
class TasasCertificadasTest {

    static final TasasCertificadas TABLA = TasasCertificadas.delRecurso();

    @Test
    void laUsuraDeNoviembre2026EsLaCertificada() {
        // Resolución 1707: IBC 58,96 % → usura 88,44 % (la del backtesting y la página de contratos).
        var v = TABLA.vigenteEn(LineaCredito.CPPU, LocalDate.of(2026, 11, 19)).orElseThrow();
        assertThat(v.resolucion()).isEqualTo("1707");
        assertThat(v.usura()).isEqualByComparingTo("0.8844");
        assertThat(v.desde()).isEqualTo(LocalDate.of(2026, 11, 1));
        assertThat(v.hasta()).isEqualTo(LocalDate.of(2026, 11, 30));
    }

    @Test
    void lasTasasDelCatalogoSonLaUsuraDeOctubre2026() {
        // El catálogo de líneas trae la usura de octubre de 2026 (resolución 1472) en las 4 líneas.
        LocalDate octubre = LocalDate.of(2026, 10, 15);
        for (LineaCredito l : LineaCredito.values()) {
            var v = TABLA.vigenteEn(l, octubre).orElseThrow();
            assertThat(v.usura()).as(l.name()).isEqualByComparingTo(l.tasaEA());
        }
    }

    @Test
    void cadaLineaTieneSuSerieSinHuecosNiTraslapes() {
        for (LineaCredito l : LineaCredito.values()) {
            var serie = TABLA.vigencias().stream().filter(v -> v.linea() == l).toList();
            assertThat(serie).as(l.name()).isNotEmpty();
            for (int i = 1; i < serie.size(); i++) {
                assertThat(serie.get(i).desde()).as(l + " sin huecos").isEqualTo(serie.get(i - 1).hasta().plusDays(1));
            }
            assertThat(TABLA.ultima(l)).contains(serie.get(serie.size() - 1));
            assertThat(TABLA.primera(l)).contains(serie.get(0));
        }
    }

    @Test
    void fueraDeLaTablaNoHayVigencia() {
        assertThat(TABLA.vigenteEn(LineaCredito.CPPU, LocalDate.of(2020, 1, 1))).isEmpty();
        LocalDate despues = TABLA.ultima(LineaCredito.CPPU).orElseThrow().hasta().plusDays(1);
        assertThat(TABLA.vigenteEn(LineaCredito.CPPU, despues)).isEmpty();
    }

    @Test
    void redondeaLaUsuraACuatroDecimalesHaciaArriba() {
        var t = TasasCertificadas.leer(new StringReader("""
                modalidad,resolucion,desde,hasta,ibc
                CREDITO POPULAR PRODUCTIVO URBANO,1,2026-01-01,2026-01-31,0.5841
                OTRA MODALIDAD,1,2026-01-01,2026-01-31,0.1
                """));
        assertThat(t.vigencias()).hasSize(1);
        // 1,5 × 0,5841 = 0,87615 → 0,8762.
        assertThat(t.vigencias().get(0).usura()).isEqualTo(new BigDecimal("0.8762"));
    }

    @Test
    void rechazaTraslapesEncabezadosYFilasMalas() {
        assertThatThrownBy(() -> TasasCertificadas.leer(new StringReader("""
                modalidad,resolucion,desde,hasta,ibc
                CONSUMO Y ORDINARIO,1,2026-01-01,2026-01-31,0.19
                CONSUMO Y ORDINARIO,2,2026-01-31,2026-02-28,0.19
                """))).hasMessageContaining("traslapadas");
        assertThatThrownBy(() -> TasasCertificadas.leer(new StringReader("a,b\n"))).hasMessageContaining("Encabezado");
        assertThatThrownBy(() -> TasasCertificadas.leer(new StringReader("modalidad,resolucion,desde,hasta,ibc\nx,1,2\n")))
                .hasMessageContaining("5 columnas");
        assertThatThrownBy(() -> TasasCertificadas.leer(new StringReader("""
                modalidad,resolucion,desde,hasta,ibc
                CONSUMO Y ORDINARIO,1,2026-02-01,2026-01-31,0.19
                """))).hasMessageContaining("al revés");
        assertThatThrownBy(() -> TasasCertificadas.leer(new StringReader("""
                modalidad,resolucion,desde,hasta,ibc
                CONSUMO Y ORDINARIO,1,2026-01-01,2026-01-31,0
                """))).hasMessageContaining("positivo");
    }
}
