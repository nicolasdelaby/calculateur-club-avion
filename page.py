#!/usr/bin/env python3
"""Calculateur club avion — fabrique la page interactive d'un avion à partir de sa fiche.

Usage : python3 page.py <fiche.toml> [-o sortie.html]

Assemble une page autonome (un seul fichier HTML, sans dépendance) à partir de :
  page/gabarit.html   la structure de la page
  page/styles.css     l'apparence
  page/theme-wingchum.css  l'apparence dans Wingchum (data-hote="wingchum" sur la racine)
  calcul/moteur.js    le calcul (le même code passe la recette, tests/moteur.js)
  page/*.js           l'interface, dans l'ordre de SCRIPTS
et de la fiche, embarquée dans la page.

Exemple : python3 page.py fiches/exemple.toml -o public/index.html
Pour Wingchum : python3 page.py --coquille [dist/]   la page sans fiche (mise en ligne avec index.html)
"""
import json
import sys
import tomllib
from pathlib import Path

ICI = Path(__file__).parent
# ordre d'exécution : stockage → fichier → base (données, calcul) → interface → graphiques → éditeurs → rapport imprimé → démarrage
SCRIPTS = ["stockage.js", "fichier.js", "base.js", "interface.js", "graphiques.js", "editeurs.js", "rapport.js", "demarrage.js"]


def lire(chemin):
    return (ICI / chemin).read_text(encoding="utf-8").removesuffix("\n")


def remplace(html, repere, contenu):
    assert html.count(repere) == 1, repere
    return html.replace(repere, contenu)


def assembler():
    """La page sans sa fiche : gabarit + styles + scripts + moteur de calcul."""
    html = (ICI / "page/gabarit.html").read_text(encoding="utf-8")
    html = remplace(html, "/*__STYLES__*/", lire("page/styles.css") + "\n" + lire("page/theme-wingchum.css"))
    html = remplace(html, "/*__SCRIPTS__*/", "\n".join(lire("page/" + n) for n in SCRIPTS))
    moteur = (ICI / "calcul/moteur.js").read_text(encoding="utf-8")
    return remplace(html, "/*__MOTEUR__*/", moteur.replace('"use strict";\n', ""))


def coquille(dossier):
    """La page sans fiche, pour une page hôte (Wingchum) qui injecte la fiche, les réglages et DATA.stockage."""
    dossier.mkdir(parents=True, exist_ok=True)
    (dossier / "coquille.html").write_text(assembler(), encoding="utf-8")
    fiche = tomllib.load(open(ICI / "fiches/exemple.toml", "rb"))
    (dossier / "exemple.json").write_text(json.dumps(fiche, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"→ {dossier}/coquille.html, exemple.json")


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    if a[0] == "--coquille":
        return coquille(Path(a[1]) if len(a) > 1 else ICI / "dist")
    fiche = tomllib.load(open(a[0], "rb"))
    data = {"fiche": fiche, "marche": []}
    sortie = Path(a[a.index("-o") + 1]) if "-o" in a else Path(a[0]).with_suffix(".html")
    html = assembler()
    html = html.replace("/*__DATA__*/null", json.dumps(data, ensure_ascii=False))
    immat = fiche["avion"].get("immatriculation")
    html = html.replace("__TITRE__", f"{immat} : coûts et rentabilité" if immat else "Coûts et rentabilité d'un avion")
    sortie.write_text(html, encoding="utf-8")
    print(f"→ {sortie}")


if __name__ == "__main__":
    main()
