# Blacktide

Jeu de tir à la première personne dans le navigateur (three.js, WebGL2). Univers, marques et armes fictifs.

## Lancer le jeu

Il faut Node.js 22 ou plus récent, et Chrome ou Edge à jour avec l'accélération matérielle activée.

```
cd fps
npm install
npm run dev
```

Ouvrez ensuite l'adresse affichée. Pour la version finale : `npm run build`, puis `npm run preview`.

Si l'image saccade, baissez la qualité dans Réglages, ou ajoutez `?q=low` à l'adresse (`low`, `medium`, `high`, `ultra`).
Les commandes figurent dans le menu Commandes.

## Vérifier

- `npm run smoke` : test général
- `node tools/feel.mjs` : déplacements et tir
- `node tools/feel-map.mjs` : déplacements dans le port
- `node src/world/tools/audit.mjs` : décor
- `node src/enemies/test/audit.mjs` : comportement des soldats
- `node tools/shot.mjs yard vm_fire` : captures d'écran

Architecture : `ARCHITECTURE.md`. Licences : `CREDITS.md`.
