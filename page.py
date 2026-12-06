#!/usr/bin/env python3
"""Calculateur club avion — fabrique la page interactive d'un avion à partir de sa fiche.

Usage : python3 page.py <fiche.toml> [-o sortie.html]

Embarque la fiche dans gabarit.html et écrit une page autonome (un seul fichier HTML, sans dépendance).
Le calcul vient de calcul/moteur.js, inséré dans la page : le même code passe la recette (tests/moteur.js).

Exemple : python3 page.py fiches/exemple.toml -o public/index.html
"""
import json
import sys
import tomllib
from pathlib import Path

ICI = Path(__file__).parent


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    fiche = tomllib.load(open(a[0], "rb"))
    data = {"fiche": fiche, "marche": []}
    sortie = Path(a[a.index("-o") + 1]) if "-o" in a else Path(a[0]).with_suffix(".html")
    html = (ICI / "gabarit.html").read_text(encoding="utf-8")
    moteur = (ICI / "calcul" / "moteur.js").read_text(encoding="utf-8")
    assert html.count("/*__MOTEUR__*/") == 1
    html = html.replace("/*__MOTEUR__*/", moteur.replace('"use strict";\n', ""))
    html = html.replace("/*__DATA__*/null", json.dumps(data, ensure_ascii=False))
    immat = fiche["avion"].get("immatriculation")
    html = html.replace("__TITRE__", f"{immat} : coûts et rentabilité" if immat else "Coûts et rentabilité d'un avion")
    sortie.write_text(html, encoding="utf-8")
    print(f"→ {sortie}")


if __name__ == "__main__":
    main()
