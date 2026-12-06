#!/usr/bin/env python3
"""Coûts d'un avion — structure Conklin & de Decker — v0.3 (05/12/2026 : capital « à acheter », 3 niveaux + trésorerie ;
recette : heures = membres × heures par membre plafonnées à la capacité, durée de prêt ≥ 1 an, « jamais »).

Usage : python3 calcul.py <fiche.toml> [--regime prive|commercial-703]

Lit une fiche avion (TOML), calcule par scénario d'heures (Hobbs) :
coût variable horaire, coûts fixes, budget annuel, coût complet horaire, P&L et seuil de rentabilité.
Méthode et vocabulaire : README.md
"""
import math
import sys
import tomllib

TAXES_QC = 1.14975


def v(x):
    """Valeur d'un champ { valeur = …, qualite = … } ou d'un nombre nu."""
    return x["valeur"] if isinstance(x, dict) else x


def qualite(x):
    return x.get("qualite", "?") if isinstance(x, dict) else "?"


def reserve_par_h_hobbs(cout_cad, interv_h, interv_ans, tach_par_an, ratio, regime):
    """Réserve par heure Hobbs. En privé, l'intervalle en heures fait foi (recommandation) ;
    en commercial, l'échéance calendaire peut arriver avant : on prend la plus proche."""
    heures_utiles = interv_h
    if regime != "prive":
        heures_utiles = min(interv_h, interv_ans * tach_par_an)
    return cout_cad / heures_utiles * ratio


def mo_vidange(hu):
    """H42 (06/12/2026) : main-d'œuvre d'une vidange = heures × taux horaire ; anciennes fiches : montant."""
    mo = hu.get("main_oeuvre", 0)
    if isinstance(mo, dict) and "heures" in mo:
        return (v(mo["heures"]) or 0) * (v(mo["taux_horaire"]) or 0)
    return v(mo) or 0


def appoint_qt_h(hu):
    """H42 : appoints saisis comme « 1 pinte toutes les X heures de vol » ; anciennes fiches : pintes par heure."""
    if "appoint_toutes_h" in hu:
        x = v(hu["appoint_toutes_h"]) or 0
        return 1 / x if x > 0 else 0.0
    return v(hu.get("appoint_qt_h", 0)) or 0


def huile_par_h(hu, tach, h_volees):
    """Huile par heure volée (Hobbs) : vidanges (quantité du POH + filtre + main-d'œuvre) au plus proche de
    l'intervalle en heures moteur ou en mois (motoriste), plus les appoints entre deux vidanges."""
    if h_volees <= 0:
        return 0.0
    vidanges = max(tach / v(hu["intervalle_heures"]), 12 / v(hu.get("intervalle_mois", 12)))
    par_vidange = v(hu["capacite_qt"]) * v(hu["prix_qt"]) + v(hu.get("filtre", 0)) + mo_vidange(hu)
    appoints = appoint_qt_h(hu) * v(hu["prix_qt"]) * h_volees     # appoints notés par heure de vol
    return (vidanges * par_vidange + appoints) / h_volees


def cout_revision(r, fx):
    """H41 (06/12/2026) : révision en $ CA (cout_revision) ; anciennes fiches : cout_revision_usd × taux de change."""
    return v(r["cout_revision"]) if "cout_revision" in r else v(r["cout_revision_usd"]) * fx


def cout_inspection(insp, cle, ancienne=None):
    """H41 : une inspection = taux horaire × heures d'atelier + pièces ; anciennes fiches : montant forfaitaire."""
    if cle in insp:
        i = insp[cle]
        if i.get("mode") == "forfait":            # H44 (06/12/2026) : prix forfaitaire au lieu du détail
            return v(i["forfait"]) or 0
        return (v(i["taux_horaire"]) or 0) * (v(i["heures"]) or 0) + (v(i.get("pieces", 0)) or 0)
    return v(insp[ancienne])


def val_poste(p):
    """Sous-poste : montant, ou H46 (06/12/2026) « prix (pièces + main-d'œuvre) toutes les X h » → $ par heure."""
    if "toutes_h" in p:
        per = v(p["toutes_h"]) or 0
        return (v(p.get("prix", 0)) or 0) / per if per > 0 else 0.0
    return v(p.get("valeur", 0)) or 0


