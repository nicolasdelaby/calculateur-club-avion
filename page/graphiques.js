// page/graphiques.js : dessins SVG (synthèse, heures et prix, coût de l'heure, stratégies, suivi, annexes).
// ---------- SVG ----------
const NS = "http://www.w3.org/2000/svg";
function el(tag, attrs = {}, parent){ const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }
function txt(parent, x, y, s, attrs = {}){ const t = el("text", {x, y, ...attrs}, parent); t.textContent = s; return t; }
function ticks(a, b, n){ const s = Math.pow(10, Math.floor(Math.log10((b-a)/n))); const st = [1,2,2.5,5,10].map(m=>m*s).find(x=>(b-a)/x<=n);
  const out = []; for (let t = Math.ceil(a/st)*st; t <= b + 1e-9; t += st) out.push(+t.toFixed(6)); return out; }
const css = n => getComputedStyle(document.querySelector(".viz-root")).getPropertyValue(n).trim();
function width(svg){ let w = svg.parentNode.clientWidth; if (!w) w = id("wrap").clientWidth - 42; return Math.max(280, w); }
function size(svg, w, h){ svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("width", w); svg.setAttribute("height", h); }
// étiquettes sans chevauchement : rangées successives
function lanes(items, x0, x1, gap = 8){
  const rows = [];
  items.sort((a,b) => a.x - b.x).forEach(it => {
    const w = it.node.getComputedTextLength();
    let a = it.anchor === "middle" ? it.x - w / 2 : it.x + 4; if (a + w > x1) a = x1 - w;
    a = Math.max(x0, a);
    let r = 0; while (rows[r] != null && rows[r] > a - gap) r++;
    rows[r] = a + w;
    it.node.setAttribute("text-anchor", "start"); it.node.setAttribute("x", a); it.node.setAttribute("y", it.y + r * it.dy);
  });
  return rows.length;
}
// marque interactive : survol, toucher et clavier
function hit(svg, attrs, html, label){
  const h = el("rect", {...attrs, class:"hit", tabindex:0, role:"img", "aria-label":label}, svg);
  h.addEventListener("pointermove", ev => showTT(ev, html()));
  h.addEventListener("pointerleave", hideTT);
  h.addEventListener("focus", () => showTTat(h, html()));
  h.addEventListener("blur", hideTT);
  return h;
}
// barre arrondie côté valeur, carrée côté base (horizontale)
function hbar(svg, x, y, w, h, fill, roundRight = true){
  if (w <= 0) return;
  const r = Math.min(4, w, h / 2);
  const d = roundRight ? `M${x},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y+h-r}Q${x+w},${y+h} ${x+w-r},${y+h}H${x}Z` : `M${x},${y}H${x+w}V${y+h}H${x}Z`;
  return el("path", {d, fill}, svg);
}
function hbarL(svg, x, y, w, h, fill){   // barre négative : arrondie à gauche, carrée sur la base
  if (w <= 0) return; const r = Math.min(4, w, h / 2);
  return el("path", {d:`M${x+w},${y}H${x+r}Q${x},${y} ${x},${y+r}V${y+h-r}Q${x},${y+h} ${x+r},${y+h}H${x+w}Z`, fill}, svg);
}
function vbar(svg, x, y, w, h, fill, roundTop = true){
  if (h <= 0) return;
  const r = Math.min(4, h, w / 2);
  const d = roundTop ? `M${x},${y+h}V${y+r}Q${x},${y} ${x+r},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y+h}Z` : `M${x},${y}H${x+w}V${y+h}H${x}Z`;
  return el("path", {d, fill}, svg);
}

// =====================================================================
// SYNTHÈSE — aides de calcul (v3)
function rabaisNeutre(pct){   // heures en plus pour garder la même marge avec un rabais de pct %
  const c = calc(P.H, P.t); const h = heuresPour(c.marge, P.t * (1 - pct / 100)); return h - P.H; }
function coutArret(){ const c = calc(P.H, P.t);
  const perdu = AN && REF.length ? ARRET.reduce((a,m)=>a + Math.max(0, moyRef(m) - HIST[AN][m-1]), 0) : 0;
  return {h: perdu, $: perdu * c.mcv}; }

// =====================================================================
// HEURES ET PRIX — tarif ⇄ taux de marge, bénéfice ; 3 niveaux + contrôle de trésorerie
// =====================================================================
function niveaux(c, h = P.H){
  const f = c.fin, mcvTxt = c.mcv > 0 ? `${nf1.format(c.mcv)} $` : "", seuilTxt = (num, s) => !isFinite(s) ? "Seuil : jamais à ce tarif (il ne couvre pas les coûts variables)." : `Seuil au tarif : ${num} $ ÷ ${mcvTxt} de marge par heure = ${nf0.format(s)} h.`;
  const TIPS = {
    plancher: {titre: "Coût variable", quoi: "Ce que coûte une heure en usure seule : entretien, réserves moteur et hélice, huile, inspections. En dessous, chaque heure de vol fait perdre de l'argent.",
      calcul: "Somme des coûts variables par heure.",
      exemple: `${nf1.format(c.varAP)} $ par heure. Au tarif de ${nf0.format(P.t)} $, chaque heure laisse ${c.mcv > 0 ? mcvTxt : "rien"} pour payer le reste.`},
    expl: {titre: "Tarif minimum d'exploitation", quoi: "Le tarif qui paie l'usure et les frais de l'année : hangar, assurance, annuelle, gestion.",
      calcul: "Coûts variables + coûts fixes ÷ heures.",
      exemple: `${nf1.format(c.varAP)} $ + ${nf0.format(c.fixes)} $ ÷ ${nf0.format(h)} h = ${nf1.format(c.coutH)} $.\n${seuilTxt(nf0.format(c.fixes), c.seuil)}`},
    cap: {titre: "Tarif minimum investissement compris", quoi: "Le tarif qui paie aussi l'avion lui-même : sa dépréciation et l'argent qu'il immobilise. C'est le coût complet.",
      calcul: "Tarif minimum d'exploitation + coût de l'investissement ÷ heures.",
      exemple: `${nf1.format(c.coutH)} $ + ${nf0.format(c.capital)} $ ÷ ${nf0.format(h)} h = ${nf1.format(c.coutHcap)} $.\n${seuilTxt(`(${nf0.format(c.fixes)} + ${nf0.format(c.capital)})`, c.seuilCap)}`},
    treso: {titre: "Tarif minimum de trésorerie", quoi: "Le tarif pour que la caisse paie aussi le prêt, intérêts et remboursement : au-dessus, la caisse ne baisse pas.",
      calcul: "Coûts variables + (coûts fixes + paiement du prêt) ÷ heures.",
      exemple: `${nf1.format(c.varAP)} $ + (${nf0.format(c.fixes)} $ + ${nf0.format(f.paiement_annuel)} $) ÷ ${nf0.format(h)} h = ${nf1.format(c.prixTreso)} $.\n${seuilTxt(`(${nf0.format(c.fixes)} + ${nf0.format(f.paiement_annuel)})`, c.seuilTreso)}`,
      source: `Un contrôle : le remboursement (${nf0.format(c.rembours)} $ par an) n'est pas un coût, mais l'argent sort.`}};
  const L = [
    {k:"plancher", lab:"Coût variable", col:"--neutral", p:c.varAP, s: c.mcv > 0 ? 0 : Infinity, tipo: TIPS.plancher,
      tip:`${GL.plancher}\nCoûts variables : ${nf1.format(c.varAP)} $ par heure.`},
    {k:"expl", lab:"Couvrir l'exploitation", col:"--series-1", p:c.coutH, s:c.seuil, tipo: TIPS.expl,
      res: {lab: "marge", v: c.marge, pct: P.t / c.coutH - 1},
      tip:`${GL.seuilExpl}\n${nf1.format(c.varAP)} $ + ${nf0.format(c.fixes)} $ de coûts fixes ÷ ${nf0.format(h)} h = ${nf1.format(c.coutH)} $.\nMarge d'exploitation au tarif : ${sg(r100(c.marge))} par an.`},
    {k:"cap", lab:"Couvrir l'investissement", col:"--series-2", p:c.coutHcap, s:c.seuilCap, tipo: TIPS.cap,
      res: {lab: "après investissement", v: c.resultat, pct: P.t / c.coutHcap - 1},
      tip:`${GL.seuilCap}\n${nf1.format(c.coutH)} $ + ${nf0.format(c.capital)} $ de coût de l'investissement ÷ ${nf0.format(h)} h = ${nf1.format(c.coutHcap)} $.\nC'est le coût complet par heure.`}];
  if (f.emprunt) L.push({k:"treso", ctrl:true, lab:"Assurer la trésorerie", col:"--series-3", p:c.prixTreso, s:c.seuilTreso, tipo: TIPS.treso,
    res: {lab: "caisse", v: c.marge - f.paiement_annuel},
    tip:`${GL.seuilTreso}\n${nf1.format(c.varAP)} $ + (${nf0.format(c.fixes)} $ + ${nf0.format(f.paiement_annuel)} $ de sortie de caisse pour le prêt) ÷ ${nf0.format(h)} h = ${nf1.format(c.prixTreso)} $.\nDont remboursement de l'emprunt : ${nf0.format(c.rembours)} $ par an en moyenne.\nReste en caisse au tarif : ${sg(r100(c.marge - f.paiement_annuel))} par an.`});
  return L;
}
// le modèle reste à sec (H58) ; le carburant ne sert qu'à afficher le tarif carburant compris, sous le curseur
const carbH = () => 0;
const carbSaisi = () => carbParH(P.galH, P.prixL);
let PSUG = null;
let BANDE_TOUT = false, BANDE_H0 = null, BANDE_OUV = false;   // BANDE_OUV : bande dépliée au téléphone (07/12)   // bande des coûts : 10 cases (false) ou 50 → 1 000 h (true)      // tarif suggéré, repris par le rapport imprimé
// capacité de l'avion selon les heures demandées par an (07/12/2026) :
// sous-capacité : l'avion a de la place même les fins de semaine ; optimale : fins de semaine pleines, la semaine absorbe ;
// sur-capacité : au-delà de la capacité maximum. Sans calcul des fins de semaine, « optimale » = 80 % de la capacité et plus.
const ETAT_CAP = {sous: ["Sous-capacité", "--st-warn"], opt: ["Capacité optimale", "--st-good"], sur: ["Sur-capacité", "--st-crit"]};
function seuilsCap(){ const cap = capacite(); if (cap == null) return null; let we = null;
  if (AVEC_PT) { for (let h = 10; h <= Math.ceil(cap); h += 10) if (volees(h).p >= 0.5) { we = h; break; } } else we = 0.8 * cap;
  return {cap, we: we ?? cap}; }
