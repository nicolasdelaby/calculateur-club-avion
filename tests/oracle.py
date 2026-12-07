#!/usr/bin/env python3
"""Oracle indépendant du calculateur de coûts d'avion (recette, volet A).

Écrit à partir de la spécification seule (README.md, fiche d'exemple et ses commentaires),
sans lire le calcul de la page : il refait chaque calcul indépendamment (sauf H6, voir HYPOTHESES).

Usage :
    python3 oracle.py                 # calcule tous les cas R03-R20, écrit attendus.json
    python3 oracle.py --cas R03       # affiche le détail d'un cas

Hypothèses de l'oracle : voir HYPOTHESES ci-dessous (reprises dans resultats-calculs.md).
"""
import copy
import json
import math
import sys
import tomllib
from pathlib import Path

ICI = Path(__file__).resolve().parent
FICHE_EX = ICI.parent / "fiches/exemple.toml"

HYPOTHESES = [
    "H1 Heures : heures facturées H (Hobbs) ; heures sans revenu M (vols d'essai/maintenance) ; heures volées F = H + M ; "
    "heures tach T = F × rapport tach/Hobbs. Tout coût variable est engagé sur F et réparti sur H (poste « heures sans revenu » = coût des M heures).",
    "H2 Réserves moteur et hélice : coût (USD × taux) ÷ intervalle heures par heure tach, appliqué aux T heures ; "
    "la limite calendaire (min avec T × intervalle années) seulement hors régime privé (doc 01 § 2). "
    "[Corrigé après comparaison : l'oracle figé l'appliquait aussi en privé, d'après doc 01 § 3.]",
    "H3 Huile : vidanges/an = max(T ÷ intervalle heures, 12 ÷ intervalle mois) × (quarts × prix + filtre + main-d'œuvre) ; "
    "appoint = quarts/h × prix × F (par heure de vol Hobbs, non converti en tach).",
    "H4 Inspections aux 100 h lissées : coût × max(0, T ÷ 100 − 1) par an — l'annuelle tient lieu d'une 100 h "
    "(CADRAGE § 3b : « le calcul par paliers comptait une inspection de trop »). Choix recoupé par le témoin 78,2 $/h de R01.",
    "H5 Carburant payé par le membre : hors P&L de l'exploitant (montré à part, non compté dans les variables).",
    "H6 Heures retenues = membres × heures par membre, plafonnées par la capacité "
    "((365 × (1 − météo %) − jours de maintenance) × heures par jour ÷ blocage). Statut « Sur capacité » si la demande dépasse. "
    "[Corrigé le 06/12/2026 : avec une section [utilisation.pointes], les heures perdues se comptent mois par mois "
    "(saison, météo plus mauvaise l'hiver, fins de semaine pleines, report en semaine), règle de la page retenue comme "
    "référence ; ce volet n'est donc plus indépendant de la page.]",
    "H7 Coût d'acquisition (à acheter) = prix + améliorations + frais + taxes non récupérables ; chaque taxe (TPS, TVQ) "
    "porte sur les lignes soumises : le prix selon la provenance (QC particulier : aucune ; QC entreprise, É.-U., Europe : TPS + TVQ ; "
    "autre province : TPS seule), améliorations et frais taxés sauf « taxable = false » ou « tps/tvq = false » (H18-H19, 06/12/2026). "
    "Taxes récupérables (acheteur inscrit et taxe récupérable) = trésorerie à avancer ; acheteur non inscrit : toutes au coût.",
    "H8 Déjà acheté : base = valeur marchande ; emprunt = financement.emprunt lu comme solde restant, amorti sur duree_ans ; "
    "aucune taxe ni frais ; améliorations ignorées.",
    "H9 Emprunt (à acheter) = coût d'acquisition − financement.apport si l'apport est donné (H23), sinon financement.emprunt + améliorations « dans_emprunt » ; apport = max(0, coût d'acquisition − emprunt) "
    "(apport négatif impossible ; l'emprunt n'est pas plafonné).",
    "H10 Prêt à mensualités constantes : i = taux/12, n = 12 × durée ; paiement annuel = 12 × mensualité ; "
    "intérêts moyens = (paiement annuel × durée − emprunt) ÷ durée ; remboursement moyen = emprunt ÷ durée ; taux 0 → emprunt ÷ durée.",
    "H11 Coûts de possession = dépréciation % × base (coût d'acquisition ou valeur marchande) + intérêts moyens + "
    "coût d'opportunité % × apport. Valeur résiduelle et DPA non utilisées (information seulement).",
    "H12 Niveaux à H heures : N1 = variables/h ; N2 = N1 + fixes/H ; N3 = N2 + possession/H ; trésorerie = N2 + paiement du prêt/H.",
    "H13 Seuils au tarif P : (charges annuelles du niveau) ÷ (P − variables/h), variables/h pris aux heures prévues (formule PARCOURS) ; "
    "N1 : 0 h si P > variables/h ; aucun seuil (« jamais ») si P ≤ variables/h.",
    "H14 Taux de marge = P ÷ N3 − 1 (sur coût de revient capital compris) ; bénéfice = (P − N3) × H ; "
    "tarif pour un taux de marge m = (1 + m) × N3.",
    "H15 Poste fixe hors_achat (modernisation) compté seulement en « déjà acheté ».",
    "H16 Année des améliorations ignorée (toutes capitalisées à l'achat).",
    "H52 Usure déjà consommée (06/12/2026) : pour le moteur et l'hélice, coût de révision × min(1, heures depuis la révision ÷ "
    "intervalle en heures). À acheter : ajoutée au coût d'acquisition, TPS et TVQ comme une amélioration (sauf tps/tvq/taxable = false) ; déjà acheté : base = valeur marchande + "
    "max(0, usure − fonds de réserve actuel). La réserve à l'heure ne change pas.",
]