def val_ph(x):
    """Poste en $ par heure de vol. H43 (06/12/2026) : budget sur une période (« toutes les X h de vol ») :
    (heures d'atelier × taux + pièces) ÷ X. Sinon : montant $/h, ou somme de sous-postes (val_fixe)."""
    if isinstance(x, dict) and "toutes_h" in x:
        per = v(x["toutes_h"]) or 0
        return ((v(x["heures"]) or 0) * (v(x["taux_horaire"]) or 0) + (v(x.get("pieces", 0)) or 0)) / per if per > 0 else 0.0
    return val_fixe(x)


def val_fixe(x):
    """Montant annuel d'un coût fixe (H31-H32, 06/12/2026) : coût horaire × heures par mois × 12 (gestion),
    somme de sous-postes (licences et abonnements), sinon la valeur."""
    if isinstance(x, dict) and "taux_horaire" in x:
        return (v(x["taux_horaire"]) or 0) * (v(x.get("heures_mois", 0)) or 0) * 12
    if isinstance(x, dict) and "postes" in x:
        return sum(val_poste(p) for p in x["postes"])
    return v(x)


def mode_capital(f):
    """« deja_achete » (défaut, comportement v4) ou « a_acheter » = projet d'achat ([capital].mode ; « projet_achat » accepté)."""
    return "a_acheter" if f.get("capital", {}).get("mode") in ("a_acheter", "projet_achat") else "deja_achete"


# Provenance de l'avion → taxes sur le prix (H19, 06/12/2026). Améliorations et frais : cases propres à chaque ligne.
PROVENANCES = {
    "qc_particulier": dict(libelle="Québec, particulier", tps=False, tvq=False),
    "qc_entreprise":  dict(libelle="Québec, entreprise", tps=True, tvq=True),
    "autre_province": dict(libelle="Autre province", tps=True, tvq=False),
    "etats_unis":     dict(libelle="États-Unis", tps=True, tvq=True),
    "europe":         dict(libelle="Europe", tps=True, tvq=True),
}


def cle_taxe(t):
    """« tps » ou « tvq » : clé explicite, sinon tirée du libellé."""
    return (t.get("cle") or t.get("libelle", "")).strip().lower()


def taxee(ligne, cle):
    """Une ligne (amélioration, frais) est-elle soumise à cette taxe ? Défaut : oui ; « taxable = false » coupe tout."""
    if ligne.get("taxable") is False:
        return False
    return ligne.get(cle, True) is not False


def acquisition(f):
    """Coût d'acquisition d'un avion à acheter : prix + améliorations + frais accessoires + taxes non récupérables.
    Chaque taxe porte sur les lignes cochées : le prix selon la provenance, améliorations et frais selon leurs cases
    (H18-H19). Récupérables si l'acheteur est inscrit aux taxes (et la taxe récupérable) : trésorerie à avancer, pas un coût."""
    a = f.get("acquisition", {})
    prix = v(a["prix"]) if "prix" in a else v(f.get("financement", {}).get("prix_achat", 0)) or 0
    amels, frs = a.get("ameliorations", []), a.get("frais", [])
    amel = sum(v(x.get("valeur", 0)) or 0 for x in amels)
    amel_emprunt = sum(v(x.get("valeur", 0)) or 0 for x in amels if x.get("dans_emprunt"))
    frais = sum(v(x.get("valeur", 0)) or 0 for x in frs)
    prov = PROVENANCES.get(a.get("provenance", "qc_entreprise"), PROVENANCES["qc_entreprise"])
    inscrit = a.get("acheteur_inscrit", True)
    taxes_cout = taxes_avance = 0.0
    detail = []
    for t in a.get("taxes", []):
        c = cle_taxe(t)
        base = (prix if prov.get(c, True) else 0) + sum((v(x.get("valeur", 0)) or 0) for x in amels + frs if taxee(x, c))
        m = base * (v(t.get("taux_pct", 0)) or 0) / 100
        detail.append(dict(cle=c, base=base, montant=m))
        if inscrit and t.get("recuperable", True):
            taxes_avance += m
        else:
            taxes_cout += m
    return dict(prix=prix, ameliorations=amel, ameliorations_emprunt=amel_emprunt, frais=frais, taxes=detail,
                taxes_cout=taxes_cout, taxes_avance=taxes_avance, cout=prix + amel + frais + taxes_cout)