const etatCap = (h, S) => !S ? null : h > S.cap + 1e-9 ? "sur" : h >= S.we ? "opt" : "sous";
function drawPrix(){
  // 07/12/2026 (critique, étape 2) : le réglage des heures prévues, en tête de l'onglet ; il change les heures par membre, pas le nombre de membres
  { const hn = id("h-n");
    id("h-lab").innerHTML = `Heures prévues (/an)${I({titre: "Heures prévues", quoi: "Heures de vol que les membres demanderont dans l'année.",
      calcul: `Membres × heures par membre : ${nf0.format(P.mb)} × ${nf1.format(P.hp)} h = ${nf0.format(P.Hd)} h.`,
      source: "Fiche : heures prévues. Une case de la bande ci-dessous fait la même chose."}, "Heures prévues")}`;
    if (document.activeElement !== hn && !hn.classList.contains("bad")) hn.value = Math.round(P.Hd);
    borne(id("h-r"), P.Hd); id("h-r").value = P.Hd; id("h-back").hidden = Math.abs(P.Hd - DEFAUT.Hd) < 0.5;
    const perte = P.Hd - P.H; id("h-fact").textContent = perte >= 0.5 ? `${nf0.format(P.H)} h facturées (${nf0.format(perte)} h perdues aux pointes)` : ""; }
  const hPrev = Math.min(1000, Math.max(50, Math.round(P.H / 50) * 50)), HSel = hPrev, Hr = P.H;   // 07/12/2026 : une case de la bande fixe les heures prévues (plus de « et si » à part)
  const c = calc(Hr, P.t);
  // carburant inclus : + carburant par heure HT au prix coûtant ; seuils, statuts et taux de marge inchangés
  const C = carbH(), wet = C > 0;
  { const k = carbSaisi(), src = [carb.consommation_l_h, carb.prix_l].map(x => x && typeof x === "object" ? x.source || x.note : "").filter(Boolean);
    id("carb-lab").innerHTML = `Carburant <span class="sub">à titre indicatif</span>${I("Le carburant est payé par le membre : il n'entre dans aucun calcul de la page, qui reste à sec. Ces champs servent seulement à comparer avec les tarifs « carburant compris » (wet).", "À titre indicatif")}`;
    id("carb-h").innerHTML = `<div class="lab">Carburant par heure</div><div class="val">${nf1.format(k)} $<small>/h</small></div>`;
    id("carb-res").innerHTML = `<div class="lab">Tarif carburant compris${I({titre: "Tarif carburant compris", quoi: "Le tarif retenu, plus le carburant de l'heure au prix coûtant.",
      calcul: `Carburant = gallons par heure × ${nfp.format(GAL)} L × prix du litre${carb.prix_ttc ? " ÷ " + nfp.format(TAXES) + " (prix taxes comprises, ramené hors taxes)" : ""}. ${nfp.format(P.galH)} gal/h = ${nf1.format(P.galH * GAL)} L/h.`,
      exemple: `${nf1.format(P.galH * GAL)} L/h × ${nf2.format(P.prixL)} $/L${carb.prix_ttc ? " ÷ " + nfp.format(TAXES) : ""} = ${nf1.format(k)} $ ; ${nf0.format(P.t)} $ + ${nf1.format(k)} $ = ${nf0.format(P.t + k)} $ de l'heure, hors taxes.`,
      ...(src.length ? {source: "Fiche : " + src.join(" ; ") + "."} : {})}, "Tarif carburant compris")}</div><div class="val">${nf0.format(P.t + k)} $<small>/h</small></div><div class="mise"><span>au tarif retenu de ${nf0.format(P.t)} $</span></div>`; }
  id("t-eq").hidden = !wet; id("t-eq").textContent = wet ? `Carburant compris : ${nf0.format(P.t + C)} $` : "";
  id("tarif-titre").innerHTML = `Tarif retenu ($/h, HT)${I(`Le tarif que vous choisissez de facturer aux membres, hors taxes, sans carburant. Il doit au moins couvrir la trésorerie, et viser à couvrir l'investissement (échelle des tarifs minimum, en dessous). Le tarif suggéré, lui, est calculé : le plus bas qui protège la caisse. Fiche : ${nf0.format(DEFAUT.t)} $ (tarif moyen facturé).\nSous le curseur, un trait par tarif minimum, dans la couleur de l'échelle.`, "Tarif retenu")}`;
  const tm = (P.t / c.coutH - 1) * 100;
  id("tm-titre").innerHTML = `Taux de marge souhaité (%)${I({titre: "Taux de marge souhaité", quoi: "Ce qu'on ajoute aux coûts fixes + variables (hors coût de l'investissement) pour fixer le tarif.",
    calcul: "Tarif retenu = coûts fixes + variables à l'heure × (1 + taux), aux heures prévues.",
    exemple: `${nf1.format(c.coutH)} $ × (1 + ${nfp.format(tm)} %) = ${nf0.format(P.t)} $, à ${nf0.format(P.H)} h par an.`,
    source: "La marge doit aussi couvrir le coût de l'investissement : voir les tarifs minimums."}, "Taux de marge souhaité")}`;
  // H55 (06/12/2026) : le prix se choisit entre les planchers (indicateurs) et le marché ; la marge en est le résultat
  // 06/12/2026 : marge, résultat après investissement et caisse au tarif retenu, sous le curseur
  // résultats au tarif retenu, sous le curseur : un par tarif minimum, dans sa couleur
  { const lv = niveaux(c, Hr).filter(r => r.res);
    id("t-res").innerHTML = `<span class="tres-lab">Au tarif retenu${I(`À ${nf0.format(P.t)} $ de l'heure et ${nf0.format(Hr)} h par an.\nMarge d'exploitation : revenus − coûts variables − coûts fixes.\nAprès investissement : marge d'exploitation − coût de l'investissement. Bénéfice économique : il compte aussi la dépréciation réelle et le rendement perdu sur l'apport. Ce n'est pas le résultat des états financiers (amortissement comptable, pas de coût d'opportunité).\nCaisse : marge d'exploitation − paiements du prêt (intérêts et remboursement).`, "Au tarif retenu")}</span>` +
      lv.map(r => `<span class="tres-it"><i class="sw" style="background:var(${r.col})"></i>${r.res.lab} <b class="${r.res.v >= 0 ? "pos" : "neg"}">${sg(r100(r.res.v))}</b>/an</span>`).join(""); }
  const nv = niveaux(c, Hr), M180 = STANDARD ? [] : MT.filter(FILTRES["180"]), med = M180.length ? mediane(M180.map(m => m.tarif)) : NaN;
  // 07/12/2026 (critique, étape 1) : les tarifs minimums deviennent une échelle sous le curseur, avec un statut par niveau
  id("mins").innerHTML = `<span class="tsc-lab">Tarif minimum à ${nf0.format(Hr)} h${wet ? ", carburant compris" : ""}</span>` +
    nv.filter(r => r.k !== "plancher").map(r => { const ok = Math.round(P.t - r.p) >= 0;
      return `<span class="tsc-it"><i class="sw" style="background:var(${r.col})"></i>${r.lab}${I(r.tipo, r.lab)} <b>${nf0.format(r.p + C)} $</b><span class="tsc-st ${ok ? "ok" : "ko"}">${ok ? "✓ couvert" : "✕ non couvert"}</span></span>`; }).join("") +
    (isFinite(med) ? `<span class="tsc-it"><i class="sw" style="background:var(--text-muted)"></i>Marché (médiane)${I(`Médiane de ${M180.length} tarifs d'avions comparables${DATE_MAR ? ` relevés le ${DATE_MAR}` : ""}, en $ CA hors taxes, sans carburant. Le plafond à ne pas dépasser.`, "Marché")} <b>${nf0.format(med + C)} $</b></span>` : "");
  // H59 (06/12/2026) : prix suggéré = cash-flow positif aux heures retenues, arrondi aux 5 $ au-dessus (capital compris s'il n'y a pas de prêt)
  { const ref = nv.find(r => r.k === "treso") || nv.find(r => r.k === "cap"), sug = Math.ceil(ref.p / 5) * 5; PSUG = sug;
    const d = P.t - ref.p, ok = Math.round(d) >= 0, tr = ref.k === "treso";
    id("t-stat").innerHTML = (ok ? status("ok", tr ? "Trésorerie couverte" : "Investissement couvert") : status("bad", `Manque ${nf0.format(Math.round(ref.p) - Math.round(P.t))} $ pour ${tr ? "la trésorerie" : "l'investissement"}`)) +
      (Math.round(P.t) === sug ? "" : `<button type="button" class="lk" id="sug-ok">tarif suggéré par le calculateur : ${nf0.format(sug)} $</button>`) + I({titre: "Tarif suggéré", quoi: ref.k === "treso" ? "Le plus bas tarif qui ne fait pas baisser la caisse : elle paie l'usure, les frais de l'année et le prêt (intérêts et remboursement)." : "Pas de prêt : le plus bas tarif qui couvre aussi l'investissement.",
        calcul: `${ref.lab} à ${nf0.format(Hr)} h, arrondi aux 5 $ au-dessus.`, exemple: `${nf1.format(ref.p)} $ → ${nf0.format(sug)} $.`,
        source: "Il suit les heures prévues."}, "Tarif suggéré"); }
  // H60 (06/12/2026) : heures par membre et par an pour atteindre chaque niveau au prix proposé, selon le nombre de membres
  { const lv = nv.filter(r => r.k !== "plancher"), base = Array.from({length: 7}, (_, i) => 20 + i * 5), mbs = [...new Set(base.concat(Math.round(P.mb)))].sort((a, b) => a - b);
    const cel = (s, n) => { if (!isFinite(s)) return `<td class="no">jamais</td>`; const h = Math.max(0, s) / n, ok = h <= P.hp + 1e-9;
      return `<td class="${ok ? "ok" : "ko"}" title="${nf1.format(h / 12)} h par mois · ${ok ? "au rythme actuel" : "plus qu'aujourd'hui"}"><b><span class="ic-st" aria-hidden="true">${ok ? "✓" : "↑"}</span>${nf1.format(h)} h</b></td>`; };   // pas la couleur seule
    id("mbr-titre").innerHTML = `Levier : heures par membre et par an, au tarif retenu <small class="sub">(${nf0.format(P.t)} $)</small>${I({titre: "Levier : heures par membre et par an", quoi: "Combien chaque membre doit voler dans l'année pour que l'avion atteigne chaque niveau, au tarif retenu. Survoler une case : l'équivalent par mois.",
        calcul: "Heures par an pour atteindre le niveau au tarif retenu ÷ nombre de membres.", exemple: lv.length && isFinite(lv[lv.length - 1].s) ? `${lv[lv.length - 1].lab} : ${nf0.format(lv[lv.length - 1].s)} h ÷ 20 membres = ${nf1.format(lv[lv.length - 1].s / 20)} h chacun.` : "",
        source: `✓ en vert : au plus ${nf1.format(P.hp)} h par membre, le rythme actuel de la fiche. ↑ en rouge : il faudrait voler plus qu'aujourd'hui.`}, "Heures par membre")}`;
    id("t-mbr").innerHTML = `<thead><tr><th>Membres</th>${lv.map(r => `<th><i class="sw" style="background:var(${r.col});margin-right:6px"></i>${r.lab}</th>`).join("")}</tr></thead><tbody>` +
      mbs.map(n => `<tr class="${n === Math.round(P.mb) ? "cur" : ""}"><th>${n}${n === Math.round(P.mb) ? ` <small>aujourd'hui</small>` : ""}</th>${lv.map(r => cel(r.s, n)).join("")}</tr>`).join("") + "</tbody>"; }
  // curseur du prix : bornes autour des repères, et un trait de couleur par niveau (et le marché)
  { const pts = nv.filter(r => r.k !== "plancher").map(r => ({p: r.p, col: r.col, lab: r.lab})).concat(isFinite(med) ? [{p: med, col: "--text-muted", lab: "Marché (médiane)"}] : []);
    const lo = Math.max(0, Math.floor(Math.min(...pts.map(x => x.p), P.t) * 0.85 / 10) * 10), hi = Math.ceil(Math.max(...pts.map(x => x.p), P.t) * 1.15 / 10) * 10;
    rt.min = lo; rt.max = hi; rt.value = P.t;
    id("r-marks").innerHTML = pts.map(x => `<i style="left:${(x.p - lo) / (hi - lo) * 100}%;background:var(${x.col})" title="${esc(x.lab)} : ${nf0.format(x.p)} $"></i>`).join(""); }
  // H56 (06/12/2026) : en haut, coût variable puis coût d'exploitation 50 → 1 000 h ; un clic sur une case fixe les heures des prix minimum
  // 07/12/2026 : 10 cases autour des heures prévues ; « 50 → 1 000 h » ouvre les 20
  //   la bande ne bouge que si les heures prévues en sortent (une case cliquée reste sous le curseur)
  if (BANDE_H0 == null || hPrev < BANDE_H0 || hPrev > BANDE_H0 + 450) BANDE_H0 = Math.min(550, Math.max(50, hPrev - 200));
  const hs = Array.from({length: 20}, (_, i) => (i + 1) * 50).filter(h => BANDE_TOUT || (h >= BANDE_H0 && h < BANDE_H0 + 500)), SC = seuilsCap();
  const legCap = SC ? `<span class="cap-leg">${Object.entries(ETAT_CAP).map(([k, [l]]) => `<span><i class="sw cap-${k}" aria-hidden="true"></i>${l}</span>`).join("")}${I(
    `Selon les heures demandées par an, avec les réglages de « capacité maximum » plus bas.\nSous-capacité : l'avion a de la place, même les fins de semaine${AVEC_PT ? ` (sous ≈ ${nf0.format(SC.we)} h)` : ""}.\nCapacité optimale : ${AVEC_PT ? "les fins de semaine sont pleines et la semaine prend le relais ; quelques heures se perdent déjà (membres refusés qui ne reportent pas)" : "80 % de la capacité et plus"}.\nSur-capacité : plus que la capacité maximum (${nf0.format(SC.cap)} h) ; les heures en trop sont perdues.`, "Capacité")}</span>` : "";
  const MOB = matchMedia("(max-width:600px)").matches, titreB = `Coût d'exploitation ($/h)`;
  id("cout-h").innerHTML = `<div class="lab">${MOB ? `<button type="button" class="bande-pli" aria-expanded="${BANDE_OUV}"><span>Coût d'exploitation${BANDE_OUV ? " ($/h)" : `<span class="bande-res"> : ${nf0.format(calc(hPrev, P.t).coutH)} $/h</span>`}</span></button>` : titreB}${I({titre: "Coût d'exploitation", quoi: "Coûts fixes + coûts variables, hors coût de l'investissement (ceux-là sont dans « investissement compris »). Les fixes se répartissent sur les heures : plus l'avion vole, plus l'heure coûte moins.",
      calcul: "Coûts fixes ÷ heures facturées + coût variable.", exemple: `À 300 h : ${nf0.format(c.fixes)} $ ÷ 300 + ${nf1.format(calc(300, P.t).varAP)} $ = ${nf0.format(calc(300, P.t).coutH)} $.`,
      source: "Cliquer sur une case pour fixer les heures prévues à ce nombre (● prévu)."}, "Coût d'exploitation")}${legCap}</div>
    <div class="ph-sc strip">${hs.map(h => { const e = etatCap(h, SC), t = [h === hPrev ? "Heures prévues" : "", e ? ETAT_CAP[e][0] : ""].filter(Boolean).join(" · ");
      return `<button type="button" data-hs="${h}" class="${h === HSel ? "on" : ""}${h === hPrev ? " pv" : ""}${e ? " cap-" + e : ""}" aria-pressed="${h === HSel}"${t ? ` title="${t}"` : ""}><span class="h">${h} h</span><span class="x">${nf0.format(calc(h, P.t).coutH)} $</span></button>`; }).join("")}</div>`;
  id("bande-tout").textContent = BANDE_TOUT ? "Autour des heures prévues" : "De 50 à 1 000 h";
  id("bande-tout").setAttribute("aria-expanded", BANDE_TOUT);
  id("t-niv").innerHTML = `<thead><tr><th></th><th>Atteint à partir de${I(`Heures par an à partir desquelles ce niveau est couvert, au tarif retenu (${nf0.format(P.t)} $).`, "Seuil")}</th><th>Tarif minimum ($/h)${I(`Le plus bas tarif qui couvre ce niveau, à ${nf0.format(Hr)} h par an${wet ? `, carburant compris (+ ${nf1.format(C)} $)` : ", sans carburant"}.`, "Tarif minimum")}</th><th></th></tr></thead><tbody>` +
    niveaux(c, Hr).map(r => { const d = P.t - r.p, st = Math.round(d) >= 0 ? status("ok", "Couvert") : status("bad", "Manque " + nf0.format(-d) + " $");
      const sTxt = r.k === "plancher" ? (isFinite(r.s) ? `<span class="sd">dès la 1re h</span><span class="sm">1re h</span>` : "jamais") : !isFinite(r.s) ? "jamais" : r.s < 1 ? `<span class="sd">dès la 1re h</span><span class="sm">1re h</span>` : nf0.format(r.s) + " h";
      return `<tr class="${r.ctrl ? "ctrl" : ""}"><td><span><i class="sw" style="background:var(${r.col});margin-right:8px"></i>${r.lab}${I(wet ? {...r.tipo, exemple: r.tipo.exemple + `\nCarburant compris : + ${nf1.format(C)} $ = ${nf1.format(r.p + C)} $.`} : r.tipo, r.lab)}</span></td><td><span class="big">${sTxt}</span><span class="stm">${st}</span></td><td>${nf0.format(r.p + C)} $</td><td class="stc">${st}</td></tr>`; }).join("") + "</tbody>";
}

// =====================================================================
// BLOC 1 — heures et seuil
// =====================================================================
function drawB1(){ drawJauge(calc(P.H, P.t)); }
function drawPointes(){
  id("pt-det").hidden = !AVEC_PT; if (!AVEC_PT) return;
  const r = P.HP, svg = id("ch-pt"); svg.innerHTML = "";
  const perd = r.p >= 0.5;
  id("pt-det").hidden = !AVEC_PT;
  id("pt-leg").innerHTML = `<span><i class="sw" style="background:var(--series-1)"></i>Facturées</span>` + (perd ? `<span><i class="sw" style="background:var(--bad-ink)"></i>Perdues : fins de semaine pleines</span>` : "") + I(`Demande de chaque mois (saisonnalité de la fiche)${perd ? `, et en haut des barres les heures perdues : ${nf0.format(r.p)} h sur l'année` : ""}.\nPourquoi des heures se perdent : tout le monde veut voler les fins de semaine d'été (${nfp.format(P.pfs)} % des heures du vendredi au dimanche) ; une heure facturée bloque ${nfp.format(P.bl)} h de calendrier ; quand la fin de semaine est pleine, ${nfp.format(P.rep)} % des membres reportent en semaine, les autres ne volent pas.\nLa météo du mois réduit aussi les heures de vol possibles (plus en hiver).`, "Heures demandées par mois");
  const W = width(svg), narrow = W < 560, L = narrow ? 30 : 40, R = W - 6, T0 = 14, PH = narrow ? 120 : 150, B = T0 + PH;
  const hi = Math.max(1, ...r.det.map(d => d.demande)) * 1.12, Y = y => B - y / hi * PH;
  ticks(0, hi, 3).forEach(y => { el("line",{x1:L,x2:R,y1:Y(y),y2:Y(y),stroke:css(y===0?"--axis":"--grid")},svg); txt(svg, L-5, Y(y)+4, nf0.format(y), {"text-anchor":"end"}); });
  const slot = (R - L) / 12, bw = Math.min(28, slot * 0.6);
  r.det.forEach((d, m) => { const x = L + slot * (m + .5) - bw / 2, vol = d.demande - d.perdues;
    vbar(svg, x, Y(vol), bw, B - Y(vol), css("--series-1"), d.perdues < 0.05);
    if (d.perdues >= 0.05) vbar(svg, x, Y(d.demande), bw, Y(vol) - Y(d.demande) - 1.5, css("--bad-ink"), true);
    if (d.perdues >= 0.5) txt(svg, x + bw / 2, Y(d.demande) - 5, "−" + nf0.format(d.perdues), {"text-anchor":"middle", class:"ink"});
    txt(svg, x + bw / 2, B + 15, narrow ? MOIS[m].slice(0, 1) : MOIS[m], {"text-anchor":"middle"});
    hit(svg, {x:L + slot * m, y:T0, width:slot, height:PH + 18}, () => `<b>${MOISL[m]}</b><br>Demande <b>${nf0.format(d.demande)} h</b>${d.perdues >= 0.05 ? `<br>Perdues <b>${nf1.format(d.perdues)} h</b> (fins de semaine pleines)` : ""}`, `${MOISL[m]} : ${nf0.format(d.demande)} heures demandées${d.perdues >= 0.5 ? ", " + nf0.format(d.perdues) + " perdues" : ""}`);
  });
  size(svg, W, B + 22);
  svg.setAttribute("aria-label", `Demande par mois${perd ? `, ${nf0.format(r.p)} heures perdues aux pointes sur l'année` : ""}`);
}
function pilRange(){ const hp = MB.heures_par_pilote_avion || {}; const ks = Object.keys(hp).sort(); if (!ks.length) return "hypothèse";
  const vals = ks.map(k => hp[k]); return `${nf1.format(Math.min(...vals))} à ${nf1.format(Math.max(...vals))} h de ${ks[0]} à ${ks[ks.length-1]}, stable`; }
