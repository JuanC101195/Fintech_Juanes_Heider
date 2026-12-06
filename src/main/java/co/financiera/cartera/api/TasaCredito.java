package co.financiera.cartera.api;

import static co.financiera.cartera.api.Decimales.texto;

import co.financiera.cartera.api.Dtos.CreditoRequest;
import co.financiera.cartera.api.Dtos.OrigenTasaDto;
import co.financiera.cartera.nucleo.LineaCredito;
import co.financiera.cartera.nucleo.TasasCertificadas;
import co.financiera.cartera.nucleo.TasasCertificadas.Vigencia;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;

/**
 * La tasa EA con que se origina el crédito del request y de dónde sale:
 * <ol>
 *   <li>{@code SOLICITUD}: la {@code tasaEA} del request. Con {@code fechaDesembolso} no puede superar la usura
 *       certificada de ese mes.</li>
 *   <li>{@code USURA_DEL_MES}: sin {@code tasaEA}, con fechas y si se pide, la usura certificada vigente en la fecha de
 *       desembolso (88,44 % en noviembre de 2026 para CPPU) menos el margen de NEGOCIO (1 punto: 87,44 %).</li>
 *   <li>{@code ULTIMA_USURA_CONOCIDA}: la fecha es posterior al último mes cargado (falta actualizar la tabla); se usa
 *       el último mes y se avisa en {@code porConfirmar}.</li>
 *   <li>{@code LINEA}: la tasa del catálogo de la línea (la de siempre: sin fechas, perfil EXCEL o escenarios).</li>
 * </ol>
 * Nunca mira el reloj: la fecha es la de desembolso que trae el request.
 */
final class TasaCredito {

    static final String SOLICITUD = "SOLICITUD";
    static final String USURA_DEL_MES = "USURA_DEL_MES";
    static final String ULTIMA_USURA_CONOCIDA = "ULTIMA_USURA_CONOCIDA";
    static final String LINEA = "LINEA";
    static final String CAMPO_TASA = "tasaEA";

    static final TasasCertificadas TABLA = TasasCertificadas.delRecurso();

    /** La tasa resuelta, su origen y, si se usó la tabla, el aviso para {@code porConfirmar}. */
    record Resuelta(BigDecimal tasaEA, OrigenTasaDto origen, Optional<String> aviso) {
    }

    private TasaCredito() {
    }

    /**
     * @param usarUsuraPorDefecto si, sin {@code tasaEA}, se toma la usura del mes del desembolso (simulaciones con
     *                            perfil NEGOCIO); si no, la de la línea
     * @param desembolso          fecha de desembolso del request, o {@code null} si no trae fechas
     * @param margenUsura         puntos porcentuales que se restan a la usura cuando el motor la elige (reunión 2-dic-2026:
     *                            «restar un punto a la usura traída por la API»); no toca la tasaEA que manda el request
     */
    static Resuelta resolver(CreditoRequest c, LineaCredito linea, LocalDate desembolso, boolean usarUsuraPorDefecto,
            BigDecimal margenUsura) {
        BigDecimal margen = margenUsura == null ? BigDecimal.ZERO : margenUsura.movePointLeft(2);
        Optional<Vigencia> vigente = desembolso == null ? Optional.empty() : TABLA.vigenteEn(linea, desembolso);
        if (c.tasaEA() != null) {
            BigDecimal tasa = Decimales.tasa(c.tasaEA(), CAMPO_TASA);
            vigente.ifPresent(v -> {
                if (tasa.compareTo(v.usura()) > 0) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, ApiException.VALIDACION, "tasaEA " + texto(tasa)
                            + " supera la usura certificada de " + texto(v.usura()) + " vigente el " + desembolso
                            + " (resolución " + v.resolucion() + ")",
                            Map.of("campo", CAMPO_TASA, "usuraEA", texto(v.usura()), "resolucion", v.resolucion()));
                }
            });
            return new Resuelta(tasa, origen(SOLICITUD, vigente.orElse(null)), Optional.empty());
        }
        if (!usarUsuraPorDefecto || desembolso == null) {
            return new Resuelta(linea.tasaEA(), origen(LINEA, null), Optional.empty());
        }
        if (vigente.isPresent()) {
            return new Resuelta(vigente.get().usura().subtract(margen), origen(USURA_DEL_MES, vigente.get()), Optional.empty());
        }
        Optional<Vigencia> ultima = TABLA.ultima(linea).filter(v -> desembolso.isAfter(v.hasta()));
        if (ultima.isPresent()) {
            Vigencia v = ultima.get();
            return new Resuelta(v.usura().subtract(margen), origen(ULTIMA_USURA_CONOCIDA, v), Optional.of("tasaEA: la usura certificada de "
                    + desembolso.getYear() + "-" + String.format("%02d", desembolso.getMonthValue())
                    + " aún no está cargada en el motor; se usó la última conocida (" + texto(v.usura()) + ", vigente de "
                    + v.desde() + " a " + v.hasta() + "). Mande tasaEA para fijarla"));
        }
        // Fecha anterior a la tabla: la tasa de la línea, con aviso.
        return new Resuelta(linea.tasaEA(), origen(LINEA, null), Optional.of("tasaEA: no hay usura certificada cargada para "
                + desembolso + "; se usó la tasa de la línea (" + texto(linea.tasaEA()) + ")"));
    }

    private static OrigenTasaDto origen(String origen, Vigencia v) {
        return v == null ? new OrigenTasaDto(origen, null, null, null, null)
                : new OrigenTasaDto(origen, texto(v.usura()), v.resolucion(), v.desde().toString(), v.hasta().toString());
    }
}
