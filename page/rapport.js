// page/rapport.js : le rapport imprimé (07/12/2026). Une ou deux pages, à partir des valeurs en cours dans la page ;
// à l'impression il remplace les onglets (voir @media print dans styles.css). Rempli juste avant l'impression.
// =====================================================================
const LIB_R = {inspections_50h: "Inspections des 50 h", inspections_100h: "Inspections des 100 h", huile: "Huile (vidanges et appoints)"};
function rapport(){
  const H = P.H, c = calc(H, P.t), nv = niveaux(c, H).filter(r => r.k !== "plancher"), S = seuilsCap();
  const k$ = (n, d = 0) => `${(d ? nf1 : nf0).format(n)} $`;
  const ligne = (lab, val, cls = "") => `<tr class="${cls}"><td>${lab}</td><td>${val}</td></tr>`;
  const table = (titre, lignes) => `<section class="r-bloc"><h2>${titre}</h2><table>${lignes.join("")}</table></section>`;
  const date = new Date().toLocaleDateString("fr-CA", {day: "numeric", month: "long", year: "numeric"});
  const sug = PSUG ?? Math.ceil((nv.find(r => r.k === "treso") || nv.find(r => r.k === "cap")).p / 5) * 5;
  const carb = carbSaisi();

  // chiffres clés
  const kpi = [["Coût variable", k$(c.varAP, 1) + "/h", "usure seule"],
    ["Coût d'exploitation", k$(c.coutH) + "/h", `à ${nf0.format(H)} h par an`],
    ["Tarif suggéré par le calculateur", k$(sug) + "/h", "couvre la trésorerie, arrondi"],
    ["Tarif retenu", k$(P.t) + "/h", carb > 0 ? `${k$(P.t + carb)} carburant compris` : "à sec"]];

  // achat et financement
  const f = c.fin, achat_ = P.mode === "achat";
  const capL = [ligne(achat_ ? "Coût d'acquisition" : "Valeur de l'avion", k$(c.base)),
    f.emprunt ? ligne("Emprunt", k$(f.emprunt)) : "", ligne("Apport", k$(c.mise)),
    f.emprunt ? ligne("Paiement du prêt (par an)", k$(f.paiement_annuel)) : "",
    ligne(`Coût de l'investissement (par an)`, k$(c.capital), "tot"),
    `<tr class="sub"><td colspan="2">dépréciation ${nfp.format(P.dep)} % + rendement perdu sur l'apport ${nfp.format(P.opp)} %${f.emprunt ? " + intérêts" : ""}</td></tr>`];

  // coûts fixes et variables
  const libF = k => k.startsWith("autre:") ? (P.autres[+k.slice(6)].lib || "Autre") : lib(k);
  const fixL = Object.entries(c.LF).filter(([, x]) => x).map(([k, x]) => ligne(esc(libF(k)), k$(x)));
  fixL.push(ligne("Total par an", k$(c.fixes), "tot"));
  const varL = Object.entries(c.L).filter(([, x]) => x > 0.005).map(([k, x]) => ligne(esc(LIB_R[k] || lib(k)), k$(x, 1)));
  varL.push(ligne("Total par heure", k$(c.varAP, 1), "tot"));

  // heures et capacité
  const hL = [ligne("Heures demandées", `${nf0.format(P.mb)} membres × ${nfp.format(P.hp)} h = ${nf0.format(P.Hd)} h`),
    P.HP.p >= 0.5 ? ligne("Heures perdues (avion déjà réservé)", `−${nf0.format(P.HP.p)} h`) : "",
    ligne("Heures facturées", `${nf0.format(H)} h par an`, "tot")];
  if (S) { const e = etatCap(P.Hd, S);
    hL.push(ligne("Capacité maximum", `${nf0.format(S.cap)} h par an`));
    if (AVEC_PT) hL.push(ligne("Fins de semaine pleines dès", `≈ ${nf0.format(S.we)} h`));
    hL.push(ligne("État aux heures prévues", `<i class="sw cap-${e}"></i>${ETAT_CAP[e][0]}`));
    if (CAPA) hL.push(`<tr class="sub"><td colspan="2">${nfp.format(P.cm)} % de mauvaise météo · ${nfp.format(P.cx)} j au sol · ${nfp.format(P.cj)} h par jour${AVEC_PT ? ` · ${nfp.format(P.bl)} h réservées par heure facturée` : ""}</td></tr>`); }

  // coût d'exploitation selon les heures facturées
  const hs = Array.from({length: 20}, (_, i) => (i + 1) * 50), hPrev = Math.min(1000, Math.max(50, Math.round(H / 50) * 50));
  const cel = h => { const e = etatCap(h, S); return `<td class="${e ? "cap-" + e : ""}${h === hPrev ? " pv" : ""}"><span>${h} h</span><b>${nf0.format(calc(h, P.t).coutH)}</b></td>`; };
  const bande = `<table class="r-bande"><tr>${hs.slice(0, 10).map(cel).join("")}</tr><tr>${hs.slice(10).map(cel).join("")}</tr></table>` +
    (S ? `<div class="r-leg">${Object.entries(ETAT_CAP).map(([k, [l]]) => `<span><i class="sw cap-${k}"></i>${l}</span>`).join("")}<span>● heures prévues · en $ par heure</span></div>` : "");

  // tarifs
  const tarifs = `<table class="r-tarifs"><thead><tr><th></th><th>Tarif minimum</th><th>Au tarif retenu (${k$(P.t)})</th></tr></thead><tbody>` +
    nv.map(r => `<tr><td><i class="sw" style="background:var(${r.col})"></i>${r.lab}</td><td>${k$(r.p)}/h</td><td class="${r.res.v >= 0 ? "pos" : "neg"}">${r.res.lab} ${sg(r100(r.res.v))} par an</td></tr>`).join("") + "</tbody></table>";

  const html = `
    <header class="r-hd"><h1>Coût de l'heure de vol et tarif horaire <small>à titre indicatif</small></h1><p>${(() => { const x = id("soustitre").cloneNode(true); x.querySelectorAll(".i,.indic").forEach(e => e.remove()); return esc(x.textContent.trim()); })()} · ${date}</p></header>
    <div class="r-kpi">${kpi.map(([l, x, s]) => `<div><span>${l}</span><b>${x}</b><small>${s}</small></div>`).join("")}</div>
    <div class="r-cols">
      ${table("Avion et financement", capL)}
      ${table("Heures et capacité", hL)}
      ${table("Coûts fixes", fixL)}
      ${table("Coûts variables", varL)}
    </div>
    <section class="r-bloc r-p2"><h2>Coût d'exploitation selon les heures facturées</h2>${bande}</section>
    <section class="r-bloc"><h2>Tarifs à ${nf0.format(H)} h par an</h2>${tarifs}</section>
    <section class="r-bloc"><h2>Résultat après investissement autour du tarif retenu (par an)</h2>
      <table class="grid r-grid">${id("t-grid").innerHTML}</table>
      <p class="r-note">Lignes : tarif de l'heure modifié de −10 % à +10 %. Colonnes : membres en moins ou en plus (±5 %, ±10 %), convertis en heures facturées. Bleu : gain ; rouge : perte ; case encadrée : situation actuelle.</p></section>
    <p class="r-foot">Montants en dollars canadiens hors taxes, à sec (carburant payé par le membre). Coût d'exploitation : coûts fixes ÷ heures facturées + coût variable.
      Couvrir l'investissement : + dépréciation et rendement perdu sur l'apport. Assurer la trésorerie : + paiement du prêt. ${esc((() => { const x = id("foot").cloneNode(true);       // sur papier : adresses en clair
        x.querySelectorAll("a[data-tab]").forEach(a => { const n = a.nextSibling; a.remove(); if (n && n.nodeType === 3) n.textContent = n.textContent.replace(/^ · /, ""); });   // lien interne : rien sur papier
        x.querySelectorAll("br").forEach(b => b.replaceWith(" · ")); x.querySelectorAll("a").forEach(a => a.replaceWith(`${a.textContent} (${a.href.replace(/^https:\/\/|\/$/g, "")})`));
        return x.textContent; })())}.</p>
    <p class="r-avert"><b>Avertissement.</b> ${esc(AVERT)}</p>`;
  id("rapport").innerHTML = html; return html;
}

