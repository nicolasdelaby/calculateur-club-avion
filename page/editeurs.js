// page/editeurs.js : saisie des valeurs (coûts fixes et variables, listes de l'achat, onglet Capital).
// ---------- éditeurs : libellé ⓘ · champ · curseur · $/h · ↺ (seulement si modifié) ----------
const DEF = {tbo: GL.TBO, i100: GL.i100, annuelle: GL.annuelle, "fx.inspection_annuelle": GL.annuelle, ratio: GL.tach,
  hmaint: GL.sansrevenu, opp: GL.opportunite, dep: GL.amortEco, valeur: GL.valeurMarchande, emprunt: GL.interets, "ph.reserve_composants": GL.reserve + " Pièces majeures : magnétos, démarreur, alternateur…",
  horizon: GL.residuelle, prix: "Prix de l'avion, hors taxes."};
const TIP_EMP = () => achat() ? "Montant emprunté pour l'achat. Les améliorations cochées « dans l'emprunt » s'y ajoutent. Il peut dépasser le coût d'acquisition, par exemple pour couvrir les taxes à avancer.\n" + GL.interets
  : "Ce qui reste à rembourser aujourd'hui, amorti sur la durée restante.\n" + GL.interets;
// ---------- v5 : listes de l'achat (améliorations, frais liés à l'achat, taxes) ----------
const DEL = (l, i, lab) => `<button type="button" class="ic del" data-l="${l}" data-i="${i}" aria-label="Supprimer : ${esc(lab)}" title="Supprimer">×</button>`;
const BACK = (l, i, mod) => `<button type="button" class="ic back" data-l="${l}" data-i="${i}" ${mod ? "" : "hidden"} aria-label="Revenir à la valeur de la fiche" title="Revenir à la valeur de la fiche">↺</button>`;
const modTx = x => x.tps !== x.tps0 || x.tvq !== x.tvq0;
const modL = (l, x) => l === "taxes" ? x.taux !== x.taux0 : l === "amel" ? (x.val !== x.prop || x.annee !== x.ann0 || x.emp !== x.emp0 || modTx(x)) : (x.val !== x.prop || modTx(x));
const TXCB = (l, i, x) => TXK.map(c => `<label class="cb tx"><input type="checkbox" data-l="${l}" data-i="${i}" data-f="${c}" ${x[c] ? "checked" : ""} aria-label="${esc(x.lib)} : ${c.toUpperCase()}"><span class="mlab">${c.toUpperCase()}</span></label>`).join("");
const numIn = (l, i, f, val, lab, extra = "") => `<input type="number" data-l="${l}" data-i="${i}" data-f="${f}" value="${val}" step="any" min="0" inputmode="decimal" aria-label="${esc(lab)}" ${extra}>`;
const libIn = (l, i, x, lab) => x.ajout ? `<input type="text" data-l="${l}" data-i="${i}" data-f="lib" value="${esc(x.lib)}" maxlength="80" aria-label="${lab}">` : `<span class="elab">${esc(x.lib)}</span>${I([x.note, x.q === "manquant" ? "À obtenir." : ""].filter(Boolean).join("\n"), x.lib)}`;
function buildAcq(){
  if (!ACHAT_OK) return;
  id("amel-list").innerHTML = P.amel.map((x, i) => `<div class="lrow${modL("amel", x) ? " mod" : ""}" data-row="amel-${i}">
    <div class="el">${libIn("amel", i, x, "Travaux")}</div>
    <div class="ev">${numIn("amel", i, "val", x.val, x.lib + ", montant")}<span class="u">$</span></div>
    <div>${numIn("amel", i, "annee", x.annee, x.lib + ", année", 'min="1950" max="2100" step="1" placeholder="—"')}</div>
    <div class="mt" id="amel-mt-${i}"></div>
    ${TXCB("amel", i, x)}
    <div class="eb">${x.ajout ? DEL("amel", i, x.lib) : BACK("amel", i, modL("amel", x))}</div></div>`).join("");
  id("frais-list").innerHTML = P.frais.map((x, i) => `<div class="lrow${modL("frais", x) ? " mod" : ""}" data-row="frais-${i}">
    <div class="el">${libIn("frais", i, x, "Frais")}</div>
    <div class="ev">${numIn("frais", i, "val", x.val, x.lib + ", montant")}<span class="u">$</span></div><div></div><div></div>
    ${TXCB("frais", i, x)}
    <div class="eb">${x.ajout ? DEL("frais", i, x.lib) : BACK("frais", i, modL("frais", x))}</div></div>`).join("");
  id("tax-list").innerHTML = P.taxes.map((x, i) => `<div class="lrow${modL("taxes", x) ? " mod" : ""}" data-row="taxes-${i}">
    <div class="el"><span class="elab">${esc(x.lib)}</span>${I([x.note, GL.taxesAchat].filter(Boolean).join("\n"), x.lib)}</div>
    <div class="ev">${numIn("taxes", i, "taux", x.taux, x.lib + ", taux")}<span class="u">%</span></div>
    <div class="mt sur" id="txb-${i}"></div>
    <div class="mt" id="txm-${i}"></div><div></div><div></div>
    <div class="eb">${BACK("taxes", i, modL("taxes", x))}</div></div>`).join("");
}
id("acq-bloc").addEventListener("input", e => { const t = e.target, l = t.dataset.l; if (!l) return;
  const x = P[l][+t.dataset.i], f = t.dataset.f;
  if (f === "lib") x.lib = t.value;
  else if (t.type === "checkbox") x[f] = t.checked;
  else if (f === "annee") x.annee = t.value === "" ? "" : +t.value;
  else { const n = lire(t, f === "taux" ? {max: 100} : {}); if (n == null) return; x[f] = n; }
  const row = t.closest(".lrow"), b = row.querySelector(".back"); row.classList.toggle("mod", modL(l, x)); if (b) b.hidden = !modL(l, x);
  draw(); });
id("acq-bloc").addEventListener("click", e => { const b = e.target.closest("button[data-l]"); if (!b) return;
  const l = b.dataset.l, i = +b.dataset.i, x = P[l][i];
  if (b.classList.contains("del")) P[l].splice(i, 1);
  else if (l === "taxes") { x.taux = x.taux0; }
  else { x.val = x.prop; x.tps = x.tps0; x.tvq = x.tvq0; if (l === "amel") { x.annee = x.ann0; x.emp = x.emp0; } }
  buildAcq(); draw(); });
// ajout de lignes (les boutons n'étaient pas branchés avant le 06/12/2026)
const nouvL = (l, lib) => { P[l].push({lib, val: 0, prop: 0, q: "estime", note: "", ajout: true, tps: true, tvq: true, tps0: true, tvq0: true,
    ...(l === "amel" ? {annee: "", ann0: "", emp: false, emp0: false} : {})});
  buildAcq(); draw(); const ls = id(l + "-list").querySelectorAll("input[type=text]"); const last = ls[ls.length - 1]; if (last) { last.focus(); last.select(); } };
id("amel-add").onclick = () => nouvL("amel", "Nouveaux travaux");
id("frais-add").onclick = () => nouvL("frais", "Nouveaux frais");
// provenance (liste) et taxes sur le prix ; acheteur inscrit (bascule)
id("prov-sel").innerHTML = Object.entries(PROV).map(([k, o]) => `<option value="${k}">${esc(o.lib)}</option>`).join("");
id("prov-sel").onchange = e => { P.prov = e.target.value; P.ptx = {tps: PROV[P.prov].tps, tvq: PROV[P.prov].tvq}; draw(); };
TXK.forEach(c => id("ptx-" + c).onchange = e => { P.ptx[c] = e.target.checked; draw(); });
id("prov-back").onclick = () => { P.prix = DEFAUT.prix; P.prov = DEFAUT.prov; P.ptx = {...DEFAUT.ptx}; id("prix-n").value = P.prix; draw(); };
id("prix-n").addEventListener("input", e => { const x = lire(e.target); if (x == null) return; P.prix = x; draw(); });
id("prix-n").addEventListener("change", e => { if (!e.target.classList.contains("bad")) return; marque(e.target, false); e.target.value = P.prix; });
document.querySelectorAll("#insc-btn button").forEach(b => b.onclick = () => { P.inscrit = b.dataset.v === "1"; draw(); });
// H24 (06/12/2026) : blocs repliables ; repliés au départ : frais et taxes ; un bloc replié montre son résultat
const FERME = {avion: DEFAUT.smoh != null && DEFAUT.hsoh != null,   // H40 : tout replié au départ ; H52 : l'avion ouvert tant que les heures sont à saisir
  frais: true, taxes: true, fin: true, pret: true, rev: DEFAUT.smoh != null && DEFAUT.hsoh != null, hyp: true};   // déjà acheté (07/12) : prêt et hypothèses repliés
// H52 (06/12/2026) : révisions du moteur et de l'hélice en tête des travaux prévus : coût de la révision et heures depuis la révision ;
// champ d'heures vide = pas encore saisi. Le coût est le même que dans l'onglet Coûts variables.
const champ = (n, get, set) => { n.addEventListener("input", () => { if (n.value === "" && get() !== undefined && n.placeholder) { marque(n, false); set(null); draw(); return; }
    const x = lire(n); if (x == null) return; set(x); draw(); });
  n.addEventListener("change", () => { if (!n.classList.contains("bad")) return; marque(n, false); n.value = get() ?? ""; }); };
["smoh","hsoh","fonds"].forEach(k => champ(id(k + "-n") || id(k + "-c"), () => P[k], x => P[k] = x));
[["mot","moteur"],["hel","helice"]].forEach(([c, k]) => champ(id(c + "-c"), () => P[k], x => { P[k] = x || 0; syncRow(k); }));
[["smoh","tbo"],["hsoh","helh"]].forEach(([c, k]) => { const n = id(c + "-t");        // TBO : même valeur que dans l'onglet Coûts variables
  n.addEventListener("input", () => { const x = lire(n, {strict: true}); if (x == null) return; P[k] = x; syncRow(k); draw(); });
  n.addEventListener("change", () => { if (!n.classList.contains("bad")) return; marque(n, false); n.value = P[k] ?? HEL_H; }); });
[["smoh","moteur","tbo","mot"],["hsoh","helice","helh","hel"],["fonds",null,null,null]].forEach(([k, c, t, u]) => id(k + "-back").onclick = () => { P[k] = DEFAUT[k];
  if (c) { P[c] = DEFAUT[c]; syncRow(c); P[t] = DEFAUT[t]; syncRow(t); P.ustx[u] = {...DEFAUT.ustx[u]}; } draw(); });
