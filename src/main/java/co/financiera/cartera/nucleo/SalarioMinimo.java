package co.financiera.cartera.nucleo;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.TreeMap;

/**
 * Salario mínimo mensual legal vigente (sin auxilio de transporte) por año calendario, de {@code tasas/salario-minimo.csv}
 * (R18-SMMLV, Carlos Pareja, 2026-12-10: el motor toma el valor de una fuente oficial y verificable para el año, no de una
 * constante). Se regenera cada enero con el decreto del año y se redespliega. La tabla no mira el reloj: se consulta con
 * el año del desembolso. Si el año no está, rige el último año conocido anterior (o el primero, si es anterior a todos).
 */
public final class SalarioMinimo {

    /** Recurso del classpath con la tabla vigente. */
    public static final String RECURSO = "tasas/salario-minimo.csv";

    private static final TreeMap<Integer, BigDecimal> POR_ANIO = cargar();

    private SalarioMinimo() {
    }

    /** El salario mínimo que rige en {@code anio}; {@code null} usa el del último año de la tabla. */
    public static BigDecimal de(Integer anio) {
        if (anio == null) {
            return POR_ANIO.lastEntry().getValue();
        }
        Map.Entry<Integer, BigDecimal> e = POR_ANIO.floorEntry(anio);
        return (e != null ? e : POR_ANIO.firstEntry()).getValue();
    }

    private static TreeMap<Integer, BigDecimal> cargar() {
        TreeMap<Integer, BigDecimal> tabla = new TreeMap<>();
        try (var in = SalarioMinimo.class.getClassLoader().getResourceAsStream(RECURSO)) {
            if (in == null) {
                throw new IllegalStateException("Falta el recurso " + RECURSO);
            }
            BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            r.readLine();   // encabezado
            for (String linea = r.readLine(); linea != null; linea = r.readLine()) {
                if (linea.isBlank()) {
                    continue;
                }
                String[] c = linea.split(",", 3);
                tabla.put(Integer.valueOf(c[0].trim()), Calc.bd(c[1].trim()));
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        if (tabla.isEmpty()) {
            throw new IllegalStateException("La tabla " + RECURSO + " está vacía");
        }
        return tabla;
    }
}