// ---------- export pour Excel (08/12/2026) ----------
// Le contenu du rapport imprimé, en lignes de tableur (page/fichier.js, versCsv) : mêmes calculs, mêmes libellés,
// plus le coût selon les heures pour chaque minimum. Montants bruts, sans arrondi d'affichage. Pas les hypothèses : sorties de
// leur onglet, plusieurs libellés deviennent ambigus (« Taux de l'atelier » ×4) ; elles sont dans le fichier .calcul.json.
function lignesExcel(){
  const H = P.H, c = calc(H, P.t), nv = niveaux(c, H).filter(r => r.k !== "plancher");
  const sug = PSUG ?? Math.ceil((nv.find(r => r.k === "treso") || nv.find(r => r.k === "cap")).p / 5) * 5;
  const f = c.fin, achat_ = P.mode === "achat", vide = [];
  const libF = k => k.startsWith("autre:") ? (P.autres[+k.slice(6)].lib || "Autre") : lib(k);
  const sous = (() => { const x = id("soustitre").cloneNode(true); x.querySelectorAll(".i,.indic").forEach(e => e.remove()); return x.textContent.trim(); })();
  const hs = Array.from({length: 20}, (_, i) => (i + 1) * 50);
  return [
    ["Coût de l'heure de vol et tarif horaire (à titre indicatif)"], [sous, new Date().toLocaleDateString("fr-CA")],
    ["Montants en dollars canadiens hors taxes, à sec (carburant payé par le membre). calculateur-club-avion v" + VERSION], vide,
    ["Chiffres clés", "Valeur", "Unité"],
    ["Coût variable", c.varAP, "$/h"], ["Coût d'exploitation", c.coutH, "$/h"],
    ["Tarif suggéré par le calculateur", sug, "$/h"], ["Tarif retenu", P.t, "$/h"], ["Heures facturées", H, "h par an"], vide,
    ["Avion et financement", "Montant ($)"],
    [achat_ ? "Coût d'acquisition" : "Valeur de l'avion", c.base], ...(f.emprunt ? [["Emprunt", f.emprunt]] : []), ["Apport", c.mise],
    ...(f.emprunt ? [["Paiement du prêt (par an)", f.paiement_annuel]] : []), ["Coût de l'investissement (par an)", c.capital], vide,
    ["Coûts fixes", "Par an ($)"], ...Object.entries(c.LF).filter(([, x]) => x).map(([k, x]) => [libF(k), x]), ["Total par an", c.fixes], vide,
    ["Coûts variables", "Par heure ($)"], ...Object.entries(c.L).filter(([, x]) => x > 0.005).map(([k, x]) => [LIB_R[k] || lib(k), x]),
    ["Total par heure", c.varAP], vide,
    [`Tarifs à ${nf0.format(H)} h par an`, "Tarif minimum ($/h)", "Au tarif retenu", "Montant ($ par an)"],
    ...nv.map(r => [r.lab, r.p, r.res.lab, r.res.v]), vide,
    ["Heures facturées par an", ...nv.map(r => r.lab + " ($/h)")],
    ...hs.map(h => { const ch = calc(h, P.t); return [h, ...niveaux(ch, h).filter(r => r.k !== "plancher").map(r => r.p)]; })];
}
// onglet 5 « Récap » (07/12/2026) : le même rapport, à l'écran, redessiné quand l'onglet est ouvert
function drawRecap(){ const p = id("p-recap"); if (!p || p.hidden) return; id("recap-body").innerHTML = rapport(); }

