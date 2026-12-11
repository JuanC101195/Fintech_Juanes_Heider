import { readFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { describe, expect, it, vi } from 'vitest'
import { columnasDe } from './Comparador'
import { previsualizacion } from './escenarios'
import { ENCABEZADOS, construirLibro } from './exportar'
import { cop } from './formato'
import { envioDe, guardarEnLaNube } from './nube'
import { BLOQUES, BLOQUES_ABIERTOS, CODIGO_PENDIENTE, completitudPorBloque, PREGUNTAS, RESPONDIDAS, TODAS } from './preguntas'
import { ajustesDe, avance, estaCompleta, type Estado } from './respuestas'

describe('preguntas', () => {
  it('tienen identificadores únicos y bloques válidos', () => {
    const ids = TODAS.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of TODAS) expect(BLOQUES).toContain(p.bloque)
  })

  it('las respondidas por negocio salen del cuestionario y ningún bloque queda vacío', () => {
    expect(RESPONDIDAS.length + PREGUNTAS.length).toBe(TODAS.length)
    expect(RESPONDIDAS.map((p) => p.id)).toEqual(expect.arrayContaining(['P1', 'P7', 'A1', 'A2', 'C4', 'PTOPE', 'S3', 'X4']))
    for (const p of PREGUNTAS) expect(p.respondida, p.id).toBeUndefined()
    for (const p of RESPONDIDAS) expect(p.respondida!.referencia, p.id).toMatch(/^(P-\d{2}|Excel|Respuestas 20 oct|Ronda 3|Ronda 4|Ronda 5|Ronda 6|Ronda 7|Ronda 8|Ronda 9|Rondas 10 y 11|Ronda 12|Ronda 13|Rondas 14 y 15|Reunión 2 dic|Ronda 18|Ronda 19|Documento 19 nov|Documento 22 oct)/)
    for (const b of BLOQUES_ABIERTOS) expect(PREGUNTAS.some((p) => p.bloque === b), b).toBe(true)
    expect(BLOQUES_ABIERTOS.every((b) => (BLOQUES as readonly string[]).includes(b))).toBe(true)
  })

  it('las rondas 5 y 6 quedaron respondidas el 22 de octubre y las rondas 7 y 8 también quedaron respondidas y las rondas 9 y 10 dejan abiertas 3 y 5', () => {
    const ronda56 = TODAS.filter((p) => p.id.startsWith('P5-') || p.id.startsWith('R6-'))
    expect(ronda56).toHaveLength(10)
    for (const p of ronda56) {
      expect(p.respondida, p.id).toBeDefined()
      expect(p.respondida!.fecha, p.id).toBe('22 oct 2026')
    }
    // Las 7 respondidas con seguridad no llevan salvedad.
    const seguras = ['P5-PRORRATEO', 'P5-PAGO-ANTES-PRIMERA', 'P5-CASO13', 'P5-USURA-DIA', 'P5-COSTO-DACION', 'R6-LIMITE-CORTO', 'R6-RECUP-AUTO']
    for (const id of seguras) {
      const p = ronda56.find((x) => x.id === id)!
      expect(p.respondida!.nota, id).toBeUndefined()
      expect(p.respondida!.reemplazadaPor, id).toBeUndefined()
      expect(p.respondida!.referencia, id).toBe(id.startsWith('P5-') ? 'Ronda 5' : 'Ronda 6')
    }
    // Las 2 que Diego marcó pendientes se reformulan en la ronda 7.
    expect(ronda56.find((p) => p.id === 'R6-COBRANZA-ACTIVA')!.respondida!.reemplazadaPor).toBe('R7-COBRANZA-ACTIVA')
    expect(ronda56.find((p) => p.id === 'R6-RECUP-VS-CASO11')!.respondida!.reemplazadaPor).toBe('R7-RECUP-VS-CASO11')
    for (const id of ['R6-COBRANZA-ACTIVA', 'R6-RECUP-VS-CASO11']) expect(ronda56.find((p) => p.id === id)!.respondida!.nota, id).toMatch(/^Pendiente: /)

    const ronda7 = TODAS.filter((p) => p.id.startsWith('R7-'))
    expect(ronda7.map((p) => p.respondida?.referencia)).toEqual(['Ronda 7', 'Ronda 7'])
    for (const p of ronda7) expect(p.respondida!.nota, p.id).toBeUndefined()

    const ronda8 = TODAS.filter((p) => p.id.startsWith('R8-'))
    expect(ronda8).toHaveLength(4)
    for (const p of ronda8) {
      expect(p.respondida!.referencia, p.id).toBe('Ronda 8')
      expect(p.respondida!.fecha, p.id).toBe('28 oct 2026')
      expect(p.respondida!.nota, p.id).toBeUndefined()
    }

    const ronda9 = TODAS.filter((p) => p.id.startsWith('R9-'))
    expect(ronda9.map((p) => p.id)).toEqual(['R9-COBRO-MOMENTO', 'R9-SEGURO-TODO-RIESGO', 'R9-SERVICIOS-AL-PONERSE-AL-DIA'])
    for (const p of ronda9) {
      expect(p.respondida!.referencia, p.id).toBe('Ronda 9')
      expect(p.respondida!.fecha, p.id).toBe('30 oct 2026')
      expect(p.respondida!.nota, p.id).toBeUndefined()
    }
    expect(ronda9[1].respondida!.respuesta).toContain('0,3 %')

    // Las rondas 10 y 11 que Diego respondió el 31 oct (D65 a D69) salen del cuestionario; sus detalles van a la ronda 12.
    const ronda1011 = ['R10-VALOR-COBRANZA', 'R10-PRIMERA-CUOTA', 'R10-MARCA-RECUPERACION', 'R11-BASE-FINANCIACION-INICIAL', 'R11-PERIODIZACION-SEGURO', 'R11-CONTABILIDAD-SEGURO-IVA']
    for (const id of ronda1011) {
      const p = TODAS.find((x) => x.id === id)!
      expect(p.respondida!.referencia, id).toBe('Rondas 10 y 11')
      expect(p.respondida!.fecha, id).toBe('31 oct 2026')
      // La primera cuota ya no tiene salvedad (la ronda 13 cerró sus supuestos) y la contabilidad del seguro quedó superada (D78).
      if (id === 'R11-CONTABILIDAD-SEGURO-IVA') expect(p.respondida!.reemplazadaPor).toBe('R12-IVA-FONDO-ASISTENCIAS')
      else expect(p.respondida!.nota, id).toBeUndefined()
    }
    expect(TODAS.find((p) => p.id === 'R11-CONTABILIDAD-SEGURO-IVA')!.respondida!.respuesta).toContain('11.900')

    // El rediseño de servicios y cobranza (D70 a D73): el contador queda con salvedad (supuestos de la ronda 12).
    for (const id of ['R10-CONTADOR-VENCIDAS', 'R10-PERIODO-ATRASADO', 'R11-SEGUROS-TRAS-SUSPENSION']) {
      const p = TODAS.find((x) => x.id === id)!
      expect(p.respondida!.referencia, id).toBe('Rondas 10 y 11')
      expect(p.respondida!.fecha, id).toBe('31 oct 2026')
    }
    // Sus supuestos se cerraron en la ronda 12 (D74, D75, D77): ya no lleva salvedad.
    expect(TODAS.find((p) => p.id === 'R10-CONTADOR-VENCIDAS')!.respondida!.nota).toBeUndefined()
    expect(TODAS.find((p) => p.id === 'R10-CONTADOR-VENCIDAS')!.respondida!.respuesta).toContain('> 2')
    expect(TODAS.find((p) => p.id === 'R10-PERIODO-ATRASADO')!.respondida!.nota).toBeUndefined()
    expect(TODAS.find((p) => p.id === 'R11-SEGUROS-TRAS-SUSPENSION')!.respondida!.nota).toBeUndefined()

    expect(PREGUNTAS.map((p) => p.id).sort()).toEqual(['R20-ACELERACION-FECHA', 'R20-EXCEDENTE-DIAS'])
    for (const p of PREGUNTAS) expect(p.opciones.filter((o) => o.codigo !== CODIGO_PENDIENTE).length, p.id).toBeGreaterThanOrEqual(2)
  })

  it('la ronda 17 pregunta la espiral de la cobranza, el periodo de un pago con fecha, varios pagos por periodo y repite los servicios al cierre', () => {
    const q = (id: string) => TODAS.find((p) => p.id === id)!
    const cod = (id: string) => q(id).opciones.map((o) => o.codigo).filter((c) => c !== CODIGO_PENDIENTE)
    expect(cod('R17-ESPIRAL-COBRANZA')).toEqual(['mantener-espiral', 'solo-cuota-propia', 'cuota-antes-que-pendiente', 'tope-cargos', 'otro'])
    expect(q('R17-ESPIRAL-COBRANZA').contexto).toContain('2.575.000')
    expect(cod('R17-PAGO-PERIODO')).toEqual(['ultima-vencida-o-adelanto', 'cuota-mas-antigua', 'proxima-a-vencer', 'otro'])
    expect(cod('R17-VARIOS-PAGOS-PERIODO')).toEqual(['se-suman', 'cada-uno-en-su-fecha', 'otro'])
    // R14-SERVICIOS-CIERRE se repite con los mismos códigos del importador, sin la opción de consultar.
    expect(cod('R17-SERVICIOS-CIERRE')).toEqual(['no-se-paga-lo-no-recaudado', 'cxc-fondo-garantias', 'gasto-financiera', 'otro'])
    expect(q('R14-SERVICIOS-CIERRE').respondida!.reemplazadaPor).toBe('R17-SERVICIOS-CIERRE')
    // Las rondas 14 a 16 quedan respondidas (D89 a D92).
    for (const id of ['R14-MARCA-SEMANAS', 'R15-COBRANZA-CUOTA', 'R15-COBRANZA-REEMPLAZA', 'R15-COBRANZA-FIN', 'R15-BASE-360']) expect(q(id).respondida!.fecha, id).toBe('18 nov 2026')
    expect(q('R16-PRIMERA-CUOTA-EXCEL').respondida!.fecha).toBe('19 nov 2026')
    // Aún no tienen clave de motor: ninguna opción produce ajustes.
    for (const p of TODAS.filter((x) => x.id.startsWith('R17-'))) expect(p.opciones.every((o) => !o.ajustes), p.id).toBe(true)
  })

  it('la ronda 18 (reunión del 2 de diciembre) deja abiertas 10 preguntas para Carlos y cierra la espiral de la cobranza', () => {
    const q = (id: string) => TODAS.find((p) => p.id === id)!
    const cod = (id: string) => q(id).opciones.map((o) => o.codigo).filter((c) => c !== CODIGO_PENDIENTE)
    expect(TODAS.filter((x) => x.id.startsWith('R18-'))).toHaveLength(10)
    // La espiral quedó resuelta en la reunión (D98) y la pregunta de seguimiento la reemplaza.
    expect(q('R17-ESPIRAL-COBRANZA').respondida!.fecha).toBe('2 dic 2026')
    expect(q('R17-ESPIRAL-COBRANZA').respondida!.reemplazadaPor).toBe('R18-COBRANZA-DESDE-CUANDO')
    expect(cod('R18-COBRANZA-DESDE-CUANDO')).toEqual(['dia-del-vencimiento', 'primer-dia-de-mora', 'con-gestion-registrada', 'otro'])
    expect(cod('R18-MORA-INICIO')).toEqual(['periodo-siguiente', 'misma-fila', 'con-gracia', 'otro'])
    expect(cod('R18-IVA-COBRANZA')).toEqual(['sin-iva', 'iva-adicional', 'iva-incluido', 'otro'])
    expect(q('R18-EXCEDENTE-ULTIMA-CUOTA').contexto).toContain('8.313.054')
    expect(q('R18-SMMLV').contexto).toContain('1.750.905')
    // Ninguna produce ajustes todavía: la respuesta decide qué se implementa.
    for (const p of TODAS.filter((x) => x.id.startsWith('R18-'))) expect(p.opciones.every((o) => !o.ajustes), p.id).toBe(true)
  })

  it('la ronda 19 repregunta lo que Carlos dejó pendiente o contradictorio en la ronda 18', () => {
    const q = (id: string) => TODAS.find((p) => p.id === id)!
    const cod = (id: string) => q(id).opciones.map((o) => o.codigo).filter((c) => c !== CODIGO_PENDIENTE)
    expect(TODAS.filter((x) => x.id.startsWith('R19-'))).toHaveLength(8)
    // Lo que respondió el 10 de diciembre ya no se pregunta; lo pendiente apunta a su pregunta nueva.
    expect(q('R18-COBRANZA-DESDE-CUANDO').respondida!.fecha).toBe('10 dic 2026')
    expect(q('R18-ACELERACION').respondida!.reemplazadaPor).toBe('R19-ACELERACION-CUOTAS')
    expect(q('R18-CARTERA-PERDIDA').respondida!.reemplazadaPor).toBe('R19-CARTERA-PERDIDA-POLITICA')
    expect(q('R18-IVA-COBRANZA').respondida!.reemplazadaPor).toBe('R19-IVA-COBRANZA')
    expect(q('R17-SERVICIOS-CIERRE').respondida!.reemplazadaPor).toBe('R19-SERVICIOS-TERCEROS')
    expect(cod('R19-ACELERACION-CUOTAS')).toEqual(['sin-clausula', 'primer-dia-de-mora', 'n-cuotas', 'decision-registrada', 'otro'])
    expect(cod('R19-IVA-COBRANZA')).toEqual(['sin-iva', 'iva-adicional', 'iva-incluido', 'otro'])
    expect(q('R19-IVA-COBRANZA').contexto).toContain('29.750')
    // Ninguna produce ajustes todavía: la respuesta decide qué se implementa.
    for (const p of TODAS.filter((x) => x.id.startsWith('R19-'))) expect(p.opciones.every((o) => !o.ajustes), p.id).toBe(true)
  })

  it('la ronda 20 repregunta la aceleratoria y los días de devolución que Carlos dejó abiertos en la ronda 19', () => {
    const q = (id: string) => TODAS.find((p) => p.id === id)!
    const cod = (id: string) => q(id).opciones.map((o) => o.codigo).filter((c) => c !== CODIGO_PENDIENTE)
    expect(TODAS.filter((x) => x.id.startsWith('R20-'))).toHaveLength(2)
    expect(q('R19-ACELERACION-CUOTAS').respondida!.reemplazadaPor).toBe('R20-ACELERACION-FECHA')
    expect(q('R19-EXCEDENTE-DEVOLUCION').respondida!.reemplazadaPor).toBe('R20-EXCEDENTE-DIAS')
    expect(q('R19-RESIDUO-TRAS-PLAZO').respondida!.fecha).toBe('11 dic 2026')
    expect(cod('R20-ACELERACION-FECHA')).toEqual(['automatica-dia-1', 'automatica-n-dias', 'decision-registrada', 'otro'])
    expect(cod('R20-EXCEDENTE-DIAS')).toEqual(['dias-calendario', 'dias-habiles', 'sin-plazo-por-ahora', 'otro'])
    for (const p of TODAS.filter((x) => x.id.startsWith('R20-'))) expect(p.opciones.every((o) => !o.ajustes), p.id).toBe(true)
  })

  it('la ronda 11 pregunta los seguros tras la suspensión, la base del 0,3 %, su periodización y la contabilidad del seguro y el IVA', () => {
    const q = (id: string) => TODAS.find((p) => p.id === id)!
    const cod = (id: string) => q(id).opciones.map((o) => o.codigo).filter((c) => c !== CODIGO_PENDIENTE)
    expect(TODAS.filter((p) => p.id.startsWith('R11-'))).toHaveLength(4)
    expect(cod('R11-SEGUROS-TRAS-SUSPENSION')).toEqual(['ambos-seguros', 'solo-vida', 'solo-todo-riesgo', 'otro'])
    expect(cod('R11-BASE-FINANCIACION-INICIAL')).toEqual(['monto-financiado', 'incluye-servicios-gastos', 'otro'])
    expect(q('R11-BASE-FINANCIACION-INICIAL').contexto).toContain('0,3 %')
    expect(cod('R11-PERIODIZACION-SEGURO')).toEqual(['igual-que-vida', 'otra-conversion', 'otro'])
    expect(cod('R11-CONTABILIDAD-SEGURO-IVA')).toEqual(['pasivo-aseguradora-iva-generado', 'ingreso-propio-iva-generado', 'otro', 'consulto-contabilidad'])
    expect(q('R11-CONTABILIDAD-SEGURO-IVA').contexto).toContain('11.900')
    for (const p of TODAS.filter((x) => x.id.startsWith('R11-'))) {
      expect(p.bloque, p.id).toBe('Servicios complementarios')
      // Aún no tienen clave de motor: ninguna opción produce ajustes ni previsualización.
      expect(p.previsualizacion, p.id).toBeUndefined()
      for (const o of p.opciones) expect(o.ajustes, `${p.id} ${o.codigo}`).toBeUndefined()
    }
    for (const p of TODAS.filter((x) => x.id.startsWith('R11-'))) expect(p.opciones.find((o) => o.codigo === 'otro')!.pideTexto, p.id).toBe(true)
    for (const p of PREGUNTAS) expect(p.opciones.find((o) => o.codigo === 'otro')!.pideTexto, p.id).toBe(true)
  })

  it('la ronda 10 sale del backtesting: periodo atrasado, marca de recuperación, justificaciones, valor de cobranza, primera cuota, contador de cuotas vencidas y valor de la moto reentregada', () => {
    const q = (id: string) => TODAS.find((p) => p.id === id)!
    const cod = (id: string) => q(id).opciones.map((o) => o.codigo).filter((c) => c !== CODIGO_PENDIENTE)
    expect(cod('R10-PERIODO-ATRASADO')).toEqual(['cualquier-saldo', 'porcentaje-cuota', 'dias-gracia', 'otro'])
    expect(q('R10-PERIODO-ATRASADO').contexto).toContain('34 %')
    expect(cod('R10-MARCA-RECUPERACION')).toEqual(['primera-vez', 'se-mantiene', 'sin-justificacion', 'otro'])
    expect(q('R10-MARCA-RECUPERACION').contexto).toContain('11 %')
    expect(cod('R10-JUSTIFICACIONES')).toEqual(['todo', 'mora-y-cobranza', 'mora-cobranza-servicios', 'solo-marca', 'nada', 'otro'])
    expect(q('R10-JUSTIFICACIONES').contexto).toContain('geocerca')
    expect(cod('R10-VALOR-COBRANZA')).toEqual(['director-financiero', 'otro'])
    expect(q('R10-VALOR-COBRANZA').valor).toMatchObject({ unidad: 'COP' })
    expect(q('R10-VALOR-COBRANZA').contexto).toContain('40.000')
    expect(cod('R10-PRIMERA-CUOTA')).toEqual(['proporcional-dias', 'cuota-completa-interes-prorrateado', 'cuota-completa', 'otro'])
    expect(q('R10-PRIMERA-CUOTA').contexto).toContain('96.000')
    expect(cod('R10-CONTADOR-VENCIDAS')).toEqual(['por-deuda-acumulada', 'por-eventos-sin-reinicio', 'eventos-con-reinicio-al-pagar-completo', 'otro'])
    expect(cod('R10-VALOR-MOTO-REENTREGADA')).toEqual(['avaluo', 'valor-libros', 'no-recuperado', 'reacondicionar', 'otro'])
    for (const id of ['R10-PERIODO-ATRASADO', 'R10-VALOR-COBRANZA', 'R10-JUSTIFICACIONES', 'R10-PRIMERA-CUOTA', 'R10-CONTADOR-VENCIDAS']) expect(q(id).bloque, id).toBe('Pagos, mora y cobranza')
    for (const id of ['R10-MARCA-RECUPERACION', 'R10-VALOR-MOTO-REENTREGADA']) expect(q(id).bloque, id).toBe('Dación y retoma')
    // Aún no tienen clave de motor: ninguna opción produce ajustes ni previsualización.
    for (const p of TODAS.filter((x) => x.id.startsWith('R10-'))) {
      expect(p.previsualizacion, p.id).toBeUndefined()
      for (const o of p.opciones) expect(o.ajustes, `${p.id} ${o.codigo}`).toBeUndefined()
      expect(p.valor?.ajuste, p.id).toBeUndefined()
    }
  })

  it('la ronda 12 quedó respondida el 1 de noviembre, con las 2 que seguían abiertas de la ronda 10', () => {
    const t = (id: string) => TODAS.find((p) => p.id === id)!
    const ronda12 = TODAS.filter((p) => p.id.startsWith('R12-'))
    expect(ronda12).toHaveLength(11)
    for (const p of [...ronda12, t('R10-JUSTIFICACIONES'), t('R10-VALOR-MOTO-REENTREGADA')]) {
      expect(p.respondida!.referencia, p.id).toBe('Ronda 12')
      expect(p.respondida!.fecha, p.id).toBe('1 nov 2026')
    }
    // Con salvedad: lo que la ronda 13 no cerró va a la ronda 14 (servicios no recaudados al cierre y la cuenta de terceros).
    const conNota = [...ronda12, t('R10-JUSTIFICACIONES'), t('R10-VALOR-MOTO-REENTREGADA')].filter((p) => p.respondida!.nota).map((p) => p.id).sort()
    expect(conNota).toEqual(['R12-CUENTA-TERCEROS', 'R12-SERVICIOS-CIERRE'])
    expect(t('R12-COBRANZA-SALDO-MORA').respondida!.respuesta).toContain('IGUAL o MAYOR a 2')
    expect(t('R12-SERVICIOS-CIERRE').respondida!.nota).toContain('R14-SERVICIOS-CIERRE')
    expect(t('R12-CUENTA-TERCEROS').respondida!.nota).toContain('R14-SERVICIOS-CIERRE')
  })

  it('la ronda 13 quedó respondida el 2 de noviembre (D84 a D86) y deja la política de servicios al cierre para la ronda 14', () => {
    const ronda13 = TODAS.filter((p) => p.id.startsWith('R13-'))
    expect(ronda13).toHaveLength(5)
    for (const p of ronda13) {
      expect(p.respondida!.referencia, p.id).toBe('Ronda 13')
      expect(p.respondida!.fecha, p.id).toBe('2 nov 2026')
    }
    expect(ronda13.filter((p) => p.respondida!.nota).map((p) => p.id)).toEqual(['R13-SERVICIOS-CIERRE-ASIENTO'])
    expect(TODAS.find((p) => p.id === 'R13-SERVICIOS-CIERRE-ASIENTO')!.respondida!.reemplazadaPor).toBe('R14-SERVICIOS-CIERRE')
    expect(TODAS.find((p) => p.id === 'R13-PRIMERA-CUOTA-INTERES')!.respondida!.respuesta).toContain('116.705,64')
    expect(TODAS.find((p) => p.id === 'R13-CONGELAR-CREDITO')!.respondida!.respuesta).toContain('se corre el calendario'.replace('se', 'Se'))
  })

  it('la ronda 14 preguntó lo que la ronda 13 dejó abierto, con lo que hacía el motor (respondida el 18 nov)', () => {
    const q = (id: string) => TODAS.find((p) => p.id === id)!
    const cod = (id: string) => q(id).opciones.map((o) => o.codigo).filter((c) => c !== CODIGO_PENDIENTE)
    const ronda13 = TODAS.filter((p) => p.id.startsWith('R14-'))
    expect(ronda13).toHaveLength(2)
    expect(cod('R14-SERVICIOS-CIERRE')).toEqual(['no-se-paga-lo-no-recaudado', 'cxc-fondo-garantias', 'gasto-financiera', 'otro', 'consulto-contabilidad'])
    expect(cod('R14-MARCA-SEMANAS')).toEqual(['mismo-cociente', 'periodos-atrasados', 'otro'])
    expect(q('R14-SERVICIOS-CIERRE').bloque).toBe('Contabilidad')
    expect(q('R14-MARCA-SEMANAS').contexto).toContain('4 periodos atrasados')
    for (const p of ronda13) {
      expect(p.contexto, p.id).toMatch(/[Ss]upuesto provisional del motor|no se implementa todavía|Hoy el motor/)
      expect(p.opciones.find((o) => o.codigo === 'otro')!.pideTexto, p.id).toBe(true)
    }
    for (const p of ronda13) {
      expect(p.previsualizacion, p.id).toBeUndefined()
      for (const o of p.opciones) expect(o.ajustes, `${p.id} ${o.codigo}`).toBeUndefined()
    }
  })

  it('la ronda 15 pregunta los supuestos de la cobranza temporal de 25.000 y de la base 360, con el ejemplo de la marca (respondidas el 18 nov)', () => {
    const q = (id: string) => TODAS.find((p) => p.id === id)!
    const cod = (id: string) => q(id).opciones.map((o) => o.codigo).filter((c) => c !== CODIGO_PENDIENTE)
    const ronda15 = TODAS.filter((p) => p.id.startsWith('R15-'))
    expect(ronda15.map((p) => p.id)).toEqual(['R15-COBRANZA-CUOTA', 'R15-COBRANZA-REEMPLAZA', 'R15-COBRANZA-FIN', 'R15-BASE-360'])
    expect(cod('R15-COBRANZA-CUOTA')).toEqual(['por-cuota-una-vez', 'por-cuota-con-pendientes', 'por-periodo-en-mora', 'otro'])
    expect(cod('R15-COBRANZA-REEMPLAZA')).toEqual(['reemplaza', 'se-suma', 'reemplaza-definitiva', 'otro'])
    expect(cod('R15-COBRANZA-FIN')).toEqual(['hasta-nuevo-aviso-todos', 'hasta-nuevo-aviso-nuevos', 'fecha-fin', 'otro'])
    expect(cod('R15-BASE-360')).toEqual(['dias-sobre-360', 'solo-cuota', 'nominal-360', 'otro'])
    expect(q('R15-BASE-360').bloque).toBe('Cambio de tasa y usura')
    expect(q('R15-BASE-360').contexto).toContain('100.406,27')
    expect(q('R15-BASE-360').contexto).toContain('100.972,38')
    expect(q('R15-BASE-360').contexto).toContain('103.651,56')
    expect(q('R15-COBRANZA-CUOTA').contexto).toContain('25.000')
    for (const p of ronda15) {
      expect(p.contexto, p.id).toMatch(/Supuesto provisional del motor/)
      expect(p.opciones.filter((o) => /lo que hace el motor/.test(o.texto)), p.id).toHaveLength(1)
      expect(p.opciones.find((o) => o.codigo === 'otro')!.pideTexto, p.id).toBe(true)
      expect(p.previsualizacion, p.id).toBeUndefined()
      for (const o of p.opciones) expect(o.ajustes, `${p.id} ${o.codigo}`).toBeUndefined()
    }
    // El ejemplo detallado que pidió Diego para la marca, con las cifras del motor (RespuestasDiegoRonda15Test).
    expect(q('R14-MARCA-SEMANAS').contexto).toContain('777.590,49')
    expect(q('R14-MARCA-SEMANAS').contexto).toContain('147.880,29')
    expect(q('R14-SERVICIOS-CIERRE').contexto).toContain('volver a verla')
  })

  it('la ronda 4 quedó respondida el 21 de octubre, salvo T5 que Diego contestó por documento el 22', () => {
    const ronda4 = TODAS.filter((p) => p.id.startsWith('R4-'))
    expect(ronda4).toHaveLength(16)
    for (const p of ronda4.filter((x) => x.id !== 'R4-T5')) {
      expect(p.respondida, p.id).toBeDefined()
      expect(p.respondida!.fecha, p.id).toBe('21 oct 2026')
      expect(p.respondida!.referencia, p.id).toBe('Ronda 4')
    }
    expect(ronda4.filter((p) => p.respondida!.nota).map((p) => p.id)).toEqual(['R4-CASO13'])
    // R4-CASO13 cambió la regla: la cuenta la pregunta nueva de la ronda 5.
    expect(ronda4.find((p) => p.id === 'R4-CASO13')!.respondida!.reemplazadaPor).toBe('P5-CASO13')
  })

  it('el documento del 22 de octubre cierra 7 preguntas, deja PPER-8 pendiente y reemplaza P5-LIMITE-DESDE', () => {
    const del22 = RESPONDIDAS.filter((p) => p.respondida!.referencia === 'Documento 22 oct')
    expect(del22.map((p) => p.id).sort()).toEqual(['COB-4', 'COB-5', 'COB-6', 'P5-LIMITE-DESDE', 'PPER-8', 'PPER-9', 'R4-T5', 'X1', 'X4'].sort())
    for (const p of del22) expect(p.respondida!.referencia, p.id).toBe('Documento 22 oct')
    for (const id of ['R4-T5', 'X1', 'COB-4', 'COB-5', 'COB-6', 'PPER-9', 'X4']) expect(del22.find((p) => p.id === id)!.respondida!.nota, id).toBeUndefined()
    expect(del22.find((p) => p.id === 'PPER-8')!.respondida!.nota).toMatch(/^Pendiente: /)
    expect(del22.find((p) => p.id === 'P5-LIMITE-DESDE')!.respondida!.reemplazadaPor).toBe('R6-LIMITE-CORTO')
  })

  it('P5-CASO13 (ya respondida) conserva el antes y el ahora con las cifras del motor', () => {
    const p = TODAS.find((x) => x.id === 'P5-CASO13')!
    expect(p.contexto).toContain('1.182.645,20')
    expect(p.contexto).toContain('Antes')
    expect(p.contexto).toContain('Ahora')
    expect(p.contexto).toContain('1.123.017,41')
    expect(p.contexto).toContain('3.229.537,12')
    expect(p.contexto).not.toContain('{{')
  })

  it('las reemplazadas apuntan a una pregunta que existe y las que esperan un documento no se vuelven a preguntar', () => {
    const reemplazadas = RESPONDIDAS.filter((p) => p.respondida!.reemplazadaPor)
    expect(reemplazadas.map((p) => p.id).sort()).toEqual(['A3', 'C5', 'CON-4', 'P5-LIMITE-DESDE', 'PPER-1', 'R11-CONTABILIDAD-SEGURO-IVA', 'R13-SERVICIOS-CIERRE-ASIENTO', 'R14-SERVICIOS-CIERRE', 'R17-ESPIRAL-COBRANZA', 'R17-SERVICIOS-CIERRE', 'R18-ACELERACION', 'R18-CARTERA-PERDIDA', 'R18-IVA-COBRANZA', 'R19-ACELERACION-CUOTAS', 'R19-EXCEDENTE-DEVOLUCION', 'R2', 'R4-CASO13', 'R6-COBRANZA-ACTIVA', 'R6-RECUP-VS-CASO11', 'REC-6', 'ROL-1', 'T5', 'USU-3', 'USU-8'])
    for (const p of reemplazadas) expect(TODAS.map((x) => x.id), p.id).toContain(p.respondida!.reemplazadaPor)
    for (const id of ['COB-1', 'COB-2', 'COB-3', 'PPER-8', 'CON-1']) {
      expect(RESPONDIDAS.find((p) => p.id === id)!.respondida!.nota, id).toMatch(/^Pendiente: /)
    }
    for (const id of ['PTOPE', 'PCOB', 'PDIAS']) {
      expect(RESPONDIDAS.find((p) => p.id === id)!.respondida!.nota).toMatch(/política de gastos de cobranza/)
    }
  })

  it('todas llevan la opción PENDIENTE, sin ajustes', () => {
    for (const p of TODAS) {
      const o = p.opciones.find((x) => x.codigo === CODIGO_PENDIENTE)
      expect(o, p.id).toBeDefined()
      expect(o!.ajustes, p.id).toBeUndefined()
      expect(o!.pideValor, p.id).toBeUndefined()
    }
  })

  it('cada pregunta tiene opciones con códigos únicos', () => {
    for (const p of PREGUNTAS) {
      const codigos = p.opciones.map((o) => o.codigo)
      expect(new Set(codigos).size, p.id).toBe(codigos.length)
      expect(codigos.length, p.id).toBeGreaterThanOrEqual(2)
    }
  })

  it('las opciones que piden valor tienen campo de valor', () => {
    for (const p of PREGUNTAS) {
      if (p.opciones.some((o) => o.pideValor)) expect(p.valor, p.id).toBeDefined()
    }
  })

  it('toda previsualización existe en los escenarios que calculó el motor', () => {
    for (const p of TODAS.filter((x) => x.previsualizacion)) {
      const prev = previsualizacion(p.previsualizacion)
      expect(prev, p.id).toBeDefined()
      for (const o of p.opciones.filter((x) => x.escenario)) expect(prev!.opciones[o.escenario!], `${p.id}/${o.codigo}`).toBeDefined()
      for (const s of p.valor?.sugeridos ?? []) if (s.escenario) expect(prev!.opciones[s.escenario], `${p.id}/${s.valor}`).toBeDefined()
    }
  })

  it('la opción del Excel aparece en el comparador de cada pregunta con previsualización', () => {
    for (const p of TODAS.filter((x) => x.previsualizacion && x.opciones.some((o) => o.esExcel))) {
      const columnas = columnasDe(p, previsualizacion(p.previsualizacion)!)
      expect(columnas.some((c) => c.esExcel), p.id).toBe(true)
    }
  })
})

