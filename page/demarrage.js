// page/demarrage.js : tableau de bord des heures, redessin de la page et démarrage.
// =====================================================================
function drawCtl(){
  const cap = capacite(), over = cap != null && P.Hd > cap + 1e-9, c = calc(P.H, P.t), perd = P.HP.p >= 0.5;
  id("o-H").textContent = nf0.format(P.Hd) + " h/an";
  if (AVEC_PT) { const idle = !perd && !over; id("pt-set").classList.toggle("idle", idle);
    let x = null; if (idle) for (let h = 10; h <= 20000; h += 10) if (volees(h).p > 0.5) { x = h; break; }
    id("pt-note").textContent = idle ? (x ? `sans effet sous ≈ ${nf0.format(x)} h` : "sans effet") : ""; }
  { const st = id("chk-s"), d = id("chk-d"); id("chk").hidden = cap == null;
    const occ = cap ? P.Hd / cap * 100 : 0, cls = over ? "ko" : perd ? "lim" : "ok";
    st.className = "st " + cls; st.textContent = over ? "✕ Sur capacité" : perd ? "≈ À la limite" : "✓ Sous capacité";
    d.textContent = perd ? `−${nf0.format(P.HP.p)} h` : `${nf0.format(occ)} %`;
    id("chk-i").innerHTML = I(`${over ? `Les membres demandent ${nf0.format(P.Hd)} h, plus que la capacité de l'avion (${nf0.format(cap)} h).` : perd ? `Les fins de semaine sont pleines : une partie des heures demandées est perdue.` : `L'avion a de la place : aucune heure perdue. Occupation : ${nf0.format(P.Hd)} h demandées ÷ ${nf0.format(cap || 0)} h de capacité = ${nf0.format(occ)} %.`}\nHeures réellement facturées : ${nf0.format(P.Hd)} h demandées − ${nf0.format(P.HP.p)} h perdues quand l'avion est déjà réservé = ${nf0.format(P.H)} h. C'est ce chiffre qui sert aux coûts, aux tarifs et aux scénarios.`, "Vérification"); }
  const ii = (e, x, d) => id(e).innerHTML = I(`${d}${x && x.note ? "\nSource (fiche) : " + x.note + "." : ""}`, "Explication");
  if (CAPA) {
    ii("i-m", CAPA.meteo_pct || CAPA.jours_meteo, `Part de l'année où la météo empêche de voler à vue, surtout l'hiver.`);
    ii("i-x", CAPA.jours_maintenance, `Jours où l'avion est immobilisé à l'atelier : inspections des 100 h et annuelle.`);
    ii("i-j", CAPA.heures_par_jour, `Heures de la journée où les membres réservent vraiment l'avion. L'avion peut voler de nuit, mais personne ne part au milieu de la nuit.`); }
  if (AVEC_PT) {
    ii("i-b", PT.blocage, `Une heure facturée occupe plus d'une heure de réservation : préparation, plein, attente, battement entre deux membres.`);
    ii("i-f", PT.part_fin_semaine_pct, `Part des heures facturées du vendredi au dimanche.`);
    ii("i-r", PT.report_pct, `Quand la fin de semaine est pleine, une partie des membres refusés vole un autre jour ; les autres ne volent pas.`); }
  const nm = BUD.membres && BUD.membres.note, nh = BUD.heures_par_membre && BUD.heures_par_membre.note;
  id("cap-box").hidden = cap == null;
  // onglet 4 : résumé de la capacité maximum, au-dessus de ses réglages
  { const S = seuilsCap(); if (S) { const e = etatCap(P.Hd, S);
    id("capa-res").innerHTML = `<span>Capacité maximum : <b>${nf0.format(S.cap)} h</b> facturées par an</span>` +
      (AVEC_PT ? `<span>Fins de semaine pleines dès ≈ <b>${nf0.format(S.we)} h</b></span>` : "") +
      `<span>Heures prévues : <b>${nf0.format(P.Hd)} h</b> <i class="sw" style="background:var(${ETAT_CAP[e][1]});width:14px;height:4px;vertical-align:middle"></i> ${ETAT_CAP[e][0].toLowerCase()}</span>`; } }
  const depasse = over ? `\nLe budget (${nf0.format(P.Hd)} h) dépasse la capacité : les heures en trop sont perdues, le calcul part des ${nf0.format(P.H)} h facturées.` : "";
  if (cap != null) {
    id("o-cap").textContent = nf0.format(cap) + " h/an";
    if (CAPA) id("c-mj").textContent = `≈ ${nf0.format(365 * P.cm / 100)} j`;
    const notes = "";
    id("cap-i").innerHTML = I(CAPA ? `Ce que l'avion peut facturer au plus dans l'année : un plafond technique, pas une prévision.\nJours où il peut voler : 365 j × (1 − ${nfp.format(P.cm)} % de mauvaise météo) − ${nfp.format(P.cx)} j au sol = ${nf0.format(joursVol())} j.\nHeures de réservation possibles : ${nf0.format(joursVol())} j × ${nfp.format(P.cj)} h = ${nf0.format(capCal())} h.${AVEC_PT ? `\nHeures facturées : ${nf0.format(capCal())} h ÷ ${nfp.format(P.bl)} h réservées par heure facturée = ${nf0.format(cap)} h.` : ""}\n« régler » : les réglages de la capacité.${depasse}` : `Plafond physique de la fiche : ${nf0.format(cap)} heures facturées par an.${depasse}`, "Capacité de l'avion");
  }
  id("reset").title = "Revenir aux valeurs de la fiche"; id("reset").setAttribute("aria-label", "Revenir aux valeurs de la fiche");
}
const heures = heuresRetenues;
function drawCharts(){ heures(); drawPointes(); drawJauge(calc(P.H, P.t)); drawCout(); drawGrid(); drawCapital(); drawStrats(); drawHist(); drawMarche(); drawRecap(); drawMobile(); }
function draw(from){ drawEntete(); heures(); syncTm(from); drawPointes(); drawCtl(); drawPrix(); drawB1(); drawCout(); drawSit(); drawGrid(); drawRetour(); drawStrats(); drawInds(); drawHist(); drawMarche(); drawEditors(); drawCapital(); tipsEditeurs(); drawRecap(); drawMobile(); sauver(); }
syncCtl(); buildStrats(); buildEditors(); draw();
if (REPRIS) bandeau("Vos valeurs de la dernière visite sont reprises.", "Repartir de la fiche", () => id("reset").click(), 10000);
// ouverte depuis Wingchum : lien de retour vers la liste des avions
if (DATA.stockage && DATA.stockage.retour) { const a = document.createElement("a");
  a.href = DATA.stockage.retour; a.className = "retour"; a.textContent = "← Mes avions";
  document.querySelector("header.hd").prepend(a); }
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () => draw());   // couleurs des graphiques
// thème : automatique (système) → clair → sombre ; le choix est gardé dans le navigateur
{ const b = id("theme"), H = document.documentElement, ORDRE = ["auto", "light", "dark"];
  const NOM = {auto: "◐ Automatique", light: "☀ Clair", dark: "☾ Sombre"};
  // barre du navigateur sur téléphone : même couleur que le haut de la page, y compris quand le thème est forcé
  const BARRE = {light: "#f6f6f4", dark: "#0f0f0f"}, metas = document.querySelectorAll('meta[name="theme-color"]');
  const montre = () => { const t = H.dataset.theme || "auto"; b.innerHTML = `<span aria-hidden="true">${NOM[t].slice(0, 1)}</span><span class="bl"> ${NOM[t].slice(2)}</span>`;
    metas.forEach(m => m.content = t === "auto" ? (m.media.includes("dark") ? BARRE.dark : BARRE.light) : BARRE[t]);
    b.title = "Thème de la page : " + NOM[t].slice(2).toLowerCase() + " (cliquer pour changer)"; b.setAttribute("aria-label", b.title); };
  b.addEventListener("click", () => { const t = ORDRE[(ORDRE.indexOf(H.dataset.theme || "auto") + 1) % 3];
    if (t === "auto") delete H.dataset.theme; else H.dataset.theme = t;
    try { t === "auto" ? localStorage.removeItem("theme") : localStorage.setItem("theme", t); } catch (e) {}
    montre(); draw(); });
  montre(); }