def v(x, defaut=0.0):
    """Valeur d'un champ fiche, qu'il soit scalaire ou { valeur = … }."""
    if x is None:
        return defaut
    if isinstance(x, dict):
        return x.get("valeur", defaut)
    return x


def charger(chemin):
    with open(chemin, "rb") as f:
        return tomllib.load(f)


# ---------------------------------------------------------------- briques
def capacite(f):
    c = f.get("utilisation", {}).get("capacite", {})
    p = f.get("utilisation", {}).get("pointes", {})
    if not c:
        return None
    jours = 365 * (1 - v(c.get("meteo_pct")) / 100) - v(c.get("jours_maintenance"))
    resa = jours * v(c.get("heures_par_jour"))
    blocage = v(p.get("blocage"), 1.0) or 1.0
    return resa / blocage


# H6 (pointes) : forme de la météo dans l'année, hiver plus mauvais, ramenée à la moyenne meteo_pct de la fiche
FORME_METEO = [1.6, 1.6, 1.4, 1.0, 0.7, 0.6, 0.6, 0.6, 0.7, 0.9, 1.3, 1.6]
JOURS_MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]


def heures_perdues(f, demande):
    """Heures demandées mais non volées, mois par mois. Fin de semaine = 3 jours sur 7, semaine = 4 ;
    un jour offre (1 − météo du mois) × heures par jour ÷ blocage heures facturées. Le trop-plein de fin de
    semaine est perdu, sauf la part reportée en semaine (elle-même plafonnée)."""
    c = f.get("utilisation", {}).get("capacite", {})
    p = f.get("utilisation", {}).get("pointes", {})
    saison = v(p.get("saison_pct"))
    total_saison, forme_moy = sum(saison), sum(FORME_METEO) / 12
    perdues = 0.0
    for m in range(12):
        dem_mois = demande * saison[m] / total_saison
        meteo_mois = min(0.95, v(c["meteo_pct"]) / 100 * FORME_METEO[m] / forme_moy)
        jours = JOURS_MOIS[m] - v(c.get("jours_maintenance")) / 12
        offre_jour = (1 - meteo_mois) * v(c["heures_par_jour"]) / v(p["blocage"])
        fs = dem_mois * v(p["part_fin_semaine_pct"]) / 100
        exces_fs = max(0.0, fs - jours * 3 / 7 * offre_jour)
        report = v(p["report_pct"]) / 100
        dem_sem = dem_mois - fs + exces_fs * report
        exces_sem = max(0.0, dem_sem - jours * 4 / 7 * offre_jour)
        perdues += exces_fs * (1 - report) + exces_sem
    return perdues


