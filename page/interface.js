// page/interface.js : info-bulles, en-tête, curseurs et onglets.
// ---------- sauvegarde des valeurs (07/12/2026, compte Wingchum 08/12/2026) ----------
// P et R gardés dans ce navigateur (une clé par fiche ; si la fiche change, on repart de la fiche),
// ou sur le compte Wingchum quand la page y est ouverte (DATA.stockage, voir page/stockage.js).
const empreinte = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const CLE = "calculateur-avion:" + (DEFAUT.immat || "exemple") + ":" + empreinte(JSON.stringify([{...DEFAUT, immat: undefined}, R0]))   // immat hors empreinte (08/12) : les valeurs gardées avant le champ restent reprises;
const envoyer = (url, etat) => fetch(url, {method: "PUT", credentials: "same-origin", keepalive: true,
  headers: {"Content-Type": "application/json"}, body: JSON.stringify({etat, version: VERSION})})
  .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); });
const STOCK = creerStockage({distant: DATA.stockage, cle: CLE, envoyer,
  local: (() => { try { return localStorage; } catch (e) { return null; } })()});
let REPRIS = false;
{ const x = OUVERT ? OUVERT : STOCK.charger();          // un fichier ouvert l'emporte sur ce qui était gardé
  if (x && x.P) { P = Object.assign(structuredClone(DEFAUT), x.P); R = Object.assign(structuredClone(R0), x.R || {}); REPRIS = !STOCK.distant && !OUVERT; } }
if (STOCK.distant) P.immat = DEFAUT.immat;            // dans Wingchum, l'immatriculation se règle dans Fleet (registre CCAR)
immat = P.immat || "";
let tSauve = 0;
const CALCULE = new Set(["H", "Hd", "HP"]);      // recalculés par heures(), pas saisis
const commeFiche = () => Object.keys(DEFAUT).every(k => CALCULE.has(k) || JSON.stringify(P[k]) === JSON.stringify(DEFAUT[k])) && JSON.stringify(R) === JSON.stringify(R0);
function sauverMaintenant(){ clearTimeout(tSauve);                  // rien de changé par rapport à la fiche : rien à garder
  const p = STOCK.sauver(commeFiche() ? null : {P, R});
  if (p) p.catch(() => bandeau("Modification non enregistrée sur votre compte.", "Réessayer", sauverMaintenant, 15000)); }
function sauver(){ clearTimeout(tSauve); tSauve = setTimeout(sauverMaintenant, STOCK.distant ? 1000 : 300); }
addEventListener("pagehide", sauverMaintenant);    // fenêtre fermée avant la fin du délai : on envoie quand même
// ---------- montants lisibles (07/12/2026) ----------
// Les cases de saisie deviennent du texte : « 150 000 » hors saisie, « 150000 » ou « 82,5 » pendant la saisie.
// .value rend toujours le nombre brut (« 150000 », « 82.5 ») : le reste du code lit les cases comme avant.
const VAL = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
const nfSaisie = new Intl.NumberFormat("fr-CA", {maximumFractionDigits: 6});
const brut = s => String(s).replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
function numerise(el){
  if (el.dataset.num || el.dataset.f === "annee" || el.dataset.k === "annee") return;
  el.dataset.num = "1"; el.type = "text"; el.autocomplete = "off"; el.spellcheck = false;
  const affiche = () => { const b = brut(VAL.get.call(el)), x = Number(b);
    if (document.activeElement !== el && b !== "" && isFinite(x)) VAL.set.call(el, nfSaisie.format(x)); };
  Object.defineProperty(el, "value", {configurable: true, get(){ return brut(VAL.get.call(el)); }, set(v){ VAL.set.call(el, v); affiche(); }});
  el.addEventListener("focus", () => VAL.set.call(el, brut(VAL.get.call(el)).replace(".", ",")));
  el.addEventListener("blur", affiche);
  // flèches ↑/↓ comme dans une case numérique : ±1 (Maj : ±10), sans passer sous le minimum
  el.addEventListener("keydown", e => { if (e.key !== "ArrowUp" && e.key !== "ArrowDown" || e.altKey || e.metaKey || e.ctrlKey) return;
    const x = Number(brut(VAL.get.call(el))); if (!isFinite(x)) return; e.preventDefault();
    const d = (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1), mn = el.getAttribute("min"), mx = el.getAttribute("max");
    let y = Math.round((x + d) * 1e6) / 1e6; if (mn !== null && y < +mn) y = +mn; if (mx !== null && y > +mx) y = +mx;
    VAL.set.call(el, String(y).replace(".", ",")); el.dispatchEvent(new Event("input", {bubbles: true})); });
  affiche(); }