function drawJauge(c, cap = capacite()){
  const svg = id("ch-jauge"); svg.innerHTML = "";
  const W = width(svg), narrow = W < 560, L = 6, R = W - 8;
  const xmax = Math.max(cap || 0, P.Hd, YTD) * 1.04;
  const X = h => L + h / xmax * (R - L);
  const top = 34, bh = 26, base = top + bh, over = cap != null && P.Hd > cap;
  el("rect", {x:L, y:top, width:R-L, height:bh, rx:4, fill:css("--surface-2")}, svg);
  if (AN && YTD > 0) { hbar(svg, L, top, X(YTD) - L, bh, css("--series-1"));
    txt(svg, L + 8, top + 17, narrow ? `${nf0.format(YTD)} h` : `réel : ${nf0.format(YTD)} h${DATE_AU ? " au " + DATE_AU : ""}`, {class:"on"}); }
  const marks = [];
  marks.push([P.Hd, "prévu", css("--series-2"), true]);
  if (cap != null) marks.push([cap, `${over ? "⚠ " : ""}capacité`, css(over ? "--bad-ink" : "--text-secondary"), false]);
  const up = [], dn = [];
  marks.forEach(([h, s, col, haut]) => {
    el("line", {x1:X(h), x2:X(h), y1:top - 6, y2:base + 6, stroke:col, "stroke-width":2.5}, svg);
    const yy = haut ? top - 11 : base + 21, t = txt(svg, X(h), yy, s, {class:"ink"});
    (haut ? up : dn).push({x:X(h), y:yy, dy: haut ? -14 : 15, node:t, anchor:"middle"});
  });
  lanes(up, L, R); const n = lanes(dn, L, R, 10);
  size(svg, W, base + 21 + Math.max(0, n - 1) * 15 + 8);
  svg.setAttribute("aria-label", `${AN ? nf0.format(YTD) + " heures facturées depuis janvier, " : ""}budget ${nf0.format(P.Hd)} heures${cap != null ? ", capacité " + nf0.format(cap) + " heures" : ""}`);
  hit(svg, {x:L, y:top, width:R - L, height:bh}, () => `${AN ? `<b>${nf1.format(YTD)} h</b> facturées depuis janvier${DATE_AU ? " (au " + DATE_AU + ")" : ""}<br>` : ""}Budget <b>${nf0.format(P.Hd)} h</b>${P.HP.p >= 0.5 ? ` (facturées ≈ ${nf0.format(P.H)} h)` : ""}${cap != null ? ` · capacité <b>${nf0.format(cap)} h</b>` : ""}${AN ? `<br>${YTD >= P.Hd ? `Budget atteint (+${nf0.format(YTD - P.Hd)} h)` : `Reste <b>${nf0.format(P.Hd - YTD)} h</b> pour atteindre le budget`}` : ""}`, "Heures");
}
const HREF2 = v(POT.atteint) || Math.max(...(F.utilisation.scenarios_heures || [DEFAUT.H * 1.4]));

