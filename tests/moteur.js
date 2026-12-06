#!/usr/bin/env node
// Recette du moteur de la page (calcul/moteur.js) : rapproche ses résultats des valeurs de l'oracle (attendus.json),
// sur les fiches variantes fabriquées par variantes.py (tests/fiches/R*.toml).
// Ordre : python3 oracle.py && python3 variantes.py && node moteur.js
// Code de retour 0 si aucun écart au-delà des tolérances d'arrondi (celles de l'ancien verifier.py), 1 sinon.
"use strict";
const fs = require("fs"), path = require("path"), {execFileSync} = require("child_process");
const {creerMoteur} = require("../calcul/moteur.js");

const ICI = __dirname;
const A = JSON.parse(fs.readFileSync(path.join(ICI, "attendus.json"), "utf8"));
const TOL = {heures: 0.5, variables_h: 0.06, fixes_an: 50, cap_possession: 50, cap_paiement_pret: 60, taux_marge: 0.002};
const lireToml = f => JSON.parse(execFileSync("python3", ["-c",
  "import json, sys, tomllib; print(json.dumps(tomllib.load(open(sys.argv[1], 'rb'))))", f], {encoding: "utf8"}));

// les mêmes appels que la page au chargement : valeurs de départ, heures retenues, calcul au tarif de la fiche
function resultats(fiche){
  const M = creerMoteur(fiche), P = structuredClone(M.DEFAUT), C = M.avec(P);
  C.heures();
  const c = C.calc(P.H, P.t);
  return {heures: P.H, variables_h: c.varAP, fixes_an: c.fixes, cap_possession: c.capital, cap_paiement_pret: c.fin.paiement_annuel,
    taux_marge: P.t / c.coutHcap - 1,
    prix_min: {n1: c.varAP, n2: c.coutH, n3: c.coutHcap, tresorerie: c.prixTreso},
    seuils: {n2: c.seuil, n3: c.seuilCap, tresorerie: c.seuilTreso}};
}

const ecarts = [], erreurs = [];
let lus = 0;
for (const cas of Object.keys(A)) {
  const f = path.join(ICI, "fiches", cas + ".toml");
  if (!fs.existsSync(f)) { erreurs.push(`${cas} : fiche absente (lancer variantes.py)`); continue; }
  let s;
  try { s = resultats(lireToml(f)); } catch (e) { erreurs.push(`${cas} : ${e.message}`); continue; }
  const a = A[cas]; lus++;
  for (const [cle, tol] of Object.entries(TOL))
    if (a[cle] != null && Math.abs(s[cle] - a[cle]) > tol) ecarts.push(`${cas} ${cle} : moteur ${s[cle].toFixed(2)} / oracle ${a[cle].toFixed(2)}`);
  for (const [n, y] of Object.entries(a.prix_min || {}))
    if (Math.abs(s.prix_min[n] - y) > 0.1) ecarts.push(`${cas} prix ${n} : moteur ${s.prix_min[n].toFixed(2)} / oracle ${y.toFixed(2)}`);
  for (const [n, y] of Object.entries(a.seuils || {}))
    if (n in s.seuils && typeof y === "number" && isFinite(s.seuils[n]) && Math.abs(s.seuils[n] - y) > 1)
      ecarts.push(`${cas} seuil ${n} : moteur ${s.seuils[n].toFixed(0)} / oracle ${y.toFixed(0)}`);
}
console.log(`${lus} cas rapprochés, ${ecarts.length} écart(s)` + (erreurs.length ? ` ; ${erreurs.length} erreur(s)` : ""));
[...ecarts, ...erreurs].forEach(x => console.log(x));
process.exit(ecarts.length || erreurs.length ? 1 : 0);