def pret(emprunt, taux_pct, duree):
    if emprunt <= 0 or duree <= 0:
        return dict(paiement=0.0, interets=0.0, remboursement=0.0)
    n = round(12 * duree)
    i = taux_pct / 100 / 12
    mens = emprunt / n if i == 0 else emprunt * i / (1 - (1 + i) ** -n)
    paiement = 12 * mens
    total_int = mens * n - emprunt
    return dict(paiement=paiement, interets=total_int / duree, remboursement=emprunt / duree,
                mensualite=mens)


def non_facturees(f, H):
    """H50-H51 : heures non facturées M = a × (nb de 50 h) + b × (nb de 100 h + annuelle)
    + c × (H + M) / P (un vol d'essai par période de P heures de vol de petites réparations) + S (supplémentaires),
    avec T = (H + M) × r. Lissé, 100 h exigée, annuelle et T ≥ 100 : M = (k H + S) / (1 − k), k = (a + b) r / 100 + c / P.
    Sinon on compte inspection par inspection jusqu'à stabilité."""
    ins, u = f.get("inspections", {}), f["utilisation"]
    i50, i100 = ins.get("i50") or {}, ins.get("i100") or {}
    ec = f["variables"].get("par_heure", {}).get("entretien_courant") or {}
    S = v(u.get("heures_non_facturees_sup"))
    if "vol_h" not in i50 and "vol_h" not in i100 and "vol_h" not in ec:
        return v(u.get("heures_maintenance")) + S
    a, b, c, r = v(i50.get("vol_h")), v(i100.get("vol_h")), v(ec.get("vol_h")), v(u.get("rapport_tach_hobbs"), 1.0)
    P = v(ec.get("toutes_h"))
    cp = c / P if P else 0.0
    ann = "inspection_annuelle" in f.get("fixes", {})
    if ins.get("lisser", True) and ins.get("exigee_100h", False) and ann:
        k = (a + b) * r / 100 + cp
        M = (k * H + S) / (1 - k)
        if (H + M) * r >= 100:      # sous 100 h moteur : pas de 100 h, mais l'annuelle (et son vol) reste → on compte
            return M
    M = 0.0
    for _ in range(500):
        T = (H + M) * r
        n50 = (T / 100 if ins.get("lisser", True) else sum(1 for x in range(50, int(T) + 1, 50) if x % 100)) if i50 else 0
        n100 = (max(0.0, T / 100 - 1) if ins.get("lisser", True) else max(0, math.floor(T / 100) - 1)) if ins.get("exigee_100h", False) else 0
        M2 = a * n50 + b * (n100 + (1 if ann else 0)) + cp * (H + M) + S
        if abs(M2 - M) < 1e-9:
            break
        M = M2
    return M


