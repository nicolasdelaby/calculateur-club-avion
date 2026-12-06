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
function drawCharts(){ heures(); drawPointes(); drawJauge(calc(P.H, P.t)); drawCout(); drawGrid(); drawCapital(); drawStrats(); drawHist(); drawMarche(); }
function draw(from){ heures(); syncTm(from); drawPointes(); drawCtl(); drawPrix(); drawB1(); drawCout(); drawSit(); drawGrid(); drawRetour(); drawStrats(); drawInds(); drawHist(); drawMarche(); drawEditors(); drawCapital(); tipsEditeurs(); }
syncCtl(); buildStrats(); buildEditors(); draw();
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () => draw());   // couleurs des graphiques
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(drawCharts, 120); });
// impression : tous les onglets s'affichent ; graphiques redessinés à la largeur du papier
addEventListener("beforeprint", drawCharts);
addEventListener("afterprint", drawCharts);
{ const s = location.hash.slice(1); if (s) goSlug(s, false); }
