# Map du Contexte (Aide-mémoire IA)

Ce fichier sert de point d'entrée rapide pour l'agent IA afin de savoir immédiatement "où coder quoi" sans avoir à relire toute la base de code.

## 🛠 Backend (Node.js) - "La Logique Serveur & Comportements"

- **`backend/src/index.ts`** : Le chef d'orchestre. 
  - Gère l'initialisation du WS server local (port 8080).
  - Lit `state.json` (attention à la modification de ce fichier).
  - Associe chaque vaisseau distant à un contrôleur `Vessel`.
- **`backend/src/websocket.ts`** : Le proxy WS.
  - Ouvre la connexion vers `wss://24hc26.haum.org/ws`.
  - Effectue un `relaytoClients()` pour pousser chaque message vers le frontend.
- **`backend/src/Vessel.ts`** : **CRITIQUE pour l'intelligence artificielle du jeu**.
  - Encapsule les statistiques d'un vaisseau : `hp`, `stats`, et SURTOUT l'`energy`.
  - Gère sa boucle interne (ex: le regénérateur d'énergie `setInterval` et les `scan_radar` automatiques si `inBattle === true`).
  - 👉 **Action** : Si tu dois coder un comportement automatique (fuir, tirer, se déplacer), c'est dans ce fichier qu'il faut écouter les events et appeler `this.ws.send(...)` tout en amputant le coût en énergie avec `this.consumeEnergy(x)`.

## 🎨 Frontend (React) - "L'Interface Visuelle et l'État Global en 3D"

### Principaux Fichiers de l'Interface 3D

- **`frontend/src/hooks/useGameWebSocket.ts`** : **CRITIQUE pour le tracking UI en 3D**.
  - Point d'accumulation de tous les flux reçus. C'est le cerveau visuel.
  - Déduit l'état global (`GameState`). 
  - Traite les **positions 3D** : chaque `ScannedObject` contient `position3D: [x, y, z]`.
  - Support rétrocompatible: `position: [x, y]` pour 2D, `position3D: [x, y, z]` pour 3D.
  - Captures les vecteurs de mouvement 3D via `lastMovement3D: [dx, dy, dz]`.
  - 👉 **Action** : Si tu dois parser une nouvelle donnée 3D du moteur, ajoute le support dans ce reducer.

- **`frontend/src/components/Radar/Canvas3DView.tsx`** : **Rendu 3D isométrique**.
  - Composant responsable du rendu 3D de l'espace sous forme de cube isométrique.
  - S'appuie sur `ScannedObject` pour les objets et `Vessel` pour l'affichage de notre flotte.
  - Gère le zoom avec la molette et la rotation avec clic droit.
  - Supporte le clic pour sélectionner/attaquer en 3D.
  - Tri en profondeur (Z-sorting) pour l'affichage correct des couches.

- **`frontend/src/utils/coordinates3D.ts`** : **Utilitaires de calcul 3D**.
  - `getToricDistance3D()` : Distance torique en 3D (considère le wrapping en X, Y et Z).
  - `project3DToIsometric()` : Projection isométrique 3D vers 2D pour le canvas.
  - `calculateDepth()` : Calcule la profondeur pour le tri des objets.

- **`frontend/src/components/Dashboard/Dashboard.tsx`** :
  - Layout responsif affichant **Canvas3DView** pour chaque vaisseau (grille 1-6).
  - Gère l'état global `gameState` et les cibles sélectionnées en 3D.

- **`frontend/src/components/Sidebar/Tabs/ActionTab.tsx`** :
  - Contrôles d'action améliorés avec **support 3D**.
  - Inputs pour déplacement 3D: [X, Y, Z]
  - Inputs pour attaque 3D: [X, Y, Z]
  - Buttons rapides pour directions: +X, -X, +Y, -Y, +Z, -Z

- **`frontend/src/types/game.types.ts`** :
  - Définitions TypeScript strictes.
  - `Position3D = [number, number, number]` type pour coordonnées 3D.
  - `ScannedObject` : contient `position3D` et `lastMovement3D`.
  - `Vessel` : contient `position3D` optionnelle.

## 🔧 Workflow express : Comment implémenter une nouvelle fonctionnalité 3D ?

1. **Ajouter un nouvel axe Z à une action** : 
   - Modifie `Canvas3DView.tsx` pour afficher l'axe.
   - Modifie `ActionTab.tsx` pour ajouter les inputs Z.
   - Modifie `useGameWebSocket.ts` pour parser le Z du payload.

2. **Afficher un nouvel effet 3D** :
   - Ajoute `what` dans `game.types.ts`.
   - Modifie `Canvas3DView.tsx` pour la couleur/taille dans `getColorForType()`.
   - Gère la position3D dans le hook WebSocket.

3. **Modifier la projection 3D** :
   - Ajuste `project3DToIsometric()` ou `project3DTo2D()` dans `coordinates3D.ts`.
   - Ou modifie les paramètres dans `Canvas3DView.tsx` et redéfinit la camera.
