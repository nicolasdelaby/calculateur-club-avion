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
// Export pour Excel (fr-CA) : BOM UTF-8 (accents), « ; » entre colonnes, virgule décimale, 2 décimales au plus, sans séparateur de milliers.
// Un seul sens : Excel réécrit nombres, dates et encodage à sa façon ; pour rouvrir un calcul, c'est le fichier ci-dessus.
function versCsv(lignes){
  const cel = x => x == null ? "" : typeof x === "number" ? (Math.round(x * 100) / 100).toString().replace(".", ",")
    : /[;"\r\n]/.test(String(x)) ? '"' + String(x).replace(/"/g, '""') + '"' : String(x);
  return "\ufeff" + lignes.map(l => l.map(cel).join(";")).join("\r\n") + "\r\n"; }
// Immatriculation écrite comme dans le carnet Wingchum (packages/logbook normalizeRegistration) : même clé pour relier
// un calcul et les vols d'un avion. Majuscules ; tirets typographiques (macOS) ramenés à « - » ; marque canadienne
// (lettre de groupe F, G ou I + 3 lettres) sans préfixe ou sans tiret → « C-XXXX ». Le reste (N12345…) tel quel.
function normaliserImmat(x){
  const s = String(x || "").replace(/[\u2010-\u2015\u2212]/g, "-").trim().toUpperCase();
  if (s.startsWith("C-")) return s;
  if (/^C[FGI][A-Z]{3}$/.test(s)) return "C-" + s.slice(1);
  if (/^[FGI][A-Z]{3}$/.test(s)) return "C-" + s;
  return s; }
if (typeof module !== "undefined") module.exports = {versFichier, lireFichier, nomFichier, versCsv, normaliserImmat};
