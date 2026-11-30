package co.financiera.cartera.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.Yaml;

/**
 * El API ya tiene consumidores (Cartagena): ningún cambio puede romperles lo que ya usan. Compara el contrato actual
 * ({@code docs/openapi.yaml}, que {@link OpenApiTest} mantiene igual al que sirve el API) contra el contrato
 * publicado en producción ({@code docs/openapi-publicado.yaml}) y falla si:
 * <ul>
 *   <li>desaparece una ruta, un método o un código de respuesta;</li>
 *   <li>desaparece un parámetro, o uno opcional (o nuevo) pasa a ser obligatorio;</li>
 *   <li>desaparece un esquema o un campo, o un campo cambia de tipo;</li>
 *   <li>un esquema exige un campo que antes no exigía.</li>
 * </ul>
 * Agregar rutas, parámetros opcionales, esquemas y campos sí se permite.
 *
 * <p>Un cambio que rompe se hace con aviso: la ruta o el campo viejo sigue vivo (con {@code Deprecation}) mientras
 * los consumidores migran, o se abre {@code /api/v2}. Al desplegar a producción se actualiza la línea base:
 * {@code cp docs/openapi.yaml docs/openapi-publicado.yaml} (ver {@code docs/despliegue.md}).
 */
class CompatibilidadApiTest {

    static final Path PUBLICADO = Path.of("docs", "openapi-publicado.yaml");
    static final Set<String> METODOS = Set.of("get", "post", "put", "patch", "delete");

    @Test
    void elContratoActualNoRompeElPublicado() throws IOException {
        List<String> roturas = roturas(leer(PUBLICADO), leer(OpenApiTest.CONTRATO));
        assertThat(roturas)
                .as("Cambios que rompen el contrato publicado (%s). Mantenga lo viejo con Deprecation o abra /api/v2",
                        PUBLICADO)
                .isEmpty();
    }

    @Test
    void detectaLasRoturasTipicas() {
        Map<String, Object> base = new Yaml().load("""
                paths:
                  /a:
                    get:
                      parameters:
                        - {name: x, in: query, required: false}
                      responses: {'200': {}, '400': {}}
                  /b:
                    post:
                      responses: {'200': {}}
                components:
                  schemas:
                    S:
                      type: object
                      properties:
                        f: {type: string}
                        g: {type: integer}
                    T: {type: object}
                """);
        Map<String, Object> actual = new Yaml().load("""
                paths:
                  /a:
                    get:
                      parameters:
                        - {name: x, in: query, required: true}
                        - {name: y, in: query, required: true}
                      responses: {'200': {}}
                components:
                  schemas:
                    S:
                      type: object
                      required: [f]
                      properties:
                        f: {type: integer}
                        h: {type: string}
                """);
        assertThat(roturas(base, actual)).containsExactlyInAnyOrder(
                "ruta quitada: /b",
                "respuesta quitada: GET /a 400",
                "parámetro ahora obligatorio: GET /a x",
                "parámetro nuevo obligatorio: GET /a y",
                "esquema quitado: T",
                "campo quitado: S.g",
                "campo con otro tipo: S.f",
                "campo ahora obligatorio: S.f");
        // Solo agregar no rompe nada.
        assertThat(roturas(base, base)).isEmpty();
    }

    static Map<String, Object> leer(Path p) throws IOException {
        return new Yaml().load(Files.readString(p, StandardCharsets.UTF_8));
    }

