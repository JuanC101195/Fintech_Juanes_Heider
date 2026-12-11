package co.financiera.cartera.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;

/** Auditoría 2, hallazgo 2: la TIR real (días reales) se compara con la usura y se avisa en porConfirmar. */
@WebMvcTest(CarteraController.class)
@Import({ServicioCartera.class, PerfilesReglas.class})
class AvisoTirSobreUsuraApiTest {

    @Autowired
    MockMvc mvc;

    private JsonNode avisos(String extra) throws Exception {
        String cuerpo = TasaCreditoApiTest.credito("NEGOCIO", TasaCreditoApiTest.NOVIEMBRE + "," + extra);
        String r = mvc.perform(post("/api/v1/simulaciones").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return TasaCreditoApiTest.JSON.readTree(r).get("resumen").get("porConfirmar");
    }

    private static boolean hayAvisoDeUsura(JsonNode avisos) {
        for (JsonNode a : avisos) {
            if (a.asString().startsWith("usura:")) {
                return true;
            }
        }
        return false;
    }

    @Test
    void conLaTasaIgualALaUsuraLaTirRealLaSuperaYSeAvisa() throws Exception {
        // 52 periodos × 7 días = 364 días: con base 360 la EA efectiva sobre capital e interés pasa la usura.
        assertThat(hayAvisoDeUsura(avisos("\"tasaEA\":\"0.8844\""))).isTrue();
    }

    @Test
    void conUnaTasaBajaNoHayAviso() throws Exception {
        assertThat(hayAvisoDeUsura(avisos("\"tasaEA\":\"0.5\""))).isFalse();
    }
}