def variables(f, H):
    u = f["utilisation"]
    M = non_facturees(f, H)
    F = H + M
    ratio = v(u.get("rapport_tach_hobbs"), 1.0)
    T = F * ratio
    var = f["variables"]
    taux = v(f["conventions"].get("taux_usd_cad"), 1.0)
    an = {}  # $/an par poste, sur les heures volées
    for k, x in var.get("par_heure", {}).items():
        # H41 : un poste $/h peut être fait de sous-postes (autres pièces majeures)
        if isinstance(x, dict) and "toutes_h" in x:     # H43 : budget par période de X heures de vol
            an[k] = (v(x["heures"]) * v(x["taux_horaire"]) + v(x.get("pieces"))) / v(x["toutes_h"]) * F
        else:
            # H46 : une pièce = prix d'une intervention (pièces + main-d'œuvre) ÷ heures entre deux interventions
            an[k] = (sum(v(p["prix"]) / v(p["toutes_h"]) if "toutes_h" in p else v(p) for p in x["postes"])
                     if isinstance(x, dict) and "postes" in x else v(x)) * F
    h = var.get("huile")
    if h:
        mo = h.get("main_oeuvre")      # H42 : temps × taux, ou montant (anciennes fiches)
        mo = v(mo["heures"]) * v(mo["taux_horaire"]) if isinstance(mo, dict) and "heures" in mo else v(mo)
        vid = v(h["capacite_qt"]) * v(h["prix_qt"]) + v(h.get("filtre")) + mo
        nb = max(T / v(h["intervalle_heures"]), 12 / v(h["intervalle_mois"]) if v(h.get("intervalle_mois")) else 0)
        an["huile_vidanges"] = nb * vid
        # H42 : « 1 pinte toutes les X h » ; anciennes fiches : pintes par heure
        qt_h = (1 / v(h["appoint_toutes_h"]) if v(h["appoint_toutes_h"]) else 0.0) if "appoint_toutes_h" in h else v(h.get("appoint_qt_h"))
        an["huile_appoint"] = qt_h * v(h["prix_qt"]) * F
    for cle, ki, ka in (("reserve_moteur", "tbo_heures", "tbo_annees"),
                        ("reserve_helice", "intervalle_heures", "intervalle_annees")):
        r = var.get(cle)
        if r:
            # H41 : prix de révision saisi en $ CA ; anciennes fiches en $ US × taux
            cout = v(r["cout_revision"]) if "cout_revision" in r else v(r["cout_revision_usd"]) * taux
            hmax = v(r[ki])
            # CORRECTION après comparaison (05/12) : doc 01 § 2, tableau « Régime » — en privé le TBO en heures fait foi
            # (recommandation) ; la limite calendaire ne joue qu'en régime commercial. L'oracle figé l'appliquait partout.
            if v(r.get(ka)) and f["conventions"].get("regime", "prive") != "prive":
                hmax = min(hmax, T * v(r[ka]))
            an[cle] = (cout / hmax * T) if hmax > 0 else 0.0
    ins = f.get("inspections", {})
    if ins.get("exigee_100h", False):
        # H41 : 100 h = main-d'œuvre (taux × heures) + pièces ; anciennes fiches : forfait
        i = ins.get("i100")
        c100 = (v(i["forfait"]) if i.get("mode") == "forfait" else v(i["taux_horaire"]) * v(i["heures"]) + v(i.get("pieces"))) if i else v(ins.get("inspection_100h"))   # H44 : ou forfait
        if ins.get("lisser", True):
            an["inspection_100h"] = c100 * max(0.0, T / 100 - 1)
        else:
            an["inspection_100h"] = c100 * max(0, math.floor(T / 100) - 1)
    i = ins.get("i50")
    if i:   # H41 : 50 h à 50, 150, 250… h moteur (entre deux 100 h), même si la 100 h n'est pas exigée
        c50 = v(i["forfait"]) if i.get("mode") == "forfait" else v(i["taux_horaire"]) * v(i["heures"]) + v(i.get("pieces"))   # H44
        n50 = T / 100 if ins.get("lisser", True) else sum(1 for k in range(50, int(T) + 1, 50) if k % 100)
        an["inspection_50h"] = c50 * n50
    total_an = sum(an.values())
    par_h = {k: x / H for k, x in an.items()}
    # part « heures sans revenu » : coût des M heures, réparti sur H
    sans_revenu_h = total_an * (M / F) / H if F else 0.0
    carb = var.get("carburant", {})
    carb_h = v(carb.get("consommation_l_h")) * v(carb.get("prix_l"))
    return dict(H=H, M=M, F=F, T=T, postes_h=par_h, sans_revenu_h=sans_revenu_h,
                var_h=total_an / H, var_an=total_an, carburant_h_membre=carb_h)


def fixes(f, mode):
    tot, det = 0.0, {}
    for k, x in f.get("fixes", {}).items():
        if isinstance(x, dict) and x.get("hors_achat") and mode == "a_acheter":
            det[k] = 0.0
            continue
        # H31-H32 : gestion = taux horaire × heures/mois × 12 ; licences = somme des sous-postes
        m = (v(x["taux_horaire"]) * v(x["heures_mois"]) * 12 if isinstance(x, dict) and "taux_horaire" in x
             else sum(v(p) for p in x["postes"]) if isinstance(x, dict) and "postes" in x else v(x))
        det[k] = m
        tot += m
    for x in f.get("fixes_autres", []):
        tot += v(x)
    return tot, det


