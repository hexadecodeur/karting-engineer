# Kart Engineer

PWA mobile-first pour ingénieur de piste karting (HTML / CSS / JS), développée par [Hexa Décodeur](https://hexadecodeur.fr/).

## Fonctionnalités

- Circuits, pilotes, karts + réglages (pressions, essence, ballast)
- Sessions entraînement ou course (classement, karts engagés)
- Chronomètre résilient (persistance IndexedDB, continuité après suspension / rechargement)
- Notes de tour au Split, affichage dans la liste des tours
- Météo GPS (Open-Meteo) ou saisie manuelle
- Stats : session, circuit, mois, comparaison pilotes, résultats de course
- Sauvegarde / restauration JSON locale
- Partage (lien, QR local, installation PWA)
- Pages Mentions légales et À propos

## Lancer en local

Il faut un serveur HTTP (modules ES + service worker).

```bash
cd karting-engineer
npx --yes serve .
```

Puis ouvre l’URL affichée (souvent `http://localhost:3000`) sur mobile ou desktop.

Chrome → DevTools → Application → Manifest pour tester l’installation PWA.

## Configuration URL publique

Pour le partage et le QR code, renseigne l’URL de production dans [`js/config.js`](js/config.js) :

```js
export const PUBLIC_APP_URL = 'https://ton-domaine.example/karting-engineer/';
```

Si la valeur est vide et que l’app est déjà servie hors localhost, l’origine courante est utilisée.

## Tests

```bash
node tests/run.mjs
```

Couvre le parsing des temps, la validation course, les stats podium et le recalcul d’elapsed après suspension.

## Stack

- Vanilla JS (ES modules)
- IndexedDB (`kart-engineer` v3, store `appState` pour l’état chrono)
- Chart.js (vendorié, hors ligne)
- QR Code Generator (vendorié, génération locale)
- Open-Meteo (météo GPS, sans clé API)

## Données & confidentialité

Toutes les données métier restent dans IndexedDB sur l’appareil. Export JSON disponible dans l’onglet Données. Voir `#/legal` dans l’app.

## Limitations connues

- Le chronométrage repose sur des horodatages (pas d’exécution JS forcée en arrière-plan).
- Sur certains navigateurs mobiles, un geste pull-to-refresh peut encore exister hors `overscroll-behavior` supporté.
- Les mentions légales contiennent des placeholders (SIRET, hébergeur, contact postal) à compléter avant une diffusion large.