describe('completitud', () => {
  it('cuenta las cerradas sobre el total inventariado por bloque, sin las respondidas con salvedad', () => {
    const filas = completitudPorBloque()
    expect(filas.map((f) => f.bloque)).toEqual([...BLOQUES])
    const cerradas = filas.reduce((s, f) => s + f.cerradas, 0)
    expect(cerradas).toBe(RESPONDIDAS.filter((p) => !p.respondida!.nota).length)
    expect(cerradas).toBeLessThan(RESPONDIDAS.length)
    // Las reemplazadas por la ronda 4, 5 o 6 no cuentan en el total: las cuenta la pregunta nueva.
    expect(filas.reduce((s, f) => s + f.total, 0)).toBe(TODAS.length - RESPONDIDAS.filter((p) => p.respondida!.reemplazadaPor).length)
  })

  it('docs/completitud-reglas.md menciona cada pregunta del cuestionario', () => {
    const doc = readFileSync(new URL('../../docs/completitud-reglas.md', import.meta.url), 'utf8')
    for (const p of TODAS) expect(doc, p.id).toMatch(new RegExp(String.raw`\b${p.id}\b`))
  })
})

describe('respuestas', () => {
  const minimo = TODAS.find((p) => p.id === 'P5-USURA-DIA')!
  const inicial = TODAS.find((p) => p.id === 'P5-PAGO-ANTES-PRIMERA')!

  it('una respuesta con valor pendiente no está completa', () => {
    expect(estaCompleta(minimo, { codigo: 'otro-plazo' })).toBe(false)
    expect(estaCompleta(minimo, { codigo: 'otro-plazo', valor: 2 })).toBe(true)
    expect(estaCompleta(inicial, undefined)).toBe(false)
    expect(estaCompleta(inicial, { codigo: 'abono-extra' })).toBe(true)
  })

  it('PENDIENTE exige comentario o detalle; un comentario solo, sin opción, también cuenta', () => {
    expect(estaCompleta(minimo, { codigo: CODIGO_PENDIENTE })).toBe(false)
    expect(estaCompleta(minimo, { codigo: CODIGO_PENDIENTE, comentario: '   ' })).toBe(false)
    expect(estaCompleta(minimo, { codigo: CODIGO_PENDIENTE, comentario: 'Dos días' })).toBe(true)
    expect(estaCompleta(minimo, { codigo: CODIGO_PENDIENTE, texto: 'Dos días' })).toBe(true)
    expect(estaCompleta(minimo, { comentario: 'Dos días' })).toBe(true)
    expect(estaCompleta(minimo, { comentario: '' })).toBe(false)
    expect(estaCompleta(minimo, undefined)).toBe(false)
    expect(ajustesDe(minimo, { codigo: CODIGO_PENDIENTE, comentario: 'x' })).toEqual({})
  })

  it('los ajustes incluyen el valor digitado cuando el campo lo declara', () => {
    expect(ajustesDe(minimo, { codigo: 'otro-plazo', valor: 3 })).toEqual({})
    expect(ajustesDe({ ...minimo, valor: { ...minimo.valor!, ajuste: 'diasUsura' } }, { codigo: 'otro-plazo', valor: 3 })).toEqual({ diasUsura: '3' })
    expect(ajustesDe(TODAS.find((p) => p.id === 'P1')!, { codigo: 'capital-antes' })).toEqual({ prelacion: 'CAPITAL_ANTES_DE_SERVICIOS' })
  })

  it('cuenta el avance', () => {
    expect(avance({ 'R20-EXCEDENTE-DIAS': { codigo: 'sin-plazo-por-ahora' }, 'R20-ACELERACION-FECHA': { comentario: 'Depende de la política' }, 'R4-T5': { comentario: 'No cuenta' } }).completas).toBe(2)
    expect(avance({}).total).toBe(PREGUNTAS.length)
    // Lo que ya respondió negocio no cuenta en el avance.
    expect(avance({ P1: { codigo: 'servicios-antes' } }).completas).toBe(0)
  })
})

