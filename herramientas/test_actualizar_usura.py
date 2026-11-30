"""Pruebas de actualizar_usura.py (sin red)."""
import csv
import os
import tempfile
import unittest

import actualizar_usura as au


def fila(modalidad, desde, hasta, ibc, resolucion="1"):
    return {"modalidad": modalidad, "vigencia_desde": desde + "T00:00:00.000", "vigencia_hasta": hasta + "T00:00:00.000",
            "interes_bancario_corriente": ibc, "resolucion": resolucion}


class ActualizarUsuraTest(unittest.TestCase):

    def test_filtra_modalidades_y_fechas_y_convierte_el_ibc_sin_float(self):
        serie = [
            fila("CREDITO POPULAR PRODUCTIVO URBANO", "2026-11-01", "2026-11-30", "58.96%", "1707"),
            fila("CREDITO PRODUCTIVO URBANO", "2026-11-01", "2026-11-30", "39.91%"),
            fila("MICROCREDITO", "2023-01-01", "2023-03-31", "40%"),
            fila("CONSUMO Y ORDINARIO", "2023-03-01", "2023-03-31", "30.84%"),
            fila("CONSUMO Y ORDINARIO", "2026-11-01", "2026-11-30", "18.9%"),
        ]
        filas = au.filas_de(serie)
        self.assertEqual(filas, [
            ["CONSUMO Y ORDINARIO", "1", "2026-11-01", "2026-11-30", "0.189"],
            ["CREDITO POPULAR PRODUCTIVO URBANO", "1707", "2026-11-01", "2026-11-30", "0.5896"],
        ])

    def test_rechaza_vigencias_traslapadas(self):
        serie = [fila("CONSUMO BAJO MONTO", "2026-01-01", "2026-01-31", "40%"),
                 fila("CONSUMO BAJO MONTO", "2026-01-31", "2026-02-28", "41%")]
        with self.assertRaises(ValueError):
            au.filas_de(serie)

    def test_escribe_el_csv_que_lee_el_motor(self):
        with tempfile.TemporaryDirectory() as d:
            destino = os.path.join(d, "tasas", "usura.csv")
            au.escribir([["CONSUMO Y ORDINARIO", "1", "2026-11-01", "2026-11-30", "0.1889"]], destino)
            with open(destino, encoding="utf-8") as f:
                self.assertEqual(list(csv.reader(f)), [au.COLUMNAS, ["CONSUMO Y ORDINARIO", "1", "2026-11-01", "2026-11-30", "0.1889"]])


if __name__ == "__main__":
    unittest.main()