def financement(f):
    """Prêt à mensualités constantes : paiement annuel, intérêts moyens par an sur la durée.
    Avion à acheter : si la fiche donne un apport, emprunt = coût d'acquisition − apport (H23, 06/12/2026) ;
    sinon (ancienne forme) emprunt de la fiche + travaux « dans_emprunt »."""
    fi = f.get("financement", {})
    emprunt = v(fi.get("emprunt", 0)) or 0
    if mode_capital(f) == "a_acheter":
        if "apport" in fi:
            emprunt = max(0.0, acquisition(f)["cout"] - (v(fi["apport"]) or 0))
        else:
            emprunt += acquisition(f)["ameliorations_emprunt"]
    taux = (v(fi.get("taux_pct", 0)) or 0) / 100
    ans = v(fi.get("duree_ans", 10))
    ans = 10 if ans is None else max(1.0, ans)        # D5 : au moins 1 an
    if emprunt <= 0:
        return dict(emprunt=0.0, paiement_annuel=0.0, interets_moyens=0.0, interets_an1=0.0)
    i, n = taux / 12, ans * 12
    mens = emprunt / n if i == 0 else emprunt * i / (1 - (1 + i) ** -n)
    return dict(emprunt=emprunt, paiement_annuel=mens * 12, interets_moyens=(mens * n - emprunt) / ans,
                interets_an1=emprunt * taux)


JOURS_MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
# forme de la météo dans l'année (hiver plus mauvais) ; ramenée à la moyenne meteo_pct de la fiche
FORME_METEO = [1.6, 1.6, 1.4, 1.0, 0.7, 0.6, 0.6, 0.6, 0.7, 0.9, 1.3, 1.6]


def heures_volees(f, demandees):
    """Heures réellement volées quand la demande se concentre (fins de semaine, été).

    Par mois : demande = heures × saison ; fin de semaine = part_fin_semaine ; capacité d'un jour en heures
    facturées = (1 − météo du mois) × heures_par_jour ÷ blocage. Ce qui dépasse en fin de semaine est perdu,
    sauf report_pct reporté en semaine (lui-même plafonné). Retourne (volees, perdues, detail par mois).
    """
    u = f.get("utilisation", {})
    cap, pt = u.get("capacite"), u.get("pointes")
    if not cap or not pt:
        return demandees, 0.0, []
    meteo = v(cap["meteo_pct"]) / 100
    hj = v(cap["heures_par_jour"])
    maint = v(cap.get("jours_maintenance", 0))
    bl = v(pt["blocage"])
    pfs = v(pt["part_fin_semaine_pct"]) / 100
    rep = v(pt["report_pct"]) / 100
    sais = v(pt["saison_pct"])
    tot = sum(sais)
    moy = sum(FORME_METEO) / 12
    perdues, detail = 0.0, []
    for m in range(12):
        dm = demandees * sais[m] / tot
        met = min(0.95, meteo * FORME_METEO[m] / moy)
        jours = JOURS_MOIS[m] - maint / 12
        par_jour = (1 - met) * hj / bl
        cap_we, cap_sem = jours * 3 / 7 * par_jour, jours * 4 / 7 * par_jour
        dem_we = dm * pfs
        trop_we = max(0.0, dem_we - cap_we)
        dem_sem = dm - dem_we + trop_we * rep
        trop_sem = max(0.0, dem_sem - cap_sem)
        p = trop_we * (1 - rep) + trop_sem
        perdues += p
        detail.append(dict(mois=m + 1, demande=dm, perdues=p, cap_we=cap_we, dem_we=dem_we))
    return demandees - perdues, perdues, detail