document.querySelectorAll("#usure-rows input[data-u]").forEach(b => b.onchange = () => { P.ustx[b.dataset.u][b.dataset.f] = b.checked; draw(); });   // TPS / TVQ sur la part usée
document.querySelectorAll("#p-capital .bt").forEach(b => b.onclick = () => { FERME[b.dataset.b] = !FERME[b.dataset.b]; draw(); });
id("apport-n").addEventListener("input", e => { const x = lire(e.target); if (x == null) return; P.apport = x; draw(); });
id("apport-n").addEventListener("change", e => { if (!e.target.classList.contains("bad")) return; marque(e.target, false); e.target.value = Math.round(P.apport); });
id("apport-r").addEventListener("input", e => { P.apport = +e.target.value; id("apport-n").value = P.apport; draw(); });
id("apport-back").onclick = () => { P.apport = DEFAUT.apport; id("apport-n").value = Math.round(P.apport); draw(); };
const propTxt = k => { const p = propV(k); return k === "annee" ? String(p || "inconnue") : fmtN(p || 0); };
function erow(o){
  const [min, max] = bornes(o.k), step = ["duree","horizon"].includes(o.k) ? 1 : pasDe(min, max), i = kid(o.k);
  const tipT = [o.k === "emprunt" ? TIP_EMP() : DEF[o.k] || "", o.note || "", o.noRange ? "" : `Curseur : de ${fmtN(min)} à ${fmtN(max)}.`].filter(Boolean).join("\n");
  const lab = o.autre != null ? `<input type="text" class="lab" data-k="${o.k}" value="${esc(o.label)}" aria-label="Nom du poste ajouté" maxlength="80">` : `<span class="elab">${esc(o.label)}</span>`;
  const r = getR(o.k);
  return `<div class="erow" id="row-${i}">
    <div class="el">${lab}${I(tipT, o.label)}${o.k.startsWith("fx.") && HORS_ACHAT(o.k.slice(3)) ? `<small class="why">compté dans les travaux prévus</small>` : ["tauxp","duree"].includes(o.k) ? `<small class="why">sans prêt</small>` : ""}</div>
    <div class="ev"><input type="number" class="nin" data-k="${o.k}" id="n-${i}" value="${getV(o.k)}" step="any" min="0" inputmode="decimal" aria-label="${esc(o.label)}${o.reel ? ", budget" : ""}${o.unit && o.unit !== "—" ? ", en " + esc(o.unit) : ""}"><span class="u">${esc(o.unit === "—" ? "" : o.unit)}</span></div>
    <div class="er">${o.noRange ? "" : `<input type="range" class="rin" data-k="${o.k}" id="r-${i}" min="${min}" max="${max}" step="${step}" value="${getV(o.k)}" aria-label="${esc(o.label)} (curseur)">`}</div>
    <div class="re">${o.reel ? `<input type="number" class="rr" data-k="${o.k}" id="rr-${i}" value="${r ?? ""}" placeholder="—" step="any" min="0" inputmode="decimal" aria-label="${esc(o.label)}, réel"><span class="ec" id="ec-${i}"></span>` : ""}</div>
    <div class="eb">${o.ajout ? `<button type="button" class="ic del" data-k="${o.k}" aria-label="Supprimer ce poste" title="Supprimer ce poste">×</button>` : `<button type="button" class="ic back" data-k="${o.k}" id="b-${i}" hidden aria-label="Revenir à la valeur de la fiche : ${esc(propTxt(o.k))}" title="Revenir à ${esc(propTxt(o.k))} (fiche)">↺</button>`}</div></div>`;
}
const ROWS = {};          // k -> {q} pour les pastilles
function buildEditors(){
  const fx = FXK.map(k => ({k:"fx." + k, reel: false, label: lib(k), labelHtml: k === "inspection_annuelle" ? T("annuelle", esc(lib(k))) : null, unit:"$/an", q: q(F.fixes[k]), note: F.fixes[k].note}));
  if (ANN_ANCIENNE) fx.push({k:"annuelle", reel: false, label:"Inspection annuelle", unit:"$/an", q: q(F.inspections.annuelle), note: F.inspections.annuelle.note});
  P.autres.forEach((a, i) => fx.push({k:"au." + i, reel: false, label: a.lib, unit:"$/an", q: a.q, note: a.note, autre: i, ajout: a.ajout}));
  const ligne = l => ({k: l[0], label: l[1], unit: l[2] || "—", q: q(get(l[3])), note: (get(l[3]) || {}).note,
    labelHtml: l[0] === "i100" ? T("i100", esc(l[1])) : l[0] === "tbo" ? `${T("TBO")} du moteur` : null});
  // H41 : coûts variables, un seul montant (plus de colonne Réel)
  const vr = LIGNES.filter(l => l[4] === "var").map(ligne).map(o => ({...o, reel: false})), cp = LIGNES.filter(l => l[4] === "tech" && (l[0] !== "taux" || !MOT_CAD || !HEL_CAD) && !(l[0] === "hmaint" && HM_INSP)).map(ligne);   // H48 : taux de change seulement si une révision est en $ US
  // v5 : capital — lignes selon le mode (déjà acheté / projet d'achat) ; année d'achat et durée de détention : fiche seulement (v5.13)
  const ca = LIGNES.filter(l => ["fin","cap","amo"].includes(l[4])).map(ligne).map(o => ({...o, label: capLib(o.k), ...(o.k === "annee" ? {noRange: true} : {})}));
  const byK = k => ca.find(o => o.k === k);
  [...fx, ...vr, ...cp, ...ca].forEach(o => ROWS[o.k] = o);
  id("acq-rows").innerHTML = "";        // H21 : le prix est sur la ligne « L'avion » (prix-row), sans curseur
  { const fm = id("fin-mise"); if (fm) id("capi-rows").after(fm); }          // H02 : la ligne déplacée sort avant la reconstruction
  const rws = ks => ks.map(byK).filter(Boolean).map(erow).join("");      // déjà acheté (07/12/2026) : valeur, puis blocs prêt / révisions / hypothèses
  id("capi-rows").innerHTML = rws(achat() ? ["tauxp","duree","dep","opp"] : ["valeur"]);
  id("capi-pret").innerHTML = achat() ? "" : rws(["emprunt","tauxp","duree"]);
  id("capi-hyp").innerHTML = achat() ? "" : rws(["dep","opp"]);
  buildAcq();
  id("fx-rows").innerHTML = fx.map(o => o.k.startsWith("fx.") && (P.hor[o.k.slice(3)] || P.post[o.k.slice(3)]) ? grpRows(o) : erow(o)).join("");
  id("var-rows").innerHTML = varRows(vr);
  const cpS = cp.filter(o => o.k === "hsup"), cpR = cp.filter(o => o.k !== "hsup");
  id("cap-rows").innerHTML = cpS.map(erow).join("") + (HM_INSP ? `<div class="erow tothm"><div class="el"><span class="elab"><b>Total des heures non facturées</b></span><span id="hm-i"></span></div>
    <div class="ev"><b id="eq-hm"></b><span class="u">h/an</span></div></div>` : "") + cpR.map(erow).join("");
}
// H31-H32 : un coût fixe calculé (gestion) ou fait de sous-postes (licences) : total en tête, saisies en dessous
const majFixe = k => { const h = P.hor[k], s = P.post[k];
  P["fx." + k] = h ? h.taux * h.hm * 12 : s.reduce((a, p) => a + (p.val || 0), 0);
  const e = id("tv-" + k); if (e) e.textContent = nf0.format(P["fx." + k]);
  const d = id("det-fx-" + k); if (d) d.textContent = detFx(k); };
const sNum = (k, f, i, val, lab, unit) => `<div class="ev"><input type="number" class="nin" data-s="${k}" data-f="${f}"${i != null ? ` data-i="${i}"` : ""} value="${val}" step="any" min="0" inputmode="decimal" aria-label="${esc(lab)}"><span class="u">${unit}</span></div>`;
const FERME_FX = {};                    // H35 : blocs Gestion / Licences repliés au départ
const detFx = k => { const h = P.hor[k], s = P.post[k];
  return h ? ` (${nf2.format(h.taux)} $/h × ${nf2.format(h.hm)} h/mois)` : ` (${s.length} poste${s.length > 1 ? "s" : ""})`; };
function grpRows(o){
  const k = o.k.slice(3), h = P.hor[k], s = P.post[k], ferme = FERME_FX[k] !== false;
  const corps = h ? `<div class="erow sous"><div class="el"><span class="elab">Taux horaire</span>${I("Ce que coûterait ce travail payé au prix du marché, même s'il est fait bénévolement.", "Taux horaire")}</div>${sNum(k, "taux", null, h.taux, "Gestion, taux horaire", "$/h")}<div class="er"></div><div class="re"></div><div class="eb"></div></div>
    <div class="erow sous"><div class="el"><span class="elab">Heures par mois</span>${I("Total = taux horaire × heures par mois × 12 mois.", "Heures par mois")}</div>${sNum(k, "hm", null, h.hm, "Gestion, heures par mois", "h/mois")}<div class="er"></div><div class="re"></div><div class="eb"></div></div>`
    : s.map((p, i) => `<div class="erow sous"><div class="el">${p.ajout ? `<input type="text" class="slab" data-s="${k}" data-f="lib" data-i="${i}" value="${esc(p.lib)}" maxlength="80" aria-label="Nom du sous-poste">` : `<span class="elab">${esc(p.lib)}</span>${I(p.note, p.lib)}`}</div>
    ${sNum(k, "val", i, p.val, p.lib, "$/an")}<div class="er"></div><div class="re"></div><div class="eb">${p.ajout ? `<button type="button" class="ic del" data-sdel="${k}" data-i="${i}" aria-label="Supprimer : ${esc(p.lib)}" title="Supprimer">×</button>` : ""}</div></div>`).join("");
  return `<div class="acqb fxg${ferme ? " ferme" : ""}" data-g="${k}" id="row-${kid(o.k)}">
    <div class="bhd"><button type="button" class="bt" data-g="${k}" aria-expanded="${!ferme}">${esc(o.label)}<span class="bdet" id="det-fx-${k}">${detFx(k)}</span></button>${I(o.note || "", o.label)}
      <span class="bsum"><b id="tv-${k}">${nf0.format(P[o.k])}</b> $/an</span>${s ? `<button type="button" class="badd" data-sadd="${k}">+ Ajouter</button>` : ""}</div>
    <div class="bbody">${corps}</div></div>`;
}
id("fx-rows").addEventListener("input", e => { const t = e.target, k = t.dataset.s; if (!k) return;
  if (t.dataset.f === "lib") { P.post[k][+t.dataset.i].lib = t.value; return; }
  const x = lire(t); if (x == null) return;
  if (P.hor[k]) P.hor[k][t.dataset.f] = x; else P.post[k][+t.dataset.i].val = x;
  majFixe(k); draw(); });