def capital(f, mode):
    cap = f["capital"]
    fin = f.get("financement", {})
    dep = v(cap.get("depreciation_pct")) / 100
    opp = v(cap.get("cout_opportunite_pct")) / 100
    taux = v(fin.get("taux_pct"))
    duree = v(fin.get("duree_ans"), 10)
    acq = f.get("acquisition", {})
    out = {}
    # H52 : usure déjà consommée (heures depuis la révision)
    var, taux_fx = f["variables"], v(f["conventions"].get("taux_usd_cad"), 1.0)
    usure = 0.0
    usures = []      # (part usée, ligne de la fiche) : TPS / TVQ comme une amélioration
    for cle, ki in (("reserve_moteur", "tbo_heures"), ("reserve_helice", "intervalle_heures")):
        r = var.get(cle) or {}
        if r.get("heures_depuis_revision") is None or not v(r.get(ki)):
            continue
        cout = v(r["cout_revision"]) if "cout_revision" in r else v(r["cout_revision_usd"]) * taux_fx
        u = cout * min(1.0, max(0.0, v(r["heures_depuis_revision"])) / v(r[ki]))
        usure += u
        usures.append((u, r))
    if mode == "deja_achete":
        base = v(cap.get("valeur_marchande")) + max(0.0, usure - v(cap.get("fonds_reserve")))
        emprunt = v(fin.get("emprunt"))
        out.update(taxes_avancer=0.0, taxes_non_recup=0.0, cout_acquisition=None)
    else:
        prix = v(acq.get("prix")) if "prix" in acq else v(fin.get("prix_achat"))
        amel = acq.get("ameliorations", [])
        amel_tot = sum(v(a) for a in amel)
        amel_emp = sum(v(a) for a in amel if a.get("dans_emprunt"))
        frais = sum(v(x) for x in acq.get("frais", []))
        base_acq = prix + amel_tot + frais + usure
        rec = nonrec = 0.0
        prov = acq.get("provenance", "qc_entreprise")
        sur_prix = {"qc_particulier": set(), "autre_province": {"tps"}}.get(prov, {"tps", "tvq"})
        inscrit = acq.get("acheteur_inscrit", True)
        for t in acq.get("taxes", []):
            c = (t.get("cle") or t["libelle"]).lower()
            soumis = lambda x: x.get("taxable", True) and x.get(c, True)
            b = (prix if c in sur_prix else 0) + sum(v(x) for x in amel + acq.get("frais", []) if soumis(x)) \
                + sum(u for u, r in usures if soumis(r))
            m = b * t["taux_pct"] / 100
            if inscrit and t.get("recuperable", True):
                rec += m
            else:
                nonrec += m
        base = base_acq + nonrec
        # H23 (06/12/2026) : apport saisi → emprunt nécessaire = coût d'acquisition − apport (jamais < 0)
        emprunt = max(0.0, base - v(fin.get("apport"))) if "apport" in fin else v(fin.get("emprunt")) + amel_emp
        out.update(prix=prix, ameliorations=amel_tot, frais=frais, taxes_avancer=rec,
                   taxes_non_recup=nonrec, cout_acquisition=base)
    apport = max(0.0, base - emprunt)
    p = pret(emprunt, taux, duree)
    deprec = dep * base
    opport = opp * apport
    out.update(base=base, emprunt=emprunt, apport=apport, depreciation=deprec, cout_opportunite=opport,
               interets=p["interets"], paiement_pret=p["paiement"], remboursement=p["remboursement"],
               possession=deprec + p["interets"] + opport)
    return out