const numeriseTout = r => r.querySelectorAll && r.querySelectorAll('input[type=number][inputmode=decimal]').forEach(numerise);
numeriseTout(document);
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return;
  if (n.matches('input[type=number][inputmode=decimal]')) numerise(n); else numeriseTout(n); }))).observe(document.body, {childList: true, subtree: true});
// bandeau en bas de l'écran, avec une action (Annuler, Repartir de la fiche) ; disparaît seul
let tBandeau = 0;
function bandeau(texte, action, faire, ms = 8000){ const b = id("bandeau"), bt = id("bandeau-b");
  id("bandeau-t").textContent = texte; bt.textContent = action; bt.onclick = () => { b.hidden = true; faire(); };
  b.hidden = false; clearTimeout(tBandeau); tBandeau = setTimeout(() => b.hidden = true, ms); }
// ---------- v4 : icône d'info-bulle, texte brut, point de qualité ----------
// I(tip) : petite icône « i » ; le détail (définition, source, formule, hypothèse) vit dans l'info-bulle, pas en clair.
const I = (tip, lab = "Explication") => !tip ? "" : typeof tip === "object" ? `<button type="button" class="i" ${tipAttrs(tip)}>i</button>`
  : `<button type="button" class="i" data-tip="${esc(tip)}" aria-label="${esc(lab)} : ${esc(tip)}">i</button>`;
// v5.7 (pilote) : info-bulle structurée. Sections facultatives : C'est quoi · Calcul · Exemple (chiffres de la page) · source.
const TIP_SEC = [["quoi", "C'est quoi"], ["calcul", "Calcul"], ["exemple", "Exemple"]];
const tipHtml = o => (o.titre ? `<b class="tt">${esc(o.titre)}</b>` : "") +
  TIP_SEC.filter(([k]) => o[k]).map(([k, h]) => `<span class="th">${h}</span><span class="tb">${esc(o[k]).replace(/(\d) (\$|%|h\b)/g, "$1&nbsp;$2").replace(/\n/g, "<br>")}</span>`).join("") +
  (o.source ? `<small class="ts">${esc(o.source)}</small>` : "");
const tipTexte = o => [o.titre, ...TIP_SEC.filter(([k]) => o[k]).map(([k, h]) => `${h} : ${o[k]}`), o.source].filter(Boolean).join("\n");
const tipAttrs = o => `data-tip="${esc(tipTexte(o))}" data-tiph="${esc(tipHtml(o))}" aria-label="${esc(tipTexte(o))}"`;
function majTip(btn, o){ if (!btn) return; const t = tipTexte(o); btn.dataset.tip = t; btn.dataset.tiph = tipHtml(o); btn.setAttribute("aria-label", t); if (tipOwner === btn) showFor(btn); }
const plain = s => { const d = document.createElement("div"); d.innerHTML = s; return d.textContent.replace(/[ \t]+/g, " ").trim(); };
const QUAL_LIB = {mesure:"mesuré", estime:"estimé", reference:"référence publiée", devis:"devis", manquant:"à obtenir"};

