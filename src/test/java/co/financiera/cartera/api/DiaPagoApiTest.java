package co.financiera.cartera.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * D94 en el API: {@code credito.diaPago} (opcional) y sus opciones en el catálogo para el menú. Sin {@code diaPago}
 * el día sale de {@code primerVencimiento}, como siempre.
 */
@WebMvcTest(CarteraController.class)
@Import({ServicioCartera.class, PerfilesReglas.class})
class DiaPagoApiTest {

    static final ObjectMapper JSON = new ObjectMapper();
    static final String SIMULACIONES = "/api/v1/simulaciones";

    @Autowired
    MockMvc mvc;

    static String credito(String periodicidad, int cuotas, String extra) {
        return """
                {"linea":"CPPU","periodicidad":"%s","cuotas":%d,"valorMoto":"5100000","pagoInicial":"0","perfilReglas":"NEGOCIO",%s}
                """.formatted(periodicidad, cuotas, extra);
    }

    JsonNode simular(String cuerpo) throws Exception {
        return JSON.readTree(mvc.perform(post(SIMULACIONES).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    @Test
    void elCatalogoTraeLasOpcionesDelMenuPorPeriodicidad() throws Exception {
        JsonNode cat = JSON.readTree(mvc.perform(get("/api/v1/catalogo")).andReturn().getResponse().getContentAsString());
        JsonNode pers = cat.get("periodicidades");
        for (JsonNode p : pers) {
            JsonNode dias = p.get("diasPago");
            switch (p.get("codigo").asString()) {
                case "SEMANAL" -> {
                    assertThat(dias).hasSize(5);
                    assertThat(dias.get(0).get("codigo").asString()).isEqualTo("LUNES");
                    assertThat(dias.get(1).get("porDefecto").asBoolean()).isTrue();
                    assertThat(dias.get(2).get("nombre").asString()).isEqualTo("Miércoles");
                }
                case "QUINCENAL" -> {
                    assertThat(dias).hasSize(2);
                    assertThat(dias.get(1).get("codigo").asString()).isEqualTo("QUINCE_Y_FIN_DE_MES");
                    assertThat(dias.get(1).get("nombre").asString()).isEqualTo("El 15 y el último día de cada mes");
                }
                case "MENSUAL" -> assertThat(dias.get(0).get("codigo").asString()).isEqualTo("CINCO");
                default -> throw new AssertionError(p);
            }
        }
    }

    @Test
    void conDiaPagoYDesembolsoElMotorCalculaLaPrimeraFecha() throws Exception {
        // Desembolso lunes 2 nov 2026, paga los jueves: primera cuota el jueves 5 (3 días, prorrateada).
        JsonNode r = simular(credito("SEMANAL", 104, "\"fechaDesembolso\":\"2026-11-02\",\"diaPago\":\"jueves\""));
        JsonNode fechas = r.get("resumen").get("prorrateoPrimeraCuota");
        assertThat(fechas.get("primerVencimiento").asString()).isEqualTo("2026-11-05");
        assertThat(fechas.get("diasPrimerPeriodo").asInt()).isEqualTo(3);
        assertThat(fechas.get("diaPago").asString()).isEqualTo("JUEVES");
    }

    @Test
    void sinDiaPagoSeDeduceDeLaPrimeraFechaComoSiempre() throws Exception {
        JsonNode martes = simular(credito("SEMANAL", 104, "\"fechaDesembolso\":\"2026-10-29\",\"primerVencimiento\":\"2026-11-03\""));
        assertThat(martes.get("resumen").get("prorrateoPrimeraCuota").get("diaPago").asString()).isEqualTo("MARTES");
        JsonNode viernes = simular(credito("SEMANAL", 104, "\"fechaDesembolso\":\"2026-11-02\",\"primerVencimiento\":\"2026-11-06\""));
        assertThat(viernes.get("resumen").get("prorrateoPrimeraCuota").get("diaPago").asString()).isEqualTo("VIERNES");
    }

    @Test
    void quincenalDel15YFinDeMes() throws Exception {
        JsonNode r = simular(credito("QUINCENAL", 48, "\"fechaDesembolso\":\"2026-11-03\",\"diaPago\":\"QUINCE_Y_FIN_DE_MES\""));
        assertThat(r.get("resumen").get("prorrateoPrimeraCuota").get("primerVencimiento").asString()).isEqualTo("2026-11-15");
        JsonNode plan = r.get("plan");
        assertThat(plan).hasSize(48);
        // Mismo crédito con el 5 y el 20: el desembolso es el 3, así que vence el 5.
        JsonNode cincoVeinte = simular(credito("QUINCENAL", 48, "\"fechaDesembolso\":\"2026-11-03\",\"diaPago\":\"CINCO_Y_VEINTE\""));
        assertThat(cincoVeinte.get("resumen").get("prorrateoPrimeraCuota").get("primerVencimiento").asString())
                .isEqualTo("2026-11-05");
    }

    @Test
    void unDiaQueNoEsDeLaPeriodicidadOUnaFechaQueNoCaeEnElDiaSonValidacion() throws Exception {
        mvc.perform(post(SIMULACIONES).contentType(MediaType.APPLICATION_JSON)
                        .content(credito("MENSUAL", 24, "\"fechaDesembolso\":\"2026-11-02\",\"diaPago\":\"MARTES\"")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalle.campo").value("diaPago"))
                .andExpect(jsonPath("$.detalle.valoresValidos[0]").value("CINCO"));
        mvc.perform(post(SIMULACIONES).contentType(MediaType.APPLICATION_JSON)
                        .content(credito("SEMANAL", 104, "\"fechaDesembolso\":\"2026-11-02\",\"diaPago\":\"SABADO\"")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detalle.campo").value("diaPago"));
        mvc.perform(post(SIMULACIONES).contentType(MediaType.APPLICATION_JSON)
                        .content(credito("SEMANAL", 104,
                                "\"fechaDesembolso\":\"2026-11-02\",\"primerVencimiento\":\"2026-11-03\",\"diaPago\":\"JUEVES\"")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalle.campo").value("primerVencimiento"));
    }

    @Test
    void enEscenariosElCalendarioUsaElDiaPactado() throws Exception {
        String cuerpo = "{\"credito\":" + credito("SEMANAL", 104, "\"fechaDesembolso\":\"2026-11-02\",\"diaPago\":\"LUNES\"")
                + ",\"incluirAsientos\":false}";
        JsonNode r = JSON.readTree(mvc.perform(post("/api/v1/escenarios").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        // Lunes 2 → lunes 9: la primera cuota es un periodo completo de 7 días.
        assertThat(r.get("resumen").get("prorrateoPrimeraCuota").get("primerVencimiento").asString()).isEqualTo("2026-11-09");
        assertThat(r.get("resumen").get("prorrateoPrimeraCuota").get("diasPrimerPeriodo").asInt()).isEqualTo(7);
    }
}