def capacite_annuelle(f):
    """Capacité en heures facturées par an : (365 × (1 − météo %) − jours de maintenance) × heures par jour ÷ blocage,
    sinon le plafond physique de la fiche ; None si la fiche n'en dit rien."""
    u = f.get("utilisation", {})
    cap, pt = u.get("capacite"), u.get("pointes")
    if cap and cap.get("heures_par_jour") is not None:
        meteo = v(cap["meteo_pct"]) / 100 if "meteo_pct" in cap else (v(cap.get("jours_meteo", 0)) or 0) / 365
        jours = max(0.0, 365 * (1 - meteo) - (v(cap.get("jours_maintenance", 0)) or 0))
        return jours * v(cap["heures_par_jour"]) / (v(pt["blocage"]) if pt and v(pt.get("blocage", 0)) else 1)
    phys = u.get("potentiel", {}).get("physique")
    return v(phys) if phys is not None else None


def heures_retenues(f):
    """Heures de référence (D1, D2 de la recette) : demande = membres × heures par membre ([utilisation.budget]),
    sinon heures_prevues ; plafonnée par le calcul mois par mois (pointes) ou, à défaut, par la capacité annuelle.
    Retourne (demandees, volees, perdues, capacite)."""
    u = f["utilisation"]
    b = u.get("budget", {})
    if b.get("membres") is not None and b.get("heures_par_membre") is not None:
        dem = v(b["membres"]) * v(b["heures_par_membre"])
    else:
        dem = v(u["heures_prevues"])
    cap = capacite_annuelle(f)
    if u.get("capacite") and u.get("pointes"):
        vol, perdues, _ = heures_volees(f, dem)
    else:
        vol = min(dem, cap) if cap is not None else dem
        perdues = dem - vol
    return dem, vol, perdues, cap


def heures_non_facturees(f, heures):
    """H50-H51 (06/12/2026) : heures de vol non facturées (essais, convoyage vers l'atelier) = heures par inspection
    × nombre d'inspections de l'année (50 h, 100 h, et l'annuelle qui remplace une 100 h). Le nombre d'inspections
    dépend des heures moteur, qui comprennent ces vols : point fixe. Sans « vol_h » : heures_maintenance de la fiche."""
    insp, u = f.get("inspections", {}), f["utilisation"]
    a = v(insp["i50"].get("vol_h", 0)) if "i50" in insp else 0
    b = v(insp["i100"].get("vol_h", 0)) if "i100" in insp else 0
    # H51 (06/12/2026) : + un vol d'essai par période de petites réparations (X h de vol) + heures supplémentaires par an
    ec = f["variables"]["par_heure"].get("entretien_courant", {})
    c = v(ec.get("vol_h", 0)) if isinstance(ec, dict) else 0
    per = v(ec.get("toutes_h", 0)) if isinstance(ec, dict) else 0
    sup = v(u.get("heures_non_facturees_sup", 0)) or 0
    if not (any(isinstance(insp.get(k), dict) and "vol_h" in insp[k] for k in ("i50", "i100"))
            or (isinstance(ec, dict) and "vol_h" in ec)):
        return (v(u.get("heures_maintenance", 0)) or 0) + sup
    ratio = v(f["utilisation"]["rapport_tach_hobbs"])
    annuelle = 1 if ("inspection_annuelle" in f.get("fixes", {}) or "annuelle" in insp) else 0
    hm = 0.0
    for _ in range(200):
        tach = (heures + hm) * ratio
        n50 = (tach / 100 if insp.get("lisser") else math.floor(tach / 50) - math.floor(tach / 100)) if "i50" in insp else 0
        if not insp.get("exigee_100h"):
            n100 = 0
        elif insp.get("lisser"):
            n100 = max(0.0, tach / 100 - 1)
        else:
            n100 = max(0, math.ceil(tach / 100) - 1)
        nouveau = a * n50 + b * (n100 + annuelle) + (c * (heures + hm) / per if per > 0 else 0) + sup
        if abs(nouveau - hm) < 1e-9:
            break
        hm = nouveau
    return hm


