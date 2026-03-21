# Flux de Données (Data Flow)

Le système repose sur un modèle asynchrone bidirectionnel via WebSockets, centré sur la réception passive et active de données.

## 1. Origine des Données (Game Server -> Backend Proxy)
- Le vrai serveur du jeu envoie des données JSON (état, scans, pings) via `wss://24hc26.haum.org/ws`.
- Dans le proxy `backend`, chaque `Vessel` instancie une classe `WS` connectée à l'URL.
- Lorsqu'un message arrive (ex: `onmessage`), le proxy encapsule les données avec le nom du vaisseau local qui a reçu l'info :
  ```json
  {
      "name": "vessel1",
      "type": "recv",
      "data": { "type": "passive_scan", "what": "explosion", "position": [10, -5] }
  }
  ```

## 2. Interface React (Backend Proxy -> Frontend)
- Le hook `useGameWebSocket.ts` établit la connexion (vers le port `8080`) et écoute les messages.
- **Parsing et Traitement :**
  - Si `data.type === 'hello'`, initialise le `GameState` (Vaisseaux, Map, Logs initiaux).
  - Si `data.type === 'recv'`, analyse la sous-catégorie `data.stype` (ou `data.data.type`).
- **Logique Métier dans le Hook :**
  - **Active/Passive Scan (Objets Fixes / Explosions) :** Calcule une clé unique et l'ajoute à `scannedObjects`. Filtre pour gérer le fade-out (`timestamp`, `scanInterval`).
  - **Passive Scan (Mouvements) :** Utilise `vessel` + `movement` pour trouver un vaisseau pré-existant scanné, met à jour sa `position` via une addition vectorielle et enregistre le `lastMovement` pour dessiner la flèche.

## 3. Mise à jour de l'UI (Frontend -> DOM)
- `useGameWebSocket` expose le `GameState` (contenant `vessels`, `scannedObjects`, `logs`).
- Ce state global est passé au composant `Dashboard`.
- Le `Dashboard` mappe chaque `vessel` à son propre `RadarView`.
- **`RadarView` :** 
  - Centre son affichage par rapport au vaisseau scannant (`isCenter=true`).
  - Mappe les `scannedObjects` (filtre ceux scannés par ce vaisseau) aux composants `ScannedItem`.
  - La logique UI torique doit être gérée visuellement (grille torique, wrap d'items), mais les coordonnées relatives reçues par scan restent "locales" dans le référentiel du vaisseau.

## 4. Transmission des Ordres (Frontend -> Game Server)
- Pour l'instant géré partiellement, mais le flux inverse consisterait en :
  - Un composant UI (ex: `ActionTab`) génère un payload (ex: `move`, `scan`).
  - Appelle une fonction `sendMessage` exposée par `useGameWebSocket`.
  - Le message est envoyé via WebSocket local.
  - Le proxy Node.js `WS.send()` relaye la commande vers `wss://24hc26.haum.org/ws`.
