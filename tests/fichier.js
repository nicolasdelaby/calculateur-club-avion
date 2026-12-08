#!/usr/bin/env node
// Recette du fichier d'un calcul (page/fichier.js) : enregistrer puis rouvrir rend exactement la même chose.
"use strict";
const assert = require("assert");
const {versFichier, lireFichier, nomFichier, versCsv, normaliserImmat} = require("../page/fichier.js");
const {creerMoteur} = require("../calcul/moteur.js");
const fs = require("fs"), path = require("path"), {execFileSync} = require("child_process");
const lireToml = f => JSON.parse(execFileSync("python3", ["-c",
  "import json, sys, tomllib; print(json.dumps(tomllib.load(open(sys.argv[1], 'rb'))))", f], {encoding: "utf8"}));

const fiche = lireToml(path.join(__dirname, "..", "fiches", "exemple.toml"));
const M = creerMoteur(fiche), P = structuredClone(M.DEFAUT); P.t = 211; const R = {ph_x: 3};
const cas = [];
const t = (nom, f) => cas.push([nom, f]);

t("aller-retour exact", () => {
  const o = lireFichier(versFichier({fiche, P, R, version: "5.81"}));
  assert.deepStrictEqual(o, {fiche, P, R, version: "5.81"}); });
t("le fichier se lit à l'œil (indenté) et dit ce qu'il est", () => {
  const s = versFichier({fiche, P, R, version: "5.81"});
  assert.ok(s.includes('\n  "format": "calculateur-avion"')); });
t("fichier sans réglages (valeurs de la fiche)", () => {
  const o = lireFichier(versFichier({fiche, P: null, R: null, version: "5.81"}));
  assert.strictEqual(o.P, null); assert.strictEqual(o.R, null); });
t("pas du JSON → message clair", () => assert.throws(() => lireFichier("[avion]"), /pas un fichier du calculateur/));
t("autre JSON → message clair", () => assert.throws(() => lireFichier('{"a":1}'), /pas un fichier du calculateur/));
t("fiche incomplète → message clair", () =>
  assert.throws(() => lireFichier(JSON.stringify({format: "calculateur-avion", fiche: {avion: {}}})), /fiche incomplète/));
t("nom de fichier : immatriculation, sinon générique", () => {
  assert.strictEqual(nomFichier({avion: {immatriculation: "C-GBJG"}}), "C-GBJG.calcul.json");
  assert.strictEqual(nomFichier({avion: {}}), "avion.calcul.json"); });
t("CSV pour Excel québécois : BOM, point-virgule, virgule décimale, guillemets", () => {
  const s = versCsv([["Poste", "Valeur", "Unité"], ["Huile; filtres", 12.5, "$/h"], ['Dit "fixe"', 1234567.891, "$"], ["Vide", null, ""]]);
  assert.ok(s.startsWith("﻿"));
  const l = s.slice(1).split("\r\n");
  assert.strictEqual(l[0], "Poste;Valeur;Unité");
  assert.strictEqual(l[1], '"Huile; filtres";12,5;$/h');
  assert.strictEqual(l[2], '"Dit ""fixe""";1234567,89;$');
  assert.strictEqual(l[3], "Vide;;"); });

t("immatriculation écrite comme au carnet Wingchum (normalizeRegistration)", () => {
  const cas = {"gbjg": "C-GBJG", "CGBJG": "C-GBJG", " c-gbjg ": "C-GBJG", "C\u2011GBJG": "C-GBJG", "c\u2013fabc": "C-FABC",
    "iiqc": "C-IIQC", "n12345": "N12345", "": "", "   ": "", "ABCD": "ABCD"};
  for (const [e, s] of Object.entries(cas)) assert.strictEqual(normaliserImmat(e), s, JSON.stringify(e)); });
let ko = 0;
for (const [nom, f] of cas) { try { f(); console.log("ok   " + nom); } catch (e) { ko++; console.log("ÉCHEC " + nom + " : " + e.message); } }
console.log(`${cas.length - ko}/${cas.length}`); process.exit(ko ? 1 : 0);