describe('guardado en la nube', () => {
  const estado: Estado = {
    respondente: { nombre: 'Diego González', cargo: 'Dueño de producto' },
    respuestas: { 'R20-EXCEDENTE-DIAS': { codigo: 'otro', texto: 'Comité trimestral' }, 'R20-ACELERACION-FECHA': { comentario: 'Así' } },
  }

  it('guarda las mismas filas que lee el importador', () => {
    const e = envioDe(estado, true)
    expect(e.sesion).toMatch(/^[A-Za-z0-9-]{8,64}$/)
    expect(e).toMatchObject({ nombre: 'Diego González', final: true, completas: 2 })
    expect(JSON.parse(e.encabezados)).toEqual([...ENCABEZADOS])
    const filas: (string | number)[][] = JSON.parse(e.filas)
    expect(filas).toHaveLength(PREGUNTAS.length)
    expect(filas.find((f) => f[0] === 'R20-EXCEDENTE-DIAS')).toContain('Comité trimestral')
    expect(filas.find((f) => f[0] === 'R20-ACELERACION-FECHA')).toContain('Así')
    expect(filas.find((f) => f[0] === 'R20-ACELERACION-FECHA')![10]).toBe('Sí')
  })

  it('manda la fila a la tabla y avisa si falla', async () => {
    const llamadas: [string, RequestInit][] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      llamadas.push([url, init])
      return new Response(null, { status: llamadas.length === 1 ? 204 : 403 })
    })
    await guardarEnLaNube(estado)
    expect(llamadas[0][0]).toBe('https://fn-motor-cartera-respuestas.azurewebsites.net/api/respuestas')
    expect(llamadas[0][1].method).toBe('POST')
    await expect(guardarEnLaNube(estado)).rejects.toThrow('403')
    vi.unstubAllGlobals()
  })
})