// ---------- en-tête ----------
// avertissement (07/12/2026) : en haut (mention courte), en bas de chaque onglet et dans le rapport imprimé
const AVERT = "Les résultats de ce calculateur sont fournis à titre indicatif seulement. Ils reposent sur des hypothèses et des valeurs à vérifier, et peuvent contenir des erreurs de calcul, de formulation ou de méthode. Ils ne constituent pas un conseil financier, fiscal, comptable ou juridique, ni une recommandation d'achat, de financement ou de tarification. Avant toute décision, vérifiez les chiffres et consultez un professionnel qualifié. L'auteur ne peut être tenu responsable de l'usage qui en est fait ni des décisions prises sur cette base.";
id("avert").innerHTML = `Résultats à titre indicatif, pas un conseil financier${I(AVERT, "Avertissement")}`;   // une ligne (07/12/2026) ; texte complet en info-bulle et dans le rapport imprimé
// titre et sous-titre suivent l'immatriculation saisie (onglet 1, 08/12/2026) : drawEntete(), appelée par draw()
let entete = null;
function drawEntete(){
  immat = P.immat || "";
  const champ = id("immat-in"); if (champ && document.activeElement !== champ) champ.value = immat;
  if (entete === immat) return; entete = immat;
  document.title = immat ? `${immat} : coûts et rentabilité` : "Coûts et rentabilité d'un avion";
  const type = F.avion.type || "", court = type.split(/[,(]/)[0].trim();
  const tip = [type, F.avion.base ? `Base : ${F.avion.base}.` : "", "Montants en dollars canadiens hors taxes (HT : sans TPS ni TVQ, que l'exploitant récupère).",
    `Heures facturées au compteur Hobbs${SRC ? ", relevées dans " + SRC : ""}${EXCL ? " ; " + EXCL : ""}.`].filter(Boolean).join("\n");
  id("soustitre").innerHTML = `<span>${immat ? `<b>${esc(immat)}</b> · ` : ""}${esc(court)}${F.avion.base ? " · " + esc(F.avion.base) : ""} · <span class="nw">$ CA HT${I(tip, "L'avion et les unités")}</span></span>` +
    `<span class="indic">À titre indicatif${I(AVERT, "Avertissement")}</span>`; }
drawEntete();
// pied : la fiche d'où partent les valeurs (pas l'immatriculation saisie)
id("foot").innerHTML = `${DEFAUT.immat ? "Fiche " + esc(DEFAUT.immat) : "Fiche d'exemple, valeurs à remplacer"} · structure de coûts inspirée de Conklin &amp; de Decker · calculateur-club-avion v${VERSION}<br>` +
  `<a href="#methode" data-tab="methode">Méthode et sources</a> · Un outil proposé par <a href="https://wingchum.ca" rel="noopener">Wingchum</a> · <a href="https://github.com/nicolasdelaby/calculateur-club-avion" rel="noopener">code source sur GitHub</a> (licence CC BY-NC 4.0)`;

// ---------- curseurs ----------
const rt = id("r-t");
function syncCtl(){ [["m-n","m-r","mb"],["hp-n","hp-r","hp"]].forEach(([n, r, key]) => {
    id(n).value = +P[key].toFixed(2); if (+id(r).max < P[key]) id(r).max = P[key]; id(r).value = P[key]; });
  if (CAPA) [["c-m","cm"],["c-x","cx"],["c-j","cj"]].forEach(([n, key]) => id(n).value = +P[key].toFixed(2));
  if (AVEC_PT) [["c-b","bl"],["c-f","pfs"],["c-r","rep"]].forEach(([n, key]) => id(n).value = +P[key].toFixed(2));
  borne(rt, P.t); rt.value = P.t; id("t-n").value = Math.round(P.t); syncTm(); id("c-conso").value = P.galH; id("h-n").value = Math.round(P.mb * P.hp); id("c-prixl").value = P.prixL; document.querySelectorAll("input.bad").forEach(x => marque(x, false)); }
// taux de marge (% des coûts fixes + variables, hors investissement ; H54) et tarif : deux poignées pour un même prix
const coutRevient = () => calc(P.H, P.t).coutH;     // H54 (06/12/2026) : marge sur coûts fixes + variables, hors investissement
function syncTm(from){ const tm = (P.t / coutRevient() - 1) * 100;
  if (from !== "n") { id("tm-n").value = +tm.toFixed(1); marque(id("tm-n"), false); } if (from !== "r") { borne(id("tm-r"), tm); id("tm-r").value = tm; } }
// M2 — saisie invalide : case en erreur, le calcul garde la dernière valeur valide, la case la reprend en sortant
function marque(t, bad){ t.classList.toggle("bad", bad); if (bad) { t.setAttribute("aria-invalid", "true"); t.title = "Valeur invalide : la dernière valeur valide est gardée"; } else { t.removeAttribute("aria-invalid"); t.removeAttribute("title"); } }
function lire(t, {min = 0, strict = false, max = Infinity} = {}){
  const x = t.validity && t.validity.badInput ? NaN : parseFloat(String(t.value).replace(",", "."));
  const ok = t.value !== "" && isFinite(x) && (strict ? x > min : x >= min) && x <= max;
  marque(t, !ok); return ok ? x : null; }
const borne = (r, x) => { if (+r.max < x) r.max = Math.ceil(x); if (+r.min > x) r.min = Math.floor(x); };
document.addEventListener("change", e => { const t = e.target; if (!t.classList || !t.classList.contains("bad")) return;
  marque(t, false);
  if (t.dataset.k) syncRow(t.dataset.k); else if (t.dataset.l) t.value = P[t.dataset.l][+t.dataset.i][t.dataset.f]; else syncCtl(); });
if (!CAPA) id("capa-lk").hidden = true;
// fenêtre « capacité maximum » : l'info-bulle passe dans la fenêtre pendant qu'elle est ouverte (sinon elle resterait dessous)
{ const dl = id("dlg-capa"), ferme = () => dl.close();
  id("bande-tout").onclick = () => { BANDE_TOUT = !BANDE_TOUT; draw(); };
  id("capa-open").onclick = () => { dl.appendChild(id("tip")); dl.showModal(); };
  id("capa-close").onclick = ferme; id("capa-ok").onclick = ferme;
  dl.addEventListener("click", e => { if (e.target === dl) ferme(); });          // clic à côté de la fenêtre
  dl.addEventListener("close", () => document.body.appendChild(id("tip"))); }
if (!AVEC_PT) { id("pt-set").hidden = true; id("row-b").hidden = true; }
function bind(n, r, key){
  id(n).oninput = () => { const x = lire(id(n), {strict: true}); if (x == null) return; P[key] = x; borne(id(r), x); id(r).value = x; draw(); };
  id(r).oninput = () => { P[key] = +id(r).value; id(n).value = P[key]; draw(); };
}
bind("m-n", "m-r", "mb"); bind("hp-n", "hp-r", "hp");
const LIM_C = {cm: {max: 99}, cx: {max: 364}, cj: {strict: true, max: 24}, bl: {strict: true}, pfs: {max: 100}, rep: {max: 100}};
[["c-m","cm"],["c-x","cx"],["c-j","cj"],["c-b","bl"],["c-f","pfs"],["c-r","rep"]].forEach(([n, key]) => id(n).oninput = () => { const x = lire(id(n), LIM_C[key]); if (x == null) return; P[key] = x; draw(); });
rt.oninput = () => { P.t = +rt.value; id("t-n").value = P.t; draw(); };
id("t-n").oninput = () => { const x = lire(id("t-n"), {strict: true}); if (x == null) return; P.t = x; borne(rt, x); rt.value = x; draw(); };
const setTm = (x, from) => { P.t = coutRevient() * (1 + x / 100); id("t-n").value = Math.round(P.t); borne(rt, P.t); rt.value = P.t; marque(id("t-n"), false); draw(from); };
id("tm-n").oninput = () => { const x = lire(id("tm-n"), {min: -100, strict: true}); if (x == null) return; setTm(x, "n"); };
id("tm-r").oninput = () => setTm(+id("tm-r").value, "r");
// 07/12/2026 : heures prévues réglées directement (case, curseur, ou case de la bande) ; le nombre de membres ne change pas
const setH = h => { if (!(P.mb > 0)) P.mb = 1; P.hp = h / P.mb; draw(); };
id("h-n").oninput = () => { const x = lire(id("h-n"), {strict: true}); if (x == null) return; setH(x); };
id("h-r").oninput = () => { id("h-n").value = +id("h-r").value; setH(+id("h-r").value); };
id("h-back").onclick = () => { P.mb = DEFAUT.mb; P.hp = DEFAUT.hp; syncCtl(); draw(); };
id("sec-cout-h").addEventListener("click", e => { if (e.target.closest(".bande-pli")) { BANDE_OUV = !BANDE_OUV; id("sec-cout-h").classList.toggle("ouvert", BANDE_OUV); drawPrix(); id("cout-h").querySelector(".bande-pli")?.focus(); return; }
  const b = e.target.closest("[data-hs]"); if (!b) return; id("h-n").value = +b.dataset.hs; setH(+b.dataset.hs); });
document.querySelectorAll("details.pli").forEach(d => d.addEventListener("toggle", () => { if (d.open) draw(); }));
id("t-stat").addEventListener("click", e => { if (e.target.id !== "sug-ok" || PSUG == null) return; P.t = PSUG; id("t-n").value = PSUG; marque(id("t-n"), false); draw(); });
// « Valeurs de départ » : tout revient à la fiche, avec « Annuler » pendant quelques secondes
const reconstruire = () => { syncCtl(); buildStrats(); buildEditors(); draw(); };
id("reset").onclick = () => { const avant = {P: structuredClone(P), R: structuredClone(R)};
  P = structuredClone(DEFAUT); R = structuredClone(R0); reconstruire();
  bandeau("Valeurs de la fiche remises partout.", "Annuler", () => { P = avant.P; R = avant.R; reconstruire(); }); };

// ---------- onglets (clavier : flèches, Début, Fin ; adresse #slug pour un lien direct) ----------
// v5 : Capital → Coûts fixes → Coûts variables → Heures et prix ; les adresses v3 et v4 mènent à la bonne section.
const ALIAS = {couts:["couts-fixes","sec-fixes"], essentiel:["heures-prix","sec-cout-h"], heures:["heures-prix","sec-cout-h"],
  prix:["heures-prix","sec-niveaux"], scenarios:["heures-prix","sec-grid"], strategies:["heures-prix","sec-strat"],
  financement:["capital","sec-fin"], indicateurs:["suivi","sec-ind"], historique:["suivi","sec-hist"], methode:[null,"sec-methode"], annexes:[null,"sec-methode"]};   // ex-onglet Annexes : la méthode est en pied de page
// H67 (06/12/2026) : modèle 100 % standard, même présentation quel que soit l'avion : rien de propre à une fiche
// (onglets Marché et Suivi, leviers commerciaux, médiane du marché). false les remet.
const STANDARD = true;
const SANS = {marche: !MT.length || PUB || STANDARD, suivi: PUB || STANDARD};
// impression : un onglet masqué ne s'imprime pas ; chaque onglet imprimé porte son titre (data-titre)
document.querySelectorAll("[role=tab]").forEach(t => { if (SANS[t.dataset.slug]) { t.hidden = true; id(t.getAttribute("aria-controls")).classList.add("off"); } });
const TABS = [...document.querySelectorAll("[role=tab]")].filter(t => !t.hidden);
// étapes numérotées dans l'ordre du budget, « Suivant → » en bas de chacune
const STEPS = TABS.filter(t => t.hasAttribute("data-step"));
TABS.forEach(t => id(t.getAttribute("aria-controls")).dataset.titre = (STEPS.includes(t) ? `${STEPS.indexOf(t) + 1}. ` : "") + t.textContent.trim());
STEPS.forEach((t, i) => { t.insertAdjacentHTML("afterbegin", `<span class="num" aria-hidden="true">${i + 1}</span>`);
  const nx = STEPS[i + 1]; if (!nx) return;
  const d = document.createElement("div"); d.className = "next no-print";
  d.innerHTML = `<button type="button">Suivant : ${esc(nx.textContent.replace(/^\d+/, ""))} →</button>`;
  d.querySelector("button").onclick = () => { selectTab(nx, false); nx.parentNode.scrollIntoView({block:"start"}); };
  id(t.getAttribute("aria-controls")).appendChild(d); });
function selectTab(tab, focus = true, majAdresse = true){
  TABS.forEach(t => { const on = t === tab; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
    id(t.getAttribute("aria-controls")).hidden = !on; });
  id("go-tarif").hidden = tab.dataset.slug === "heures-prix";      // porte d'entrée (07/12/2026)
  id("avert").hidden = tab.dataset.slug === "recap";                // le Récap a déjà l'avertissement complet
  if (focus) tab.focus();
  const bar = tab.parentNode, r = tab.getBoundingClientRect(), rb = bar.getBoundingClientRect();
  if (r.left < rb.left || r.right > rb.right) bar.scrollLeft += r.left - rb.left - 24;
  if (majAdresse && location.hash !== "#" + tab.dataset.slug) history.replaceState(null, "", "#" + tab.dataset.slug);
  hideTT(); drawCharts();
}
const tabSlug = slug => TABS.find(t => t.dataset.slug === slug);
function goSlug(slug, scroll){
  if (ALIAS[slug] && !ALIAS[slug][0]) { const d = id("methode-det"); d.open = true; d.scrollIntoView({block:"start"}); return true; }
  const a = ALIAS[slug], t = tabSlug(a ? a[0] : slug); if (!t) return false;
  selectTab(t, false, !a);
  if (a) { const s = id(a[1]); if (!s || s.hidden) { if (scroll) t.parentNode.scrollIntoView({block:"start"}); return true; }
    const d = s.querySelector("details"); if ((a[1] === "sec-methode" || a[1] === "sec-strat") && d) d.open = true;
    const pd = s.closest("details"); if (pd) pd.open = true;
    s.scrollIntoView({block:"start"}); }
  else if (scroll) t.parentNode.scrollIntoView({block:"start"});
  return true;
}
TABS.forEach((t, i) => {
  t.addEventListener("click", () => selectTab(t, false));
  t.addEventListener("keydown", e => {
    let j = null;
    if (e.key === "ArrowRight") j = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") j = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") j = 0; else if (e.key === "End") j = TABS.length - 1;
    if (j != null) { e.preventDefault(); selectTab(TABS[j]); }
  });
});
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("a[data-tab]");
  if (a) { e.preventDefault(); goSlug(a.dataset.tab, true); } });