id("imprimer").addEventListener("click", () => print());
// ---------- fichier : enregistrer, ouvrir (sans compte), exporter pour Excel (08/12/2026) ----------
const telecharger = (nom, contenu, type) => { const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contenu], {type})); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  id("fichier").open = false; };
id("f-enr").onclick = () => telecharger(nomFichier({avion: {immatriculation: immat}}), versFichier({fiche: F, P: commeFiche() ? null : P, R, version: VERSION}), "application/json");
document.addEventListener("click", e => { if (!e.target.closest("#fichier")) id("fichier").open = false; });   // menu fermé par un clic ailleurs
document.addEventListener("keydown", e => { if (e.key === "Escape" && id("fichier").open) { id("fichier").open = false; id("fichier").querySelector("summary").focus(); } });
if (DATA.stockage) id("f-ouv").hidden = true;
// immatriculation (onglet 1) : écrite comme au carnet Wingchum ; dans Wingchum, réglée dans Fleet (lecture seule ici)
{ const c = id("immat-in");
  if (DATA.stockage) { c.readOnly = true; c.title = "L'immatriculation se règle dans Fleet, la liste de vos avions."; }
  c.addEventListener("change", () => { const n = normaliserImmat(c.value); c.value = n; if (n === (P.immat || "")) return; P.immat = n; draw(); }); }          // dans Wingchum, un fichier s'importe depuis la liste des avions
id("f-ouv").onclick = () => id("f-in").click();
id("f-in").onchange = async () => { const f = id("f-in").files[0]; id("f-in").value = ""; if (!f) return;
  try { const o = lireFichier(await f.text());
    try { const M2 = creerMoteur(o.fiche); M2.avec(Object.assign(structuredClone(M2.DEFAUT), o.P || {})).heures(); }   // le moteur doit pouvoir le lire
    catch (e) { throw new Error("Fichier illisible par le calculateur."); }
    sessionStorage.setItem("calculateur-avion:ouvrir", JSON.stringify(o)); location.reload();
  } catch (e) { id("fichier").open = false; bandeau(e.message, "OK", () => {}); } };
id("f-csv").onclick = () => telecharger(nomFichier({avion: {immatriculation: immat}}).replace(".calcul.json", ".csv"), versCsv(lignesExcel()), "text/csv;charset=utf-8");
if (OUVERT) bandeau(immat ? "Fichier ouvert : " + immat + "." : "Fichier ouvert.", "Fermer le fichier", () => location.reload(), 10000);
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(drawCharts, 120); });
// impression : tous les onglets s'affichent ; graphiques redessinés à la largeur du papier
// impression : le rapport d'une ou deux pages (page/rapport.js) remplace les onglets
addEventListener("beforeprint", rapport);
{ const s = location.hash.slice(1); if (s) goSlug(s, false); }
