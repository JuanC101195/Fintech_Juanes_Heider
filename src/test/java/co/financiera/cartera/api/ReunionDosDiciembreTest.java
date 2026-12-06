package co.financiera.cartera.api;

import static org.assertj.core.api.Assertions.assertThat;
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
}