describe('formato', () => {
  it('muestra pesos con separador de miles y sin decimales', () => {
    expect(cop(0)).toBe('$0')
    expect(cop(999)).toBe('$999')
    expect(cop(1000)).toBe('$1.000')
    expect(cop(111014.82)).toBe('$111.015')
    expect(cop(-5904400)).toBe('-$5.904.400')
  })
})

describe('exportación a Excel', () => {
  it('genera la hoja Respuestas que se puede volver a leer', async () => {
    const estado: Estado = {
      respondente: { nombre: 'Diego González', cargo: 'Dueño de producto' },
      respuestas: {
        'R20-ACELERACION-FECHA': { codigo: 'decision-registrada', comentario: 'Así lo hacemos hoy' },
        'R20-EXCEDENTE-DIAS': { codigo: 'otro', texto: 'Comité trimestral' },
      },
    }
    const libro = await construirLibro(estado, new Date('2026-10-08T10:00:00'))
    const buffer = await libro.xlsx.writeBuffer()
    const leido = new ExcelJS.Workbook()
    await leido.xlsx.load(buffer as ArrayBuffer)

    const hoja = leido.getWorksheet('Respuestas')!
    expect(hoja.getRow(1).values).toEqual([undefined, ...ENCABEZADOS])
    expect(hoja.rowCount).toBe(PREGUNTAS.length + 1)

    const fila = (id: string) => {
      let encontrada: ExcelJS.Row | undefined
      hoja.eachRow((r) => {
        if (r.getCell(1).value === id) encontrada = r
      })
      return encontrada!
    }
    expect(fila('R20-ACELERACION-FECHA').getCell(4).value).toBe('decision-registrada')
    expect(fila('R20-ACELERACION-FECHA').getCell(9).value).toBe('Así lo hacemos hoy')
    // Las ya respondidas no van en la hoja.
    expect(fila('P1')).toBeUndefined()
    expect(fila('R4-QUIN')).toBeUndefined()
    expect(fila('R20-EXCEDENTE-DIAS').getCell(8).value).toBe('Comité trimestral')
    expect(fila('R20-EXCEDENTE-DIAS').getCell(11).value).toBe('Sí')
    expect(fila('R20-ACELERACION-FECHA').getCell(11).value).toBe('Sí')

    const efecto = leido.getWorksheet('Efecto de lo elegido')!
    expect(efecto.rowCount).toBe(1)
  })
})
