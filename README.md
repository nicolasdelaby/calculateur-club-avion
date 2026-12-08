# Calculateur club avion

Combien coûte vraiment une heure de vol, et à quel prix la facturer ? Ce calculateur répond pour un avion
de club ou en propriété partagée, à partir d'une simple fiche texte.

Il produit **une page web autonome** (un seul fichier HTML, sans serveur ni dépendance) en quatre étapes :

1. **Capital** : l'avion, déjà acheté ou à acheter, son financement, ce que coûte l'argent immobilisé.
2. **Coûts fixes** : assurance, hangar, inspection annuelle, gestion, licences… payés que l'avion vole ou non.
3. **Coûts variables** : huile, petites réparations, inspections des 50 h et 100 h, réserves moteur, hélice
   et pièces majeures, ramenés à l'heure de vol.
4. **Tarifs horaires (à sec)** : coût d'exploitation de 50 à 1 000 h, prix minimum (rentabilité
   d'exploitation, rentabilité capital compris, cash-flow positif), prix suggéré, marge, heures que chaque
   membre doit voler, bénéfice ou perte autour du prix proposé.

Démo : ouvrir `public/index.html` (fiche d'exemple, valeurs arrondies).

## Méthode

La structure des coûts s'inspire de la méthode **Conklin & de Decker** : on reprend leur découpage, pas
leurs chiffres. Toutes les valeurs viennent de la fiche, chacune avec sa qualité
(`mesure` > `devis` > `reference` > `estime`), pour voir où le calcul est solide et où il suppose.

- **Coût variable** : ce que coûte une heure en usure seule. En dessous, chaque heure volée fait perdre de l'argent.
- **Coût d'exploitation** : coûts fixes ÷ heures facturées + coût variable, hors amortissement et financement.
- **Capital compris** : + dépréciation de l'avion et rendement perdu sur l'argent immobilisé.
- **Cash-flow positif** : + remboursement du prêt (intérêts et capital). Au-dessus, il n'y a pas d'argent à remettre.
- **Révisions à prévoir** : en tête des travaux prévus, le moteur et l'hélice, avec leur coût de révision et les heures
  depuis la dernière révision. Un moteur à 1 700 h sur 2 000 a déjà usé 85 % de sa révision : cette part est comptée
  à l'achat (ou à rattraper sur le fonds de réserve si l'avion est déjà acheté), le reste est payé par la réserve à
  l'heure. Le prix de l'heure ne change pas.
- **Heures non facturées** : vols d'essai et convoyages liés à l'entretien ; les coûts variables les répartissent
  sur les heures facturées.

Montants en dollars canadiens hors taxes ; les taxes à l'achat (TPS, TVQ) sont traitées selon la provenance de
l'avion et leur récupérabilité.

## Utilisation

Python 3.11 ou plus récent pour fabriquer la page, Node pour la recette ; aucune bibliothèque externe.

```bash
# 1. Copier la fiche d'exemple et la remplir avec les chiffres de votre avion
cp fiches/exemple.toml fiches/mon-avion.toml

# 2. Fabriquer la page interactive
python3 page.py fiches/mon-avion.toml -o mon-avion.html
```

Dans la page, tout se règle aussi à la main ; « Valeurs de départ » revient à la fiche.

## Fichiers

| Fichier | Rôle |
|---|---|
| `fiches/exemple.toml` | Fiche d'exemple commentée : le modèle à copier |
| `page.py` | Assemble la page à partir d'une fiche et des fichiers ci-dessous, en un seul fichier HTML |
| `calcul/moteur.js` | Le calcul, sans interface : `page.py` l'insère dans la page, la recette le vérifie |
| `page/gabarit.html` | La structure de la page |
| `page/styles.css` | L'apparence |
| `page/theme-wingchum.css` | L'apparence dans Wingchum : couleurs et police de Wingchum, actives seulement quand Wingchum ouvre la page |
| `page/*.js` | L'interface : `stockage.js` (où garder vos valeurs : ce navigateur ou votre compte Wingchum), `base.js` (fiche, formats, glossaire), `interface.js` (info-bulles, curseurs, onglets), `graphiques.js`, `editeurs.js` (saisie des valeurs), `rapport.js` (rapport imprimé d'une page), `demarrage.js` |
| `public/index.html` | La page de la fiche d'exemple |
| `tests/` | Recette : un oracle écrit indépendamment refait chaque calcul et le compare à `calcul/moteur.js` |
| `tests/stockage.js`, `tests/contrat.js` | Recettes du stockage des valeurs et du contrat avec Wingchum (voir « Dans Wingchum ») |
| `tests/limites/` | Deux fiches de cas limites (montants énormes, libellés longs, listes vides) pour vérifier la mise en page |

## Tests

```bash
cd tests
python3 oracle.py && python3 variantes.py && node moteur.js
```

`oracle.py` calcule les valeurs attendues de 20 cas (variantes de la fiche d'exemple : comptant, taux 0 %,
améliorations, 50 h, sur capacité…), `variantes.py` fabrique les fiches de ces cas, `moteur.js` les calcule
avec le moteur de la page et rapproche les deux. Attendu : 0 écart.

`node stockage.js` vérifie où la page garde vos valeurs ; `node contrat.js` fabrique la coquille (ci-dessous) et
vérifie ce dont Wingchum dépend. À lancer avant chaque mise en ligne.

## Dans Wingchum

Connecté à un compte [Wingchum](https://wingchum.ca), on garde plusieurs calculs, rangés par avion. Wingchum ne copie
pas la page : il lit en direct la **coquille** mise en ligne à côté de la page publique (gardée 5 minutes en mémoire),
y injecte la fiche et les réglages d'un calcul, et l'ouvre à ses couleurs.

```bash
python3 page.py --coquille        # dist/coquille.html (la page sans fiche) et dist/exemple.json (la fiche d'exemple)
```

Le contrat, court, que `tests/contrat.js` vérifie :

- la page contient une fois le repère `/*__DATA__*/null`, où Wingchum injecte
  `DATA = {fiche, marche, stockage: {url, etat, retour}}`, et le repère `__TITRE__` ;
- une seule balise `<html`, où Wingchum pose `data-hote="wingchum"` (thème) ;
- la page envoie ses réglages par `PUT url` avec `{etat, version}`.

Tout le reste (calcul, onglets, textes, apparence) évolue librement : Wingchum suit à la mise en ligne suivante.
La mise en ligne envoie trois fichiers : `public/index.html`, `dist/coquille.html` et `dist/exemple.json`.

## Licence

[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.fr) : libre de l'utiliser, le modifier et le
partager en citant l'auteur (Nicolas Delaby), **pas d'usage commercial**. Texte complet : `LICENSE`.
