#!/usr/bin/env node
// Contrat avec Wingchum : ce que la page hôte attend de la coquille (dist/). Voir README, « Dans Wingchum ».
// Fabrique dist/ (python3 page.py --coquille) puis vérifie. Code de retour 0 si le contrat tient.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), {execFileSync} = require("child_process");
const RACINE = path.join(__dirname, ".."), DIST = path.join(RACINE, "dist");
execFileSync("python3", [path.join(RACINE, "page.py"), "--coquille", DIST], {stdio: "inherit"});
const html = fs.readFileSync(path.join(DIST, "coquille.html"), "utf8");
const compte = s => html.split(s).length - 1;
assert.strictEqual(compte("/*__DATA__*/null"), 1, "repère DATA : une fois");
assert.ok(compte("__TITRE__") >= 1, "repère __TITRE__ absent");
assert.strictEqual(compte("<html"), 1, "une seule balise <html (Wingchum y pose data-hote)");
assert.ok(html.includes("DATA.stockage"), "la page doit lire DATA.stockage");
assert.ok(html.includes('data-hote="wingchum"'), "thème Wingchum absent");
assert.ok(/method: "PUT"/.test(html) && html.includes("{etat, version: VERSION}"), "envoi PUT {etat, version} absent");
const ex = JSON.parse(fs.readFileSync(path.join(DIST, "exemple.json"), "utf8"));
for (const k of ["avion", "fixes", "variables"]) assert.ok(ex[k] && typeof ex[k] === "object", "exemple.json : section " + k);
assert.ok(ex.variables.par_heure, "exemple.json : variables.par_heure");
console.log("contrat Wingchum : ok");