def calculer(f, mode=None, H=None, P=None, marge_visee=None):
    mode = mode or f["capital"].get("mode", "deja_achete")
    u = f["utilisation"]
    b = u.get("budget", {})
    demande = v(b.get("membres")) * v(b.get("heures_par_membre")) if b else v(u.get("heures_prevues"))
    if H is None:
        H = demande
    else:
        demande = H
    cap = capacite(f)
    statut = "OK"
    pointes = f.get("utilisation", {}).get("pointes")
    if pointes and f.get("utilisation", {}).get("capacite", {}).get("meteo_pct") is not None:
        perdues = heures_perdues(f, demande)
        if perdues > 1e-9:
            statut = "Sur capacité"
            H = demande - perdues
    elif cap is not None and demande > cap:
        statut = "Sur capacité"
        H = cap
    P = v(f["revenus"].get("tarif_moyen_ht")) if P is None else P
    va = variables(f, H)
    fx, fx_det = fixes(f, mode)
    k = capital(f, mode)
    vh = va["var_h"]
    n1, n2 = vh, vh + fx / H
    n3 = n2 + k["possession"] / H
    tr = n2 + k["paiement_pret"] / H
    if marge_visee is not None:
        P = (1 + marge_visee) * n3
    mcv = P - vh

    def seuil(charges):
        return charges / mcv if mcv > 0 else None

    return dict(
        mode=mode, heures=H, demande=demande, capacite=cap, statut=statut, tarif=P,
        variables_h=vh, variables_postes_h=va["postes_h"], sans_revenu_h=va["sans_revenu_h"],
        carburant_h_membre=va["carburant_h_membre"], heures_tach=va["T"],
        fixes_an=fx, fixes_postes=fx_det, **{f"cap_{a}": b_ for a, b_ in k.items()},
        prix_min=dict(n1=n1, n2=n2, n3=n3, tresorerie=tr),
        seuils=dict(n1=(0.0 if mcv > 0 else None), n2=seuil(fx), n3=seuil(fx + k["possession"]),
                    tresorerie=seuil(fx + k["paiement_pret"])),
        taux_marge=P / n3 - 1, benefice=(P - n3) * H, marge_exploitation=(P - n2) * H,
    )


# ---------------------------------------------------------------- cas de la recette
def cas():
    e = charger(FICHE_EX)
    C = {}
    C["R03"] = ("exemple à acheter 300 h 180 $", e, dict(H=300, P=180))
    e4 = copy.deepcopy(e); e4["financement"]["emprunt"]["valeur"] = 0
    C["R04"] = ("exemple comptant", e4, {})
    e5 = copy.deepcopy(e); e5["acquisition"]["ameliorations"] = [dict(libelle="Avionique", valeur=20000, dans_emprunt=True)]
    e5["financement"]["emprunt"]["valeur"] = 100000
    C["R05"] = ("exemple + 20 000 $ dans l'emprunt", e5, {})
    e6 = copy.deepcopy(e); e6["acquisition"]["ameliorations"] = [dict(libelle="Avionique", valeur=20000, dans_emprunt=False)]
    C["R06"] = ("exemple + 20 000 $ hors emprunt", e6, {})
    e7 = copy.deepcopy(e)
    for t in e7["acquisition"]["taxes"]:
        if t["libelle"] == "TVQ":
            t["recuperable"] = False
    C["R07"] = ("exemple TVQ non récupérable", e7, {})
    e8 = copy.deepcopy(e); e8["utilisation"]["budget"]["membres"]["valeur"] = 80
    e8["utilisation"]["budget"]["heures_par_membre"]["valeur"] = 30
    C["R08"] = ("exemple 80 × 30 h (sur capacité)", e8, {})
    C["R09"] = ("exemple tarif 70 $", e, dict(P=70))
    e10 = copy.deepcopy(e); e10["financement"]["taux_pct"]["valeur"] = 0
    C["R10"] = ("exemple taux 0 %", e10, {})
    C["R11"] = ("exemple déjà acheté", e, dict(mode="deja_achete"))
    C["R12"] = ("exemple 50 h", e, dict(H=50))
    C["R13"] = ("exemple taux de marge 10 %", e, dict(marge_visee=0.10))
    e14a = copy.deepcopy(e); e14a["financement"]["duree_ans"]["valeur"] = 1
    C["R14a"] = ("exemple prêt 1 an", e14a, {})
    e14b = copy.deepcopy(e); e14b["financement"]["duree_ans"]["valeur"] = 20
    C["R14b"] = ("exemple prêt 20 ans", e14b, {})
    e14c = copy.deepcopy(e); e14c["financement"]["emprunt"]["valeur"] = 200000
    C["R14c"] = ("exemple emprunt 200 000 > coût (apport négatif)", e14c, {})
    e15 = copy.deepcopy(e); e15["acquisition"]["provenance"] = "qc_particulier"
    C["R15"] = ("exemple vendeur particulier au Québec (pas de taxe sur le prix)", e15, {})
    e16 = copy.deepcopy(e); e16["acquisition"]["provenance"] = "autre_province"
    C["R16"] = ("exemple avion d'une autre province (TPS seule sur le prix)", e16, {})
    e17 = copy.deepcopy(e); e17["acquisition"]["acheteur_inscrit"] = False
    C["R17"] = ("exemple acheteur non inscrit (taxes au coût)", e17, {})
    e18 = copy.deepcopy(e); e18["financement"]["apport"] = {"valeur": 40000}
    e18["acquisition"]["ameliorations"] = [dict(libelle="Overhaul moteur", valeur=30000)]
    C["R18"] = ("exemple apport 40 000 $ + overhaul 30 000 $ (emprunt = coût − apport)", e18, {})
    e19 = copy.deepcopy(e)        # H44 : inspections saisies au forfait
    e19["inspections"]["i100"].update(mode="forfait", forfait={"valeur": 3000})
    e19["inspections"]["i50"].update(mode="forfait", forfait={"valeur": 400})
    C["R19"] = ("exemple inspections au forfait (100 h 3 000 $, 50 h 400 $)", e19, {})
    e20 = copy.deepcopy(e); e20["utilisation"]["heures_non_facturees_sup"] = {"valeur": 12}   # H51
    C["R20"] = ("exemple 12 h non facturées supplémentaires (marge, vols offerts)", e20, {})
    e21 = copy.deepcopy(e)        # H52 : moteur à 1 500 h sur 2 000, hélice à 500 h sur 2 000
    e21["variables"]["reserve_moteur"]["heures_depuis_revision"] = {"valeur": 1500}
    e21["variables"]["reserve_helice"]["heures_depuis_revision"] = {"valeur": 500}
    C["R21"] = ("exemple à acheter, moteur 1 500 h et hélice 500 h depuis la révision", e21, {})
    e22 = copy.deepcopy(e21); e22["capital"]["fonds_reserve"] = {"valeur": 20000}
    C["R22"] = ("exemple déjà acheté, mêmes heures, fonds de réserve 20 000 $", e22, dict(mode="deja_achete"))
    e23 = copy.deepcopy(e); e23["variables"]["reserve_moteur"]["heures_depuis_revision"] = {"valeur": 2300}
    C["R23"] = ("exemple à acheter, moteur au-delà du TBO (2 300 h)", e23, {})
    e24 = copy.deepcopy(e21); e24["acquisition"]["acheteur_inscrit"] = False
    e24["variables"]["reserve_helice"]["tvq"] = False
    C["R24"] = ("R21, acheteur non inscrit, hélice sans TVQ (taxes sur la part usée)", e24, {})
    return C


