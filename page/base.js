// page/base.js : la fiche, les formats de nombres, le glossaire, le calcul (calcul/moteur.js) et l'historique.
"use strict";
const DATA = /*__DATA__*/null;
// fichier ouvert (page/fichier.js) : posé dans sessionStorage puis page rechargée ; il remplace la fiche de la page, une fois
const OUVERT = (() => { try { const s = sessionStorage.getItem("calculateur-avion:ouvrir");
  if (s) { sessionStorage.removeItem("calculateur-avion:ouvrir"); return JSON.parse(s); } } catch (e) {} return null; })();
const F = (OUVERT && OUVERT.fiche) || DATA.fiche, MT = DATA.marche || [];
const VERSION = "5.81";                                        // version de la page : pied de page, envoi au compte Wingchum
// les notes de la fiche gardent la trace des décisions, ex. « (H41, 06/12/2026) » : utile au projet, pas au lecteur
(function sansTrace(o){ if (!o || typeof o !== "object") return;
  for (const k in o) { if (k === "note" && typeof o[k] === "string") o[k] = o[k].replace(/\s*\(H\d+[^)]*\)/g, ""); else sansTrace(o[k]); } })(F);
const v = x => (x && typeof x === "object" && "valeur" in x) ? x.valeur : x;
const q = x => (x && typeof x === "object" && x.qualite) || "";
const nf0 = new Intl.NumberFormat("fr-CA",{maximumFractionDigits:0});
const nf1 = new Intl.NumberFormat("fr-CA",{minimumFractionDigits:1,maximumFractionDigits:1});
const nfp = new Intl.NumberFormat("fr-CA",{maximumFractionDigits:1});
const $ = (n,d=0) => (d ? nf1 : nf0).format(n) + "\u00a0$";
const sg = n => (n >= 0 ? "+" : "−") + nf0.format(Math.abs(Math.round(n))) + " $";
const sgn = (n, f = nf0) => (n > 0 ? "+" : n < 0 ? "−" : "") + f.format(Math.abs(n));
const r100 = n => Math.round(n / 100) * 100, r50 = n => Math.round(n / 50) * 50;
const id = s => document.getElementById(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const MOIS = ["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
const MOISL = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const MOIS1 = ["J","F","M","A","M","J","J","A","S","O","N","D"];

// ---------- glossaire : une info-bulle sur chaque sigle ou terme ----------
const GL = {
  "HT": "Hors taxes : sans TPS ni TVQ. L'exploitant récupère ces taxes, elles ne sont pas un coût.",
  "TPS": "Taxe fédérale sur les produits et services (5 %).",
  "TVQ": "Taxe de vente du Québec (9,975 %).",
  "TTC": "Toutes taxes comprises (TPS + TVQ).",
  "Hobbs": "Compteur horaire qui tourne dès que le moteur tourne. C'est en général lui qu'on facture aux membres.",
  "tach": "Compteur lié au régime du moteur : plus lent au ralenti. C'est lui qui compte pour la révision du moteur.",
  "TBO": "Time Between Overhaul : heures (et années) recommandées par le fabricant entre deux révisions complètes du moteur ou de l'hélice.",
  "SMOH": "Since Major Overhaul : heures du moteur depuis sa dernière révision complète (overhaul).",
  "TSO": "Time Since Overhaul : heures depuis la dernière révision complète ; dans les annonces, souvent pour l'hélice.",
  "TTSO": "Total Time Since Overhaul : même sens que TSO, heures depuis la dernière révision complète.",
  "SPOH": "Since Propeller Overhaul : heures de l'hélice depuis sa dernière révision complète.",
  "TTSN": "Total Time Since New : heures de la cellule depuis sa fabrication (aussi TTAF, Total Time Airframe).",
  "TTAF": "Total Time Airframe : heures de la cellule depuis sa fabrication (aussi TTSN).",
  "ADS-B": "Système par lequel l'avion diffuse sa position (traces de vol).",
  "STC": "Modification approuvée de l'avion (certificat de type supplémentaire).",
  
  "O-360": "Moteur Lycoming 4 cylindres de 180 ch.",
  "Lycoming": "Le fabricant du moteur.",
  "McCauley": "Fabricant d'hélices.",
  "SI 1009": "Instruction de service de Lycoming qui fixe le TBO de ses moteurs.",
  "SI 1009BF": "Version de juillet 2026 de l'instruction Lycoming sur le TBO.",
  "TC": "Transports Canada, qui immatricule les avions.",
  "source": "Le logiciel d'où viennent les heures et les tarifs : ce sont des chiffres mesurés.",
  "base": "Code de l'aérodrome d'attache de l'avion.",
  
  "USD": "Dollar américain.", "US": "Dollar américain.",
  "GPS": "Bases de données de navigation à mettre à jour (abonnement).",
  "100LL": "Essence aviation (avgas) vendue à la pompe.",
  "h-homme": "Heure de travail d'un mécanicien.",
  "qt": "Quart américain, ≈ 0,95 L.",
  "PoA": "Pilots of America, forum de propriétaires d'avions.",
  "AOPA": "Association américaine des propriétaires et pilotes d'avions.",
  "AvWeb": "Site d'information aéronautique.",
  "flying411": "Site américain de coûts d'avions.",
  "FLYING": "Magazine aéronautique américain.",
  "ch": "Chevaux (puissance du moteur).",
  "C&D": "Conklin & de Decker : référence américaine des coûts d'avions. On reprend leur découpage, pas leurs chiffres.",
  "IBCS": "International Business Communication Standards : convention des rapports financiers.",
  "mcv": "Marge sur coûts variables : le tarif moins ce que l'heure use (entretien, réserves moteur et hélice, huile, 100 h). C'est ce que chaque heure laisse dans la caisse pour payer les coûts fixes, puis dégager une marge.",
  "seuil": "Seuil de rentabilité : nombre d'heures facturées par an pour payer tous les coûts fixes. En dessous, l'avion coûte de l'argent à l'exploitant ; au-dessus, chaque heure dégage une marge.",
  "marge": "Marge d'exploitation : revenus − coûts variables − coûts fixes, sur un an. Ce que l'avion laisse à l'exploitant, sans compter l'investissement.",
  "capital": "Ce que coûte le fait de posséder l'avion : il perd un peu de valeur, et l'argent immobilisé ne rapporte rien ailleurs. Pas une dépense, mais le prix de l'investissement.",
  "fixes": "Coûts fixes : payés que l'avion vole ou non (hangar, assurance, annuelle, gestion…). C'est le ralenti.",
  "variables": "Coûts variables : ils avancent à chaque heure de vol (entretien, réserves moteur et hélice, huile, 100 h). C'est l'usure.",
  "reserve": "Somme mise de côté à chaque heure pour payer la prochaine révision.",
  "caisse": "Caisse moteur : l'argent mis de côté pour la prochaine révision du moteur. Elle devrait contenir les heures depuis la révision × la réserve par heure.",
  "i100": "Inspection obligatoire toutes les 100 heures de vol (politique du club). L'annuelle en remplace une. Son coût est réparti sur les heures.",
  "annuelle": "Inspection annuelle obligatoire, que l'avion vole ou non.",
  "pilote": "Pilote actif : membre qui a volé au moins une fois l'avion dans l'année (logiciel de réservation).",
  "bloc": "Bloc d'heures acheté d'avance : plus le bloc est gros, plus l'heure est moins chère.",
  "rotation": "Pilotes qui ont volé l'avion une année et plus l'année suivante (partis), et ceux qui arrivent.",
  "estime": "Chiffre estimé, à remplacer dès qu'une facture ou un devis arrive.",
  "reference": "Chiffre tiré d'une publication ou d'un autre exploitant, pas de l'avion lui-même.",
  "mesure": "Chiffre relevé (facture, logiciel de réservation, pompe). Montré en plein.",
  "modifie": "Vous avez changé ce chiffre : il n'est plus celui de la fiche. « Reprendre la proposition » le remet.",
  "resultat": "Résultat après investissement : marge d'exploitation moins le coût de l'investissement (dépréciation, intérêts, rendement perdu). Bénéfice économique : il compte aussi la dépréciation réelle et le rendement perdu sur l'apport. Ce n'est pas le résultat des états financiers (amortissement comptable, pas de coût d'opportunité).",
  "amortEco": "Dépréciation : la valeur que l'avion perd vraiment d'une année à l'autre (marché, usure, âge).",
  "mise": "Apport : la part de l'avion payée avec l'argent de l'exploitant, sans emprunt. C'est cet argent qui aurait pu rapporter ailleurs.",
  "tresorerie": "Trésorerie : l'argent réellement disponible en caisse. Un remboursement de prêt la fait baisser même s'il n'est pas une dépense.",
  "interets": "Intérêts : ce que coûte l'argent emprunté. C'est une vraie dépense, contrairement au remboursement du montant emprunté.",
  "manquant": "Donnée à obtenir : la page ne peut pas encore la montrer.",
  "devis": "Prix d'un devis daté.",
  "atteint": "Le meilleur total annuel déjà réalisé.",
  "prouve": "Somme du meilleur mois observé, mois par mois : chaque mois a déjà été atteint une fois.",
  "physique": "Ce que la météo et l'entretien permettent au Québec, comme un avion d'école très utilisé. Estimé.",
  "sansrevenu": "Vols d'entretien ou d'essai : ils usent l'avion sans rien rapporter. Leur coût est réparti sur les heures facturées.",
  "mediane": "Valeur du milieu : la moitié des tarifs est en dessous, l'autre moitié au-dessus.",
  "opportunite": "Rendement qu'on aurait touché en plaçant ailleurs l'argent immobilisé dans l'avion.",
  "plancher": "Coût variable : ce que coûte une heure en usure seule. En dessous, voler fait perdre de l'argent à chaque heure ; au-dessus, chaque heure dégage une marge sur coûts variables.",
  "seuilExpl": "Tarif minimum d'exploitation : coût variable + coûts fixes (hangar, assurance…) par heure. Au-dessus, l'exploitation dégage une marge.",
  "seuilCap": "Tarif minimum investissement compris : + coût de l'investissement (dépréciation, intérêts, coût d'opportunité) par heure. Au-dessus, l'argent mis dans l'avion rapporte plus qu'un placement.",
  "seuilTreso": "Tarif minimum de trésorerie : coût variable + coûts fixes + sortie de caisse du prêt (intérêts + remboursement de l'emprunt). Au-dessus, le prêt se paie seul. Le remboursement n'est pas un coût, mais l'argent sort ; la dépréciation et le coût d'opportunité ne sortent pas de la caisse.",
  "possession": "Coût de l'investissement : dépréciation + intérêts du prêt + coût d'opportunité (rendement perdu sur l'argent mis dans l'avion : l'apport, ou l'argent immobilisé si l'avion est déjà acheté). Pas tous des sorties d'argent, mais le prix de l'investissement.",
  "acquisition": "Coût d'acquisition : prix + travaux prévus + frais liés à l'achat + taxes non récupérables. Base du coût de l'investissement d'un projet d'achat.",
  "ameliorations": "Travaux prévus sur l'avion à l'achat : overhaul moteur, avionique, peinture, intérieur… Ils entrent dans le coût d'acquisition. À ne pas confondre avec l'entretien courant (coûts fixes ou variables).",
  "frais": "Frais liés à l'achat : inspection avant achat, convoyage, immatriculation, courtier, douane. Cochez TPS / TVQ si le frais est taxé (l'immatriculation de Transports Canada ne l'est pas).",
  "taxesAchat": "Chaque taxe porte sur les lignes cochées (prix selon la provenance, travaux, frais). Acheteur inscrit : à avancer, pas un coût. Non inscrit : entre dans le coût d'acquisition. À valider avec le comptable.",
  "residuelle": "Valeur résiduelle : ce que vaudrait l'avion à la fin de la durée de détention.",
  "tauxMarge": "Taux de marge : ce qu'on ajoute au coût d'exploitation (coûts fixes + variables, hors coût de l'investissement), en %. Pas le taux de marque, qui se calcule sur le tarif.",
  "valeurMarchande": "Valeur marchande : ce que l'avion se vendrait aujourd'hui. Base du coût de l'investissement, pas le prix payé.",
};
const AUTO = ["SI 1009BF","SI 1009","ADS-B","O-360","100LL","h-homme","flying411","Lycoming","McCauley","FLYING","AvWeb","AOPA","Hobbs","tach","TBO","SMOH","TTSO","TSO","SPOH","TTSN","TTAF","STC","TTC","USD","GPS","PoA","HT","TC","qt","ch"];
const AUTO_RE = new RegExp("(?<![\\wÀ-ÿ-])(" + AUTO.map(s => s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|") + ")(?![\\wÀ-ÿ-])", "g");
const gloss = s => esc(s).replace(AUTO_RE, m => `<abbr data-tip="${esc(GL[m])}" tabindex="0">${m}</abbr>`);
const T = (k, label) => `<abbr data-tip="${esc(GL[k])}" tabindex="0">${label ?? k}</abbr>`;
function hydrate(root = document){ root.querySelectorAll("[data-g]").forEach(e => { const a = document.createElement("abbr");
  a.dataset.tip = GL[e.dataset.g]; a.tabIndex = 0; a.innerHTML = e.innerHTML; e.replaceWith(a); }); }
hydrate();

// ---------- exploitant et source des heures (tirés de la fiche, rien d'écrit en dur) ----------
const ORG = (F.avion && F.avion.exploitant) || "";
const ORGn = ORG ? esc(ORG) : "l'exploitant";
const ORGd = ORG ? (/^[aeiouyhàâéèêîôûAEIOUYHÉÈ]/.test(ORG) ? "d'" : "de ") + esc(ORG) : "de l'exploitant";
const ORGa = ORG ? "à " + esc(ORG) : "à l'exploitant";
const SRC = (F.conventions && F.conventions.source_heures) || "", EXCL = (F.conventions && F.conventions.heures_exclusions) || "";
const SRC_T = SRC ? T("source", esc(SRC)) : "le logiciel de réservation";
const SRCd = SRC ? (/^[aeiouyhAEIOUYHÉ]/.test(SRC) ? "d'" : "de ") + SRC_T : "du logiciel de réservation";

// ---------- paramètres modifiables (tirés de la fiche, sans liste en dur des postes) ----------
// ---------- calcul : calcul/moteur.js, inséré ici par page.py (le même code passe la recette) ----------
/*__MOTEUR__*/
const M = creerMoteur(F);
const {DEFAUT, LIGNES, get, lib, PHK, FXK, MOT_CAD, HEL_CAD, ANN_ANCIENNE, HORS_ACHAT, ACHAT_OK, AVEC_PT, BUD, CAPA, PT,
  CARB_H, carbParH, GAL, HEL_H, HM_INSP, LISSER, PROV, TXK, REGIME} = M;
// les fonctions de calcul, appliquées aux paramètres en cours (P)
const volees = (...a) => M.avec(P).volees(...a);
const joursVol = (...a) => M.avec(P).joursVol(...a);
const capCal = (...a) => M.avec(P).capCal(...a);
const capacite = (...a) => M.avec(P).capacite(...a);
const hmInspSeul = (...a) => M.avec(P).hmInspSeul(...a);
const hmInsp = (...a) => M.avec(P).hmInsp(...a);
const ecMo = (...a) => M.avec(P).ecMo(...a);
const ecH = (...a) => M.avec(P).ecH(...a);
const moVid = (...a) => M.avec(P).moVid(...a);
const appQtH = (...a) => M.avec(P).appQtH(...a);
const coutMot = (...a) => M.avec(P).coutMot(...a);
const coutHel = (...a) => M.avec(P).coutHel(...a);
const forfait = (...a) => M.avec(P).forfait(...a);
const coutInsp = (...a) => M.avec(P).coutInsp(...a);
const calc = (...a) => M.avec(P).calc(...a);
const usure = (...a) => M.avec(P).usure(...a);
const acquisition = (...a) => M.avec(P).acquisition(...a);
const achat = (...a) => M.avec(P).achat(...a);
const baseCapital = (...a) => M.avec(P).baseCapital(...a);
const financement = (...a) => M.avec(P).financement(...a);
const tableauPret = (...a) => M.avec(P).tableauPret(...a);
const heuresPour = (...a) => M.avec(P).heuresPour(...a);
const heuresRetenues = () => M.avec(P).heures();

const ST = F.strategies || {}, MB = F.membres || {}, HIST = (F.historique && F.historique.heures_par_mois) || {};
// réels saisis (pas utilisés dans le calcul) : lus dans la fiche (clé reel = …) quand ils y sont
const R0 = {};
LIGNES.forEach(([k,,,path,kind]) => { const x = get(path); if ((kind === "var" || kind === "fix") && x && typeof x === "object" && x.reel != null) R0[k] = x.reel; });
let R = structuredClone(R0);
const getR = k => k.startsWith("au.") ? (P.autres[+k.slice(3)] || {}).reel ?? null : R[k] ?? null;
const setR = (k, x) => { if (k.startsWith("au.")) P.autres[+k.slice(3)].reel = x; else R[k] = x; };
// stratégies (valeurs par défaut de la fiche, [strategies])
const TARIFS = F.revenus.tarifs_ht || {};
const BLOCS = Object.keys(TARIFS);                       // argent, or, platine (du plus cher au moins cher)
const partsNote = (ST.ecart_blocs && ST.ecart_blocs.note) || "";
const PART0 = {}; BLOCS.forEach(b => { const m = partsNote.match(new RegExp(b + "\\s+(\\d+(?:[.,]\\d+)?)\\s*%", "i")); PART0[b] = m ? +m[1].replace(",", ".") : 0; });
const resteNote = partsNote.match(/tarifs\s+(\d{4})\s+(\d+)\s*%/i);
if (BLOCS.length && !BLOCS.some(b => PART0[b])) BLOCS.forEach(b => PART0[b] = 100 / BLOCS.length);   // parts inconnues : égales
const sumPart0 = BLOCS.reduce((a,b)=>a+PART0[b],0) || 1;
DEFAUT.s1r = ST.rabais_libre ? ST.rabais_libre.rabais_pct : 15;
DEFAUT.s1m = ST.rabais_libre ? [...ST.rabais_libre.mois] : [1,2,3];
DEFAUT.s1x = ST.rabais_libre ? ST.rabais_libre.heures_en_plus : 30;
DEFAUT.s2 = ST.activer ? ST.activer.pilotes : 3;
DEFAUT.s3 = ST.relancer ? ST.relancer.pilotes : 4;
DEFAUT.s4e = BLOCS.length > 1 ? TARIFS[BLOCS[0]] - TARIFS[BLOCS[1]] : 0;
BLOCS.forEach(b => DEFAUT["s4p_" + b] = Math.round(PART0[b] / sumPart0 * 100));
DEFAUT.s4x = 0;
DEFAUT.immat = F.avion.immatriculation || "";                // immatriculation : réglage comme les autres (onglet 1), au départ celle de la fiche
let P = structuredClone(DEFAUT);

// ---------- données d'historique ----------
const ANNEES = Object.keys(HIST).filter(k => /^\d{4}$/.test(k) && Array.isArray(HIST[k])).sort();
const AN = ANNEES[ANNEES.length - 1];                         // dernière année de l'historique (en cours)
const REF = ANNEES.slice(0, -1);                              // années de référence : toutes les précédentes
const moyRef = m => REF.length ? REF.reduce((a,y)=>a + (HIST[y][m-1] || 0), 0) / REF.length : 0;
const somme = a => a.reduce((x,y)=>x+y,0);
const YTD = AN ? somme(HIST[AN]) : 0;
const RETRO = F.retro || [];
const retroAu = RETRO.find(r => / au /.test(r.annee)), retroProj = RETRO.find(r => /proj/.test(r.annee));
const DATE_AU = retroAu ? retroAu.annee.replace(/^.* au /, "") : "";
const PROJ = retroProj ? retroProj.heures_facturees : YTD;
// mois où l'avion est resté presque au sol la dernière année : listés dans la fiche (mois_creux), sinon détectés
// (plus longue suite de mois complets à moins de 40 % de la moyenne des années de référence)
const ARRET = (() => {
  if (Array.isArray(HIST.mois_creux)) return HIST.mois_creux.slice().sort((a,b)=>a-b);
  if (!AN || !REF.length) return [];
  let best = [], cur = [];
  for (let m = 1; m <= 11; m++) { const r = moyRef(m); if (r > 2 && HIST[AN][m-1] < 0.4 * r) cur.push(m); else { if (cur.length > best.length) best = cur; cur = []; } }
  if (cur.length > best.length) best = cur;
  return best.length >= 2 ? best : [];
})();
const POT = F.utilisation.potentiel || {};
let immat = DEFAUT.immat;                                    // immatriculation affichée (P.immat), tenue à jour par drawEntete()
const PUB = !!DATA.public;                                  // page.py --public : outil générique, sans données d'exploitant
if (PUB) document.querySelector(".viz-root").classList.add("pub");
const HAS_MB = !!F.membres && !!(MB.pilotes_avion || MB.ayant_vole_flotte), ROT = MB.rotation || null;
const COUTS_ESTIMES = LIGNES.filter(l => ["var","fix","cap","tech"].includes(l[4]) && q(get(l[3])) === "estime").length;
const NB_POSTES = LIGNES.filter(l => ["var","fix","cap","tech"].includes(l[4])).length;
const qualAnnee = y => y === AN ? "en cours" : "complète";


