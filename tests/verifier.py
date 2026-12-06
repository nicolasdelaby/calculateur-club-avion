#!/usr/bin/env python3
"""Rapproche les sorties de calcul.py (fiches/_sorties-calcul.json) des valeurs de l'oracle (attendus.json).

Ordre : python3 oracle.py && python3 comparer.py && python3 verifier.py
Code de retour 0 si aucun écart au-delà des tolérances d'arrondi, 1 sinon.
"""
import json
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
A = json.loads((ICI / "attendus.json").read_text())
S = json.loads((ICI / "fiches" / "_sorties-calcul.json").read_text())
TOL = {"variables_h": 0.06, "fixes_an": 50, "cap_possession": 50, "cap_paiement_pret": 60, "taux_marge": 0.002}


def nombre(x):
    try:
        return float(str(x).replace(" ", "").replace(" ", "").replace(",", "."))
    except ValueError:
        return None


ecarts, lus, illisibles = [], 0, []
for cas, s in S.items():
    a = A.get(cas)
    if a is None or "erreur_lecture" in s:
        illisibles.append(cas)
        continue
    lus += 1
    for cle, tol in TOL.items():
        if cle in s and a.get(cle) is not None and abs(s[cle] - a[cle]) > tol:
            ecarts.append(f"{cas} {cle} : calcul {s[cle]} / oracle {a[cle]:.2f}")
    for n, x in s.get("prix_min", {}).items():
        y = a["prix_min"].get(n)
        if y is not None and abs(x - y) > 0.1:
            ecarts.append(f"{cas} prix {n} : calcul {x} / oracle {y:.2f}")
    for n, x in (s.get("seuils") or {}).items() if isinstance(s.get("seuils"), dict) else []:
        y, xv = (a.get("seuils") or {}).get(n), nombre(x)
        if xv is not None and isinstance(y, (int, float)) and abs(xv - y) > 1:
            ecarts.append(f"{cas} seuil {n} : calcul {x} / oracle {y:.0f}")

print(f"{lus} cas rapprochés, {len(ecarts)} écart(s)" + (f" ; non lisibles : {', '.join(illisibles)}" if illisibles else ""))
print("\n".join(ecarts))
sys.exit(1 if ecarts else 0)
