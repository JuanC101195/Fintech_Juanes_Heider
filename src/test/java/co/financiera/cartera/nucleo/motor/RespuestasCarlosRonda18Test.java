package co.financiera.cartera.nucleo.motor;

import static co.financiera.cartera.nucleo.Calc.bd;
import static org.assertj.core.api.Assertions.assertThat;

import co.financiera.cartera.nucleo.Calc;
import co.financiera.cartera.nucleo.Operacion;
import co.financiera.cartera.nucleo.ParametrosProducto;
import co.financiera.cartera.nucleo.motor.Instruccion.CierrePorRecuperacion;
import co.financiera.cartera.nucleo.motor.Instruccion.PagoContractual;
import co.financiera.cartera.nucleo.motor.Instruccion.SinPago;
import co.financiera.cartera.nucleo.motor.Instruccion.TipoRecuperacion;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Respuestas de Carlos Pareja a la ronda 18 (2026-12-10, D102): la cobranza de 25.000 se cobra desde el día siguiente al
 * vencimiento, junto con la mora (R18-COBRANZA-DESDE-CUANDO), y el excedente de la retoma es una cuenta por pagar íntegra
 * al deudor (R18-RETOMA-FASECOLDA).
 */
class RespuestasCarlosRonda18Test {

    private static final ParametrosProducto P = ParametrosProducto.replicaExcel();
    private static final BigDecimal CARGO = bd(25_000);
    private final MotorCartera motor = new MotorCartera();

    private static ReglasNegocio negocio() {
        // D91 sin efecto desde el 2-dic: el cargo es por la cuota del periodo. El contador va por periodos como en D88.
        return ReglasNegocioConfiguradaTest.negocio().conAlcanceCobranzaPorCuota(ReglasNegocio.AlcanceCobranzaPorCuota.CUOTA_DEL_PERIODO)
                .conContadorVencidasPorCociente(false);
    }

    private static Movimiento fila(List<Movimiento> m, int periodo) {
        return m.stream().filter(x -> x.periodo() == periodo).findFirst().orElseThrow();
    }

    private static Escenario escenario() {
        return new Escenario(Operacion.ejemploExcel(), P);
    }

    @Test
    void negocioCobraDesdeElDiaSiguienteYElExcelNo() {
        assertThat(ReglasNegocioConfiguradaTest.negocio().cobranzaDesdeDiaSiguiente()).isTrue();
        assertThat(ReglasNegocio.EXCEL.cobranzaDesdeDiaSiguiente()).isFalse();
    }

    @Test
    void laCuotaSinPagoCausaElCargoEnLaFilaSiguienteJuntoConLaMora() {
        List<Movimiento> m = motor.ejecutar(escenario().en(2, new SinPago(true)).conReglas(negocio()));
        assertThat(fila(m, 2).cobranzaCausada()).as("fila del vencimiento").isZero();
        assertThat(fila(m, 3).cobranzaCausada()).as("fila siguiente").isEqualByComparingTo(CARGO);
        assertThat(fila(m, 3).interesMora()).as("la mora corre en la misma fila").isPositive();
        // Una sola vez: la cuota 3 se paga completa y a tiempo, no hay un segundo cargo.
        assertThat(fila(m, 4).cobranzaCausada()).isZero();
    }

    @Test
    void conElCargoDesdeElDiaSiguienteTodoSeCobraUnaSolaVezPorCuotaAtrasada() {
        List<Movimiento> m = motor.ejecutar(escenario().entre(1, 3, new SinPago(true)).conReglas(negocio()));
        assertThat(fila(m, 1).cobranzaCausada()).isZero();
        for (int periodo = 2; periodo <= 4; periodo++) {
            assertThat(fila(m, periodo).cobranzaCausada()).as("fila %d", periodo).isEqualByComparingTo(CARGO);
        }
        assertThat(fila(m, 5).cobranzaCausada()).isZero();
    }

    @Test
    void elPagoConUnDiaDeAtrasoCausaElCargoEnLaFilaSiguiente() {
        List<Movimiento> m = motor.ejecutar(escenario().en(2, new PagoContractual(1)).conReglas(negocio()));
        assertThat(fila(m, 2).cobranzaCausada()).isZero();
        assertThat(fila(m, 3).cobranzaCausada()).isEqualByComparingTo(CARGO);
        assertThat(fila(m, 3).pagoCobranza()).as("va primero en la prelación").isEqualByComparingTo(CARGO);
    }

    @Test
    void elCreditoAlDiaNuncaCausaCobranza() {
        List<Movimiento> m = motor.ejecutar(escenario().conReglas(negocio()));
        assertThat(m.stream().map(Movimiento::cobranzaCausada).reduce(Calc.CERO, Calc::sumar)).isZero();
    }

    @Test
    void elExcelNoCambia() {
        List<Movimiento> m = motor.ejecutar(escenario().en(2, new SinPago(true)).conReglas(negocio().conCobranzaDesdeDiaSiguiente(false)));
        assertThat(fila(m, 2).cobranzaCausada()).as("en la fila del vencimiento (D88)").isEqualByComparingTo(CARGO);
    }

    @Test
    void reanudarDesdeUnaInstantaneaTrasElVencimientoNoPierdeElCargoPendiente() {
        ReglasNegocio reglas = negocio();
        Escenario e = escenario().en(2, new SinPago(true)).conReglas(reglas);
        List<Movimiento> completa = motor.ejecutar(e);
        List<Movimiento> hastaLa2 = new ArrayList<>();
        Instantanea cierre2 = motor.ejecutarHasta(e, 2, hastaLa2::add);
        assertThat(cierre2.cobranzaDiferida()).isEqualByComparingTo(CARGO);
        // La instantánea pasa por su formato de texto, como cuando se guarda.
        Instantanea leida = FormatoInstantanea.leer(FormatoInstantanea.escribir(cierre2));
        assertThat(leida.cobranzaDiferida()).isEqualByComparingTo(CARGO);
        List<Movimiento> resto = motor.ejecutarDesde(leida, reglas, e::instruccionesDe);
        assertThat(fila(resto, 3).cobranzaCausada()).isEqualByComparingTo(fila(completa, 3).cobranzaCausada());
        assertThat(fila(resto, 3).cobranzaCausada()).isEqualByComparingTo(CARGO);
    }

    @Test
    void laRetomaConValorMayorQueLaDeudaDejaElExcedenteComoCuentaPorPagarAlDeudor() {
        List<Movimiento> m = motor.ejecutar(escenario().en(2, new CierrePorRecuperacion(TipoRecuperacion.RETOMA, bd(60_000_000)))
                .conReglas(negocio()));
        Movimiento cierre = fila(m, 2);
        assertThat(cierre.cxpDeudor()).as("el excedente íntegro, sin que la financiera se quede con nada").isPositive();
        assertThat(cierre.cxcFondoGarantias()).isZero();
    }
}
