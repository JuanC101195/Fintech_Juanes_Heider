"""Regenera src/main/resources/tasas/usura-certificada.csv con el interés bancario corriente certificado.

Fuente: datos.gov.co, conjunto pare-7x5i (Superintendencia Financiera, tasa de interés bancario corriente por
modalidad). La usura es 1,5 veces el interés bancario corriente; el motor la calcula al leer el archivo
(``TasasCertificadas``), así que aquí solo se guarda el IBC tal como lo publica la Superfinanciera.

Uso (cada mes, cuando sale la resolución nueva, normalmente el último día hábil del mes anterior):

    python herramientas/actualizar_usura.py                 # descarga y reescribe el archivo
    python herramientas/actualizar_usura.py --json serie.json   # sin red, desde un JSON ya descargado

Después: ./mvnw -q -B test -Dtest='TasasCertificadas*' y commit del CSV.
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import urllib.request
from decimal import Decimal

URL = "https://www.datos.gov.co/resource/pare-7x5i.json?$limit=5000&$order=vigencia_desde"
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESTINO = os.path.join(RAIZ, "src", "main", "resources", "tasas", "usura-certificada.csv")

# Modalidades de la Superfinanciera que corresponden a las líneas del catálogo del motor (LineaCredito).
MODALIDADES = (
    "CREDITO POPULAR PRODUCTIVO URBANO",  # CPPU
    "CREDITO POPULAR PRODUCTIVO RURAL",   # CPPR
    "CONSUMO BAJO MONTO",                 # BAJO_MONTO
    "CONSUMO Y ORDINARIO",                # ORDINARIO
)
# Las modalidades populares productivas existen desde abril de 2023; antes no se publica nada comparable.
DESDE = "2023-04-01"
COLUMNAS = ["modalidad", "resolucion", "desde", "hasta", "ibc"]


def filas_de(serie: list[dict]) -> list[list[str]]:
    """Filtra y normaliza la serie de datos.gov.co: IBC como fracción en texto (39.91% → 0.3991)."""
    out = []
    for f in serie:
        modalidad = (f.get("modalidad") or "").strip().upper()
        desde = (f.get("vigencia_desde") or "")[:10]
        if modalidad not in MODALIDADES or desde < DESDE:
            continue
        pct = f["interes_bancario_corriente"].strip().rstrip("%").replace(",", ".")
        ibc = _fraccion(pct)
        out.append([modalidad, str(f.get("resolucion") or "").strip(), desde, f["vigencia_hasta"][:10], ibc])
    out.sort(key=lambda r: (r[0], r[2]))
    _sin_traslapes(out)
    return out


def _fraccion(pct: str) -> str:
    """'39.91' → '0.3991' con Decimal (las tasas nunca pasan por float)."""
    return format((Decimal(pct) / 100).normalize(), "f")


def _sin_traslapes(filas: list[list[str]]) -> None:
    for a, b in zip(filas, filas[1:]):
        if a[0] == b[0] and b[2] <= a[3]:
            raise ValueError(f"vigencias traslapadas en {a[0]}: {a[2]}..{a[3]} y {b[2]}..{b[3]}")


def escribir(filas: list[list[str]], destino: str = DESTINO) -> None:
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    with open(destino, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(COLUMNAS)
        w.writerows(filas)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--json", help="leer la serie de un archivo en vez de descargarla")
    ap.add_argument("--destino", default=DESTINO)
    a = ap.parse_args(argv)
    if a.json:
        with open(a.json, encoding="utf-8") as f:
            serie = json.load(f)
    else:
        with urllib.request.urlopen(URL, timeout=60) as r:
            serie = json.loads(r.read())
    filas = filas_de(serie)
    escribir(filas, a.destino)
    ultimas = {}
    for r in filas:
        ultimas[r[0]] = r
    for m, r in ultimas.items():
        print(f"{m}: hasta {r[3]} (res. {r[1]}), IBC {r[4]}")
    print(f"{len(filas)} filas en {os.path.relpath(a.destino, RAIZ)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