addEventListener("hashchange", () => goSlug(location.hash.slice(1), false));

// ---------- info-bulles (survol, toucher, clavier ; maintenues dans l'écran) ----------
const tip = id("tip");
let tipOwner = null;
function placeTip(x, y, below = 14, ax = null){
  tip.style.left = "0px"; tip.style.top = "0px";             // mesurer à gauche : sinon la largeur dépend de l'ancienne position
  const w = tip.offsetWidth, h = tip.offsetHeight;
  const left = Math.min(Math.max(8, x), innerWidth - w - 8);
  let top = y + below, side = "below"; if (top + h > innerHeight - 8) { top = Math.max(8, y - h - (ax != null ? 32 : 10)); side = "above"; }
  tip.style.left = left + "px"; tip.style.top = top + "px"; tip.dataset.side = side;
  if (ax != null) tip.style.setProperty("--ax", Math.min(Math.max(14, ax - left), w - 14) + "px");
}
function showTT(ev, html){ tipOwner = "chart"; tip.classList.remove("t", "s"); tip.innerHTML = html; tip.style.opacity = 1; placeTip(ev.clientX + 12, ev.clientY, 12); }
function showTTat(node, html){ tipOwner = "chart"; tip.classList.remove("t", "s"); tip.innerHTML = html; tip.style.opacity = 1; const r = node.getBoundingClientRect(); placeTip(r.left, r.bottom, 6); }
function hideTT(){ tip.style.opacity = 0; tipOwner = null; }
function showFor(a){ tipOwner = a; tip.classList.add("t"); tip.classList.toggle("s", !!a.dataset.tiph);
  if (a.dataset.tiph) tip.innerHTML = a.dataset.tiph; else tip.textContent = a.dataset.tip; tip.style.opacity = 1;
  const r = a.getBoundingClientRect(); placeTip(r.left + r.width / 2 - 24, r.bottom, 10, r.left + r.width / 2); }
document.addEventListener("pointerover", e => { const a = e.target.closest && e.target.closest("[data-tip]");
  if (a && e.pointerType === "mouse") showFor(a); });
document.addEventListener("pointerout", e => { const a = e.target.closest && e.target.closest("[data-tip]");
  if (a && e.pointerType === "mouse" && tipOwner === a && !a.contains(e.relatedTarget)) hideTT(); });
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("[data-tip]");
  if (a) { if (a.tagName === "ABBR" || a.closest("summary")) e.preventDefault(); if (tipOwner === a && e.pointerType !== "mouse") hideTT(); else showFor(a); }
  else if (tipOwner && tipOwner !== "chart") hideTT(); });
document.addEventListener("focusin", e => { if (e.target.matches && e.target.matches("[data-tip]")) showFor(e.target); });
document.addEventListener("focusout", e => { if (tipOwner === e.target || tipOwner === "chart") hideTT(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") hideTT(); });
addEventListener("scroll", () => { if (tipOwner) hideTT(); }, {passive:true});
const key = col => `<span class="k" style="background:${col}"></span>`;

