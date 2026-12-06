package co.financiera.cartera.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import co.financiera.cartera.api.PerfilesReglas.Perfil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/** Reglas acordadas en la reunión del 2-dic-2026 con Carlos Pareja (auditoría legal): validaciones del API. */
@WebMvcTest(CarteraController.class)
@Import({ServicioCartera.class, PerfilesReglas.class})
class ReunionDosDiciembreTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    PerfilesReglas perfiles;

    @Test
    void negocioUsaBase365YLaCobranzaPorCuotaDelPeriodo() {
        var r = perfiles.reglas(Perfil.NEGOCIO);
        assertThat(r.baseDiasAnio()).isEqualTo(365);
        assertThat(r.alcanceCobranzaPorCuota().name()).isEqualTo("CUOTA_DEL_PERIODO");
    }

    @Test
    void elCreditoPopularProductivoNoPasaDeSeisSmmlv() throws Exception {
        String cuerpo = "{\"linea\":\"CPPU\",\"periodicidad\":\"SEMANAL\",\"cuotas\":60,\"valorMoto\":\"%s\",\"pagoInicial\":\"0\",\"perfilReglas\":\"%s\"}";
        mvc.perform(post("/api/v1/simulaciones").contentType(MediaType.APPLICATION_JSON)
                .content(cuerpo.formatted("9000000", "NEGOCIO"))).andExpect(status().isOk());
        mvc.perform(post("/api/v1/simulaciones").contentType(MediaType.APPLICATION_JSON)
                .content(cuerpo.formatted("10600000", "NEGOCIO")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"))
                .andExpect(jsonPath("$.detalle.campo").value("valorMoto"));
        // El Excel (réplica) no valida el tope.
        mvc.perform(post("/api/v1/simulaciones").contentType(MediaType.APPLICATION_JSON)
                .content(cuerpo.formatted("10600000", "EXCEL"))).andExpect(status().isOk());
    }

    @Test
    void elAbonoExtraExigeQueElClienteEligiaQueBaja() throws Exception {
        mvc.perform(post("/api/v1/escenarios").contentType(MediaType.APPLICATION_JSON)
                .content("{\"credito\":{\"cuotas\":104},\"instrucciones\":[{\"periodo\":10,\"tipo\":\"ABONO_EXTRA\",\"valor\":\"500000\"}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalle.campo").value("modalidad"));
    }

    /** Excedente de la última cuota: se recibe completo, el crédito se cancela y el sobrante queda por devolver (R8). */
    @Test
    void elExcedenteDeLaUltimaCuotaQuedaComoCuentaPorPagarAlCliente() throws Exception {
        mvc.perform(post("/api/v1/escenarios").contentType(MediaType.APPLICATION_JSON)
                .content("{\"credito\":{\"cuotas\":10,\"valorMoto\":\"5000000\"},\"perfilReglas\":\"NEGOCIO\","
                        + "\"instrucciones\":[{\"periodo\":10,\"tipo\":\"PAGO_VALOR\",\"valor\":\"9000000\"}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resumen.estadoFinal").value("CANCELADO"))
                .andExpect(jsonPath("$.movimientos[10].saldoFinal").value("0"))
                // 9.000.000 pagados - 686.946 exigibles = 8.313.054 por devolver
                .andExpect(jsonPath("$.movimientos[10].sobranteCliente").value(startsWith("8313054")))
                .andExpect(jsonPath("$.movimientos[9].sobranteCliente").doesNotExist());
    }

    /** La mora corre desde el día siguiente al vencimiento, sin gracia: periodo 1 sin pago, mora desde el 2 (tasa periódica). */
    @Test
    void laMoraSeCausaDesdeElPeriodoSiguienteAlVencimientoSinGracia() throws Exception {
        String r = mvc.perform(post("/api/v1/escenarios").contentType(MediaType.APPLICATION_JSON)
                .content("{\"credito\":{\"cuotas\":10,\"valorMoto\":\"5000000\"},\"perfilReglas\":\"NEGOCIO\","
                        + "\"instrucciones\":[{\"periodo\":1,\"tipo\":\"SIN_PAGO\"}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.movimientos[1].estado").value("EN_MORA"))
                .andExpect(jsonPath("$.movimientos[1].interesMora").value("0"))
                .andReturn().getResponse().getContentAsString();
        var n = new com.fasterxml.jackson.databind.ObjectMapper().readTree(r);
        var vencido = new java.math.BigDecimal(n.at("/movimientos/1/capitalVencido").asText());
        var mora = new java.math.BigDecimal(n.at("/movimientos/2/interesMora").asText());
        // Mora del periodo 2 = capital vencido al cierre del 1 x tasa periódica semanal (EA 87,44 %), sin días de gracia.
        var esperada = vencido.multiply(new java.math.BigDecimal(
                Math.pow(1.8744, 1.0 / 52) - 1 + ""), java.math.MathContext.DECIMAL64);
        assertThat(mora).isPositive();
        assertThat(mora.subtract(esperada).abs()).isLessThan(new java.math.BigDecimal("50"));
    }
}
