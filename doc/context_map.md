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

## 🎨 Frontend (React) - "L'Interface Visuelle et l'État Global"

- **`frontend/src/hooks/useGameWebSocket.ts`** : **CRITIQUE pour le tracking UI**.
  - Point d'accumulation de tous les flux reçus. C'est le cerveau visuel.
  - Déduit l'état global (`GameState`). 
  - Calcule la prédiction radar des vaisseaux lors des scans passifs (ajoute le vecteur `movement` à l'ancienne `position`).
  - Capture et propage le vecteur de direction des attaques (lasers, missiles) via la propriété `vector` du payload actif vers `lastMovement`.
  - 👉 **Action** : Si tu dois afficher une nouvelle information sur le radar ou parser une nouvelle donnée du moteur, c'est ce reducer qu'il faut modifier.
- **`frontend/src/components/Radar/RadarView.tsx`** :
  - Composant responsable du rendu 2D de l'espace. Il s'appuie sur `ScannedItem` pour les objets et explosions, et sur `Vessel` pour l'affichage de notre flotte.
- **`frontend/src/types/game.types.ts`** :
  - Définitions TypeScript strictes. Toute modification dans les payloads reçus ou dans le state frontend doit être typée ici (`Vessel`, `ScannedObject`, types de `what`).

## 🔧 Workflow express : Comment implémenter une nouvelle fonctionnalité ?

1. **Ajouter un comportement de tir autonome** : 
   - Modifie `Vessel.ts` (Backend) pour parser le retour de `scan_radar`. S'il y a un ennemi, utiliser `this.ws.send({ type: 'shoot', ... })`.
2. **Afficher une nouvelle arme ou effet visuel** :
   - Modifie `game.types.ts` (Frontend) pour supporter l'arme.
   - Modifie `useGameWebSocket.ts` (Frontend) pour associer une durée de visibilité (scanInterval).
   - Ajuste `ScannedItem.tsx` pour l'icône/la couleur de cette arme.