    static List<String> roturas(Map<String, Object> base, Map<String, Object> actual) {
        List<String> out = new ArrayList<>();
        Map<String, Object> rutasBase = mapa(base.get("paths"));
        Map<String, Object> rutasActual = mapa(actual.get("paths"));
        rutasBase.forEach((ruta, opsBase) -> {
            if (!rutasActual.containsKey(ruta)) {
                out.add("ruta quitada: " + ruta);
                return;
            }
            Map<String, Object> opsActual = mapa(rutasActual.get(ruta));
            mapa(opsBase).forEach((metodo, opBase) -> {
                if (!METODOS.contains(metodo)) {
                    return;
                }
                String nombre = metodo.toUpperCase() + " " + ruta;
                if (!opsActual.containsKey(metodo)) {
                    out.add("método quitado: " + nombre);
                    return;
                }
                compararOperacion(nombre, mapa(opBase), mapa(opsActual.get(metodo)), out);
            });
        });
        Map<String, Object> esquemasBase = mapa(mapa(base.get("components")).get("schemas"));
        Map<String, Object> esquemasActual = mapa(mapa(actual.get("components")).get("schemas"));
        esquemasBase.forEach((nombre, esqBase) -> {
            if (!esquemasActual.containsKey(nombre)) {
                out.add("esquema quitado: " + nombre);
                return;
            }
            compararEsquema(nombre, mapa(esqBase), mapa(esquemasActual.get(nombre)), out);
        });
        return out;
    }

    private static void compararOperacion(String nombre, Map<String, Object> base, Map<String, Object> actual,
            List<String> out) {
        for (String codigo : mapa(base.get("responses")).keySet()) {
            if (!mapa(actual.get("responses")).containsKey(codigo)) {
                out.add("respuesta quitada: " + nombre + " " + codigo);
            }
        }
        List<Map<String, Object>> paramsBase = lista(base.get("parameters"));
        List<Map<String, Object>> paramsActual = lista(actual.get("parameters"));
        for (Map<String, Object> pb : paramsBase) {
            Map<String, Object> pa = buscar(paramsActual, pb);
            if (pa == null) {
                out.add("parámetro quitado: " + nombre + " " + pb.get("name"));
            } else if (!Boolean.TRUE.equals(pb.get("required")) && Boolean.TRUE.equals(pa.get("required"))) {
                out.add("parámetro ahora obligatorio: " + nombre + " " + pb.get("name"));
            }
        }
        for (Map<String, Object> pa : paramsActual) {
            if (buscar(paramsBase, pa) == null && Boolean.TRUE.equals(pa.get("required"))) {
                out.add("parámetro nuevo obligatorio: " + nombre + " " + pa.get("name"));
            }
        }
    }

    private static void compararEsquema(String nombre, Map<String, Object> base, Map<String, Object> actual,
            List<String> out) {
        Map<String, Object> propsBase = mapa(base.get("properties"));
        Map<String, Object> propsActual = mapa(actual.get("properties"));
        propsBase.forEach((campo, defBase) -> {
            if (!propsActual.containsKey(campo)) {
                out.add("campo quitado: " + nombre + "." + campo);
            } else if (!Objects.equals(firma(mapa(defBase)), firma(mapa(propsActual.get(campo))))) {
                out.add("campo con otro tipo: " + nombre + "." + campo);
            }
        });
        List<Object> requeridosBase = listaSimple(base.get("required"));
        for (Object campo : listaSimple(actual.get("required"))) {
            if (!requeridosBase.contains(campo)) {
                out.add("campo ahora obligatorio: " + nombre + "." + campo);
            }
        }
    }

    /** Lo que define el tipo de un campo: type, format, $ref y el tipo de sus elementos. */
    private static List<Object> firma(Map<String, Object> def) {
        Map<String, Object> items = mapa(def.get("items"));
        return List.of(String.valueOf(def.get("type")), String.valueOf(def.get("format")), String.valueOf(def.get("$ref")),
                String.valueOf(items.get("type")), String.valueOf(items.get("$ref")));
    }

    private static Map<String, Object> buscar(List<Map<String, Object>> params, Map<String, Object> p) {
        return params.stream().filter(x -> Objects.equals(x.get("name"), p.get("name")) && Objects.equals(x.get("in"), p.get("in")))
                .findFirst().orElse(null);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> mapa(Object o) {
        return o instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> lista(Object o) {
        return o instanceof List<?> l ? (List<Map<String, Object>>) l : List.of();
    }

    @SuppressWarnings("unchecked")
    private static List<Object> listaSimple(Object o) {
        return o instanceof List<?> l ? (List<Object>) l : List.of();
    }
}