id("fx-rows").addEventListener("click", e => {
  const g = e.target.closest("button.bt[data-g]");
  if (g) { const k = g.dataset.g, bloc = g.closest(".fxg"), ferme = !bloc.classList.contains("ferme");
    FERME_FX[k] = ferme; bloc.classList.toggle("ferme", ferme); g.setAttribute("aria-expanded", String(!ferme)); return; }
  const b = e.target.closest("button[data-sadd],button[data-sdel]"); if (!b) return;
  if (b.dataset.sadd) { const k = b.dataset.sadd; FERME_FX[k] = false; P.post[k].push({lib: "Nouvel abonnement", val: 0, note: "", ajout: true}); majFixe(k); buildEditors(); draw();
    const l = id("fx-rows").querySelectorAll(`input.slab[data-s="${k}"]`); const last = l[l.length - 1]; if (last) { last.focus(); last.select(); } }
  else { const k = b.dataset.sdel; P.post[k].splice(+b.dataset.i, 1); majFixe(k); buildEditors(); draw(); } });
// H41 (06/12/2026) : coûts variables en blocs repliables, comme les coûts fixes et le projet d'achat.
// Frais d'entretien (ce qui se paie) puis réserves (ce qu'on met de côté) ; total = coût variable par heure.
const FERME_V = {};
const SOUS = {hqt: "Huile par vidange (POH)", hint: "Vidange toutes les", hmois: "Au plus tard tous les", hprix: "Prix de l'huile", hfil: "Filtre", hmo: "Main-d'œuvre par vidange",
  ecv: "Vol d'essai (non facturé)", i50v: "Vol d'essai et convoyage (non facturé)", i100v: "Vol d'essai et convoyage (non facturé)", happ: "Appoints entre vidanges", ecint: "Budget pour", ecp: "Pièces", "ph.maintenance_main_oeuvre": "Main-d'œuvre", "ph.maintenance_pieces": "Pièces",
  moteur: "Prix d'une révision", tbo: "TBO", helice: "Prix d'une révision", helh: "Révision toutes les", i100: "Coût d'une inspection"};
const inspDet = n => forfait(n) ? ` (forfait ${nf0.format(P[n + "f"])} $)` : (n + "t") in P ? ` (${nf2.format(P[n + "h"])} h à ${nf0.format(P[n + "t"])} $/h${P[n + "p"] ? ` + ${nf0.format(P[n + "p"])} $ de pièces` : ""})` : "";
const VG = [
  {g: "huile", sec: "f", lab: "Huile (vidanges et appoints)", keys: ["hqt","hint","hmois","hprix","hfil","hmo","hmoh","hmot","happ","happh"], tot: c => c.L.huile,
    det: () => ` (${nf2.format(P.hqt)} pintes toutes les ${nf0.format(P.hint)} h)`, tip: "Vidanges (huile, filtre, main-d'œuvre) et huile ajoutée entre deux vidanges, ramenées à l'heure de vol."},
  {g: "courant", sec: "f", lab: "Petites réparations", keys: ["ph.maintenance_main_oeuvre","ph.maintenance_pieces","ph.entretien_courant","ecint","ech","ect","ecp","ecv"],
    tot: c => (c.L.entretien_courant || 0) + (c.L.maintenance_main_oeuvre || 0) + (c.L.maintenance_pieces || 0),
    det: () => "ecint" in P ? ` (${nf0.format(ecMo() + (P.ecp || 0))} $ toutes les ${nf0.format(P.ecint)} h)` : " (main-d'œuvre et pièces)", tip: "Petites réparations entre les inspections : main-d'œuvre et pièces, hors moteur et hélice, par heure de vol."},
  {g: "i50", sec: "f", lab: "Inspection des 50 h", keys: ["i50t","i50h","i50p","i50f","i50v"], pre: () => segInsp("i50"), tot: c => c.L.inspections_50h || 0, det: () => inspDet("i50"),
    tip: "Inspection entre deux 100 h (à 50, 150, 250… h moteur). Coût = heures d'atelier × taux + pièces. La vidange est comptée dans Huile."},
  {g: "i100", sec: "f", lab: "Inspection des 100 h", keys: ["i100t","i100h","i100p","i100f","i100","i100v"], pre: () => segInsp("i100"), tot: c => c.L.inspections_100h || 0, det: () => inspDet("i100"),
    tip: GL.i100 + " Coût = heures d'atelier × taux + pièces."},
  {g: "moteur", sec: "r", lab: "Révision moteur", keys: ["moteur","tbo"], tot: c => c.L.reserve_moteur,
    det: () => ` (${nf0.format(coutMot())} $ ÷ ${nf0.format(P.tbo)} h)`, tip: GL.TBO + " Réserve = prix de la révision ÷ TBO, mise de côté à chaque heure."},
  {g: "helice", sec: "r", lab: "Révision d'hélice", keys: ["helice","helh"], tot: c => c.L.reserve_helice,
    det: () => ` (${nf0.format(coutHel())} $ ÷ ${nf0.format(P.helh ?? HEL_H)} h)`, tip: "Réserve = prix de la révision ÷ heures entre deux révisions, mise de côté à chaque heure."},
  {g: "autres", sec: "r", lab: "Autres pièces majeures", post: "reserve_composants", keys: [], tot: c => c.L.reserve_composants || 0,
    det: () => P.vpost.reserve_composants ? ` (${P.vpost.reserve_composants.length} pièces · prix pièces et main-d'œuvre)` : "",
    tip: {titre: "Autres pièces majeures", quoi: "Les pièces qu'on remplace ou révise un jour : magnétos, démarreur, alternateur, pompe à vide, batterie…",
      calcul: "Pour chaque pièce : prix d'une intervention, pièces ET main-d'œuvre comprises, ÷ heures de vol entre deux interventions.",
      exemple: "Magnétos : 900 $ toutes les 500 h = 1,80 $ par heure.", source: "Ordres de grandeur à remplacer par les factures ou les devis de l'atelier."}},
];
// H42 : « Main-d'œuvre par vidange  [0,5] h × [120] $/h = 60 $ » et « Appoints  1 pinte toutes les [10] h = 2 $/h » sur une ligne
const nIn = (k, lab, w = "") => `<input type="number" class="nin cin" data-k="${k}" id="n-${kid(k)}" value="${getV(k)}" step="any" min="0" inputmode="decimal" aria-label="${esc(lab)}"${w}>`;
const ligneMo = () => `<div class="erow sous calc" id="row-hmoh"><div class="el"><span class="elab">Main-d'œuvre par vidange</span>${I("Temps d'atelier pour une vidange × taux horaire de l'atelier.", "Main-d'œuvre par vidange")}</div>
  <div class="cl">${nIn("hmoh", "Main-d'œuvre par vidange, heures")}<span class="u">h ×</span>${nIn("hmot", "Taux de l'atelier, $ de l'heure")}<span class="u">$/h</span><span class="eq">= <b id="eq-hmo"></b> $</span></div></div>`;
const ligneApp = () => `<div class="erow sous calc" id="row-happh"><div class="el"><span class="elab">Appoints : 1 pinte toutes les</span>${I("Huile ajoutée entre deux vidanges : une pinte toutes les X heures de vol, au prix de l'huile.", "Appoints")}</div>
  <div class="cl">${nIn("happh", "Appoints : une pinte toutes les, heures de vol")}<span class="u">h de vol</span><span class="eq">= <b id="eq-happ"></b> $/h</span></div></div>`;
const ligneEc = () => `<div class="erow sous calc" id="row-ech"><div class="el"><span class="elab">Main-d'œuvre</span>${I("Heures d'atelier sur la période × taux horaire de l'atelier.", "Main-d'œuvre")}</div>
  <div class="cl">${nIn("ech", "Main-d'œuvre, heures par période")}<span class="u">h ×</span>${nIn("ect", "Taux de l'atelier, $ de l'heure")}<span class="u">$/h</span><span class="eq">= <b id="eq-ec"></b> $</span></div></div>`;
const segInsp = n => !((n + "f") in P) ? "" : `<div class="erow sous calc"><div class="el"><span class="elab">Saisie</span>${I("Détail : heures d'atelier × taux + pièces. Forfait : le prix total annoncé par l'atelier.", "Saisie")}</div>
  <div class="cl seg-r"><div class="seg-btn" role="group" aria-label="Saisie de l'inspection">${[["detail","Détail"],["forfait","Forfait"]].map(([m, l]) =>
    `<button type="button" data-imode="${n}" data-m="${m}" aria-pressed="${(P.imode[n] === "forfait") === (m === "forfait")}">${l}</button>`).join("")}</div></div></div>`;
