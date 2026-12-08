#!/usr/bin/env node
// Recette du stockage de la page (page/stockage.js) : navigateur par défaut, compte Wingchum si DATA.stockage est fourni.
// Code de retour 0 si tout passe, 1 sinon.
"use strict";
const assert = require("assert");
const {creerStockage} = require("../page/stockage.js");

const cas = [];
const t = (nom, f) => cas.push([nom, f]);
const localFaux = () => { const m = new Map(); return {getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m}; };

t("navigateur : rien de gardé → null", () => {
  const s = creerStockage({cle: "k", local: localFaux()});
  assert.strictEqual(s.distant, false); assert.strictEqual(s.charger(), null); });
t("navigateur : sauver puis charger", () => {
  const L = localFaux(), s = creerStockage({cle: "k", local: L});
  s.sauver({P: {t: 200}, R: {}}); assert.deepStrictEqual(s.charger(), {P: {t: 200}, R: {}}); });
t("navigateur : sauver null efface", () => {
  const L = localFaux(), s = creerStockage({cle: "k", local: L});
  s.sauver({P: {}, R: {}}); s.sauver(null); assert.strictEqual(L.m.has("k"), false); });
t("navigateur : JSON abîmé → null", () => {
  const L = localFaux(); L.setItem("k", "{abîmé"); assert.strictEqual(creerStockage({cle: "k", local: L}).charger(), null); });
t("navigateur : pas de localStorage (navigation privée) → pas d'erreur", () => {
  const s = creerStockage({cle: "k", local: null}); assert.strictEqual(s.charger(), null); s.sauver({P: {}, R: {}}); });
t("distant : charge l'état fourni par la page hôte", () => {
  const s = creerStockage({distant: {url: "/api/avions/1", etat: {P: {t: 190}, R: {}}}, envoyer: () => Promise.resolve()});
  assert.strictEqual(s.distant, true); assert.deepStrictEqual(s.charger(), {P: {t: 190}, R: {}}); });
t("distant : état absent → null", () => {
  assert.strictEqual(creerStockage({distant: {url: "/u"}, envoyer: () => Promise.resolve()}).charger(), null); });
t("distant : sauver envoie l'état à l'adresse", async () => {
  const envois = []; const s = creerStockage({distant: {url: "/u", etat: null}, envoyer: (u, e) => { envois.push([u, e]); return Promise.resolve(); }});
  await s.sauver({P: {t: 1}, R: {}}); assert.deepStrictEqual(envois, [["/u", {P: {t: 1}, R: {}}]]); });
t("distant : même état qu'au dernier envoi → rien n'est envoyé", async () => {
  let n = 0; const s = creerStockage({distant: {url: "/u", etat: {P: {t: 1}, R: {}}}, envoyer: () => { n++; return Promise.resolve(); }});
  await s.sauver({P: {t: 1}, R: {}}); assert.strictEqual(n, 0);
  await s.sauver({P: {t: 2}, R: {}}); await s.sauver({P: {t: 2}, R: {}}); assert.strictEqual(n, 1); });
t("distant : après un échec, le même état est renvoyé", async () => {
  let n = 0, rate = true; const s = creerStockage({distant: {url: "/u", etat: null}, envoyer: () => { n++; return rate ? Promise.reject(new Error("réseau")) : Promise.resolve(); }});
  await assert.rejects(s.sauver({P: {t: 3}, R: {}})); rate = false;
  await s.sauver({P: {t: 3}, R: {}}); assert.strictEqual(n, 2); });

(async () => {
  let ko = 0;
  for (const [nom, f] of cas) { try { await f(); console.log("ok   " + nom); } catch (e) { ko++; console.log("ÉCHEC " + nom + " : " + e.message); } }
  console.log(`${cas.length - ko}/${cas.length}`); process.exit(ko ? 1 : 0);
})();
