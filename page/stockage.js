// page/stockage.js : où la page garde vos valeurs (P et R).
// Par défaut dans ce navigateur (localStorage, une clé par fiche). Dans Wingchum, sur votre compte :
// la page hôte fournit DATA.stockage = {url, etat, retour} et la page envoie ses valeurs à url (PUT).
// sauver(null) : rien de changé par rapport à la fiche, rien à garder.
// Premier fichier de la page assemblée (page.py) : porte la directive « use strict » pour toute la page.
"use strict";
function creerStockage({distant, cle, local, envoyer}){
  if (distant) {
    let dernier = JSON.stringify(distant.etat || null);          // n'envoie pas ce que le serveur a déjà
    return {distant: true,
      charger: () => distant.etat || null,
      sauver: etat => { const s = JSON.stringify(etat || null);
        if (s === dernier) return Promise.resolve();
        dernier = s;
        return Promise.resolve().then(() => envoyer(distant.url, etat || null)).catch(e => { dernier = null; throw e; }); }};
  }
  return {distant: false,
    charger: () => { try { return JSON.parse((local && local.getItem(cle)) || "null"); } catch (e) { return null; } },
    sauver: etat => { try { if (!local) return; etat ? local.setItem(cle, JSON.stringify(etat)) : local.removeItem(cle); } catch (e) {} }};
}
if (typeof module !== "undefined") module.exports = {creerStockage};