function varRows(vr){
  const by = Object.fromEntries(vr.map(o => [o.k, o])), pris = new Set();
  const cache = k => { const m = k.match(/^(i50|i100)([thpf])$/); return m && (m[2] === "f") !== forfait(m[1]); };   // H44 : détail ou forfait
  const sous = o => ["hmot","ect","ph.entretien_courant"].includes(o.k) || cache(o.k) ? "" : o.k === "hmoh" ? ligneMo() : o.k === "happh" ? ligneApp() : o.k === "ech" ? ligneEc() : erow({...o, label: SOUS[o.k] || o.label, labelHtml: null}).replace('class="erow"', 'class="erow sous"');
  const blocs = VG.map(b => {
    const ks = b.keys.filter(k => by[k]); ks.forEach(k => pris.add(k));
    const post = b.post && P.vpost[b.post];
    if (b.post && by["ph." + b.post]) { pris.add("ph." + b.post); if (!post) ks.push("ph." + b.post); }
    if (!ks.length && !post) return null;
    const ferme = FERME_V[b.g] !== false;
    const pin = (k, f, i, val, lab) => `<input type="number" class="nin cin" data-s="${k}" data-f="${f}" data-i="${i}" value="${val}" step="any" min="0" inputmode="decimal" aria-label="${esc(lab)}">`;
    const corps = post ? post.map((p, i) => `<div class="erow sous${p.per ? " calc" : ""}"><div class="el">${p.ajout ? `<input type="text" class="slab" data-s="${b.post}" data-f="lib" data-i="${i}" value="${esc(p.lib)}" maxlength="80" aria-label="Nom de la pièce et de l'intervention">` : `<span class="elab">${esc(p.lib)}</span>${I(p.note, p.lib)}`}</div>
      ${p.per ? `<div class="cl">${pin(b.post, "prix", i, p.prix, p.lib + ", prix pièces et main-d'œuvre")}<span class="u">$ toutes les</span>${pin(b.post, "h", i, p.h, p.lib + ", heures entre deux interventions")}<span class="u">h</span><span class="eq">= <b id="eq-vp-${b.post}-${i}">${nf2.format(valV(p))}</b> $/h</span>
        ${p.ajout ? `<button type="button" class="ic del" data-sdel="${b.post}" data-i="${i}" aria-label="Supprimer : ${esc(p.lib)}" title="Supprimer">×</button>` : ""}</div></div>` : `${sNum(b.post, "val", i, p.val, p.lib, "$/h")}<div class="er"></div><div class="re"></div><div class="eb">${p.ajout ? `<button type="button" class="ic del" data-sdel="${b.post}" data-i="${i}" aria-label="Supprimer : ${esc(p.lib)}" title="Supprimer">×</button>` : ""}</div></div>`}`).join("")
      : (b.pre ? b.pre() : "") + ks.map(k => sous(by[k])).join("");
    return {sec: b.sec, html: `<div class="acqb fxg vg${ferme ? " ferme" : ""}" data-vg="${b.g}">
      <div class="bhd"><button type="button" class="bt" data-vg="${b.g}" aria-expanded="${!ferme}">${esc(b.lab)}<span class="bdet" id="vd-${b.g}">${b.det()}</span></button>${I(b.tip, b.lab)}
        <span class="bsum"><b id="vt-${b.g}"></b> $/h</span>${post ? `<button type="button" class="badd" data-sadd="${b.post}">+ Ajouter</button>` : ""}</div>
      <div class="bbody">${corps}</div></div>`};
  }).filter(Boolean);
  const reste = vr.filter(o => !pris.has(o.k)).map(erow).join("");      // postes $/h d'une fiche hors des blocs
  // H45 (06/12/2026) : deux groupes en titre, avec leur sous-total (Conklin & de Decker : « Maintenance » et réserves de révision)
  const tete = (s, lab, tip) => `<div class="vsec"><span>${lab}</span>${I(tip, lab)}<span class="vst"><b id="vs-${s}"></b> $/h</span></div>`;
  return tete("f", "Frais d'entretien courants", {titre: "Frais d'entretien courants", quoi: "Ce qui se paie au fil des heures : huile, petites réparations, inspections des 50 h et des 100 h.",
      calcul: "Somme des blocs ci-dessous, par heure de vol.", source: "Conklin & de Decker : « Maintenance » (main-d'œuvre et pièces)."}) +
    reste + blocs.filter(b => b.sec === "f").map(b => b.html).join("") +
    tete("r", "Réserves à long terme", {titre: "Réserves à long terme", quoi: "L'argent mis de côté à chaque heure pour les grosses dépenses prévisibles : révision du moteur, de l'hélice, pièces majeures.",
      calcul: "Prix de la révision ÷ heures entre deux révisions, pour chaque bloc.", source: "Conklin & de Decker : réserves de révision (« Engine Restoration », hélice)."}) +
    blocs.filter(b => b.sec === "r").map(b => b.html).join("");
}
const valV = p => p.per ? (p.h > 0 ? p.prix / p.h : 0) : (p.val || 0);
const majVar = k => { P["ph." + k] = P.vpost[k].reduce((a, p) => a + valV(p), 0); };
id("var-rows").addEventListener("input", e => { const t = e.target, k = t.dataset.s; if (!k) return;
  if (t.dataset.f === "lib") { P.vpost[k][+t.dataset.i].lib = t.value; return; }
  const x = lire(t, t.dataset.f === "h" ? {strict: true} : {}); if (x == null) return;
  const pc = P.vpost[k][+t.dataset.i]; pc[t.dataset.f] = x; majVar(k);
  const eq = id(`eq-vp-${k}-${t.dataset.i}`); if (eq) eq.textContent = nf2.format(valV(pc)); draw(); });
id("var-rows").addEventListener("click", e => {
  const im = e.target.closest("button[data-imode]");
  if (im) { P.imode[im.dataset.imode] = im.dataset.m; FERME_V[im.dataset.imode] = false; buildEditors(); draw(); return; }
  const g = e.target.closest("button.bt[data-vg]");
  if (g) { const k = g.dataset.vg, bloc = g.closest(".vg"), ferme = !bloc.classList.contains("ferme");
    FERME_V[k] = ferme; bloc.classList.toggle("ferme", ferme); g.setAttribute("aria-expanded", String(!ferme)); return; }
  const b = e.target.closest("button[data-sadd],button[data-sdel]"); if (!b) return;
  if (b.dataset.sadd) { const k = b.dataset.sadd; FERME_V.autres = false; P.vpost[k].push(P.vpost[k].some(p => p.per) ? {lib: "Nouvelle pièce : remplacement", val: 0, prix: 0, h: 500, per: true, note: "", ajout: true} : {lib: "Nouvelle pièce", val: 0, note: "", ajout: true}); majVar(k); buildEditors(); draw();
    const l = id("var-rows").querySelectorAll(`input.slab[data-s="${k}"]`); const last = l[l.length - 1]; if (last) { last.focus(); last.select(); } }
  else { const k = b.dataset.sdel; P.vpost[k].splice(+b.dataset.i, 1); majVar(k); buildEditors(); draw(); } });
document.querySelectorAll("#vu-btn button").forEach(b => b.onclick = () => { P.vu = b.dataset.u; draw(); });   // H47
// bornes des saisies (D5 : durée du prêt ≥ 1 an ; diviseurs > 0)
const LIM_K = {duree: {min: 1}, tbo: {strict: true}, helh: {strict: true}, ecint: {strict: true}, hmot: {}, hmoh: {}, happh: {}, hint: {strict: true}, hmois: {strict: true}, ratio: {strict: true}, taux: {strict: true}, horizon: {strict: true}};
function syncRow(k, from){
  const i = kid(k), x = getV(k), n = id("n-" + i), r = id("r-" + i);
  if (n && from !== n) n.value = x;
  if (n && from !== n) marque(n, false);
  if (r && from !== r) { borne(r, x); r.value = x; }
}
["fx-rows","var-rows","cap-rows","acq-rows","capi-rows","capi-pret","capi-hyp"].forEach(c => {
  const box = id(c);
  box.addEventListener("input", e => { const t = e.target, k = t.dataset.k; if (!k) return;
    if (t.classList.contains("rr")) { const x = parseFloat(t.value); setR(k, t.value === "" || !isFinite(x) ? null : x); drawEditors(); return; }
    if (t.classList.contains("lab")) { P.autres[+k.slice(3)].lib = t.value; draw(); return; }
    const x = lire(t, LIM_K[k] || {}); if (x == null) return;
    setV(k, x); syncRow(k, t); draw(); });
  box.addEventListener("click", e => { const b = e.target.closest("button"); if (!b || !b.dataset.k) return; const k = b.dataset.k;
    if (b.classList.contains("back")) { setV(k, propV(k)); syncRow(k); draw(); }
    if (b.classList.contains("del")) { P.autres.splice(+k.slice(3), 1); buildEditors(); draw(); id("fx-add").focus(); } });
});
id("fx-add").onclick = () => { P.autres.push({lib: "Nouveau poste", val: 0, prop: 0, q: "estime", note: "", ajout: true, reel: null});
  buildEditors(); draw(); const l = id("fx-rows").querySelectorAll("input.lab"); const last = l[l.length - 1]; if (last) { last.focus(); last.select(); } };