def calcule(f, heures, regime, h_maint=None, tarif=None):
    fx = v(f["conventions"]["taux_usd_cad"])
    ratio = v(f["utilisation"]["rapport_tach_hobbs"])
    if h_maint is None:
        h_maint = heures_non_facturees(f, heures)
    h_tot = heures + h_maint            # heures volées ; « heures » = heures facturées
    tach = h_tot * ratio
    var = f["variables"]

    lignes_var = {k: val_ph(x) for k, x in var["par_heure"].items()}   # H41 : « postes » = somme de sous-postes ($/h)
    if "huile" in var:                          # sinon : ancienne fiche, huile forfaitaire sous [par_heure]
        lignes_var["huile"] = huile_par_h(var["huile"], tach, h_tot)
    m, h = var["reserve_moteur"], var["reserve_helice"]
    lignes_var["reserve_moteur"] = reserve_par_h_hobbs(
        cout_revision(m, fx), v(m["tbo_heures"]), v(m["tbo_annees"]), tach, ratio, regime)
    lignes_var["reserve_helice"] = reserve_par_h_hobbs(
        cout_revision(h, fx), v(h["intervalle_heures"]), v(h["intervalle_annees"]), tach, ratio, regime)
    insp = f["inspections"]
    # l'annuelle remplace une 100 h ; « lisser » répartit le coût à l'heure au lieu de paliers (lecture plus simple)
    if not insp.get("exigee_100h"):
        n_100h = 0
    elif insp.get("lisser"):
        n_100h = max(0.0, tach / 100 - 1)
    else:
        n_100h = max(0, math.ceil(tach / 100) - 1)
    lignes_var["inspections_100h"] = n_100h * cout_inspection(insp, "i100", "inspection_100h") / heures
    # H41 : inspection des 50 h, entre deux 100 h (50, 150, 250… h moteur) ; comptée si la fiche la décrit
    if "i50" in insp:
        n_50h = tach / 100 if insp.get("lisser") else math.floor(tach / 50) - math.floor(tach / 100)
        lignes_var["inspections_50h"] = n_50h * cout_inspection(insp, "i50") / heures

    c = var["carburant"]
    carbu = v(c["consommation_l_h"]) * v(c["prix_l"]) / (TAXES_QC if c.get("prix_ttc") else 1)

    # v5.2 : un poste « hors_achat » (ex. modernisation) est compté dans les améliorations en mode « à acheter »
    lignes_fix = {k: val_fixe(x) for k, x in f["fixes"].items()
                  if not (mode_capital(f) == "a_acheter" and isinstance(x, dict) and x.get("hors_achat"))}
    if "annuelle" in insp:                      # anciennes fiches : annuelle rangée sous [inspections]
        lignes_fix["inspection_annuelle"] = v(insp["annuelle"])
    for i, a in enumerate(f.get("fixes_autres", [])):
        lignes_fix[f"autre_{i + 1}_{a.get('libelle', 'autre')}"] = v(a)
    cap = f["capital"]
    fin = financement(f)
    # base du capital : valeur marchande (déjà acheté, comme en v4) ou coût d'acquisition (à acheter)
    valeur = acquisition(f)["cout"] if mode_capital(f) == "a_acheter" else v(cap["valeur_marchande"])
    mise = max(0.0, valeur - fin["emprunt"])                 # fonds propres immobilisés
    capital = (valeur * v(cap["depreciation_pct"]) / 100       # perte de valeur réelle
               + mise * v(cap["cout_opportunite_pct"]) / 100    # rendement perdu sur l'argent du propriétaire
               + fin["interets_moyens"])                        # intérêts du prêt

    # les heures sans revenu coûtent du variable (sauf inspections, déjà comptées par palier) : réparti sur les heures facturées
    surcharge = 1 + h_maint / heures
    for k in lignes_var:
        if k not in ("inspections_100h", "inspections_50h"):
            lignes_var[k] *= surcharge
    var_ap = sum(lignes_var.values())
    fixes = sum(lignes_fix.values())
    if tarif is None:
        tarif = v(f["revenus"]["tarif_moyen_ht"])
    mcv = tarif - var_ap
    cout_h_capital = (fixes + capital) / heures + var_ap           # coût de revient (niveau 3), sans carburant
    return dict(
        # v5 — conclusion en 3 niveaux + contrôle de trésorerie
        prix_plancher=var_ap,                                       # niveau 1 : coûts variables
        cout_h_capital=cout_h_capital,                              # niveau 3 : + coût du capital investi
        prix_tresorerie=(fixes + fin["paiement_annuel"]) / heures + var_ap,   # contrôle : variables + fixes + paiement du prêt
        remboursement=fin["paiement_annuel"] - fin["interets_moyens"],        # capital emprunté remboursé, moyenne par an
        seuil_tresorerie=(fixes + fin["paiement_annuel"]) / mcv if mcv > 0 else float("inf"),
        taux_marge_pct=(tarif / cout_h_capital - 1) * 100,          # % du coût de revient (pas taux de marque)
        base_capital=valeur, paiement_annuel=fin["paiement_annuel"],
        heures=heures, lignes_var=lignes_var, lignes_fix=lignes_fix, n_100h=n_100h,
        var_ap=var_ap, carbu=carbu, fixes=fixes, capital=capital,
        budget_ap=fixes + var_ap * heures,
        cout_h_ap=fixes / heures + var_ap,
        cout_h_complet=(fixes + capital) / heures + var_ap + carbu,
        revenus=tarif * heures, tarif=tarif, mcv=mcv,
        marge_exploitation=mcv * heures - fixes,
        resultat=mcv * heures - fixes - capital,
        seuil=fixes / mcv if mcv > 0 else float("inf"),
        seuil_capital=(fixes + capital) / mcv if mcv > 0 else float("inf"),
    )