CLES = ["variables_h", "fixes_an", "cap_possession", "cap_paiement_pret", "cap_interets", "cap_taxes_avancer",
        "cap_cout_acquisition", "cap_base", "cap_apport", "cap_emprunt", "heures", "statut", "tarif", "taux_marge", "benefice"]


def resume(r):
    d = {k: r[k] for k in CLES}
    d["prix_min"] = r["prix_min"]
    d["seuils"] = r["seuils"]
    return d


def main():
    tous = cas()
    if "--cas" in sys.argv:
        k = sys.argv[sys.argv.index("--cas") + 1]
        lib, f, o = tous[k]
        print(lib)
        print(json.dumps(calculer(f, **o), indent=1, ensure_ascii=False))
        return
    att = {}
    for k, (lib, f, o) in tous.items():
        r = calculer(f, **o)
        att[k] = dict(libelle=lib, **resume(r))
    (ICI / "attendus.json").write_text(json.dumps(att, indent=1, ensure_ascii=False))
    for k, a in att.items():
        p, s = a["prix_min"], a["seuils"]
        fmt = lambda x: "jamais" if x is None else f"{x:.0f}"
        print(f"{k:5} var {a['variables_h']:7.2f} | N1-4 {p['n1']:.1f}/{p['n2']:.1f}/{p['n3']:.1f}/{p['tresorerie']:.1f}"
              f" | seuils {fmt(s['n2'])}/{fmt(s['n3'])}/{fmt(s['tresorerie'])} | fixes {a['fixes_an']:.0f}"
              f" poss {a['cap_possession']:.0f} pret {a['cap_paiement_pret']:.0f} taxes {a['cap_taxes_avancer']:.0f}"
              f" | marge {100*a['taux_marge']:.1f}% bén {a['benefice']:.0f} | {a['heures']:.0f} h {a['statut']}")


if __name__ == "__main__":
    main()