function avecReels(fn){                      // même calcul, avec les réels saisis à la place du budget
  const save = P; P = structuredClone(P);
  Object.values(ROWS).forEach(o => { if (!o.reel) return; const r = getR(o.k); if (r != null) setV(o.k, r); });
  try { return fn(); } finally { P = save; }
}
function drawEditors(){
  const c = calc(P.H, P.t), cr = avecReels(() => calc(P.H, P.t));
  const nSaisis = grp => Object.values(ROWS).filter(o => o.reel && grp(o.k) && getR(o.k) != null).length;
  const isFx = k => k.startsWith("fx.") || k.startsWith("au.") || k === "annuelle", isVar = k => o => 0;
  Object.values(ROWS).forEach(o => { const i = kid(o.k), row = id("row-" + i), b = id("b-" + i); if (!row) return;
    const mod = Math.abs(getV(o.k) - propV(o.k)) > 1e-9;
    if (b) b.hidden = !mod; row.classList.toggle("mod", mod);
    if (o.k.startsWith("fx.") && HORS_ACHAT(o.k.slice(3))) { const off = achat(); row.classList.toggle("off", off);
      row.querySelectorAll("input,button.back").forEach(x => x.disabled = off); }
    const ec = id("ec-" + i); if (!ec) return;
    const r = getR(o.k), e = r == null ? null : r - getV(o.k);
    ec.textContent = e == null || Math.abs(e) < 1e-9 ? (e == null ? "" : "=") : (e > 0 ? "+" : "−") + fmtN(Math.abs(e));
    ec.className = "ec " + (e > 0 ? "neg" : e < 0 ? "pos" : ""); });
  const mode = "\nBudget : champ ou curseur, toute la page suit ; ↺ remet la valeur de la fiche.\nRéel : facultatif, il ne change pas le calcul. L'écart s'affiche dès qu'un réel est saisi (rouge = au-dessus du budget).";
  const nf = nSaisis(isFx), nv = Object.values(ROWS).filter(o => o.reel && !isFx(o.k) && getR(o.k) != null).length;
  const tot = (lab, bud, reel, n, unit, f) => `<span>Budget <b>${f(bud)} ${unit}</b></span>` + (n ? `<span>Réel <b>${f(reel)} ${unit}</b></span><span>Écart <b class="${reel > bud ? "neg" : reel < bud ? "pos" : ""}">${reel - bud >= 0 ? "+" : "−"}${f(Math.abs(reel - bud))} ${unit}</b></span>` : "");
  id("fx-total").innerHTML = `<div class="tile main"><div class="lab">Coûts fixes${I({titre: "Coûts fixes", quoi: GL.fixes.replace("C'est le ralenti.", "Comme le ralenti d'un moteur : ça consomme même quand l'avion ne vole pas."),
      calcul: "Somme des postes ci-dessus, par an. Répartis sur les heures facturées.",
      exemple: `${nf0.format(c.fixes)} $ ÷ ${nf0.format(P.H)} h = ${nf1.format(c.fixes / P.H)} $ par heure.`,
      source: "Montants hors taxes : l'exploitant inscrit aux taxes récupère la TPS et la TVQ."}, "Coûts fixes")}</div>
    <div class="val">${nf0.format(c.fixes)} $<small>/an</small></div></div>
    <div class="tile"><div class="lab">Par heure de vol${I({titre: "Coûts fixes par heure de vol", quoi: "Les coûts fixes ne bougent pas avec les heures : plus l'avion vole, moins chaque heure en porte.",
      calcul: "Coûts fixes ÷ heures de vol facturées dans l'année.",
      exemple: `${nf0.format(c.fixes)} $ ÷ 100 h = ${nf0.format(c.fixes / 100)} $ par heure ; ÷ 300 h = ${nf0.format(c.fixes / 300)} $.`,
      source: "Les heures prévues viennent de la fiche (membres × heures par membre)."}, "Par heure de vol")}</div>
    <div class="ph-sc">${[100, 200, 300, 400, 500].map(h => `<div><span class="h">${h} h</span><span class="x">${nf0.format(c.fixes / h)} $<small>/h</small></span></div>`).join("")}</div></div>`;
  { const e = id("eq-ec"); if (e) e.textContent = nf0.format(ecMo()); }
  if (HM_INSP && id("eq-hm")) { id("eq-hm").textContent = nf1.format(c.hm);
    id("hm-i").innerHTML = I({titre: "Heures non facturées", quoi: "Convoyages vers l'atelier et vols d'essai : ils usent l'avion sans rien rapporter. Ils augmentent avec les heures de vol, puisqu'il y a plus d'inspections.",
      calcul: `Vols d'essai des petites réparations (${nf1.format(c.hm - (P.hsup || 0) - hmInspSeul(P.H, c.hm))} h) + convoyages et essais des inspections 50 h, 100 h et annuelle (${nf1.format(hmInspSeul(P.H, c.hm))} h) + supplémentaires (${nf1.format(P.hsup || 0)} h). Leur coût est réparti sur les heures facturées.`,
      exemple: `${nf0.format(P.H)} h facturées + ${nf1.format(c.hm)} h non facturées = ${nf1.format(P.H + c.hm)} h de vol → chaque coût à l'heure × ${nf2.format((P.H + c.hm) / P.H)}, sauf les inspections.`,
      source: "Pour comparer : relevé des vols non facturés dans le logiciel de réservation."}, "Heures non facturées"); }
  { const e = id("eq-hmo"); if (e) e.textContent = nf0.format(moVid()); const a = id("eq-happ"); if (a) a.textContent = nf1.format(appQtH() * P.hprix); }
  const fu = P.vu === "moteur" && P.ratio > 0 ? 1 / P.ratio : 1, uLab = P.vu === "moteur" ? "heure moteur" : "heure de vol";   // H47
  document.querySelectorAll("#vu-btn button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.u === P.vu)));
  VG.forEach(b => { const e = id("vt-" + b.g); if (e) e.textContent = nf1.format(b.tot(c) * fu); const d = id("vd-" + b.g); if (d) d.textContent = b.det(); });
  const res = (c.L.reserve_moteur || 0) + (c.L.reserve_helice || 0) + (c.L.reserve_composants || 0), frais = c.varAP - res;
  { const f = id("vs-f"), r = id("vs-r"); if (f) f.textContent = nf1.format(frais * fu); if (r) r.textContent = nf1.format(res * fu); }
  const sc = [100, 200, 300, 400, 500];
  id("var-total").innerHTML = `<div class="tile main"><div class="lab">Coût variable${I({titre: "Coût variable", quoi: GL.variables.replace("C'est l'usure.", "Comme l'usure : il avance à chaque heure de vol.") + " Sans carburant (à sec).",
      calcul: `Frais d'entretien + réserves, par ${uLab} facturée (les heures non facturées y sont réparties).` + (P.vu === "moteur" ? ` Par heure moteur = par heure de vol ÷ rapport tach ÷ Hobbs (${nf2.format(P.ratio)}).` : ""),
      exemple: `${nf1.format(frais * fu)} $ d'entretien + ${nf1.format(res * fu)} $ de réserves = ${nf1.format(c.varAP * fu)} $ par ${uLab}.`,
      source: "Montants hors taxes : l'exploitant inscrit aux taxes récupère la TPS et la TVQ."}, "Coût variable")}</div>
    <div class="val">${nf1.format(c.varAP * fu)} $<small>/h</small></div><div class="mise"><span>par ${uLab} · entretien <b>${nf1.format(frais * fu)} $</b> · réserves <b>${nf1.format(res * fu)} $</b></span></div></div>
    <div class="tile"><div class="lab">Coûts fixes + variables, à titre indicatif${I({titre: "Coûts fixes + variables", quoi: "Ce que coûte une heure, sans carburant : les coûts fixes de l'onglet précédent répartis sur les heures, plus le coût variable. Plus l'avion vole, plus il baisse.",
      calcul: `Coûts fixes ÷ heures facturées + coût variable, par ${uLab}. Hors coût de l'investissement (onglet Avion et financement).`,
      exemple: `À 300 h : ${nf0.format(c.fixes)} $ ÷ 300 h + ${nf1.format(calc(300, P.t).varAP)} $ = ${nf0.format(calc(300, P.t).coutH)} $ par heure de vol.`,
      source: "Les heures prévues viennent de la fiche (membres × heures par membre)."}, "Coûts fixes + variables")}</div>
    <div class="ph-sc">${sc.map(h => `<div><span class="h">${h} h</span><span class="x">${nf0.format(calc(h, P.t).coutH * fu)} $<small>/h</small></span></div>`).join("")}</div>
    <div class="mise"><span>hors coût de l'investissement · sans carburant</span></div></div>`;
}
// ---------- onglet Capital ----------
// infos qui manquent pour le mode choisi : qualité « manquant » ou valeur d'EXEMPLE, tant qu'elles ne sont pas modifiées
function manquesCapital(){
  const out = [], modifie = k => Math.abs((P[k] ?? 0) - (DEFAUT[k] ?? 0)) > 1e-9;
  const cles = achat() ? ["prix","tauxp","duree","dep","opp"] : ["valeur","emprunt","tauxp","duree","dep","opp"];
  cles.filter(k => k in DEFAUT).forEach(k => { const x = get(CHEMIN[k]);
    if (!modifie(k) && (q(x) === "manquant" || /EXEMPLE/.test((x && x.note) || ""))) out.push(capLib(k)); });
  if (achat()) P.frais.forEach(f => { if (f.q === "manquant" && f.val === f.prop) out.push(f.lib); });
  if (P.smoh == null) out.push("Révision moteur : heures depuis la révision (SMOH)");
  if (P.hsoh == null) out.push("Révision d'hélice : heures depuis la révision (TSO)");
  return out;
}
const capLib = k => ({valeur:"Valeur marchande", emprunt: achat() ? "Emprunt" : "Solde du prêt", tauxp:"Taux du prêt", duree: achat() ? "Durée du prêt" : "Durée restante",
  dep:"Dépréciation", opp:"Rendement d'un placement", prix:"Prix de l'avion", annee:"Année d'achat", horizon:"Durée de détention"})[k] || k;