def fmt(x, d=0):
    return "jamais" if x == float("inf") else f"{x:,.{d}f}".replace(",", " ")


def fmt_h(x):
    return "jamais" if x == float("inf") else f"{fmt(x)} h"


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    f = tomllib.load(open(args[0], "rb"))
    regime = args[args.index("--regime") + 1] if "--regime" in args else f["conventions"]["regime"]
    if regime not in ("prive", "commercial-703"):
        sys.exit(f"régime inconnu : {regime}")

    dem, ref, perdues, cap = heures_retenues(f)
    r = calcule(f, ref, regime)
    print(f"\n{f['avion'].get('immatriculation', 'Exemple')} — {f['avion']['type']}")
    print(f"Régime : {regime} · base : heure {f['conventions']['base_horaire']} · CAD HT · scénario de référence {fmt(ref)} h facturées/an"
          f" + {fmt(heures_non_facturees(f, ref), 1)} h sans revenu")
    print(f"Heures : {fmt(dem)} h demandées · capacité {fmt(cap) + ' h' if cap is not None else 'inconnue'}"
          f" · {fmt(perdues)} h perdues · {fmt(ref)} h volées{' (SUR CAPACITÉ)' if cap is not None and dem > cap + 1e-9 else ''}\n")
    print("Coûts par heure FACTURÉE (les heures sans revenu sont réparties dessus)\n")

    print(f"COÛTS VARIABLES payés par {f['avion'].get('exploitant', 'l\'exploitant')} ($/h)")
    for k, x in r["lignes_var"].items():
        print(f"  {k:<26}{fmt(x, 2):>10}")
    print(f"  {'= total':<26}{fmt(r['var_ap'], 2):>10}")
    print(f"  {'(carburant, payé membre)':<26}{fmt(r['carbu'], 2):>10}\n")

    print("COÛTS FIXES ($/an)")
    for k, x in r["lignes_fix"].items():
        print(f"  {k:<26}{fmt(x):>10}")
    print(f"  {'= total':<26}{fmt(r['fixes']):>10}")
    print(f"  {'(capital investi : dépr.+int.+opp.)':<30}{fmt(r['capital']):>6}")
    if mode_capital(f) == "a_acheter":
        a = acquisition(f)
        print(f"  {'(taxes à avancer, récupér.)':<30}{fmt(a['taxes_avance']):>6}")
    print()

    print(f"Marge sur coûts variables : {fmt(r['tarif'])} − {fmt(r['var_ap'], 1)} = {fmt(r['mcv'], 1)} $/h")
    treso = r["paiement_annuel"] > 0              # D6 : sans emprunt, pas de ligne trésorerie
    print(f"Seuil de rentabilité : {fmt_h(r['seuil'])} (exploitation) · {fmt_h(r['seuil_capital'])} (capital compris)"
          + (f" · seuil de trésorerie {fmt_h(r['seuil_tresorerie'])}" if treso else ""))
    print(f"Prix minimum ($/h) : plancher {fmt(r['prix_plancher'], 1)} · exploitation {fmt(r['cout_h_ap'], 1)}"
          f" · capital compris {fmt(r['cout_h_capital'], 1)}" + (f" · trésorerie {fmt(r['prix_tresorerie'], 1)}" if treso else ""))
    print(f"Carburant inclus (+ {fmt(r['carbu'], 1)} $/h HT, prix coûtant) : plancher {fmt(r['prix_plancher'] + r['carbu'], 1)}"
          f" · exploitation {fmt(r['cout_h_ap'] + r['carbu'], 1)} · capital compris {fmt(r['cout_h_capital'] + r['carbu'], 1)}"
          + (f" · trésorerie {fmt(r['prix_tresorerie'] + r['carbu'], 1)}" if treso else "")
          + f" · tarif {fmt(r['tarif'] + r['carbu'], 1)}")
    print(f"Taux de marge (% du coût de revient capital compris) : {fmt(r['taux_marge_pct'], 1)} %"
          f" · capital ({mode_capital(f)}) : base {fmt(r['base_capital'])} $\n")

    print("SCÉNARIOS")
    print(f"  {'h fact.':>7}{'coût/h expl.':>13}{'coût/h compl.':>15}{'revenus':>10}{'marge expl.':>13}{'résultat':>11}")
    for hrs in f["utilisation"]["scenarios_heures"]:
        s = calcule(f, hrs, regime)
        print(f"  {hrs:>7}{fmt(s['cout_h_ap']):>13}{fmt(s['cout_h_complet']):>15}{fmt(s['revenus']):>10}"
              f"{fmt(s['marge_exploitation']):>13}{fmt(s['resultat']):>11}")
    print("\n  coût/h expl. = fixes ÷ heures + variables ; coût/h complet = + capital + carburant (vue C&D)")
    print("  résultat = marge d'exploitation − capital\n")

    if f.get("retro"):
        print("RÉTROSPECTIVE — heures et revenus réels, coûts de la fiche (prix d'aujourd'hui)")
        print(f"  {'année':<16}{'h fact.':>8}{'h s/rev':>8}{'$/h fact.':>10}{'revenus':>10}{'var.':>10}"
              f"{'fixes':>9}{'marge expl.':>13}{'capital':>9}{'résultat':>10}{'seuil':>7}")
        for a in f["retro"]:
            h, hm, rev = a["heures_facturees"], a["heures_maintenance"], a["revenus_ht"]
            s = calcule(f, h, regime, h_maint=hm, tarif=rev / h)
            print(f"  {a['annee']:<16}{fmt(h):>8}{fmt(hm, 1):>8}{fmt(rev / h, 1):>10}{fmt(rev):>10}"
                  f"{fmt(s['var_ap'] * h):>10}{fmt(s['fixes']):>9}{fmt(s['marge_exploitation']):>13}"
                  f"{fmt(s['capital']):>9}{fmt(s['resultat']):>10}{fmt(s['seuil']):>7}")
        print("  var. = coûts variables de l'année ; seuil = heures facturées pour couvrir les fixes\n")

    estimes = []
    for sec in ("par_heure",):
        estimes += [k for k, x in f["variables"][sec].items() if qualite(x) == "estime"]
    estimes += [k for k, x in f["fixes"].items() if qualite(x) == "estime"]
    print(f"⚠ Valeurs estimées (à remplacer) : {', '.join(estimes)}\n")


if __name__ == "__main__":
    main()