// =====================================================================
// HEURES ET PRIX — coût de l'heure selon les heures, avec les seuils
// =====================================================================
function drawCout(){
  const svg = id("ch-cout"); svg.innerHTML = "";
  const c0 = calc(P.H, P.t), lv = niveaux(c0), C = carbH(), T = P.t + C;
  const W = width(svg), narrow = W < 560, L = narrow ? 36 : 48, R = W - 10, T0 = 34, PH = narrow ? 200 : 250, B = T0 + PH;
  const sts = lv.map(r => r.s).filter(x => isFinite(x) && x > 0);
  const hmax = Math.ceil(Math.max(P.H, ...sts) * 1.3 / 50) * 50, hmin = Math.max(10, Math.round(hmax * 0.12 / 10) * 10);
  const ymax = Math.ceil(Math.max(T, ...lv.map(r => r.p + C)) * 1.45 / 25) * 25;
  const X = h => L + (h - hmin) / (hmax - hmin) * (R - L), Y = y => B - Math.min(y, ymax * 1.2) / ymax * PH;
  const N = 70, hs = [...Array(N + 1).keys()].map(i => hmin + (hmax - hmin) * i / N);
  const cs = hs.map(h => calc(h, P.t));
  const val = (r, c) => ({plancher: c.varAP, expl: c.coutH, cap: c.coutHcap, treso: c.prixTreso})[r.k] + C;
  ticks(0, ymax, 4).forEach(y => { el("line",{x1:L,x2:R,y1:Y(y),y2:Y(y),stroke:css(y===0?"--axis":"--grid")},svg); txt(svg, L-5, Y(y)+4, nf0.format(y), {"text-anchor":"end"}); });
  ticks(hmin, hmax, narrow ? 4 : 7).forEach(h => txt(svg, X(h), B + 15, nf0.format(h), {"text-anchor":"middle"}));
  const clip = el("clipPath", {id:"clip-cout"}, el("defs", {}, svg)); el("rect", {x:L, y:T0 - 4, width:R - L, height:PH + 4}, clip);
  const g = el("g", {"clip-path":"url(#clip-cout)"}, svg);
  el("line", {x1:X(P.H), x2:X(P.H), y1:T0 - 4, y2:B, stroke:css("--axis"), "stroke-width":1.5, "stroke-dasharray":"3 3"}, svg);
  txt(svg, X(P.H), T0 - 14, "prévu", {"text-anchor":"middle"});
  lv.forEach(r => el("path", {d: hs.map((h, i) => `${i ? "L" : "M"}${X(h).toFixed(1)},${Y(val(r, cs[i])).toFixed(1)}`).join(""), fill:"none",
    stroke:css(r.col), "stroke-width":2.5, "stroke-dasharray": r.ctrl ? "6 4" : "none", "stroke-linejoin":"round"}, g));
  el("line",{x1:L,x2:R,y1:Y(T),y2:Y(T),stroke:css("--ink-ref"),"stroke-width":2},svg);
  txt(svg, R, Y(T) - 6, C ? "tarif, carburant compris" : "tarif", {class:"ink halo", "text-anchor":"end"});
  lv.forEach(r => { if (r.k !== "plancher" && isFinite(r.s) && r.s >= hmin && r.s <= hmax)
    el("circle", {cx:X(r.s), cy:Y(T), r:5.5, fill:css(r.col), stroke:css("--surface-1"), "stroke-width":2}, svg); });
  txt(svg, L - 5, T0 - 18, "$/h", {"text-anchor":"end"});
  txt(svg, R, B + 32, "heures facturées par an", {"text-anchor":"end"});
  size(svg, W, B + 38);
  const tipAt = h => { const c = calc(h, P.t); return `<b>${nf0.format(h)} h</b> par an<br>` + lv.map(r => `${key(`var(${r.col})`)}${r.lab} <b>${nf0.format(val(r, c))} $</b>`).join("<br>") + `<br>Tarif <b>${nf0.format(T)} $</b>${C ? " (carburant compris)" : ""}`; };
  const hr = el("rect", {x:L, y:T0, width:R - L, height:PH, class:"hit", tabindex:0, role:"img", "aria-label":"Coût de l'heure selon les heures"}, svg);
  hr.addEventListener("pointermove", ev => { const b = svg.getBoundingClientRect(), x = (ev.clientX - b.left) * W / b.width;
    showTT(ev, tipAt(Math.round(hmin + (x - L) / (R - L) * (hmax - hmin)))); });
  hr.addEventListener("pointerleave", hideTT);
  hr.addEventListener("focus", () => showTTat(hr, tipAt(P.H))); hr.addEventListener("blur", hideTT);
  svg.setAttribute("aria-label", `Coût de l'heure selon les heures facturées par an ; seuils au tarif de ${nf0.format(T)} $${C ? ", carburant compris" : ""} : ` + lv.filter(r => r.k !== "plancher").map(r => `${r.lab} ${isFinite(r.s) ? nf0.format(r.s) + " h" : "jamais"}`).join(", "));
  id("leg-cout").innerHTML = lv.map(r => `<span><i class="line" style="background:var(${r.col})"></i>${r.lab.replace(/^Rentabilité /, "").replace(/^d'e/, "E").replace(/^c/, "C")}</span>`).join("") +
    `<span><i class="line" style="background:var(--ink-ref)"></i>Tarif</span>` + I(`Coût d'une heure selon les heures facturées par an, à chaque niveau. Plus l'avion vole, moins les coûts fixes et le coût de l'investissement pèsent sur chaque heure. Un point marque le seuil : là où la courbe passe sous le tarif. Trait pointillé vertical : heures prévues.`, "Lecture");
}