// info-bulles structurées des lignes d'éditeur (pilote v5.7) : recalculées à chaque changement
function tipsEditeurs(){
  const c = calc(P.H, P.t), lb = achat() ? "coût d'acquisition" : "valeur marchande", nt = k => { const x = get(CHEMIN[k] || []); return x && x.note ? "Fiche : " + x.note : ""; };
  const dep = c.base * P.dep / 100, opp = c.mise * P.opp / 100, tbo = coutMot() || 0;
  const btn = k => document.querySelector(`#row-${kid(k)} .el .i`);
  majTip(btn("dep"), {titre: "Dépréciation", quoi: "La valeur que l'avion perd chaque année sur le marché : âge, usure, heures.",
    calcul: `${lb[0].toUpperCase() + lb.slice(1)} × taux de dépréciation.`,
    exemple: `${nf0.format(c.base)} $ × ${nf2.format(P.dep)} % = ${nf0.format(dep)} $ par an, soit ${nf1.format(dep / P.H)} $ par heure.`, source: nt("dep") || "À valider."});
  majTip(btn("opp"), {titre: "Coût d'opportunité", quoi: "Ce que l'argent mis dans l'avion aurait rapporté s'il était placé ailleurs.",
    calcul: achat() ? "Apport (coût d'acquisition − emprunt) × taux." : "Argent immobilisé (valeur marchande − solde du prêt) × taux.",
    exemple: `${nf0.format(c.mise)} $ × ${nf2.format(P.opp)} % = ${nf0.format(opp)} $ par an.`, source: nt("opp") || "À valider."});
  majTip(btn("tbo"), {titre: "TBO (temps entre révisions)", quoi: "Les heures moteur que le motoriste recommande avant une révision complète du moteur.",
    calcul: "Réserve moteur = coût de révision ÷ TBO, par heure moteur, ramenée à l'heure facturée.",
    exemple: `${nf0.format(tbo)} $ ÷ ${nf0.format(P.tbo)} h = ${nf1.format(tbo / P.tbo)} $ par heure moteur, soit ${nf1.format(c.L.reserve_moteur)} $ par heure facturée.`,
    source: REGIME === "prive" ? "Régime privé : heures seulement, pas de limite en années." + (nt("tbo") ? " " + nt("tbo") : "") : nt("tbo")});
}
function drawCapital(){
  const c = calc(P.H, P.t), f = c.fin, a = acquisition(), ach = achat();
  document.querySelectorAll("#mode-btn button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === P.mode));
  id("mode-btn").hidden = !ACHAT_OK;
  id("acq-bloc").hidden = !ach;
  const mq = manquesCapital();
  id("cap-etat").innerHTML = mq.length ? status("warn", `Manque ${mq.length} info${mq.length > 1 ? "s" : ""}`) + I(`À obtenir ou à confirmer (valeur d'exemple ou absente de la fiche) :\n• ${mq.join("\n• ")}`, "Infos manquantes")
    : status("ok", "Complet") + I("Toutes les infos d'achat et de financement sont saisies. Les valeurs estimées restent à confirmer dans la fiche.", "Complet");
  if (ach) {
    a.tx.forEach((t, i) => { const m = id("txm-" + i), b = id("txb-" + i); if (m) m.textContent = nf0.format(t.mt) + " $"; if (b) b.textContent = nf0.format(t.b) + " $"; });
    id("tax-bloc").hidden = !P.taxes.length;
    id("prov-sel").value = P.prov;
    TXK.forEach(c => id("ptx-" + c).checked = !!P.ptx[c]);
    id("prov-back").hidden = P.prix === DEFAUT.prix && P.prov === DEFAUT.prov && TXK.every(c => P.ptx[c] === DEFAUT.ptx[c]);
    { const n = id("prix-n"); if (document.activeElement !== n) n.value = P.prix; }
    id("prix-i").innerHTML = I(["Prix de l'avion, hors taxes.", (get(CHEMIN.prix) || {}).note || ""].filter(Boolean).join("\n"), "Prix de l'avion");
    document.querySelectorAll("#insc-btn button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.v === "1") === P.inscrit));
    id("prov-i").innerHTML = I({titre: "Provenance de l'avion", quoi: "D'où vient l'avion, et qui le vend. Cochez la TPS et la TVQ sur le prix ; corrigez à la main au besoin.",
      calcul: "Québec, particulier : ni TPS ni TVQ (vente entre particuliers ; à confirmer). Sauf s'il est inscrit aux taxes, par exemple parce qu'il louait l'avion à un club ou à une école : demandez-lui.\nQuébec, entreprise (vendeur inscrit aux taxes) : TPS + TVQ.\nAutre province : TPS ; la TVQ est due à l'arrivée au Québec si l'acheteur n'est pas inscrit (à confirmer).\nÉtats-Unis : TPS + TVQ à la douane, sur la valeur en $ CA ; droits de douane 0 % si l'avion est d'origine nord-américaine (ACEUM).\nEurope : TPS + TVQ à la douane ; droits 0 % en général sous l'accord Canada-UE (à vérifier).",
      exemple: `${PROV[P.prov].lib} : ${TXK.filter(c => P.ptx[c]).map(c => c.toUpperCase()).join(" + ") || "aucune taxe"} sur ${nf0.format(a.prix)} $.`,
      source: "Revenu Québec, ASFC ; pas de taxe de luxe sur les avions depuis le 05/11/2025, pas d'impôt sur la fortune au Canada. À valider avec le comptable."}, "Provenance");
    id("insc-i").innerHTML = I({titre: "Acheteur inscrit aux taxes", quoi: "Inscrit aux fichiers de la TPS et de la TVQ, avec l'avion utilisé pour une activité commerciale.",
      calcul: "Oui : les taxes payées sont remboursées (crédit de taxe), donc à avancer, pas un coût.\nNon : elles entrent dans le coût d'acquisition.",
      exemple: `${nf0.format(a.taxesCout + a.taxesAvance)} $ de taxes : ${P.inscrit ? "à avancer" : "au coût"}.`,
      source: "À valider avec le comptable."}, "Acheteur inscrit");

    // H26 (06/12/2026) : coût total d'acquisition en tuile, comme le coût de l'investissement
    id("acq-total").style.gridTemplateColumns = a.taxesAvance ? "" : "minmax(0,420px)";
    id("acq-total").innerHTML = `<div class="tile main"><div class="lab">Coût total d'acquisition${I({titre: "Coût total d'acquisition", quoi: "Ce que l'avion coûte vraiment à l'achat, tout compris. Base de la dépréciation et du financement : apport + emprunt.",
    calcul: "Prix + travaux prévus (révisions : part déjà usée) + frais liés à l'achat + taxes non récupérables.",
    exemple: `${nf0.format(a.prix)} $ + ${nf0.format(a.am)} $ + ${nf0.format(a.us)} $ + ${nf0.format(a.fr)} $ + ${nf0.format(a.taxesCout)} $ = ${nf0.format(a.cout)} $.`,
    source: a.taxesAvance ? "Les taxes récupérables n'y sont pas : elles sont à avancer, puis remboursées." : "Acheteur non inscrit ou aucune taxe : rien à avancer."}, "Coût total d'acquisition")}</div>
      <div class="val">${nf0.format(a.cout)} $</div>
      <div class="mise"><span>prix et travaux <b>${nf0.format(a.prix + a.am + a.us)} $</b></span><span>· frais <b>${nf0.format(a.fr)} $</b></span>${a.taxesCout ? `<span>· taxes <b>${nf0.format(a.taxesCout)} $</b></span>` : ""}</div></div>` +
      (a.taxesAvance ? `<div class="tile"><div class="lab">Taxes à avancer${I({titre: `Taxes récupérables (${a.tx.filter(t => t.recup).map(t => t.lib).join(", ")})`,
    quoi: "Taxes payées à l'achat, puis remboursées par crédit de taxe : de l'argent à avancer, pas un coût. À prévoir en trésorerie en plus de l'apport.",
    calcul: "Taux × montant des lignes cochées pour cette taxe.",
    exemple: a.tx.filter(t => t.recup).map(t => `${t.lib} : ${String(t.taux).replace(".", ",")} % de ${nf0.format(t.b)} $ = ${nf0.format(t.mt)} $`).join("\n"),
    source: "Récupérables si l'acheteur est inscrit aux taxes : à valider avec le comptable."}, "Taxes à avancer")}</div>
      <div class="val">${nf0.format(a.taxesAvance)} $</div>
      <div class="mise"><span class="txr">remboursées ensuite · ${a.tx.filter(t => t.recup && t.mt).map(t => `${t.lib} <b>${nf0.format(t.mt)} $</b>`).join(" · ")}</span></div></div>` : "");
  }
  drawUsure(c, ach);
  id("apport-bloc").hidden = !ach; id("fin-head").hidden = !ach;
  document.querySelectorAll("#p-capital .acqb[data-b]").forEach(b => { const k = b.dataset.b, ferme = !!FERME[k] && (ach || k !== "fin");
    b.classList.toggle("ferme", ferme); const bt = b.querySelector(".bt"); if (bt) bt.setAttribute("aria-expanded", String(!ferme)); });
  id("sec-fin").classList.toggle("actif", ach && !FERME.fin);
  { const hd = document.querySelector("#p-capital .caphd");                  // déjà acheté : une seule carte, la bascule en tête
    if (ach && hd.parentElement !== id("sec-capital")) id("sec-capital").prepend(hd);
    if (!ach && hd.parentElement !== id("sec-fin")) id("sec-fin").prepend(hd);
    id("sec-capital").hidden = !ach; }
  if (ach) {
    const n = id("apport-n"), r = id("apport-r"), tot = a.cout || 1, pa = Math.min(1, (P.apport || 0) / tot);
    if (document.activeElement !== n) n.value = Math.round(P.apport);   // affichage au dollar ; le calcul garde la valeur exacte
    r.max = Math.max(1000, Math.ceil(a.cout / 1000) * 1000); r.value = Math.min(P.apport, +r.max);
    id("apport-back").hidden = P.apport === DEFAUT.apport;
    id("apport-i").innerHTML = I({titre: "Apport", quoi: "L'argent mis dans le projet sans emprunter. Le reste du coût total d'acquisition est emprunté.",
      calcul: "Emprunt nécessaire = coût total d'acquisition − apport.",
      exemple: `${nf0.format(a.cout)} $ − ${nf0.format(P.apport)} $ = ${nf0.format(f.emprunt)} $ à emprunter.`,
      source: "L'apport est la base du coût d'opportunité : ce qu'il aurait rapporté placé ailleurs."}, "Apport");
    const sb = id("apport-sub"), trop = P.apport > a.cout + 0.5;
    sb.innerHTML = trop ? status("bad", `Plus que le coût total (${nf0.format(a.cout)} $)`) : ""; sb.hidden = !trop;
    id("apport-pct").textContent = `${Math.round(pa * 100)} %`;
    id("apport-pct").title = "Part de l'apport dans le coût total d'acquisition";
    id("empnec-v").textContent = nf0.format(f.emprunt);
    id("empnec-i").innerHTML = I(`Coût total d'acquisition − apport : ${nf0.format(a.cout)} $ − ${nf0.format(Math.min(P.apport, a.cout))} $ = ${nf0.format(f.emprunt)} $.`, "Emprunt nécessaire");
    const recap = TXK.filter(c => a.tx.some(t => t.cle === c && t.mt > 0)).map(c => c.toUpperCase()).join(" + ");
    id("sum-avion").innerHTML = `<b>${nf0.format(a.prix + a.am + a.us)} $</b>`;
    id("det-avion").textContent = P.smoh == null || P.hsoh == null ? " (heures des révisions à saisir)" : a.am + a.us ? ` (dont ${nf0.format(a.am + a.us)} $ de travaux)` : "";
    P.amel.forEach((x, i) => { const m = id("amel-mt-" + i); if (m) m.textContent = nf0.format(x.val || 0) + " $"; });
    id("sum-frais").innerHTML = `<b>${nf0.format(a.fr)} $</b>`;
    id("sum-taxes").innerHTML = `<b>${nf0.format(a.taxesAvance + a.taxesCout)} $</b>`;
    id("det-taxes").textContent = !(a.taxesAvance + a.taxesCout) ? " (aucune)" : ` (${recap}, ${P.inscrit ? "récupérables" : "non récupérables"})`;
    id("sum-fin").innerHTML = `<b>${nf0.format(f.emprunt)} $</b>`;
    id("det-fin").textContent = ` (apport ${Math.round(pa * 100)} %, emprunt nécessaire)`;
  }
  const miseHtml = ach ? `<span>Apport${I("Apport saisi dans le financement. C'est cet argent qui aurait pu rapporter ailleurs : base du coût d'opportunité.", "Apport")} <b>${nf0.format(c.mise)} $</b></span>`
    : `<span>Argent immobilisé${I({titre: "Argent immobilisé", quoi: "L'argent qui dort dans l'avion aujourd'hui : ce qu'on récupérerait en le vendant, moins ce qu'on doit encore.",
      calcul: "Valeur marchande + réserve à rattraper (révisions du moteur et de l'hélice) − solde du prêt (jamais moins de 0). Base du coût d'opportunité.",
      exemple: `${nf0.format(P.valeur)} $${usure().aConstituer ? ` + ${nf0.format(usure().aConstituer)} $ de réserve à rattraper` : ""} − ${nf0.format(f.emprunt)} $ = ${nf0.format(c.mise)} $ ; à ${nf2.format(P.opp)} %, ${nf0.format(c.mise * P.opp / 100)} $ par an.`,
      source: "L'apport d'origine est un coût irrécupérable : il ne compte plus pour décider."}, "Argent immobilisé")} <b>${nf0.format(c.mise)} $</b></span>${usure().aConstituer > 0.5 && P.smoh != null && P.hsoh != null ? `<span>dont <b>${nf0.format(usure().aConstituer)} $</b> de réserve à rattraper</span>` : ""}`;
  { const fm = id("fin-mise"); fm.innerHTML = ""; fm.hidden = true; id("capi-rows").after(fm); }   // H06 : la ligne passe dans la tuile Coût de l'investissement
  // M4, M5 : l'emprunt réel (améliorations comprises) et l'emprunt plus grand que la base, sous la case Emprunt
  { const row = id("row-emprunt"); if (row) { let sb = row.querySelector(".sub");
      if (!sb) { sb = document.createElement("small"); sb.className = "sub"; row.querySelector(".el").appendChild(sb); }
      const trop = f.emprunt > c.base + 0.5;
      sb.innerHTML = [ach && a.amEmp ? `+ ${nf0.format(a.amEmp)} $ d'améliorations = ${nf0.format(f.emprunt)} $` : "",
        trop ? status("bad", `Plus que ${ach ? "le coût d'acquisition" : "la valeur marchande"} (${nf0.format(c.base)} $)`) : ""].filter(Boolean).join(" ");
      sb.hidden = !sb.innerHTML; const n = row.querySelector("input.nin"); if (n && !n.classList.contains("bad")) { if (trop) n.setAttribute("aria-invalid", "true"); else n.removeAttribute("aria-invalid"); } } }
  ["tauxp","duree"].forEach(k => { const row = id("row-" + k); if (!row) return; const off = !(f.emprunt > 0);   // un réglage sans effet se grise
    row.classList.toggle("off", off); row.querySelectorAll("input,button.back").forEach(x => x.disabled = off); });
  if (!ach) {
    id("sum-pret").innerHTML = f.emprunt ? `<b>${nf0.format(f.emprunt)} $</b>` : "";
    id("det-pret").textContent = !f.emprunt ? " · aucun" : FERME.pret ? ` · ${nf2.format(P.tauxp)} % · ${nf0.format(P.duree)} ans` : "";
    id("det-hyp").textContent = FERME.hyp ? ` · dépréciation ${nf2.format(P.dep)} % · placement ${nf2.format(P.opp)} %` : ""; }
  // résultat : coût de l'investissement ; trésorerie : paiement du prêt
  const dep = c.base * P.dep / 100, opp = c.mise * P.opp / 100;
  const N = Math.max(1, Math.round(P.horizon || 10)), residuelle = Math.max(0, c.base * (1 - P.dep / 100 * N));
  id("cap-res").classList.toggle("two", !!f.emprunt); id("cap-res").style.gridTemplateColumns = f.emprunt ? "" : "minmax(0,420px)";
  id("cap-res").innerHTML = `
    <div class="tile main"><div class="lab">Coût de l'investissement${I({titre: "Coût de l'investissement", quoi: "Ce que coûte le simple fait d'avoir l'avion, même au sol : sa dépréciation et l'argent qu'il immobilise.",
    calcul: `Dépréciation + intérêts du prêt (moyenne) + coût d'opportunité sur ${achat() ? "l'apport" : "l'argent immobilisé"}.`,
    exemple: `dépréciation ${nf0.format(dep)} $ + intérêts ${nf0.format(f.interets_moyens)} $ + coût d'opportunité ${nf0.format(opp)} $ = ${nf0.format(c.capital)} $ par an, soit ${nf1.format(c.capital / P.H)} $ par heure.`,
    source: `${f.interets_moyens > 0 ? "Seuls les intérêts sortent de la caisse ; la dépréciation et le coût d'opportunité sont des coûts invisibles." : "Aucun ne sort de la caisse : la dépréciation et le coût d'opportunité sont des coûts invisibles."} Valeur de revente dans ${N} ans : ≈ ${nf0.format(r100(residuelle))} $. En comptabilité de gestion : amortissement + charges financières + rémunération des fonds propres.`}, "Coût de l'investissement")}</div>
      <div class="val">${nf0.format(r100(c.capital))} $<small>/an</small></div><div class="mise">sur ${miseHtml.replace("<span>Apport", "<span>un apport de").replace("<span>Argent immobilisé", "<span>un montant immobilisé de")}</div></div>
    ${!f.emprunt ? "" : `<div class="tile"><div class="lab">Sortie de caisse${I(f.emprunt ? `Trésorerie, pas un coût en entier : ${nf0.format(f.mens)} $ par mois, ${nf0.format(f.emprunt)} $ à ${nf2.format(P.tauxp)} % sur ${nf0.format(P.duree)} ans.\nDont intérêts ${nf0.format(f.interets_moyens)} $ et remboursement de l'emprunt ${nf0.format(c.rembours)} $ par an en moyenne.` : "Aucun prêt.", "Sortie de caisse")}</div>
      <div class="val">${nf0.format(r100(f.paiement_annuel))} $<small>/an</small></div><div class="mise"><span>remboursement <b>${nf0.format(r100(f.paiement_annuel - f.interets_moyens))} $</b></span><span>· intérêts <b>${nf0.format(r100(f.interets_moyens))} $</b></span>${I({titre: "Remboursement et intérêts", quoi: "L'argent à sortir de la caisse chaque année pour payer le prêt, que les vols soient rentables ou non. Une partie rembourse l'emprunt, le reste paie la banque (intérêts).",
      calcul: `Moyenne sur ${nf0.format(P.duree)} ans : intérêts totaux ÷ durée ; remboursement = paiement − intérêts.`,
      exemple: `${nf0.format(r100(f.paiement_annuel))} $ = remboursement ${nf0.format(r100(f.paiement_annuel - f.interets_moyens))} $ + intérêts ${nf0.format(r100(f.interets_moyens))} $. La 1re année, les intérêts pèsent plus (${nf0.format(r100((tableauPret()[0] || {int: 0}).int))} $), puis baissent.`,
      source: "Seuls les intérêts sont un coût (coût de l'investissement) ; le remboursement est de la trésorerie."}, "Remboursement et intérêts")}</div></div>`}`;
  // le prêt dans le temps (replié)
  const tp = tableauPret(), svg = id("ch-pret"); svg.innerHTML = "";
  id("pret-det").hidden = !tp.length; id("sec-pret").hidden = !tp.length;
  if (tp.length && id("pret-det").open) {
    const W = width(svg), narrow = W < 560, L = narrow ? 40 : 56, R = W - 6, T0 = 16, PH = narrow ? 150 : 190, B = T0 + PH;
    const hi = Math.ceil(f.emprunt / 20000) * 20000 || 1, Y = y => B - y / hi * PH;
    ticks(0, hi, 4).forEach(y => { el("line",{x1:L,x2:R,y1:Y(y),y2:Y(y),stroke:css(y===0?"--axis":"--grid")},svg); txt(svg, L-5, Y(y)+4, nf0.format(y / 1000) + " k$", {"text-anchor":"end"}); });
    const pts = [{a:0, solde:f.emprunt}, ...tp], slot = (R - L) / pts.length, bw = Math.min(24, slot * .6);
    const lblEvery = Math.ceil(pts.length / (narrow ? 6 : 12));
    pts.forEach((p, i) => { const x = L + slot * (i + .5) - bw / 2;
      vbar(svg, x, Y(p.solde), bw, B - Y(p.solde), css("--series-1"));
      if (i % lblEvery === 0 || i === pts.length - 1) txt(svg, x + bw / 2, B + 15, P.annee ? String(P.annee + p.a) : (p.a ? "an " + p.a : "départ"), {"text-anchor":"middle"});
      hit(svg, {x:L + slot * i, y:T0, width:slot, height:PH + 18}, () => p.a ? `<b>Fin de l'année ${p.a}</b><br>Intérêts payés : <b>${nf0.format(p.int)} $</b><br>Remboursé : <b>${nf0.format(p.rem)} $</b><br>Reste dû : <b>${nf0.format(p.solde)} $</b>` : `<b>Au départ</b><br>Emprunt : <b>${nf0.format(p.solde)} $</b>`, `Année ${p.a} : reste ${nf0.format(p.solde)} dollars`); });
    size(svg, W, B + 22);
    svg.setAttribute("aria-label", "Solde restant du prêt par année");
    id("t-pret").innerHTML = `<thead><tr><th>Année</th><th>Intérêts</th><th>Remboursé</th><th>Reste dû</th></tr></thead><tbody>` +
      tp.map(p => `<tr><td>${P.annee ? P.annee + p.a - 1 : "an " + p.a}</td><td>${nf0.format(p.int)} $</td><td>${nf0.format(p.rem)} $</td><td>${nf0.format(p.solde)} $</td></tr>`).join("") + "</tbody>";
  }
}
// H52 (06/12/2026) : révisions à prévoir ; projet d'achat : en tête des travaux prévus, déjà acheté : sous le financement, avec le fonds de réserve
function drawUsure(c, ach){
  const u = usure(), rows = id("usure-rows");
  if (ach && rows.parentElement !== id("amel-list").parentElement) id("amel-list").before(rows);
  if (!ach && rows.parentElement !== id("usure-deja-b")) id("usure-deja-b").append(rows);
  id("deja-blocs").hidden = ach; id("row-us-fonds").hidden = ach; id("row-us-tot").hidden = ach;
  const val = (n, x) => { if (document.activeElement !== n && !n.classList.contains("bad")) n.value = x ?? ""; };
  const tachAn = (P.H + c.hm) * P.ratio, ans = h => tachAn > 0 ? h / tachAn : Infinity;
  const quand = h => !isFinite(ans(h)) ? "" : h <= 0 ? " Révision due maintenant." : ` Révision dans ${nf0.format(h)} h moteur, soit ≈ ${nf1.format(ans(h))} an${ans(h) >= 2 ? "s" : ""} à ${nf0.format(tachAn)} h moteur par an.`;
  const ligne = (k, c, ck, tk, nom, sigle, cout, ih, mt, reste, ou, cad) => {
    val(id(k + "-n"), P[k]); val(id(c + "-c"), P[ck]); val(id(k + "-t"), ih); id(c + "-u").textContent = cad ? "$" : "$ US";
    const pct = P[k] == null || !ih ? null : Math.min(1, P[k] / ih);
    if (!id(k + "-lab").innerHTML) { id(k + "-lab").innerHTML = `h depuis la révision (${k === "smoh" ? T("SMOH") : T("TSO")})`; id(k + "-tlab").innerHTML = `${T("TBO")} : révision toutes les`; }
    id(k + "-sur").textContent = pct == null ? "" : P[k] > ih ? `· dépassé de ${nf0.format(P[k] - ih)} h` : `· ${Math.round(pct * 100)} % usé`;
    id(k + "-mt").textContent = P[k] == null ? (ach ? "—" : "") : nf0.format(mt) + " $";
    TXK.forEach(t => { id(k + "-" + t).checked = !!P.ustx[c][t]; id(k + "-" + t).closest("label").style.visibility = ach ? "" : "hidden"; });
    const mod = (P[k] ?? null) !== (DEFAUT[k] ?? null) || P[ck] !== DEFAUT[ck] || (P[tk] ?? HEL_H) !== (DEFAUT[tk] ?? HEL_H) || TXK.some(t => P.ustx[c][t] !== DEFAUT.ustx[c][t]);
    id(k + "-back").hidden = !mod; id("row-us-" + k).classList.toggle("mod", mod);
    id(k + "-i").innerHTML = I({titre: nom, quoi: `Montant : le coût d'une révision complète (overhaul)${ou === "moteur" ? " du moteur" : " de l'hélice"}. Heures : celles faites depuis la dernière révision (${sigle} dans les annonces). TBO : les heures entre deux révisions, selon le fabricant. Compté : la part déjà usée, que la réserve à l'heure ne paiera pas.`,
      calcul: `Compté = montant × heures depuis la révision ÷ ${ou === "moteur" ? "TBO" : "intervalle entre révisions"} (au plus le montant). Le reste est payé par la réserve à l'heure (onglet Coûts variables).` + (ach ? " TPS et TVQ cochées : calculées sur le montant compté, comme les autres travaux." : ""),
      exemple: P[k] == null ? "Saisir les heures de l'annonce ou du carnet." : `${nf0.format(cout)} $ × ${nf1.format(P[k])} h ÷ ${nf0.format(ih)} h = ${nf0.format(mt)} $.${quand(reste)}`,
      source: `Heures : carnet ${ou === "moteur" ? "moteur" : "d'hélice"} ou annonce. Montant et TBO : devis d'atelier, manuel du fabricant ; ils changent aussi la réserve à l'heure (onglet Coûts variables).`}, nom); };
  ligne("smoh", "mot", "moteur", "tbo", "Révision moteur", "SMOH", coutMot(), P.tbo, u.mot, u.resteMot, "moteur", MOT_CAD);
  ligne("hsoh", "hel", "helice", "helh", "Révision d'hélice", "TSO, TTSO ou SPOH", coutHel(), P.helh ?? HEL_H, u.hel, u.resteHel, "hélice", HEL_CAD);
  if (!ach) { val(id("fonds-n"), P.fonds); id("fonds-mt").textContent = u.fonds ? "− " + nf0.format(u.fonds) + " $" : "";
    const mod = (P.fonds ?? null) !== (DEFAUT.fonds ?? null); id("fonds-back").hidden = !mod; id("row-us-fonds").classList.toggle("mod", mod);
    id("fonds-i").innerHTML = I("Argent déjà mis de côté pour les révisions du moteur et de l'hélice. Il vient en déduction de la part usée.", "Fonds de réserve actuel");
    const manque = P.smoh == null || P.hsoh == null;          // pas 0 $ : inconnu tant que les heures manquent
    id("us-tot").innerHTML = manque ? `<span class="muted">heures à saisir</span>` : nf0.format(u.aConstituer) + " $";
    id("sum-rev").innerHTML = manque ? "heures à saisir" : `<b>${nf0.format(u.aConstituer)} $</b>`;
    id("us-tot-i").innerHTML = I({titre: "Réserve à rattraper", quoi: "Ce qui manque au fonds de réserve pour l'usure déjà faite : la réserve à l'heure ne le rattrapera pas.",
      calcul: "Part usée du moteur + part usée de l'hélice − fonds de réserve actuel. Ajoutée à l'argent immobilisé.",
      exemple: `${nf0.format(u.mot)} $ + ${nf0.format(u.hel)} $ − ${nf0.format(u.fonds)} $ = ${nf0.format(u.aConstituer)} $.`,
      source: `Le prix de l'heure ne change pas : la réserve reste à ${nf2.format(coutMot() / (P.tbo || 1))} $ par heure moteur pour le moteur.`}, "Réserve à rattraper"); }
}
id("pret-det").addEventListener("toggle", () => drawCapital());
[["c-conso", "galH"], ["c-prixl", "prixL"]].forEach(([i, k]) => { const e = id(i); e.value = P[k];
  e.addEventListener("input", () => { const x = lire(e); if (x == null) return; P[k] = x; draw(); });
  e.addEventListener("change", () => { if (!e.classList.contains("bad")) return; marque(e, false); e.value = P[k]; }); });
