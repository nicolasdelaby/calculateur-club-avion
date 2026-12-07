#!/usr/bin/env python3
"""Fabrique les fiches variantes (tests/fiches/, régénérées à chaque passage), à partir de la fiche d'exemple.
La fiche d'exemple n'est jamais modifiée. Ensuite, node moteur.js les calcule et les rapproche de l'oracle."""
import re
from pathlib import Path
import importlib.util

ICI = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("oracle", ICI / "oracle.py")
O = importlib.util.module_from_spec(spec); spec.loader.exec_module(O)
E = O.FICHE_EX.read_text()

def sub(txt, motif, repl):
    n = re.subn(motif, repl, txt, count=1, flags=re.M)
    assert n[1] == 1, motif
    return n[0]

def heures(t, h):
    # v5.4 : heures = membres × heures par membre (D1) ; on fixe membres = h et 1 h par membre
    t = sub(t, r"^heures_prevues = \{ valeur = [\d.]+", f"heures_prevues = {{ valeur = {h}")
    t = sub(t, r"^membres = \{ valeur = [\d.]+", f"membres = {{ valeur = {h}")
    return sub(t, r"^heures_par_membre = \{ valeur = [\d.]+", "heures_par_membre = { valeur = 1")
def tarif(t, p): return sub(t, r"^tarif_moyen_ht = \{ valeur = [\d.]+", f"tarif_moyen_ht = {{ valeur = {p}")
def mode(t, m): return sub(t, r'^mode = "\w+"', f'mode = "{m}"')
def fin(t, cle, x): return sub(t, rf"^{cle} = \{{ valeur = [\d.]+", f"{cle} = {{ valeur = {x}")
def amel(t, dans): return sub(t, r"^ameliorations = \[\]", 'ameliorations = [{ libelle = "Avionique", valeur = 20000, annee = 2027, dans_emprunt = %s }]' % ("true" if dans else "false"))
def tvq_nonrec(t):
    i = t.index('libelle = "TVQ"'); j = t.index("recuperable = true", i)
    return t[:j] + "recuperable = false" + t[j + len("recuperable = true"):]

def usure(t, fonds=None):     # H52 : heures depuis la révision (moteur 1 500 h, hélice 500 h)
    t = sub(t, r"^(tbo_annees = .*)$", r"\1\nheures_depuis_revision = { valeur = 1500 }")
    t = sub(t, r"^(intervalle_annees = .*)$", r"\1\nheures_depuis_revision = { valeur = 500 }")
    return t if fonds is None else sub(t, r"^(cout_opportunite_pct = .*)$", rf"\1\nfonds_reserve = {{ valeur = {fonds} }}")

# tarif R13 = 1,10 × N3 de l'oracle (la fiche n'a pas de saisie « marge visée »)
r13 = O.calculer(O.charger(O.FICHE_EX), marge_visee=0.10)["tarif"]
VAR = {
 "R03": E,
 "R04": fin(E, "emprunt", 0),
 "R05": amel(E, True),
 "R06": amel(E, False),
 "R07": tvq_nonrec(E),
 "R08": heures(E, 2400),
 "R09": tarif(E, 70),
 "R10": fin(E, "taux_pct", 0),
 "R11": mode(E, "deja_achete"),
 "R12": heures(E, 50),
 "R13": tarif(E, round(r13, 2)),
 "R14a": fin(E, "duree_ans", 1),
 "R14b": fin(E, "duree_ans", 20),
 "R14c": fin(E, "emprunt", 200000),
 "R15": sub(E, r'^provenance = "\w+"', 'provenance = "qc_particulier"'),
 "R16": sub(E, r'^provenance = "\w+"', 'provenance = "autre_province"'),
 "R17": sub(E, r"^acheteur_inscrit = true", "acheteur_inscrit = false"),
 "R19": sub(sub(sub(sub(E, r'^(i100 = \{ libelle = "Inspection des 100 h", )mode = "detail"', r'\1mode = "forfait"'),
            r'^(i100 = .*?forfait = \{ valeur = )2000', r'\g<1>3000'),
            r'^(i50 = \{ libelle = "Inspection des 50 h", )mode = "detail"', r'\1mode = "forfait"'),
            r'^(i50 = .*?forfait = \{ valeur = )240', r'\g<1>400'),   # H44 : inspections au forfait
 "R20": sub(E, r"^heures_non_facturees_sup = \{ valeur = 0", "heures_non_facturees_sup = { valeur = 12"),   # H51
 "R21": usure(E),
 "R22": mode(usure(E, 20000), "deja_achete"),
 "R23": sub(E, r"^(tbo_annees = .*)$", r"\1\nheures_depuis_revision = { valeur = 2300 }"),
 "R24": sub(sub(usure(E), r"^acheteur_inscrit = true", "acheteur_inscrit = false"),
            r"^(intervalle_annees = .*)$", r"\1\ntvq = false"),
 "R18": sub(sub(E, r"^ameliorations = \[\]", 'ameliorations = [{ libelle = "Overhaul moteur", valeur = 30000 }]'),
            r"^emprunt = \{", "apport = { valeur = 40000 }\nemprunt = {"),
}

if __name__ == "__main__":
    (ICI / "fiches").mkdir(exist_ok=True)
    for k, t in VAR.items():
        (ICI / "fiches" / f"{k}.toml").write_text(t)
    print(f"{len(VAR)} fiches variantes → {ICI / 'fiches'}")
