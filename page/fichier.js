// page/fichier.js : le fichier d'un calcul, pour le garder sans compte et le rouvrir plus tard (ou l'importer dans Fleet).
// JSON lisible : {format, version, fiche, reglages: {P, R}} ; la fiche telle quelle, les réglages tels que la page les tient.
const FORMAT = "calculateur-avion";
function versFichier({fiche, P, R, version}){
  return JSON.stringify({format: FORMAT, version, fiche, reglages: P ? {P, R: R || {}} : null}, null, 2) + "\n"; }
function lireFichier(texte){
  let o; try { o = JSON.parse(texte); } catch (e) { o = null; }
  if (!o || o.format !== FORMAT) throw new Error("Ce n'est pas un fichier du calculateur.");
  const f = o.fiche, obj = x => x && typeof x === "object" && !Array.isArray(x);
  if (!obj(f) || !obj(f.avion) || !obj(f.fixes) || !obj(f.variables) || !obj(f.variables.par_heure))
    throw new Error("Fichier du calculateur, mais fiche incomplète.");
  const r = obj(o.reglages) && obj(o.reglages.P) ? o.reglages : null;
  return {fiche: f, P: r ? r.P : null, R: r ? (r.R || {}) : null, version: o.version || ""}; }
const nomFichier = fiche => ((fiche.avion && fiche.avion.immatriculation) || "avion").replace(/[^\w.-]+/g, "-") + ".calcul.json";
if (typeof module !== "undefined") module.exports = {versFichier, lireFichier, nomFichier};
