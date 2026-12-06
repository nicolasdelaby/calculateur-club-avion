#!/usr/bin/env python3
"""Fabrique les fiches variantes (tests/fiches/, régénérées à chaque passage), lance calcul.py dessus et compare à l'oracle.
Les fiches originales ne sont jamais modifiées."""
import json, re, subprocess, sys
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

# tarif R13 = 1,10 × N3 de l'oracle (calcul.py n'a pas de saisie « marge visée »)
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
 "R18": sub(sub(E, r"^ameliorations = \[\]", 'ameliorations = [{ libelle = "Overhaul moteur", valeur = 30000 }]'),
            r"^emprunt = \{", "apport = { valeur = 40000 }\nemprunt = {"),
}

def num(s): return float(s.replace(" ", "").replace(" ", "").replace(",", "."))

def lancer(k, txt):
    p = ICI / "fiches" / f"{k}.toml"; p.write_text(txt)
    r = subprocess.run([sys.executable, str(ICI.parent / "calcul.py"), str(p)], capture_output=True, text=True)
    out = r.stdout + r.stderr
    d = {"brut": out, "code": r.returncode}
    try:
        H = num(re.search(r"scénario de référence ([\d.]+) h", out).group(1))
        d["heures"] = H
        d["variables_h"] = num(re.search(r"= total\s+([-\d.]+)\n", out).group(1))
        d["fixes_an"] = num(re.search(r"COÛTS FIXES.*?= total\s+([\d  ]+)\n", out, re.S).group(1))
        d["cap_possession"] = num(re.search(r"\((?:capital|possession|capital investi) : [^)]*\)\s+([\d  ]+)", out).group(1))
        m = re.search(r"plancher ([-\d.]+) · exploitation ([-\d.]+) · capital compris ([-\d.]+) · trésorerie ([-\d.]+)", out)
        d["prix_min"] = dict(n1=num(m[1]), n2=num(m[2]), n3=num(m[3]), tresorerie=num(m[4]))
        d["cap_paiement_pret"] = (d["prix_min"]["tresorerie"] - d["prix_min"]["n2"]) * H
        ls = re.search(r"Seuil de rentabilité : (.*)", out).group(1)
        nums = re.findall(r"([-\d  ]+|[^\d·]+?) h", ls)
        sm = re.search(r"(\S+) h \(exploitation\) · (\S+) h \(capital compris\) · seuil de trésorerie (\S+) h", ls)
        d["seuils"] = dict(n2=sm[1], n3=sm[2], tresorerie=sm[3]) if sm else ls
        d["taux_marge"] = num(re.search(r"capital compris\) : ([-\d.]+) %", out).group(1)) / 100
        b = re.search(r"base ([\d  ]+) \$", out); d["cap_base"] = num(b.group(1)) if b else None
    except Exception as e:
        d["erreur_lecture"] = repr(e)
    return d

if __name__ == "__main__":
    (ICI / "fiches").mkdir(exist_ok=True)
    res = {k: lancer(k, t) for k, t in VAR.items()}
    (ICI / "fiches" / "_sorties-calcul.json").write_text(json.dumps(res, indent=1, ensure_ascii=False))
    for k, d in res.items():
        print(k, {x: y for x, y in d.items() if x != "brut"})
