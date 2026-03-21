# API & WebSockets Endpoints

## 1. WebSockets
Le système communique entièrement via WebSockets.

### Backend Proxy -> Game Server
- **URL :** `wss://24hc26.haum.org/ws`
- Chaque vaisseau possède sa propre instance de websocket (`backend/src/websocket.ts`).
- **Heartbeat:** Un `{ "type": "ping" }` est envoyé périodiquement.

### Frontend -> Backend Proxy
- **URL :** `ws://localhost:8080/` (ou l'IP du serveur docker, port 8080).
- Le proxy aggrège les événements de chaque vaisseau et les transmet au frontend sous ce format :
  ```json
  {
      "name": "<nom_vaisseau_local>",
      "type": "<type_event>",
      "data": { ... } // Payload brut du serveur
  }
  ```

## 2. Contrats de Messages (Game Server)

### Evénement `hello`
Généré à la connexion. Indique les stats initiales du vaisseau, les infos de la carte.
- Le frontend le parse pour créer la liste initiale dans `GameState.vessels`.

### Evénement `GAME_STATE`
Etat global si fournit.
- Structure: `{ "type": "GAME_STATE", "payload": GameState }`

### Scans (`active_scan` & `passive_scan`)
Transmis sous `type: 'recv'`.

#### Active Scan (Radar Manuel)
Détecte un objet précis à une position absolue.
```json
{
  "name": "vessel1",
  "type": "recv",
  "data": {
    "type": "active_scan",
    "what": "vessel",
    "vessel": "Equipe:3",
    "position": [42, -12]
  }
}
```

#### Passive Scan (Explosion)
Evénement environnemental.
```json
{
  "name": "vessel1",
  "type": "recv",
  "data": {
    "type": "passive_scan",
    "what": "explosion",
    "position": [10, -5]
  }
}
```

#### Passive Scan (Mouvement)
Un vaisseau à proximité a bougé. La position n'est **pas** fournie, seulement le vecteur de mouvement.
```json
{
  "name": "vessel1",
  "type": "recv",
  "data": {
    "type": "passive_scan",
    "what": "move",
    "vessel": "Equipe:3",
    "movement": [1, -1]
  }
}
```

**Note :** Le frontend (`useGameWebSocket`) doit croiser le `move` avec l'historique des scans pour mettre à jour la `position` de l'ennemi. S'il est inconnu, l'information ne va que dans les logs.