// =====================================================================
// BLOC 3 — stratégies commerciales
// =====================================================================
function drawSit(){
  const af = MB.ayant_vole_flotte || {}, hf = MB.heures_flotte || {}, pc = MB.pilotes_avion || {}, hpp = MB.heures_par_pilote_avion || {}, rot = ROT || {};
  const prev = REF.slice().reverse();
  const hist = (o, f = nf0) => prev.filter(y => o[y] != null).map(y => `${y} : ${f.format(o[y])}`).join(" · ");
  const insc = MB.inscrits, inscOk = insc && v(insc) > 0;
  const manq = `<span class="manq">à obtenir</span>`;
  const pct = af[AN] && pc[AN] != null ? Math.round(pc[AN] / af[AN] * 100) : null;
  id("sit-titre").innerHTML = `Situation${AN ? " " + AN : ""}${I([SRC ? "Source : " + SRC + "." : "", EXCL].filter(Boolean).join(" "))}`;
  const k = [
    ["Heures facturées", AN ? `${nf0.format(YTD)} h` : manq, AN ? `${nf1.format(YTD)} h${DATE_AU ? " au " + DATE_AU : ""}${PROJ > YTD ? ` ; ≈ ${nf0.format(PROJ)} h sur l'année` : ""}.` : "Historique par mois absent de la fiche."],
    ["Tarif moyen ($/h)", `${nf0.format(v(F.revenus.tarif_moyen_ht))} $`, `Moyenne hors taxes${BLOCS.length ? " ; blocs : " + BLOCS.map(b => `${cap(b)} ${TARIFS[b]} $`).join(" · ") : ""}. ${GL.bloc}`],
    ["Membres actifs (flotte)", af[AN] != null ? nf0.format(af[AN]) : manq, `Toute la flotte${hist(af) ? " (" + hist(af) + ")" : ""}${hf[AN] && af[AN] ? `, ${nf1.format(hf[AN] / af[AN])} h par membre` : ""}.`],
    [`Membres actifs (${esc(immat)})`, pc[AN] != null ? `${nf0.format(pc[AN])}${pct != null ? `<small>${pct} %</small>` : ""}` : manq, `${GL.pilote}${hist(pc) ? " Avant : " + hist(pc) + "." : ""}`],
    [`Heures par membre (${esc(immat)})`, hpp[AN] != null ? `${nf1.format(hpp[AN])} h` : manq, `Moyenne sur ${immat}${hist(hpp, nf1) ? " (" + hist(hpp, nf1) + ")" : ""}.`],
  ];
  if (rot.partis != null) k.push(["Membres partis · nouveaux", `${rot.partis} · ${rot.arrives ?? "?"}`, `${GL.rotation} De ${rot.de || ""} à ${rot.a || ""} : ${rot.partis} ne l'ont plus volé${rot.partis_autre_avion != null ? ` (dont ${rot.partis_autre_avion} passés sur un autre avion ${plain(ORGd)}, ${rot.partis_hors_exploitant} n'ont plus volé chez ${plain(ORGn)})` : ""}${rot.arrives != null ? ` ; ${rot.arrives} nouveaux` : ""}.`]);
  k.push(["Membres inscrits", inscOk ? nf0.format(v(insc)) : manq, `Liste des membres, pas les vols.${MB.plafond ? ` Plafond ≈ ${nf0.format(v(MB.plafond))}.` : ""}`]);
  id("t-sit").innerHTML = k.map(([l, val, t]) => `<div class="kpi"><div class="lab">${l}${I(t)}</div><div class="val">${val}</div></div>`).join("");
}
const PAS = [-10, -5, 0, 5, 10];
function drawGrid(){
  const d5 = P.H * 0.05, narrow = id("wrap").clientWidth < 560;
  const hv = dh => volees(P.Hd * (1 + dh / 100)).v;
  const cells = PAS.slice().reverse().map(dp => PAS.map(dh => calc(hv(dh), P.t * (1 + dp / 100)).resultat));   // v5.2 : investissement compris, comme « après investissement » sous le curseur
  const max = Math.max(...cells.flat().map(Math.abs));
  id("grid-titre").innerHTML = `Résultat après investissement autour du tarif retenu (par an)${I(`Marge d'exploitation − coût de l'investissement, par an, selon le tarif (lignes) et les heures (colonnes) : ±5 % de membres, convertis en heures facturées (pertes aux pointes déduites). Case encadrée : réglage actuel (${nf0.format(P.H)} h à ${nf0.format(P.t)} $).\n±5 % d'heures ≈ ±${nf0.format(d5)} h ≈ ±${nfp.format(Math.round(d5 / P.hp * 2) / 2)} membre.\nInspections des 100 h ${LISSER ? "lissées (coût réparti à l'heure)" : "comptées par paliers"}.`)}`;
  const head = `<thead><tr><th class="l">${narrow ? "Tarif ↓ Heures →" : "Tarif ↓ / Heures →"}</th>` + PAS.map(dh => { const h = hv(dh), dpil = P.Hd * dh / 100 / P.hp;
    return `<th>${dh ? sgn(dh) + " %" : "="}<small>${nf0.format(h)} h</small><small>${!dh ? "actuel" : Math.abs(dpil) < 1 ? "" : sgn(dpil, nfp) + (Math.abs(dpil) < 2 ? " membre" : " membres")}</small></th>`; }).join("") + "</tr></thead>";
  const k = narrow ? `<caption style="caption-side:bottom;text-align:left;font-size:12.5px;color:var(--text-muted);padding-top:4px">En milliers de dollars par an (+8,6 = +8 600 $).</caption>` : "";
  const body = PAS.slice().reverse().map((dp, i) => `<tr><th class="l">${dp ? sgn(dp) + " %" : "="} <small>${nf0.format(P.t * (1 + dp / 100) + carbH())} $</small></th>` +
    cells[i].map((m, j) => { const a = Math.round(Math.abs(m) / max * 38) + 4, cur = dp === 0 && PAS[j] === 0;
      const val = narrow ? (m >= 0 ? "+" : "−") + nf1.format(Math.abs(r100(m)) / 1000) : sg(r100(m));
      return `<td class="${cur ? "cur" : ""}" style="background:color-mix(in srgb,var(${m >= 0 ? "--pos-cell" : "--neg-cell"}) ${a}%,transparent)" title="${sg(r100(m))}">${val}</td>`; }).join("") + "</tr>").join("");
  id("t-grid").innerHTML = P.t > 0 ? k + head + "<tbody>" + body + "</tbody>" : `<tbody><tr><td class="l" style="text-align:left;color:var(--text-secondary)">Tarif à fixer pour voir la grille.</td></tr></tbody>`;
}
function drawRetour(){
  const c0 = calc(P.H, P.t);
  const rows = [-10, -5, 5, 10].map(dp => { const t = P.t * (1 + dp / 100), h = heuresPour(c0.marge, t), dh = h - P.H;
    return {dp, t, dh, pct: dh / P.H * 100, pil: dh / P.hp}; });
  id("retour-titre").innerHTML = `Heures en plus pour compenser un changement de tarif${I("On ne sait pas comment les membres réagiraient à un changement de tarif. On sait en revanche combien d'heures il faudrait ajouter (ou combien on peut en perdre) pour garder la même marge. Celui qui connaît ses membres juge si c'est réaliste. Calcul complet pour chaque ligne, pas une règle de trois.")}`;
  id("t-retour").innerHTML = `<thead><tr><th>Tarif de l'heure</th><th>Même marge si les heures changent de</th><th>Soit, en membres</th></tr></thead><tbody>` +
    rows.map(r => `<tr><td>${sgn(r.dp)} % → <b>${nf0.format(r.t)} $</b></td><td>${!isFinite(r.dh) ? "impossible" : r.dh >= 0 ? `<b>+${nf0.format(r.dh)} h</b>` : `<b>−${nf0.format(-r.dh)} h</b>`}</td><td>${!isFinite(r.dh) ? "—" : `<b>${r.dh >= 0 ? "+" : "−"}${nf0.format(Math.abs(Math.round(r.pil)))}</b>`}</td></tr>`).join("") + "</tbody>";
  const b = rows.find(r => r.dp === -5), h = rows.find(r => r.dp === 5);
  id("retour-regle").innerHTML = `<b>1 % de tarif ≈ ${nfp.format(Math.round((Math.abs(b.pct) + Math.abs(h.pct)) / 2 / 5 * 2) / 2)} % d'heures</b>${I(`Règle simple, dans l'autre sens. Exactement : ${nfp.format(Math.abs(b.pct) / 5)} % à la baisse, ${nfp.format(Math.abs(h.pct) / 5)} % à la hausse. ` + rows.filter(r => isFinite(r.dh)).map(r => `${sgn(r.dp)} % de tarif : ${sgn(Math.round(r.pct))} % d'heures`).join(" ; ") + ".")}`;
}

// --- les quatre stratégies ---
const S_ON = [REF.length > 0, HAS_MB && (MB.ayant_vole_flotte || {})[AN] != null, !!(ROT && ROT.partis != null), BLOCS.length > 1];
const STRAT_LIB = ["Rabais hors saison", "Membres inactifs", "Anciens membres", "Écart entre blocs"];
function slider(idS, label, min, max, step, val, fmt){
  return `<div class="ctl"><label for="${idS}"><span>${label}</span><output id="o-${idS}" for="${idS}">${fmt(val)}</output></label><input type="range" id="${idS}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`; }
const FMT = {pct: x => x + " %", h: x => nf0.format(x) + " h", n: x => nf0.format(x), d: x => x + " $"};
const cap = s => s[0].toUpperCase() + s.slice(1);
function buildStrats(){
  id("sec-strat").hidden = STANDARD || !S_ON.some(Boolean);
  const af = MB.ayant_vole_flotte || {}, pc = MB.pilotes_avion || {}, rot = ROT || {};
  const nonC = Math.max(0, (af[AN] || 0) - (pc[AN] || 0));
  const mois = [...Array(12).keys()].map(i => i + 1), mBas = mois.slice().sort((a,b)=>moyRef(a)-moyRef(b))[0], mHaut = mois.slice().sort((a,b)=>moyRef(b)-moyRef(a))[0];
  const blocsCtl = BLOCS.slice(1).map(b => slider("s4p_" + b, `Heures en bloc ${esc(cap(b))} (%)`, 0, 80, 1, P["s4p_" + b], FMT.pct)).join("");
  const why = [
    `Les mois creux (≈ ${nf0.format(moyRef(mBas))} h en ${MOISL[mBas-1]} contre ${nf0.format(moyRef(mHaut))} en ${MOISL[mHaut-1]}, en temps normal) et la semaine. Le rabais ne touche que les mois choisis : les mois chargés gardent le plein tarif.`,
    `${nonC} des ${af[AN]} membres qui ont volé en ${AN} n'ont volé que les autres avions. Prise en main de ${immat}, vol découverte.`,
    `${rot.partis} pilotes de ${immat} en ${rot.de || ""} ne l'ont plus volé en ${rot.a || ""}${rot.partis_hors_exploitant != null ? `, dont ${rot.partis_hors_exploitant} n'ont plus volé chez ${plain(ORGn)} du tout` : ""}. Premier gisement, avant même le tarif.`,
    `Récompenser ceux qui volent beaucoup (gros bloc) sans offrir un rabais à tous. Le tarif du petit bloc reste à ${TARIFS[BLOCS[0]]} $. ${GL.bloc}`];
  const LONG = ["Rabais là où l'avion est libre (mois creux, semaine).", `Activer les membres qui ne volent pas ${immat}.`, "Relancer les pilotes perdus.", "Garder l'écart entre les blocs plutôt que baisser la grille."];
  const h4 = i => `<h4>${esc(STRAT_LIB[i])}${I(LONG[i] + " " + why[i])}</h4>`;
  id("strat-titre").textContent = "Leviers commerciaux";
  id("strats").innerHTML = `
  <div class="strat" id="st1"${S_ON[0] ? "" : " hidden"}>${h4(0)}
    <div class="months" role="group" aria-label="Mois du rabais">${MOIS.map((m,i) => `<button type="button" data-m="${i+1}" aria-pressed="${P.s1m.includes(i+1)}" title="${esc(m)} : ${nf0.format(moyRef(i+1))} h en temps normal">${esc(m)}</button>`).join("")}</div>
    ${slider("s1r", "Rabais (%)", 0, 40, 5, P.s1r, FMT.pct)}
    ${slider("s1x", "Heures en plus (/an)", 0, 120, 5, P.s1x, FMT.h)}
    <div class="eff" id="e1"></div></div>
  <div class="strat" id="st2"${S_ON[1] ? "" : " hidden"}>${h4(1)}
    ${slider("s2", "Inactifs qui volent", 0, Math.max(nonC, 1), 1, P.s2, FMT.n)}
    <div class="eff" id="e2"></div></div>
  <div class="strat" id="st3"${S_ON[2] ? "" : " hidden"}>${h4(2)}
    ${slider("s3", "Anciens qui reviennent", 0, rot.partis || 20, 1, P.s3, FMT.n)}
    <div class="eff" id="e3"></div></div>
  <div class="strat" id="st4"${S_ON[3] ? "" : " hidden"}>${h4(3)}
    ${slider("s4e", "Écart de tarif ($/h)", 0, 20, 1, P.s4e, FMT.d)}
    ${blocsCtl}
    ${slider("s4x", "Heures en plus (/an)", 0, 80, 5, P.s4x, FMT.h)}
    <div class="eff" id="e4"></div></div>`;
  id("strats").querySelectorAll(".months button").forEach(b => b.onclick = () => {
    const m = +b.dataset.m; P.s1m = P.s1m.includes(m) ? P.s1m.filter(x => x !== m) : [...P.s1m, m].sort((a,b)=>a-b);
    b.setAttribute("aria-pressed", P.s1m.includes(m)); draw(); });
  id("strats").querySelectorAll("input[type=range]").forEach(r => r.oninput = () => {
    P[r.id] = +r.value;
    // parts des blocs : le petit bloc prend le reste, jamais négatif
    if (r.id.startsWith("s4p_")) { const others = BLOCS.slice(1).filter(b => "s4p_" + b !== r.id).reduce((a,b)=>a + P["s4p_" + b], 0);
      if (P[r.id] + others > 100) { P[r.id] = 100 - others; r.value = P[r.id]; } }
    draw(); });
}
function strategies(){
  const c = calc(P.H, P.t), vh = c.varAP, t = P.t, hp = P.hp;
  // 1 · rabais sur les mois libres
  const r = P.s1r / 100, href = P.s1m.reduce((a,m)=>a + moyRef(m), 0);
  const parH = t * (1 - r) - vh;
  const e1 = -r * t * href + P.s1x * parH;
  const neutre1 = parH > 0 ? r * t * href / parH : Infinity;
  // 2 et 3 · pilotes × heures par pilote × marge sur coûts variables
  const mv = n => (volees(P.Hd + n * hp).v - P.H) * c.mcv;      // un membre de plus vole en partie aux pointes
  const e2 = mv(P.s2), e3 = mv(P.s3);
  // 4 · tarif moyen = somme(part des heures × prix du bloc)
  const top = TARIFS[BLOCS[0]];
  const prixNew = (b, i) => top - i * P.s4e;
  const parts = {}; let reste = 100; BLOCS.slice(1).forEach(b => { parts[b] = P["s4p_" + b]; reste -= parts[b]; }); parts[BLOCS[0]] = Math.max(0, reste);
  const moyNew = BLOCS.reduce((a,b,i)=>a + parts[b] / 100 * prixNew(b, i), 0);
  // grille d'aujourd'hui avec les mêmes parts arrondies que les curseurs par défaut : effet nul au départ
  const p0 = {}; let r0 = 100; BLOCS.slice(1).forEach(b => { p0[b] = DEFAUT["s4p_" + b]; r0 -= p0[b]; }); p0[BLOCS[0]] = Math.max(0, r0);
  const moyCur = BLOCS.reduce((a,b)=>a + p0[b] / 100 * TARIFS[b], 0);
  const dT = moyNew - moyCur;
  const e4 = P.H * dT + P.s4x * (t + dT - vh);
  const tousBas = P.H * Math.max(0, t - prixNew(BLOCS[BLOCS.length-1], BLOCS.length - 1));
  return {c, href, parH, e1, neutre1, e2, e3, parts, prixNew, moyNew, moyCur, dT, e4, tousBas};
}

function drawStrats(){
  const s = strategies(), c = s.c, pv = c.mcv * P.hp;
  ["s1r","s1x","s2","s3","s4e","s4x",...BLOCS.slice(1).map(b => "s4p_" + b)].forEach(k => { const o = id("o-" + k); if (!o) return;
    o.textContent = k === "s1r" || k.startsWith("s4p_") ? FMT.pct(P[k]) : k === "s4e" ? FMT.d(P[k]) : k === "s1x" || k === "s4x" ? FMT.h(P[k]) : FMT.n(P[k]); });
  const eff = (e, hyp) => `<span class="big ${e >= 0 ? "pos" : "neg"}">${sg(r50(e))}</span><span class="pil">$/an${pv > 0 ? ` · ≈ ${nfp.format(Math.round(e / pv * 10) / 10)} membre${Math.abs(e / pv) >= 2 ? "s" : ""}` : ""}</span>${I("Hypothèse. " + hyp, "Le calcul")}`;
  const moisTxt = P.s1m.length ? P.s1m.map(m => MOIS[m-1]).join(", ") : "aucun mois";
  id("e1").innerHTML = eff(s.e1, P.s1m.length ? `En temps normal (moyenne ${REF.join("-")}), ${moisTxt} = ${nf0.format(s.href)} h payées plein tarif ; le rabais de ${P.s1r} % leur coûte ${nf0.format(P.s1r / 100 * P.t * s.href)} $. Chaque heure en plus rapporte ${nf0.format(P.t * (1 - P.s1r / 100))} − ${nf0.format(c.varAP)} = ${nf0.format(s.parH)} $. ${isFinite(s.neutre1) ? `Le rabais ne coûte rien dès ${nf0.format(Math.ceil(s.neutre1))} h de plus (≈ ${nfp.format(Math.round(s.neutre1 / P.hp * 10) / 10)} pilote).` : "À ce rabais, une heure en plus ne couvre même pas l'usure."} ${AN} n'est pas pris comme référence (année en cours).${AVEC_PT ? " Ces heures tombent hors des pointes : aucune n'est perdue." : ""}` : "Choisissez au moins un mois.");
  id("e2").innerHTML = eff(s.e2, `${P.s2} membre${P.s2 > 1 ? "s" : ""} × ${nfp.format(P.hp)} h × ${nf0.format(c.mcv)} $ de marge sur coûts variables${volees(P.Hd + P.s2 * P.hp).p - P.HP.p >= 0.5 ? `, moins ${nf0.format(volees(P.Hd + P.s2 * P.hp).p - P.HP.p)} h perdues aux pointes` : ""}. Les heures prises sur un autre avion ${plain(ORGd)} ne sont pas déduites : si le membre vole moins l'autre avion, le gain est plus petit.`);
  id("e3").innerHTML = eff(s.e3, `${P.s3} ancien${P.s3 > 1 ? "s" : ""} × ${nfp.format(P.hp)} h × ${nf0.format(c.mcv)} $${volees(P.Hd + P.s3 * P.hp).p - P.HP.p >= 0.5 ? `, moins ${nf0.format(volees(P.Hd + P.s3 * P.hp).p - P.HP.p)} h perdues aux pointes` : ""}. Un ancien qui revient vole comme la moyenne.`);
  const blocsTxt = BLOCS.map((b,i) => `${cap(b)} ${nf0.format(s.prixNew(b,i))} $ (${nf0.format(s.parts[b])} %)`).join(" · ");
  id("e4").innerHTML = eff(s.e4, `${blocsTxt} → tarif moyen ${nf1.format(s.moyNew)} $ contre ${nf1.format(s.moyCur)} $ avec la grille et les parts d'aujourd'hui (${sgn(s.dT, nf1)} $ l'heure × ${nf0.format(P.H)} h)${P.s4x ? ` ; + ${P.s4x} h en plus à ${nf0.format(P.t + s.dT - c.varAP)} $ chacune` : " ; heures inchangées"}.${resteNote ? ` Les ${resteNote[2]} % d'heures encore aux tarifs ${resteNote[1]} sont répartis au prorata.` : ""} À comparer : donner à tous le tarif du gros bloc coûterait ${nf0.format(r100(s.tousBas))} $ par an.`);
  const on = [0,1,2,3].filter(i => S_ON[i]), vals = on.map(i => [s.e1, s.e2, s.e3, s.e4][i]);
  const tot = vals.reduce((a,b)=>a+b,0);
  id("strat-total").innerHTML = `<span>${vals.length > 1 ? "Ensemble" : "Total"}</span><span class="big ${tot >= 0 ? "pos" : "neg"}">${sg(r50(tot))}</span><span>$/an → marge <b>${sg(r100(c.marge + tot))}</b></span>${I(`La marge d'exploitation passerait de ${sg(r100(c.marge))} à ${sg(r100(c.marge + tot))} par an. Estimation : les effets s'additionnent à peu près.`)}`;
}

// =====================================================================
// SUIVI — indicateurs : titre, chiffre, une ligne ; le détail en info-bulle
// =====================================================================
function status(cls, label){ return `<span class="status ${cls}">${label}</span>`; }
function drawInds(){
  const c = calc(P.H, P.t), pc = MB.pilotes_avion || {}, insc = MB.inscrits, inscOk = insc && v(insc) > 0, plaf = v(MB.plafond);
  const ar = coutArret();
  const sem = m => moyRef(m) / 30.44 * 7 * c.mcv;            // une semaine au sol, en temps normal
  const mMax = [...Array(12).keys()].map(i => i + 1).sort((a,b)=>moyRef(b)-moyRef(a))[0];
  const mMin = [...Array(12).keys()].map(i => i + 1).sort((a,b)=>moyRef(a)-moyRef(b))[0];
  const entr = ["entretien_courant","maintenance_main_oeuvre","maintenance_pieces","inspections_50h","inspections_100h"].filter(k => c.L[k] != null);
  const entrH = entr.reduce((a,k)=>a + c.L[k], 0);
  const rTach = coutMot() / P.tbo;
  const smoh = F.variables.reserve_moteur.smoh, smohOk = smoh && v(smoh) > 0 && q(smoh) !== "manquant";
  const sec = YTD - c.seuil;
  const prevY = REF[REF.length-1];
  const ind = (n, titre, tipT, st, val, ligne) => `<div class="ind"><h4><span>${titre}${I(tipT)}</span>${st}</h4><div class="v">${val}</div>${ligne ? `<p>${ligne}</p>` : ""}</div>`;
  const manq = t => `<span class="manq">${t}</span>`;
  id("inds").innerHTML = [
    ind(1, `Pilotes actifs`, `${GL.pilote} À rapporter au nombre de membres inscrits (${inscOk ? nf0.format(v(insc)) : "à obtenir"})${plaf ? ` (plafond ≈ ${nf0.format(plaf)})` : ""}.`,
      inscOk && pc[AN] != null ? status("ok","suivi") : status("missing","à obtenir"),
      pc[AN] != null ? `${nf0.format(pc[AN])}${pc[prevY] ? `<small> (${prevY} : ${pc[prevY]})</small>` : ""}` : manq("—"),
      ""),
    !AN ? ind(2, `Heures contre le seuil`, GL.seuil, status("missing","à obtenir"), manq("—"), `Seuil : ${nf0.format(c.seuil)} h`) :
    ind(2, `Heures contre le seuil`, `${GL.seuil}${DATE_AU ? ` Heures au ${DATE_AU}.` : ""}`, sec >= 0 ? status("ok","au-dessus") : status("bad","en dessous"),
      `${nf0.format(YTD)} h<small> / ${nf0.format(c.seuil)} h</small>`,
      `<span class="minibar" style="display:block" aria-hidden="true"><i style="width:${Math.min(100, YTD / Math.max(YTD, c.seuil) / 1.1 * 100)}%;background:var(--series-1)"></i><b style="left:${Math.min(100, c.seuil / Math.max(YTD, c.seuil) / 1.1 * 100)}%"></b></span>${sec >= 0 ? `marge ≈ ${nf0.format(Math.round(sec / P.hp))} membres` : `manque ≈ ${nf0.format(Math.ceil(-sec / P.hp))} membres`}`),
    ind(3, `Jours au sol`, `${ARRET.length && ar.h > 0 ? `De ${MOISL[ARRET[0]-1]} à ${MOISL[ARRET[ARRET.length-1]-1]} ${AN} : ≈ ${nf0.format(ar.h)} h de moins qu'en temps normal. ` : ""}Donnée à construire : réservations « Maintenance » dans ${SRC || "le logiciel de réservation"} ?${REF.length ? ` Une semaine au sol en ${MOISL[mMax-1]} coûte ≈ ${nf0.format(r50(sem(mMax)))} $, en ${MOISL[mMin-1]} ≈ ${nf0.format(r50(sem(mMin)))} $.` : ""}`,
      status("missing","à construire"),
      ARRET.length && ar.h > 0 ? `≈ ${nf0.format(r100(ar.$))} $<small> perdus</small>` : manq("—"),
      ""),
    ind(4, `Entretien par heure`, `Budget : main-d'œuvre, pièces et inspections des 100 h. Le réel : factures d'entretien ÷ heures facturées.`,
      status("missing","à obtenir"), `≈ ${nf0.format(entrH)} $<small> budget</small>`, ""),
    ind(5, `Caisse moteur`, `${GL.caisse}\nCe qui devrait y être = heures moteur depuis la révision (SMOH, au compteur tach) × ${nf1.format(rTach)} $ (≈ ${nf0.format(c.L.reserve_moteur)} $ par heure facturée).`,
      smohOk ? status("warn","à comparer") : status("missing","à obtenir"),
      smohOk ? `${nf0.format(r100(v(smoh) * rTach))} $<small> attendus</small>` : manq("—"), ""),
  ].join("");
}

// =====================================================================
// SUIVI — historique
// =====================================================================
const YCOL = y => y === AN ? "var(--series-1)" : (REF.indexOf(y) === REF.length - 1 ? "var(--neutral)" : "var(--neutral-2)");
function drawHist(){
  const PROJ = YTD;                                       // v4.2 : réel seulement, pas de projection
  const hasH = !!AN, hasP = !!MB.pilotes_avion;
  id("sec-hist").hidden = !hasH && !hasP;
  if (!hasH && !hasP) return;
  const c = calc(P.H, P.t);
  const tot = y => somme(HIST[y]);
  const tparY = {}; ANNEES.forEach(y => { const r = RETRO.find(x => x.annee === y); tparY[y] = r ? r.heures_facturees : tot(y); });
  id("hist-h2").innerHTML = hasH ? `Heures facturées (/an)${I(`Heures facturées${SRC ? " (" + SRC + ")" : ""}, vols d'entretien retirés${DATE_AU ? " ; " + AN + " au " + DATE_AU : ""}. Trait : seuil de rentabilité au réglage actuel.`)}` : "Pilotes";
  ["ch-ann","mois-titre","leg-mois","ch-mois"].forEach(k => id(k).hidden = !hasH);
  id("mois-titre").textContent = "Heures par mois";
  // annuel
  if (hasH) { const svg = id("ch-ann"); svg.innerHTML = "";
    const W = width(svg), L = 44, R = W - 70, rowH = 34, T0 = 18;
    const max = Math.max(PROJ, ...ANNEES.map(y => tparY[y]), c.seuil) * 1.02, X = h => L + h / max * (R - L);
    ANNEES.forEach((y, i) => { const yy = T0 + i * rowH, mes = y === AN ? YTD : tparY[y];
      txt(svg, 0, yy + 16, y, {class:"ink"});
      hbar(svg, L, yy + 4, X(mes) - L, 20, css("--series-1"), !(y === AN && PROJ > YTD));
      if (y === AN && PROJ > YTD) hbar(svg, X(mes) + 2, yy + 4, X(PROJ) - X(mes) - 2, 20, "url(#h-1)");
      txt(svg, X(y === AN ? PROJ : mes) + 6, yy + 18, nf0.format(mes) + " h", {class:"ink"});
      hit(svg, {x:0, y:yy, width:W, height:rowH}, () => `<b>${nf1.format(mes)} h</b> facturées en ${y}${y === AN && DATE_AU ? " (au " + DATE_AU + ")" : ""}`, `${y} : ${nf0.format(mes)} heures`);
    });
    const yb = T0 + ANNEES.length * rowH;
    if (isFinite(c.seuil)) { el("line", {x1:X(c.seuil), x2:X(c.seuil), y1:T0 - 4, y2:yb, stroke:css("--ink-ref"), "stroke-width":1.5}, svg);
      txt(svg, X(c.seuil), T0 - 7, `seuil ${nf0.format(c.seuil)} h`, {"text-anchor":"middle", class:"ink halo"}); }
    size(svg, W, yb + 4);
    svg.setAttribute("aria-label", "Heures facturées par année");
  }
  // mensuel
  if (hasH) { const svg = id("ch-mois"); svg.innerHTML = "";
    const W = width(svg), narrow = W < 560, L = 30, R = W - 4, T0 = 30, PH = narrow ? 170 : 210, B = T0 + PH;
    const projDec = Math.max(0, PROJ - YTD);
    const vmax = Math.max(...ANNEES.flatMap(y => HIST[y]), HIST[AN][11] + projDec);
    const hi = Math.ceil(vmax / 20) * 20, Y = y => B - y / hi * PH;
    ticks(0, hi, 4).forEach(y => { el("line",{x1:L,x2:R,y1:Y(y),y2:Y(y),stroke:css(y===0?"--axis":"--grid")},svg); txt(svg, L-5, Y(y)+4, nf0.format(y), {"text-anchor":"end"}); });
    const slot = (R - L) / 12, n = ANNEES.length, bw = Math.min(14, (slot - 6) / n - 2);
    if (ARRET.length) {
      const xa = L + slot * (ARRET[0] - 1), xb = L + slot * ARRET[ARRET.length - 1];
      el("rect", {x:xa, y:T0, width:xb - xa, height:PH, fill:css("--surface-2")}, svg);
      txt(svg, (xa + xb) / 2, T0 + 14, narrow ? "au sol" : "presque au sol", {"text-anchor":"middle", class:"ink"});
    }
    for (let m = 0; m < 12; m++) {
      const gx = L + slot * m + (slot - (n * bw + (n - 1) * 2)) / 2;
      ANNEES.forEach((y, j) => { const val = HIST[y][m], x = gx + j * (bw + 2);
        const isProj = y === AN && m === 11 && projDec > 0;
        vbar(svg, x, Y(val), bw, B - Y(val), YCOL(y), !isProj);
        if (isProj) vbar(svg, x, Y(val + projDec), bw, Y(val) - Y(val + projDec) - 2, "url(#h-1)", true);
      });
      txt(svg, L + slot * (m + .5), B + 15, narrow ? MOIS1[m] : MOIS[m], {"text-anchor":"middle"});
      hit(svg, {x:L + slot * m, y:T0, width:slot, height:PH + 18}, () => `<b>${MOIS[m]}</b><br>` + ANNEES.map(y => `${key(YCOL(y))}${y} : <b>${nf1.format(HIST[y][m])} h</b>${y === AN && m === 11 ? ` au ${DATE_AU || "début du mois"}${projDec ? ` (≈ ${nf1.format(HIST[y][m] + projDec)} h projeté)` : ""}` : ""}`).join("<br>") + (REF.length ? `<br>Moyenne ${REF.join("-")} : ${nf1.format(moyRef(m + 1))} h` : ""), `${MOIS[m]} : ` + ANNEES.map(y => `${y} ${nf0.format(HIST[y][m])} h`).join(", "));
    }
    size(svg, W, B + 22);
    svg.setAttribute("aria-label", "Heures facturées par mois, par année");
    id("leg-mois").innerHTML = ANNEES.map(y => `<span><i style="background:${YCOL(y)}"></i>${y}</span>`).join("");
    id("t-mois").innerHTML = `<thead><tr><th>Mois</th>${ANNEES.map(y => `<th>${y}</th>`).join("")}${REF.length ? `<th>Moyenne ${REF.join("-")}</th>` : ""}</tr></thead><tbody>` +
      MOIS.map((mm, m) => `<tr><td>${mm}</td>${ANNEES.map(y => `<td>${nf1.format(HIST[y][m])}</td>`).join("")}${REF.length ? `<td>${nf1.format(moyRef(m+1))}</td>` : ""}</tr>`).join("") +
      `<tr><td><b>Total</b></td>${ANNEES.map(y => `<td><b>${nf1.format(tot(y))}</b></td>`).join("")}${REF.length ? `<td><b>${nf1.format(somme([...Array(12).keys()].map(i => moyRef(i+1))))}</b></td>` : ""}</tr></tbody>`;
  }
  id("t-mois").closest("details").hidden = !hasH;
  // pilotes
  id("pil-card").hidden = !hasP;
  if (hasP) { const af = MB.ayant_vole_flotte || {}, pc = MB.pilotes_avion || {}, hpp = MB.heures_par_pilote_avion || {};
    const ys = Object.keys(pc).sort();
    id("pil-titre").innerHTML = `Membres actifs (/an)${I(`Ce qui fait varier les heures, c'est le nombre de pilotes. Pilotes actifs sur ${immat} : ${ys.map(y => `${y} : ${pc[y]}`).join(" · ")}. Les heures par pilote restent stables (${ys.map(y => nf1.format(hpp[y]) + " h").join(" · ")}).`)}`;
    const svg = id("ch-pil"); svg.innerHTML = "";
    const W = width(svg), L = 44, R = W - 72, rowH = 34, T0 = 4;
    const max = Math.max(...ys.map(y => af[y] || pc[y]), v(MB.plafond) || 0), X = n => L + n / max * (R - L);
    ys.forEach((y, i) => { const yy = T0 + i * rowH;
      txt(svg, 0, yy + 16, y, {class:"ink"});
      if (af[y]) hbar(svg, L, yy + 4, X(af[y]) - L, 20, css("--neutral-2"));
      hbar(svg, L, yy + 4, X(pc[y]) - L, 20, css("--series-1"));
      txt(svg, X(pc[y]) - 6, yy + 18, pc[y], {"text-anchor":"end", class:"on"});
      if (af[y]) txt(svg, X(Math.max(af[y], v(MB.plafond) || 0)) + 6, yy + 18, `sur ${af[y]}`, {});
      hit(svg, {x:0, y:yy, width:W, height:rowH}, () => `<b>${y}</b><br>${key("var(--series-1)")}<b>${pc[y]}</b> pilotes sur ${esc(immat)}<br>${key("var(--neutral-2)")}<b>${af[y] ?? "?"}</b> membres ont volé la flotte<br>${nf1.format(hpp[y])} h par pilote sur ${esc(immat)}`, `${y} : ${pc[y]} pilotes sur ${af[y]}`);
    });
    if (v(MB.plafond)) { el("line", {x1:X(v(MB.plafond)), x2:X(v(MB.plafond)), y1:T0, y2:T0 + ys.length * rowH, stroke:css("--ink-ref"), "stroke-width":1.5}, svg); }
    size(svg, W, T0 + ys.length * rowH + 4);
    svg.setAttribute("aria-label", "Pilotes actifs par année");
    id("leg-pil").innerHTML = `<span><i class="solid-1"></i>${esc(immat)}</span><span><i style="background:var(--neutral-2)"></i>Membres actifs</span>${v(MB.plafond) ? `<span><i class="line" style="background:var(--ink-ref)"></i>Plafond</span>` : ""}`;
  }
}

// =====================================================================
// ANNEXES — marché, méthode
// =====================================================================
let FILTRE = "180";
const DATE_MAR = (() => { const d = MT.map(m => m.date).filter(Boolean).sort(); if (!d.length) return ""; const x = d[d.length - 1]; const m = x.match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : x; })();
const FILTRES = {tous: m => true, "180": m => m.ch !== "autre"};
document.querySelectorAll("#filtre-ch button").forEach(b => b.onclick = () => { FILTRE = b.dataset.f;
  document.querySelectorAll("#filtre-ch button").forEach(x => x.setAttribute("aria-pressed", x === b)); drawMarche(); });
const mediane = l => { const s = [...l].sort((a,b)=>a-b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m-1] + s[m]) / 2) : NaN; };
function drawMarche(){
  id("sec-marche").hidden = !MT.length;
  const M = MT.filter(FILTRES[FILTRE]);
  const svg = id("ch-mar"); svg.innerHTML = "";
  if (!M.length) { size(svg, 10, 1); return; }
  id("mar-titre").innerHTML = `Marché ($/h)${I(`${MT.length} tarifs d'avions comparables${DATE_MAR ? ` relevés le ${DATE_MAR}` : ""}, ramenés en $ CA hors taxes, sans carburant. Sert à vérifier qu'on reste dans la course, pas à piloter. ${GL.mediane}`)}`;
  const W = width(svg), narrow = W < 560, ZONES = ["Québec","Canada","États-Unis"], L = narrow ? 64 : 86, R = W - 8, rowH = 40, T0 = 46;
  const xs = M.map(m => m.tarif), lo = Math.floor(Math.min(...xs, P.t) / 20) * 20, hi = Math.ceil(Math.max(...xs, P.t) / 20) * 20;
  const X = t => L + (t - lo) / (hi - lo) * (R - L);
  ZONES.forEach((z, i) => { const y = T0 + i * rowH + rowH / 2;
    txt(svg, 0, y + 4, z, {class:"ink"}); el("line", {x1:L, x2:R, y1:y, y2:y, stroke:css("--grid")}, svg); });
  const yb = T0 + ZONES.length * rowH;
  ticks(lo, hi, narrow ? 4 : 8).forEach(t => txt(svg, X(t), yb + 14, t + " $", {"text-anchor":"middle"}));
  const med = mediane(xs);
  el("line", {x1:X(med), x2:X(med), y1:T0, y2:yb, stroke:css("--text-muted"), "stroke-width":1}, svg);
  el("line", {x1:X(P.t), x2:X(P.t), y1:T0 - 6, y2:yb, stroke:css("--ink-ref"), "stroke-width":2}, svg);
  const lb = [{x:X(P.t), y:T0 - 10, dy:-15, node: txt(svg, X(P.t), T0 - 10, `${immat} ${nf0.format(P.t)} $`, {class:"ink"}), anchor:"middle"},
              {x:X(med), y:T0 - 10, dy:-15, node: txt(svg, X(med), T0 - 10, `médiane ${nf0.format(med)} $`, {}), anchor:"middle"}];
  lanes(lb, L, R);
  const seen = {};
  M.forEach(m => { const zi = ZONES.indexOf(m.zone); if (zi < 0) return;
    const k = zi + ":" + Math.round(m.tarif / 3); seen[k] = (seen[k] || 0) + 1;
    const off = ((seen[k] - 1) % 5 - 2) * 5, y = T0 + zi * rowH + rowH / 2 + off, x = X(m.tarif);
    const col = m.type === "club" ? css("--series-3") : css("--neutral");
    const ring = m.type !== "club" && m.type !== "école";
    el("circle", {cx:x, cy:y, r:4.5, fill: ring ? css("--surface-1") : col, stroke: ring ? col : css("--surface-1"), "stroke-width":2}, svg);
    const h = el("circle", {cx:x, cy:y, r:11, class:"hit"}, svg);
    h.addEventListener("pointermove", ev => showTT(ev, `<b>${nf0.format(m.tarif)} $</b> l'heure HT<br>${esc(m.org)} · ${esc(m.ville)}<br>${esc(m.modele)} (${esc(m.ch)}) · ${esc(m.type)}`));
    h.addEventListener("pointerleave", hideTT);
  });
  size(svg, W, yb + 22);
  svg.setAttribute("aria-label", `Tarifs du marché : médiane ${nf0.format(med)} dollars, ${immat} à ${nf0.format(P.t)} dollars`);
  const below = xs.filter(x => x < P.t).length;
  id("leg-mar").innerHTML = `<span><i class="dot" style="background:var(--series-3)"></i>Club</span><span><i class="dot" style="background:var(--neutral)"></i>École</span><span><i class="ring"></i>Location ou partage</span>`;
  id("mar-facts").innerHTML = `${M.length} tarifs · ${esc(immat)} au-dessus de <b>${nf0.format(below / M.length * 100)} %</b>`;
}
function poids(k, c){
  if (k.startsWith("ph.")) return c.L[k.slice(3)];
  if (k.startsWith("fx.")) return P[k] / P.H;
  if (k.startsWith("au.")) return P.autres[+k.slice(3)].val / P.H;
  return {hqt:c.L.huile, moteur:c.L.reserve_moteur, tbo:null, helice:c.L.reserve_helice, i100:c.L.inspections_100h, annuelle:(P.annuelle || 0) / P.H,
    valeur:null, dep:c.base * P.dep / 100 / P.H, opp:c.mise * P.opp / 100 / P.H}[k] ?? null;
}
const kid = k => k.replace(/\W/g, "_");
const getV = k => k.startsWith("au.") ? P.autres[+k.slice(3)].val : P[k];
const setV = (k, x) => { if (k.startsWith("au.")) P.autres[+k.slice(3)].val = x; else P[k] = x; };
const propV = k => k.startsWith("au.") ? P.autres[+k.slice(3)].prop : DEFAUT[k];
const BORNES = {ratio:[0.5, 1], taux:[1, 2], prix:[0, 400000], valeur:[0, 400000]};
const CHEMIN = Object.fromEntries(LIGNES.map(l => [l[0], l[3]]));
function bornes(k){
  if (BORNES[k]) return [Math.min(BORNES[k][0], getV(k)), Math.max(BORNES[k][1], getV(k))];
  const x = CHEMIN[k] && get(CHEMIN[k]);
  if (x && x.fourchette) return [Math.min(x.fourchette[0], getV(k)), Math.max(x.fourchette[1], getV(k))];
  if (k.startsWith("au.")) return [0, Math.max(5000, 2.5 * propV(k), getV(k))];
  return [0, Math.max(2.5 * (propV(k) || 0), getV(k), 1)];
}
function pasDe(min, max){ const d = max - min; return d > 4000 ? 50 : d > 400 ? 10 : d > 40 ? 1 : d > 4 ? 0.1 : 0.01; }
const nf2 = new Intl.NumberFormat("fr-CA",{maximumFractionDigits:2});
const fmtN = x => Math.abs(x) >= 100 ? nf0.format(x) : nf2.format(x);

