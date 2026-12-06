package co.financiera.cartera.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * La tasa con que se origina el crédito en {@code /simulaciones} y {@code /escenarios}: la del request, la usura
 * certificada del mes del desembolso (NEGOCIO con fechas) o la de la línea. Todo es aditivo: sin fechas ni
 * {@code tasaEA} el API responde la tasa de siempre.
 */
@WebMvcTest(CarteraController.class)
@Import({ServicioCartera.class, PerfilesReglas.class})
class TasaCreditoApiTest {

    static final ObjectMapper JSON = new ObjectMapper();
    /** Desembolso en noviembre de 2026 (usura 88,44 %, resolución 1707); primer vencimiento martes 10 nov. */
    static final String NOVIEMBRE = "\"fechaDesembolso\":\"2026-11-05\",\"primerVencimiento\":\"2026-11-10\"";
    static final String ORIGEN = "origenTasa";
    static final String TASA = "tasaEA";

    @Autowired
    MockMvc mvc;

    static String credito(String perfil, String extra) {
        return """
                {"linea":"CPPU","periodicidad":"SEMANAL","cuotas":104,"valorMoto":"5100000","pagoInicial":"0","perfilReglas":"%s"%s}
                """.formatted(perfil, extra.isEmpty() ? "" : "," + extra);
    }

    JsonNode simular(String cuerpo) throws Exception {
        String r = mvc.perform(post("/api/v1/simulaciones").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JSON.readTree(r).get("resumen");
    }

    JsonNode escenario(String cuerpo) throws Exception {
        String r = mvc.perform(post("/api/v1/escenarios").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JSON.readTree(r);
    }

    static BigDecimal tasa(JsonNode resumen) {
        return new BigDecimal(resumen.get(TASA).asString());
    }

    @Test
    void sinFechasNiTasaUsaLaDeLaLinea() throws Exception {
        JsonNode r = simular(credito("NEGOCIO", ""));
        assertThat(tasa(r)).isEqualByComparingTo("0.8762");
        assertThat(r.get(ORIGEN).get("origen").asString()).isEqualTo("LINEA");
        assertThat(r.get(ORIGEN).has("usuraEA")).isFalse();
    }

    @Test
    void conNegocioYFechasUsaLaUsuraDelMesDelDesembolso() throws Exception {
        JsonNode r = simular(credito("NEGOCIO", NOVIEMBRE));
        assertThat(tasa(r)).isEqualByComparingTo("0.8744");
        JsonNode o = r.get(ORIGEN);
        assertThat(o.get("origen").asString()).isEqualTo("USURA_DEL_MES");
        assertThat(o.get("usuraEA").asString()).isEqualTo("0.8844");
        assertThat(o.get("resolucion").asString()).isEqualTo("1707");
        assertThat(o.get("vigenteDesde").asString()).isEqualTo("2026-11-01");
        assertThat(o.get("vigenteHasta").asString()).isEqualTo("2026-11-30");
        // La cuota sube frente a la tasa de octubre.
        JsonNode octubre = simular(credito("NEGOCIO", ""));
        assertThat(new BigDecimal(r.get("cuotaFinanciera").asString()))
                .isGreaterThan(new BigDecimal(octubre.get("cuotaFinanciera").asString()));
    }

    @Test
    void conExcelLasFechasNoCambianLaTasa() throws Exception {
        JsonNode r = simular(credito("EXCEL", NOVIEMBRE));
        assertThat(tasa(r)).isEqualByComparingTo("0.8762");
        assertThat(r.get(ORIGEN).get("origen").asString()).isEqualTo("LINEA");
    }

    @Test
    void laTasaDelRequestMandaYSeInformaLaUsuraDelMes() throws Exception {
        JsonNode r = simular(credito("NEGOCIO", NOVIEMBRE + ",\"tasaEA\":\"0.8744\""));
        assertThat(tasa(r)).isEqualByComparingTo("0.8744");
        assertThat(r.get(ORIGEN).get("origen").asString()).isEqualTo("SOLICITUD");
        assertThat(r.get(ORIGEN).get("usuraEA").asString()).isEqualTo("0.8844");
        // Sin fechas también vale, sin datos de usura.
        JsonNode sinFechas = simular(credito("NEGOCIO", "\"tasaEA\":\"0.5\""));
        assertThat(tasa(sinFechas)).isEqualByComparingTo("0.5");
        assertThat(sinFechas.get(ORIGEN).has("usuraEA")).isFalse();
    }

    @Test
    void unaTasaPorEncimaDeLaUsuraDelMesSeRechaza() throws Exception {
        mvc.perform(post("/api/v1/simulaciones").contentType(MediaType.APPLICATION_JSON)
                        .content(credito("NEGOCIO", NOVIEMBRE + ",\"tasaEA\":\"0.9\"")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACION"))
                .andExpect(jsonPath("$.detalle.campo").value(TASA))
                .andExpect(jsonPath("$.detalle.usuraEA").value("0.8844"))
                .andExpect(jsonPath("$.detalle.resolucion").value("1707"));
        mvc.perform(post("/api/v1/simulaciones").contentType(MediaType.APPLICATION_JSON)
                        .content(credito("NEGOCIO", "\"tasaEA\":\"0\"")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detalle.campo").value(TASA));
    }

    @Test
    void unMesTodaviaNoCargadoUsaElUltimoYLoAvisa() throws Exception {
        // Un desembolso muy posterior a la tabla (jueves 2099-12-03 → martes 2099-12-08).
        JsonNode r = simular(credito("NEGOCIO", "\"fechaDesembolso\":\"2099-12-03\",\"primerVencimiento\":\"2099-12-08\""));
        assertThat(r.get(ORIGEN).get("origen").asString()).isEqualTo("ULTIMA_USURA_CONOCIDA");
        // Reunión 2-dic-2026: la tasa es la usura menos 1 punto (margen de seguridad de NEGOCIO).
        assertThat(tasa(r)).isEqualByComparingTo(new java.math.BigDecimal(r.get(ORIGEN).get("usuraEA").asString())
                .subtract(new java.math.BigDecimal("0.01")));
        assertThat(r.get("porConfirmar").toString()).contains("aún no está cargada");
    }

    @Test
    void unMesAnteriorALaTablaUsaLaLineaYLoAvisa() throws Exception {
        // Jueves 2020-01-02 → martes 2020-01-07.
        JsonNode r = simular(credito("NEGOCIO", "\"fechaDesembolso\":\"2020-01-02\",\"primerVencimiento\":\"2020-01-07\""));
        assertThat(r.get(ORIGEN).get("origen").asString()).isEqualTo("LINEA");
        assertThat(tasa(r)).isEqualByComparingTo("0.8762");
        assertThat(r.get("porConfirmar").toString()).contains("no hay usura certificada");
    }

    @Test
    void enEscenariosSoloCambiaSiElRequestTraeLaTasa() throws Exception {
        JsonNode sin = escenario("{\"credito\":" + credito("NEGOCIO", NOVIEMBRE) + ",\"incluirAsientos\":false}");
        JsonNode con = escenario("{\"credito\":" + credito("NEGOCIO", NOVIEMBRE + ",\"tasaEA\":\"0.8844\"")
                + ",\"incluirAsientos\":false}");
        BigDecimal tasaSin = new BigDecimal(sin.get("movimientos").get(2).get("tasaPeriodica").asString());
        BigDecimal tasaCon = new BigDecimal(con.get("movimientos").get(2).get("tasaPeriodica").asString());
        assertThat(tasaCon).isGreaterThan(tasaSin);
    }
}
