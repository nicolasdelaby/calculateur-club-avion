// Calculateur club avion : le calcul, sans interface.
// Un seul exemplaire (l'ancien calcul.py est retiré depuis le 06/12/2026), utilisé par la page (page.py l’insère dans page/gabarit.html) et par la recette (tests/moteur.js, sous node).
// creerMoteur(fiche) lit la fiche et rend les valeurs de départ (DEFAUT) ; avec(P) rend les fonctions de calcul
// pour un jeu de paramètres P (les valeurs de départ, ou celles que l'utilisateur a modifiées dans la page).
"use strict";
function creerMoteur(F){
  const v = x => (x && typeof x === "object" && "valeur" in x) ? x.valeur : x;
  const TAXES = 1.14975;
  const ST = F.strategies || {};

  // ---------- paramètres modifiables (tirés de la fiche, sans liste en dur des postes) ----------
  const LIB = {huile:"Huile et filtres", maintenance_main_oeuvre:"Main-d'œuvre d'entretien", maintenance_pieces:"Pièces d'entretien",
    reserve_composants:"Réserve pour pièces majeures", hangar:"Hangar", assurance:"Assurance",
    immatriculation_tc:"Immatriculation TC", abonnements:"Abonnements", modernisation:"Modernisation (lissée)",
    gestion:"Gestion (au prix du marché)", reserve_moteur:"Réserve moteur", reserve_helice:"Réserve hélice", inspections_100h:"Inspections des 100 h"};
  const lib = k => (F.fixes[k] && F.fixes[k].libelle) || (F.variables.par_heure[k] && F.variables.par_heure[k].libelle) || LIB[k] || k.replace(/_/g, " ");
  const PHK = Object.keys(F.variables.par_heure), FXK = Object.keys(F.fixes);
  const HORS_ACHAT = k => !!(F.fixes[k] && F.fixes[k].hors_achat);    // v5.2 : compté dans les améliorations en mode « projet d'achat »
  const ANN_ANCIENNE = F.inspections && "annuelle" in F.inspections;   // anciennes fiches : annuelle sous [inspections]
  // H41 (06/12/2026) : révisions saisies en $ CA (cout_revision) ; anciennes fiches en $ US × taux
  const MOT_CAD = "cout_revision" in F.variables.reserve_moteur, HEL_CAD = "cout_revision" in F.variables.reserve_helice;
  const LIGNES = [
    ...PHK.map(k => ["ph."+k, lib(k), "$/h", ["variables","par_heure",k], "var"]),
    ["ecint","Toutes les","h de vol",["variables","par_heure","entretien_courant","toutes_h"],"var"],
    ["ech","Main-d'œuvre","h",["variables","par_heure","entretien_courant","heures"],"var"],
    ["ect","Taux de l'atelier","$/h",["variables","par_heure","entretien_courant","taux_horaire"],"var"],
    ["ecp","Pièces","$",["variables","par_heure","entretien_courant","pieces"],"var"],
    ["ecv","Vol d'essai (non facturé)","h par période",["variables","par_heure","entretien_courant","vol_h"],"var"],
    ["hqt","Huile par vidange (POH)","pintes",["variables","huile","capacite_qt"],"var"],
    ["hint","Vidange toutes les","h moteur",["variables","huile","intervalle_heures"],"var"],
    ["hprix","Prix de l'huile","$/pinte",["variables","huile","prix_qt"],"var"],
    ["happ","Appoints entre vidanges","pinte/h de vol",["variables","huile","appoint_qt_h"],"var"],
    ["happh","Appoints : 1 pinte toutes les","h de vol",["variables","huile","appoint_toutes_h"],"var"],
    ["moteur","Révision moteur",MOT_CAD ? "$" : "$ US",["variables","reserve_moteur",MOT_CAD ? "cout_revision" : "cout_revision_usd"],"var"],
    ["tbo","TBO du moteur","h moteur",["variables","reserve_moteur","tbo_heures"],"var"],
    ["helice","Révision d'hélice",HEL_CAD ? "$" : "$ US",["variables","reserve_helice",HEL_CAD ? "cout_revision" : "cout_revision_usd"],"var"],
    ["helh","Révision d'hélice toutes les","h moteur",["variables","reserve_helice","intervalle_heures"],"var"],
    ["i100","Inspection des 100 h","$",["inspections","inspection_100h"],"var"],
    ...["i50","i100"].flatMap(n => [[n + "t","Taux de l'atelier","$/h",["inspections",n,"taux_horaire"],"var"],
      [n + "h","Heures d'atelier","h",["inspections",n,"heures"],"var"], [n + "p","Pièces et fournitures","$",["inspections",n,"pieces"],"var"],
      [n + "f","Prix forfaitaire","$",["inspections",n,"forfait"],"var"],
      [n + "v","Vol d'essai et convoyage (non facturé)","h par inspection",["inspections",n,"vol_h"],"var"]]),
    ...(ANN_ANCIENNE ? [["annuelle","Inspection annuelle","$/an",["inspections","annuelle"],"fix"]] : []),
    ...FXK.map(k => ["fx."+k, lib(k), "$/an", ["fixes",k], "fix"]),
    ["prix","Prix de l'avion","$",F.acquisition && F.acquisition.prix != null ? ["acquisition","prix"] : ["financement","prix_achat"],"fin"],
    ["annee","Année d'achat","",["financement","annee_achat"],"fin"],
    ["emprunt","Emprunt","$",["financement","emprunt"],"fin"],
    ["tauxp","Taux du prêt","%/an",["financement","taux_pct"],"fin"],
    ["duree","Durée du prêt","ans",["financement","duree_ans"],"fin"],
    ["valeur","Valeur marchande","$",["capital","valeur_marchande"],"cap"],
    ["dep","Dépréciation","%/an",["capital","depreciation_pct"],"cap"],
    ["opp","Coût d'opportunité","%/an",["capital","cout_opportunite_pct"],"cap"],
    ["horizon","Durée de détention","ans",["amortissement","horizon_ans"],"amo"],
    ["hmaint","Heures non facturées (entretien, essais, convoyage vers l'atelier)","h/an",["utilisation","heures_maintenance"],"tech"],
    ["hsup","Heures non facturées supplémentaires (marge, vols offerts)","h/an",["utilisation","heures_non_facturees_sup"],"tech"],
    ["ratio","Rapport tach ÷ Hobbs","h",["utilisation","rapport_tach_hobbs"],"tech"],
    ["hmois","Vidange au plus tard tous les","mois",["variables","huile","intervalle_mois"],"var"],
    ["hfil","Filtre à huile","$",["variables","huile","filtre"],"var"],
    ["hmo","Main-d'œuvre par vidange","$",["variables","huile","main_oeuvre"],"var"],
    ["hmoh","Main-d'œuvre par vidange","h",["variables","huile","main_oeuvre","heures"],"var"],
    ["hmot","Taux de l'atelier","$/h",["variables","huile","main_oeuvre","taux_horaire"],"var"],
    ["taux","Taux de change (1 $ US)","$ CA",["conventions","taux_usd_cad"],"tech"],
  ];
  const get = path => path.reduce((o,k)=>o && o[k], F);
  for (let i = LIGNES.length - 1; i >= 0; i--) { const x = get(LIGNES[i][3]);
    if (x === undefined || (LIGNES[i][0] === "hmo" && x && typeof x === "object" && "heures" in x)) LIGNES.splice(i, 1); }   // section absente de la fiche   // section absente de la fiche
  const DEFAUT = {};
  // H31-H32 (06/12/2026) : gestion = coût horaire × heures par mois × 12 ; licences = somme de sous-postes
  const valFixe = x => x && typeof x === "object" && "taux_horaire" in x ? (v(x.taux_horaire) || 0) * (v(x.heures_mois) || 0) * 12
    : x && typeof x === "object" && Array.isArray(x.postes) ? x.postes.reduce((a, p) => a + valPoste(p), 0) : v(x);
  // H46 (06/12/2026) : une pièce = prix d'une intervention (pièces + main-d'œuvre) toutes les X h → $ par heure
  function valPoste(p){ if ("toutes_h" in p) { const h = v(p.toutes_h) || 0; return h > 0 ? (v(p.prix) || 0) / h : 0; } return v(p.valeur) || 0; }
  LIGNES.forEach(([k,,,p,kind]) => DEFAUT[k] = kind === "fix" || p[1] === "par_heure" ? valFixe(get(p)) : v(get(p)));
  DEFAUT.imode = {};       // H44 : inspections en détail ou au forfait
  ["i50","i100"].forEach(n => { const x = F.inspections[n]; if (x) DEFAUT.imode[n] = x.mode === "forfait" ? "forfait" : "detail"; });
  DEFAUT.vpost = {};          // H41 : postes $/h faits de sous-postes (autres pièces majeures)
  PHK.forEach(k => { const x = F.variables.par_heure[k];
    if (x && Array.isArray(x.postes)) DEFAUT.vpost[k] = x.postes.map(p => ({lib: p.libelle || "Poste", val: valPoste(p), note: p.note || "", ajout: false,
      ...("toutes_h" in p ? {per: true, prix: v(p.prix) || 0, h: v(p.toutes_h) || 0} : {})})); });
  DEFAUT.hor = {}; DEFAUT.post = {};
  Object.entries(F.fixes).forEach(([k, x]) => {
    if (x && "taux_horaire" in x) DEFAUT.hor[k] = {taux: v(x.taux_horaire) || 0, hm: v(x.heures_mois) || 0};
    if (x && Array.isArray(x.postes)) DEFAUT.post[k] = x.postes.map(p => ({lib: p.libelle || "Poste", val: v(p.valeur) || 0, note: p.note || "", ajout: false})); });
  DEFAUT.autres = (F.fixes_autres || []).map(a => ({lib: a.libelle || "Autre", val: v(a.valeur) || 0, prop: v(a.valeur) || 0, q: a.qualite || "estime", note: a.note || "", ajout: false, reel: a.reel ?? null}));
  const JOURS_MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const FORME_METEO = [1.6, 1.6, 1.4, 1.0, 0.7, 0.6, 0.6, 0.6, 0.7, 0.9, 1.3, 1.6];
  DEFAUT.H = v(F.utilisation.heures_prevues);
  DEFAUT.t = v(F.revenus.tarif_moyen_ht);
  DEFAUT.hp = ST.heures_par_pilote || 12;
  // budget d'heures : membres × heures par membre ; capacité : (365 − météo − maintenance) × heures par jour
  const BUD = (F.utilisation && F.utilisation.budget) || {}, CAPA = (F.utilisation && F.utilisation.capacite) || null;
  const PT = (F.utilisation && F.utilisation.pointes) || null, AVEC_PT = !!(PT && CAPA && CAPA.meteo_pct != null);
  if (BUD.heures_par_membre != null) DEFAUT.hp = v(BUD.heures_par_membre);
  DEFAUT.mb = BUD.membres != null ? v(BUD.membres) : Math.round(DEFAUT.H / DEFAUT.hp * 100) / 100;
  DEFAUT.H = DEFAUT.mb * DEFAUT.hp;
  if (CAPA) { DEFAUT.cm = CAPA.meteo_pct != null ? v(CAPA.meteo_pct) : (v(CAPA.jours_meteo) || 0) / 365 * 100;
    DEFAUT.cx = v(CAPA.jours_maintenance) || 0; DEFAUT.cj = v(CAPA.heures_par_jour) || 0; }
  DEFAUT.Hd = DEFAUT.H; DEFAUT.vu = "vol";   // H47 : coûts variables par heure de vol (Hobbs) ou heure moteur (tach)
  DEFAUT.HP = {v: DEFAUT.H, p: 0, det: []};
  if (PT) { DEFAUT.bl = v(PT.blocage); DEFAUT.pfs = v(PT.part_fin_semaine_pct); DEFAUT.rep = v(PT.report_pct); }
  // v5 — capital : déjà acheté (valeur marchande, comportement v4) ou à acheter (coût d'acquisition, [acquisition])
  const ACQ = F.acquisition || {};
  const ACHAT_OK = "prix" in DEFAUT;                                  // un prix d'avion dans la fiche
  DEFAUT.mode = (F.capital && ["a_acheter", "projet_achat"].includes(F.capital.mode) && ACHAT_OK) ? "achat" : "deja";
  // H18-H19 (06/12/2026) : provenance → taxes sur le prix ; améliorations et frais : cases TPS / TVQ par ligne ; acheteur inscrit → récupérables
  const PROV = {qc_particulier: {lib: "Québec, particulier", tps: false, tvq: false},
    qc_entreprise: {lib: "Québec, entreprise", tps: true, tvq: true},
    autre_province: {lib: "Autre province", tps: true, tvq: false},
    etats_unis: {lib: "États-Unis", tps: true, tvq: true},
    europe: {lib: "Europe", tps: true, tvq: true}};
  const TXK = ["tps", "tvq"];
  const taxeeL = (a, c) => a.taxable === false ? false : a[c] !== false;
  const txL = a => ({tps: taxeeL(a, "tps"), tvq: taxeeL(a, "tvq"), tps0: taxeeL(a, "tps"), tvq0: taxeeL(a, "tvq")});
  const ligneL = (a, extra = {}) => ({lib: a.libelle || "Autre", val: v(a.valeur) || 0, prop: v(a.valeur) || 0, q: a.qualite || "estime", note: a.note || "", ajout: false, ...txL(a), ...extra});
  DEFAUT.prov = PROV[ACQ.provenance] ? ACQ.provenance : "qc_entreprise";
  DEFAUT.ptx = {tps: PROV[DEFAUT.prov].tps, tvq: PROV[DEFAUT.prov].tvq};
  DEFAUT.inscrit = ACQ.acheteur_inscrit !== false;
  DEFAUT.amel = (ACQ.ameliorations || []).map(a => ligneL(a, {annee: v(a.annee) || "", ann0: v(a.annee) || "", emp: !!a.dans_emprunt, emp0: !!a.dans_emprunt}));
  DEFAUT.frais = (ACQ.frais || []).map(a => ligneL(a));
  // H52 (06/12/2026) : heures depuis la révision (moteur, hélice) et fonds de réserve actuel ; null = pas encore saisi
  const hdr = x => x && x.heures_depuis_revision != null ? v(x.heures_depuis_revision) : null;
  DEFAUT.smoh = hdr(F.variables.reserve_moteur); DEFAUT.hsoh = hdr(F.variables.reserve_helice);
  DEFAUT.fonds = F.capital && F.capital.fonds_reserve != null ? v(F.capital.fonds_reserve) : null;
  // TPS / TVQ sur la part usée (projet d'achat), cochées par défaut comme les travaux ; « tps = false », « tvq = false » ou « taxable = false » dans la fiche
  DEFAUT.ustx = {mot: txL(F.variables.reserve_moteur || {}), hel: txL(F.variables.reserve_helice || {})};
  DEFAUT.taxes = (ACQ.taxes || []).map(t => ({lib: t.libelle || "Taxe", cle: (t.cle || t.libelle || "").trim().toLowerCase(), taux: v(t.taux_pct) || 0, taux0: v(t.taux_pct) || 0, rec: t.recuperable !== false, q: t.qualite || "estime", note: t.note || ""}));

  const TBO_ANS = v(F.variables.reserve_moteur.tbo_annees);
  const HEL_H = v(F.variables.reserve_helice.intervalle_heures), HEL_ANS = v(F.variables.reserve_helice.intervalle_annees);
  const REGIME = F.conventions.regime;
  const carb = F.variables.carburant;
  // carburant : payé par le membre, hors des comptes ; affiché seulement (tarif carburant compris), saisi dans l'onglet 4
  // consommation saisie en gallons US (usage aviation), prix au litre (affiché à la pompe) ; la fiche reste en litres
  const GAL = 3.785411784;
  const carbParH = (galH, prixL) => (galH || 0) * GAL * (prixL || 0) / (carb.prix_ttc ? TAXES : 1);
  DEFAUT.galH = Math.round((v(carb.consommation_l_h) || 0) / GAL * 10) / 10; DEFAUT.prixL = v(carb.prix_l) || 0;
  const CARB_H = v(carb.consommation_l_h) * v(carb.prix_l) / (carb.prix_ttc ? TAXES : 1);
  const HUILE = !!F.variables.huile;
  const EXIGE100 = !!F.inspections.exigee_100h, LISSER = !!F.inspections.lisser;
  const I50 = !!F.inspections.i50;
  // H50 (06/12/2026) : heures non facturées = heures par inspection × inspections de l'année (50 h, 100 h, annuelle) ;
  // le nombre d'inspections dépend des heures moteur, qui comprennent ces vols : point fixe
  const EC0 = F.variables.par_heure.entretien_courant;
  const HM_INSP = ["i50","i100"].some(n => F.inspections[n] && "vol_h" in F.inspections[n]) || !!(EC0 && typeof EC0 === "object" && "vol_h" in EC0);
  const ANNUELLE = "inspection_annuelle" in F.fixes || ANN_ANCIENNE;

  // ---------- fonctions de calcul pour un jeu de paramètres P ----------
  function avec(P){
    // heures réellement volées quand la demande se concentre (saison, météo, fins de semaine pleines)
    const JOURS_MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const FORME_METEO = [1.6, 1.6, 1.4, 1.0, 0.7, 0.6, 0.6, 0.6, 0.7, 0.9, 1.3, 1.6];
    function volees(dem){
      if (!AVEC_PT) return {v: dem, p: 0, det: []};
      const meteo = P.cm / 100, hj = P.cj, maint = P.cx, bl = P.bl, pfs = P.pfs / 100, rp = P.rep / 100;
      const sais = v(PT.saison_pct), tot = sais.reduce((a,b)=>a+b,0), moy = FORME_METEO.reduce((a,b)=>a+b,0) / 12;
      let perdues = 0; const det = [];
      for (let m = 0; m < 12; m++){
        const dm = dem * sais[m] / tot, met = Math.min(0.95, meteo * FORME_METEO[m] / moy), jours = JOURS_MOIS[m] - maint / 12;
        const parJour = (1 - met) * hj / bl, capWe = jours * 3 / 7 * parJour, capSem = jours * 4 / 7 * parJour;
        const demWe = dm * pfs, tropWe = Math.max(0, demWe - capWe), demSem = dm - demWe + tropWe * rp, tropSem = Math.max(0, demSem - capSem);
        const pm = tropWe * (1 - rp) + tropSem; perdues += pm;
        det.push({mois: m + 1, demande: dm, perdues: pm, capWe, demWe});
      }
      return {v: dem - perdues, p: perdues, det};
    }
    const joursVol = () => Math.max(0, 365 * (1 - P.cm / 100) - P.cx);
    const capCal = () => joursVol() * P.cj;                     // heures de réservation possibles (calendrier)
    const capacite = () => CAPA ? capCal() / (AVEC_PT && P.bl > 0 ? P.bl : 1) : (F.utilisation.potentiel && F.utilisation.potentiel.physique ? v(F.utilisation.potentiel.physique) : null);
    // part des inspections dans le total (pour l'info-bulle), au total hm donné
    function hmInspSeul(H, hm){ const tach = (H + hm) * P.ratio, a = I50 ? (P.i50v || 0) : 0, b = P.i100v || 0;
      const n50 = I50 ? (LISSER ? tach / 100 : Math.floor(tach / 50) - Math.floor(tach / 100)) : 0;
      const n100 = !EXIGE100 ? 0 : LISSER ? Math.max(0, tach / 100 - 1) : Math.max(0, Math.ceil(tach / 100) - 1);
      return a * n50 + b * (n100 + (ANNUELLE ? 1 : 0)); }
    function hmInsp(H){
      const a = I50 ? (P.i50v || 0) : 0, b = P.i100v || 0, ann = ANNUELLE ? 1 : 0, sup = P.hsup || 0;
      const cp = P.ecint > 0 ? (P.ecv || 0) / P.ecint : 0; let hm = 0;          // H51 : vol d'essai par période de petites réparations
      for (let i = 0; i < 200; i++){
        const tach = (H + hm) * P.ratio;
        const n50 = I50 ? (LISSER ? tach / 100 : Math.floor(tach / 50) - Math.floor(tach / 100)) : 0;
        const n100 = !EXIGE100 ? 0 : LISSER ? Math.max(0, tach / 100 - 1) : Math.max(0, Math.ceil(tach / 100) - 1);
        const nv = a * n50 + b * (n100 + ann) + cp * (H + hm) + sup; if (Math.abs(nv - hm) < 1e-9) break; hm = nv;
      }
      return hm;
    }
    // H42 (06/12/2026) : main-d'œuvre d'une vidange = heures × taux ; appoints = 1 pinte toutes les X h
    // H43 : entretien courant = (heures d'atelier × taux + pièces) toutes les X h de vol, ramené à l'heure
    const ecMo = () => P.ech * P.ect, ecH = () => P.ecint > 0 ? (ecMo() + (P.ecp || 0)) / P.ecint : 0;
    const moVid = () => "hmoh" in P ? P.hmoh * P.hmot : (P.hmo || 0);
    const appQtH = () => "happh" in P ? (P.happh > 0 ? 1 / P.happh : 0) : (P.happ || 0);
    const coutMot = () => P.moteur * (MOT_CAD ? 1 : P.taux), coutHel = () => P.helice * (HEL_CAD ? 1 : P.taux);
    const forfait = n => P.imode && P.imode[n] === "forfait" && (n + "f") in P;                          // H44 : prix forfaitaire
    const coutInsp = n => forfait(n) ? P[n + "f"] : (n + "t") in P ? P[n + "t"] * P[n + "h"] + (P[n + "p"] || 0) : (P[n] || 0);   // H41 : taux × heures + pièces

    // ---------- calcul des coûts pour H heures facturées au tarif donné (option lisser comprise) ----------
    function calc(H, tarif){
      const hm = HM_INSP ? hmInsp(H) : P.hmaint, ratio = P.ratio, tach = (H + hm) * ratio;
      const res = (cout, ih, ia) => cout / (REGIME === "prive" ? ih : Math.min(ih, ia * tach)) * ratio;
      const L = {};
      PHK.forEach(k => L[k] = k === "entretien_courant" && "ecint" in P ? ecH() : P["ph."+k]);
      if (HUILE) {
        const vid = Math.max(tach / P.hint, 12 / (P.hmois || 12));
        L.huile = (vid * (P.hqt * P.hprix + (P.hfil || 0) + moVid()) + appQtH() * P.hprix * (H + hm)) / (H + hm);
      }
      L.reserve_moteur = res(coutMot(), P.tbo, TBO_ANS);
      L.reserve_helice = res(coutHel(), P.helh ?? HEL_H, HEL_ANS);
      const n100 = !EXIGE100 ? 0 : LISSER ? Math.max(0, tach / 100 - 1) : Math.max(0, Math.ceil(tach / 100) - 1);
      L.inspections_100h = n100 * coutInsp("i100") / H;
      // H41 : 50 h à 50, 150, 250… h moteur
      if (I50) L.inspections_50h = (LISSER ? tach / 100 : Math.floor(tach / 50) - Math.floor(tach / 100)) * coutInsp("i50") / H;
      const sur = 1 + hm / H;
      for (const k in L) if (k !== "inspections_100h" && k !== "inspections_50h") L[k] *= sur;
      const varAP = Object.values(L).reduce((a,b)=>a+b,0);
      const LF = {}; FXK.forEach(k => { if (!(achat() && HORS_ACHAT(k))) LF[k] = P["fx."+k]; });
      if (ANN_ANCIENNE) LF.inspection_annuelle = P.annuelle;
      P.autres.forEach((a, i) => LF["autre:" + i] = a.val);
      const fixes = Object.values(LF).reduce((a,b)=>a+b,0);
      const fin = financement(), base = baseCapital();
      const mise = Math.max(0, base - fin.emprunt);                         // apport : argent de l'exploitant immobilisé
      const capital = base * P.dep / 100 + mise * P.opp / 100 + fin.interets_moyens;
      const mcv = tarif - varAP;
      const prixTreso = (fixes + fin.paiement_annuel) / H + varAP;          // contrôle : variables + fixes + paiement du prêt
      return {H, tarif, hm, L, LF, n100, varAP, fixes, capital, mcv, carbu: CARB_H, fin, mise, base, prixTreso,
        rembours: fin.paiement_annuel - fin.interets_moyens,
        seuilTreso: mcv > 0 ? (fixes + fin.paiement_annuel) / mcv : Infinity,
        seuilCap: mcv > 0 ? (fixes + capital) / mcv : Infinity,
        coutH: fixes / H + varAP, coutHcap: (fixes + capital) / H + varAP,
        marge: mcv * H - fixes, resultat: mcv * H - fixes - capital,
        seuil: mcv > 0 ? fixes / mcv : Infinity};
    }
    // H52 (06/12/2026) : usure déjà consommée = coût de révision × heures depuis la révision ÷ intervalle (au plus le coût).
    // La réserve à l'heure ne paie que les heures qui restent : le reste est à mettre de côté au départ.
    // Projet d'achat : tout ; avion déjà acheté : moins le fonds de réserve actuel.
    function usure(){
      const part = (h, ih) => ih > 0 ? Math.min(1, Math.max(0, h || 0) / ih) : 0;
      const hh = P.helh ?? HEL_H, mot = coutMot() * part(P.smoh, P.tbo), hel = coutHel() * part(P.hsoh, hh);
      const tot = mot + hel, fonds = achat() ? 0 : (P.fonds || 0);
      return {mot, hel, tot, fonds, aConstituer: Math.max(0, tot - fonds),
        resteMot: Math.max(0, P.tbo - (P.smoh || 0)), resteHel: Math.max(0, hh - (P.hsoh || 0))};
    }
    // coût d'acquisition d'un avion à acheter 
    function acquisition(){
      const prix = P.prix || 0, am = P.amel.reduce((a, x) => a + (x.val || 0), 0), fr = P.frais.reduce((a, x) => a + (x.val || 0), 0);
      const amEmp = P.amel.reduce((a, x) => a + (x.emp ? x.val || 0 : 0), 0);
      const u = usure(), ut = P.ustx || {mot: {}, hel: {}};
      const assiette = c => (P.ptx[c] ? prix : 0) + [...P.amel, ...P.frais].reduce((a, x) => a + (x[c] ? x.val || 0 : 0), 0)
        + (ut.mot[c] ? u.mot : 0) + (ut.hel[c] ? u.hel : 0);
      const tx = P.taxes.map(t => { const b = assiette(t.cle); return {...t, b, mt: b * (t.taux || 0) / 100, recup: P.inscrit && t.rec}; });
      const cout = tx.filter(t => !t.recup).reduce((a, t) => a + t.mt, 0), avance = tx.filter(t => t.recup).reduce((a, t) => a + t.mt, 0);
      const us = u.tot;
      return {prix, am, amEmp, fr, us, tx, taxesCout: cout, taxesAvance: avance, cout: prix + am + fr + us + cout};
    }
    const achat = () => P.mode === "achat";
    const baseCapital = () => achat() ? acquisition().cout : P.valeur + usure().aConstituer;
    // prêt à mensualités constantes (à acheter : emprunt = coût d'acquisition − apport)
    function financement(){
      const emprunt = achat() ? Math.max(0, acquisition().cout - (P.apport || 0)) + (P.empSup || 0) : (P.emprunt || 0), taux = (P.tauxp || 0) / 100, ans = P.duree == null ? 10 : Math.max(1, P.duree);
      if (emprunt <= 0) return {emprunt: 0, paiement_annuel: 0, interets_moyens: 0, interets_an1: 0, mens: 0, ans};
      const i = taux / 12, n = ans * 12;
      const mens = i === 0 ? emprunt / n : emprunt * i / (1 - Math.pow(1 + i, -n));
      return {emprunt, paiement_annuel: mens * 12, interets_moyens: (mens * n - emprunt) / ans, interets_an1: emprunt * taux, mens, ans};
    }
    function tableauPret(){   // solde, intérêts et remboursement par année
      const f = financement(); if (!f.emprunt) return [];
      const i = (P.tauxp || 0) / 100 / 12; let solde = f.emprunt; const out = [];
      for (let a = 1; a <= Math.ceil(f.ans); a++) { let int = 0, rem = 0;
        for (let m = 0; m < 12 && solde > 0.005; m++) { const im = solde * i, r = Math.min(solde, f.mens - im); int += im; rem += r; solde -= r; }
        out.push({a, int, rem, solde: Math.max(0, solde)}); }
      return out;
    }
    // heures nécessaires pour garder une marge donnée à un autre tarif (calcul exact, pas une règle de trois)
    function heuresPour(marge, tarif){
      let lo = 1, hi = 20000;
      if (calc(hi, tarif).marge < marge) return Infinity;
      for (let i = 0; i < 80; i++){ const m = (lo + hi) / 2; if (calc(m, tarif).marge < marge) lo = m; else hi = m; }
      return (lo + hi) / 2;
    }
    // heures retenues : demande (membres × heures par membre), moins les heures perdues (pointes, capacité)
    function heures(){ P.Hd = P.mb * P.hp; const r = volees(P.Hd), cap = AVEC_PT ? null : capacite();
      if (cap != null && r.v > cap) { r.p = r.v - cap; r.v = cap; }          // D1 : sans calcul mois par mois, plafond annuel
      P.H = Math.max(r.v, 1e-6); P.HP = r; }
    return {volees, joursVol, capCal, capacite, hmInspSeul, hmInsp, ecMo, ecH, moVid, appQtH, coutMot, coutHel, forfait, coutInsp,
      calc, usure, acquisition, achat, baseCapital, financement, tableauPret, heuresPour, heures};
  }

  // H23 (06/12/2026) : projet d'achat — on saisit l'apport, l'emprunt nécessaire = coût d'acquisition − apport.
  // Sans apport dans la fiche : apport de départ = coût − emprunt de la fiche (mêmes chiffres qu'avant au départ).
  if (ACHAT_OK) { const fa = (F.financement || {}).apport, a0 = avec(DEFAUT).acquisition();
    // Sans apport, l'emprunt de la fiche peut dépasser le coût d'acquisition (travaux, réserve de départ) : le surplus
    // est gardé à part (empSup) et s'ajoute à l'emprunt nécessaire (décision du 06/12/2026, cas R14c).
    const brut = (DEFAUT.emprunt || 0) + a0.amEmp;
    DEFAUT.apport = fa != null ? (v(fa) || 0) : Math.max(0, a0.cout - brut);
    DEFAUT.empSup = fa != null ? 0 : Math.max(0, brut - a0.cout); }

  return {DEFAUT, avec, v, TAXES, LIGNES, get, lib, PHK, FXK, MOT_CAD, HEL_CAD, ANN_ANCIENNE, HORS_ACHAT, ACHAT_OK, AVEC_PT, BUD, CAPA, PT,
    CARB_H, carbParH, GAL, HEL_H, HM_INSP, LISSER, PROV, TXK, REGIME};
}
if (typeof module !== "undefined") module.exports = {creerMoteur};