// ---------- téléphone : écran « Résultat » (07/12/2026) ----------
// Le téléphone sert à vérifier ou montrer un chiffre : à l'ouverture, le tarif, son statut, les minimums et le coût de l'heure.
// Les chiffres viennent des mêmes fonctions que l'onglet 4 (calc, niveaux).
function drawMobile(){
  const m = id("mres"); if (!m || getComputedStyle(m).display === "none") return;
  const H = P.H, c = calc(H, P.t), nv = niveaux(c, H), ref = nv.find(r => r.k === "treso") || nv.find(r => r.k === "cap");
  const sug = Math.ceil(ref.p / 5) * 5, ok = Math.round(P.t - ref.p) >= 0, tr = ref.k === "treso";
  const st = ok ? status("ok", tr ? "Trésorerie couverte" : "Investissement couvert") : status("bad", `Manque ${nf0.format(Math.round(ref.p) - Math.round(P.t))} $ pour ${tr ? "la trésorerie" : "l'investissement"}`);
  // 07/12 : un seul bloc en escalier, chaque minimum dit de quoi il est fait (un chiffre n'apparaît qu'une fois).
  // Fixes + variables arrondis au dollar de façon que leur somme tombe sur le minimum d'exploitation affiché (plus grands restes).
  const ex = Math.round(c.coutH), parts = [c.fixes / H, c.varAP], bas = parts.map(Math.floor);
  parts.map((x, i) => [x - bas[i], i]).sort((a, b) => b[0] - a[0]).slice(0, Math.max(0, ex - bas[0] - bas[1])).forEach(([, i]) => bas[i]++);
  const DE = {expl: `fixes ${nf0.format(bas[0])} $ + variables ${nf0.format(bas[1])} $`,
    cap: `exploitation + investissement ${nf0.format(Math.round(c.coutHcap) - ex)} $`,
    treso: `exploitation + prêt ${nf0.format(Math.round(c.prixTreso) - ex)} $`};
  const ligne = (lab, v, extra = "", de = "") => `<div class="mres-row${de ? " de" : ""}"><span>${de ? lab.replace(/(<\/i>)(.*)$/, `$1<span class="mres-lb">$2<small class="mres-de">${de}</small></span>`) : lab}</span><span><b>${v}</b>${extra}</span></div>`;
  id("mres-body").innerHTML = `
    <div class="mres-l">Tarif retenu, à ${nf0.format(H)} h par an${DEFAUT.immat ? "" : `<span class="mres-ex"> · fiche d'exemple</span>`}</div>
    <div class="mres-t"><button type="button" class="mres-pm" data-dt="-5" aria-label="Baisser le tarif de 5 $">−</button><div class="mres-v" aria-live="polite">${nf0.format(P.t)} $<small>/h</small></div><button type="button" class="mres-pm" data-dt="5" aria-label="Monter le tarif de 5 $">+</button></div>
    <div class="mres-st">${st}${Math.round(P.t) === sug ? "" : `<button type="button" class="lk mres-sug" data-sug="${sug}">tarif suggéré : <b>${nf0.format(sug)} $</b></button>`}</div>
    <h2 class="mres-h">Tarif minimum</h2>
    ${nv.filter(r => r.k !== "plancher").map(r => { const k = Math.round(P.t - r.p) >= 0;
      return ligne(`<i class="sw" style="background:var(${r.col})"></i>${r.lab}`, `${nf0.format(r.p)} $`, `<span class="tsc-st ${k ? "ok" : "ko"}">${k ? "✓" : "✕"}<span class="sr"> ${k ? "couvert" : "non couvert"}</span></span>`, DE[r.k]); }).join("")}
    <h2 class="mres-h">Par an, au tarif retenu</h2>
    ${nv.filter(r => r.res).map(r => ligne(`<i class="sw" style="background:var(${r.col})"></i>${r.res.lab[0].toUpperCase() + r.res.lab.slice(1)}`, `<span class="${r.res.v >= 0 ? "pos" : "neg"}">${sg(r100(r.res.v))}</span>`)).join("")}`;
}
{ const edit = on => { document.body.classList.toggle("m-edit", on); window.scrollTo(0, 0);
    if (!on) { history.replaceState(null, "", location.pathname + location.search); id("avert").hidden = false; drawMobile(); } };   // le Récap masque l'avertissement : il revient ici
  id("mres-mod").addEventListener("click", () => { edit(true); selectTab(tabSlug("heures-prix"), false); });
  // tarif réglable ici par pas de 5 $ (07/12) : même effet qu'à l'étape ④
  id("mres-body").addEventListener("click", e => { const b = e.target.closest("[data-dt],[data-sug]"); if (!b) return;
    const d = +b.dataset.dt || 0, t = b.dataset.sug ? +b.dataset.sug : Math.max(0, d > 0 ? Math.floor(P.t / 5 + 1e-9) * 5 + 5 : Math.ceil(P.t / 5 - 1e-9) * 5 - 5);
    P.t = t; id("t-n").value = t; borne(rt, t); rt.value = t; marque(id("t-n"), false); draw();
    (id("mres-body").querySelector(`[data-dt="${d || 5}"]`))?.focus(); });
  id("m-retour").addEventListener("click", () => edit(false));
  if (location.hash.length > 1) document.body.classList.add("m-edit"); }   // un lien vers une étape ouvre l'étape
