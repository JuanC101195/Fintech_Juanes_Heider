package co.financiera.cartera.nucleo;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Interés bancario corriente certificado por la Superintendencia Financiera, mes a mes, por línea de crédito, y la
 * usura que sale de él (1,5 × IBC, redondeada a 4 decimales: 0,5896 → 0,8844). Es la tasa máxima legal con que se
 * puede originar un crédito en esa fecha.
 *
 * <p>Los datos vienen de {@code tasas/usura-certificada.csv} (lo regenera {@code herramientas/actualizar_usura.py}
 * desde datos.gov.co). La tabla no mira el reloj: siempre se consulta con una fecha dada (la de desembolso).
 */
public final class TasasCertificadas {

    /** Recurso del classpath con la tabla vigente. */
    public static final String RECURSO = "tasas/usura-certificada.csv";

    private static final BigDecimal UNO_Y_MEDIO = new BigDecimal("1.5");
    private static final int DECIMALES_USURA = 4;

    /** Modalidad de la Superfinanciera de cada línea del catálogo. */
    static final Map<String, LineaCredito> MODALIDADES = Map.of(
            "CREDITO POPULAR PRODUCTIVO URBANO", LineaCredito.CPPU,
            "CREDITO POPULAR PRODUCTIVO RURAL", LineaCredito.CPPR,
            "CONSUMO BAJO MONTO", LineaCredito.BAJO_MONTO,
            "CONSUMO Y ORDINARIO", LineaCredito.ORDINARIO);

    /**
     * Un mes (o periodo) certificado para una línea.
     *
     * @param ibc interés bancario corriente efectivo anual, como fracción (0,5896 = 58,96 %)
     */
    public record Vigencia(LineaCredito linea, String resolucion, LocalDate desde, LocalDate hasta, BigDecimal ibc) {

        public Vigencia {
            Objects.requireNonNull(linea, "linea");
            Objects.requireNonNull(desde, "desde");
            Objects.requireNonNull(hasta, "hasta");
            Objects.requireNonNull(ibc, "ibc");
            if (hasta.isBefore(desde)) {
                throw new IllegalArgumentException("Vigencia al revés: " + desde + " a " + hasta);
            }
            if (ibc.signum() <= 0) {
                throw new IllegalArgumentException("El IBC debe ser positivo: " + ibc);
            }
        }

        /** Tasa de usura: 1,5 × IBC con 4 decimales (la que se publica como 88,44 %). */
        public BigDecimal usura() {
            return ibc.multiply(UNO_Y_MEDIO).setScale(DECIMALES_USURA, RoundingMode.HALF_UP);
        }

        public boolean cubre(LocalDate fecha) {
            return !fecha.isBefore(desde) && !fecha.isAfter(hasta);
        }
    }

    private final List<Vigencia> vigencias;

    public TasasCertificadas(List<Vigencia> vigencias) {
        List<Vigencia> ordenadas = new ArrayList<>(vigencias);
        ordenadas.sort(Comparator.comparing((Vigencia v) -> v.linea().ordinal()).thenComparing(Vigencia::desde));
        for (int i = 1; i < ordenadas.size(); i++) {
            Vigencia a = ordenadas.get(i - 1);
            Vigencia b = ordenadas.get(i);
            if (a.linea() == b.linea() && !b.desde().isAfter(a.hasta())) {
                throw new IllegalArgumentException("Vigencias traslapadas en " + a.linea() + ": " + a.desde() + " a "
                        + a.hasta() + " y " + b.desde() + " a " + b.hasta());
            }
        }
        this.vigencias = List.copyOf(ordenadas);
    }

    /** La tabla empaquetada en el jar ({@link #RECURSO}). */
    public static TasasCertificadas delRecurso() {
        try (InputStream in = TasasCertificadas.class.getClassLoader().getResourceAsStream(RECURSO)) {
            if (in == null) {
                throw new IllegalStateException("No está el recurso " + RECURSO);
            }
            return leer(new InputStreamReader(in, StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Lee el CSV {@code modalidad,resolucion,desde,hasta,ibc}; las modalidades que no son del catálogo se ignoran. */
    public static TasasCertificadas leer(Reader reader) {
        List<Vigencia> out = new ArrayList<>();
        try (BufferedReader r = new BufferedReader(reader)) {
            String encabezado = r.readLine();
            if (encabezado == null || !encabezado.strip().equals("modalidad,resolucion,desde,hasta,ibc")) {
                throw new IllegalArgumentException("Encabezado inesperado en la tabla de usura: " + encabezado);
            }
            String linea;
            int n = 1;
            while ((linea = r.readLine()) != null) {
                n++;
                if (linea.isBlank()) {
                    continue;
                }
                String[] c = linea.split(",", -1);
                if (c.length != 5) {
                    throw new IllegalArgumentException("Fila " + n + " de la tabla de usura sin 5 columnas: " + linea);
                }
                LineaCredito lc = MODALIDADES.get(c[0].strip());
                if (lc != null) {
                    out.add(new Vigencia(lc, c[1].strip(), LocalDate.parse(c[2].strip()), LocalDate.parse(c[3].strip()),
                            new BigDecimal(c[4].strip())));
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return new TasasCertificadas(out);
    }

    /** La vigencia de la línea que cubre la fecha, si la tabla la tiene. */
    public Optional<Vigencia> vigenteEn(LineaCredito linea, LocalDate fecha) {
        Objects.requireNonNull(fecha, "fecha");
        return vigencias.stream().filter(v -> v.linea() == linea && v.cubre(fecha)).findFirst();
    }

    /** La última vigencia cargada de la línea (la más reciente). */
    public Optional<Vigencia> ultima(LineaCredito linea) {
        return vigencias.stream().filter(v -> v.linea() == linea).reduce((a, b) -> b);
    }

    /** La primera vigencia cargada de la línea. */
    public Optional<Vigencia> primera(LineaCredito linea) {
        return vigencias.stream().filter(v -> v.linea() == linea).findFirst();
    }

    public List<Vigencia> vigencias() {
        return vigencias;
    }
}