document.querySelectorAll("#mode-btn button").forEach(b => b.onclick = () => { P.mode = b.dataset.m; buildEditors(); draw(); });

id("methode").innerHTML = `<ul>
  <li><b>Structure de coûts</b> inspirée de Conklin &amp; de Decker : coûts <b>variables</b> (par heure), coûts <b>fixes</b> (par an), <b>investissement</b> à part. Leur découpage, pas leurs chiffres : chaque valeur de la fiche porte sa source et sa qualité.</li>
  <li><b>Budget d'heures :</b> membres × heures par membre, plafonné par la capacité (les heures en trop sont perdues et affichées). <b>Capacité</b> = (365 × (1 − météo %) − jours d'entretien) × plage horaire (h par jour)${CAPA ? "" : " (ici : plafond physique de la fiche)"} : un plafond technique, pas une prévision. <b>Heures facturées</b> : la demande est répartie par mois (saisonnalité) ; ce qui dépasse la capacité des fins de semaine (météo du mois, heures par jour ÷ blocage) est perdu, sauf la part reportée en semaine. Coûts, tarifs et marges partent de ces heures.</li>
  <li><b>Trois niveaux et un contrôle :</b> coût variable = coûts variables par heure ; tarif minimum d'exploitation = + coûts fixes ; tarif minimum investissement compris = + coût de l'investissement (dépréciation, intérêts moyens, coût d'opportunité sur l'apport) ; tarif minimum de trésorerie = coût variable + (fixes + paiement annuel du prêt) ÷ heures. Tarifs minimums aux heures prévues ; seuil en heures = coûts annuels du niveau ÷ marge sur coûts variables au tarif choisi. <b>Taux de marge</b> = tarif ÷ coût d'exploitation − 1 (pas le taux de marque).</li>
  <li><b>Heures :</b> heures facturées au compteur Hobbs${SRC ? " " + esc(SRC.match(/^[aeiouyhAEIOUYHÉ]/) ? "d'" + SRC : "de " + SRC) : ""}${EXCL ? " ; " + esc(EXCL) : ""}. Les heures non facturées (${nf1.format(HM_INSP ? hmInsp(DEFAUT.H) : DEFAUT.hmaint)} h/an) usent l'avion : leur coût est réparti sur les heures facturées.</li>
  <li><b>Marge sur coûts variables</b> = tarif − coûts variables payés par ${ORGn}. <b>Seuil</b> = fixes ÷ marge sur coûts variables. <b>Marge d'exploitation</b> = marge sur coûts variables × heures − fixes.</li>
  <li><b>Réserve moteur :</b> coût de révision ÷ TBO, en heures tach, convertie par le rapport tach / Hobbs. Inspections des 100 h ${LISSER ? "<b>lissées</b> : (heures tach ÷ 100 − 1) inspections par an, l'annuelle en remplaçant une" : "par paliers"}.</li>
  <li><b>Investissement :</b> base = valeur marchande (avion déjà acheté) ou coût d'acquisition = prix + travaux prévus + usure du moteur et de l'hélice + frais liés à l'achat + taxes non récupérables (projet d'achat) ; <b>révisions du moteur et de l'hélice</b> (en tête des travaux prévus) : part déjà usée = coût de révision × heures depuis la révision ÷ TBO (ou intervalle de l'hélice), le reste étant payé par la réserve à l'heure ; avion déjà acheté : part usée − fonds de réserve actuel, ajoutée à la valeur marchande ; chaque taxe (TPS, TVQ) porte sur les lignes cochées, le prix selon la provenance ; si l'acheteur est inscrit aux taxes, elles sont à avancer, pas un coût. Coût de l'investissement = base × dépréciation + (base − emprunt ou solde du prêt) × coût d'opportunité, soit l'apport en projet d'achat et l'argent immobilisé si l'avion est déjà acheté, + intérêts moyens (intérêts totaux ÷ durée). Prêt à mensualités constantes ; projet d'achat : emprunt nécessaire = coût d'acquisition − apport. Remboursement = paiement annuel − intérêts moyens.</li>
  <li><b>Carburant :</b> payé par le membre, hors des comptes ${ORGd} ; montré à part.</li>
  <li><b>Grille et question à l'envers :</b> calcul complet refait pour chaque case (pas une règle de trois) ; l'équivalent en membres divise les heures par les heures par membre (${nfp.format(DEFAUT.hp)} h dans la fiche).</li>
  <li><b>Stratégies :</b> 1) − rabais × tarif × heures de référence des mois choisis ${REF.length ? `(moyenne ${REF.join("-")}, ${AN} en cours exclu)` : "(historique à obtenir)"} + heures en plus × (tarif × (1 − rabais) − coût variable) ; 2) et 3) pilotes × heures par pilote × marge sur coûts variables ; 4) tarif moyen = somme (part des heures × tarif du bloc), comparé à la grille d'aujourd'hui.</li>
  ${ARRET.length ? `<li><b>Avion au sol :</b> heures de ${MOISL[ARRET[0]-1]} à ${MOISL[ARRET[ARRET.length-1]-1]} ${AN} comparées à la moyenne ${REF.join("-")} des mêmes mois, × marge sur coûts variables.</li>` : ""}
  ${MT.length ? `<li><b>Marché :</b> relevé de ${MT.length} tarifs${DATE_MAR ? " du " + esc(DATE_MAR) : ""}, 1 $ US = ${DEFAUT.taux.toLocaleString("fr-CA")} $ CA, carburant retiré des tarifs « tout compris ». Échantillon, pas un inventaire.</li>` : ""}
  <li><b>Sources :</b> fiche ${immat ? esc(immat) : "de l'avion"} (TOML)${SRC ? `, ${esc(SRC)} (heures, tarifs, pilotes ; aucune donnée nominative)` : ""}, calcul <code>calcul/moteur.js</code>, vérifié par une recette indépendante.</li></ul>`;

