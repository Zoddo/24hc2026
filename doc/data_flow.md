# Flux de Données et Interactions Majeures

L'application repose intégralement sur des échanges temps-réel et asynchrones via WebSocket (WS). Il n'y a pas d'API REST classique.

## Schéma Global du Flux

```text
[Moteur Spacebattle Python (HAUM)] 
       ^
       | (WSS : Connexion distante)
       v
[Backend Node.js (Proxy & Logique de Vaisseau)] 
       ^
       | (WS : Port 8080 local)
       v
[Frontend React (UI & Tracking Visuel)]
```

### 1. Initialisation de la Connexion
1. Le **Backend** démarre, charge le fichier local `state.json` contenant la clé d'équipe et les tokens des vaisseaux.
2. Le Backend initie des connexions WS multiples au serveur distant (`wss://24hc26.haum.org/ws`), notamment une pour `main` (l'équipe) et une par `vesselX` (classe `Vessel.ts`).
3. Le **Frontend** se connecte au Backend sur le port 8080 en initiant le hook `useGameWebSocket.ts`.

### 2. La Boucle d'Énergie (Backend-Driven)
Le moteur de jeu distant ne transmet pas l'énergie en continu. C'est le **Backend** qui la maintient pour chaque vaisseau :
- Un `setInterval` de 1000ms ajoute +4 d'énergie (jusqu'à un plafond de 100).
- À chaque changement d'énergie, un événement WS `energy_update` est diffusé spécifiquement au Frontend pour fluidifier l'UI.
- Une action (ex: scan) consomme de l'énergie via la méthode `consumeEnergy(montant)`.

### 3. Cycle de Combat (Scans et Tirs)
- Lorsqu'un message `start_battle` est reçu du moteur, le vaisseau passe en mode combat (`inBattle = true`).
- Le **Backend** commence à émettre `scan_radar` selon son propre `scanInterval` (ex: toutes les 10 secondes), consommant 5 points d'énergie.
- Le serveur distant répond avec les éléments perçus dans le vide spatial (`active_scan` ou `passive_scan`).
- Le Backend réceptionne ces événements, met à jour potentiellement ses propres variables d'état (hp, stats), puis les **relaie sans altération majeure** aux clients Frontend connectés.

### 4. Interprétation Visuelle (Frontend)
- Le **Frontend** traite le flot ininterrompu de messages dans `useGameWebSocket.ts`.
- **Scans Passifs** (`what: 'move'`) : Permettent de déduire un déplacement (vecteur `[dx, dy]`). Si l'ennemi était connu sur le radar, le Frontend calcule et dessine sa nouvelle position estimée.
- **Scans Actifs** (`what: 'vessel', 'explosion', 'laser', 'missile', 'iem'`) : Fait apparaître des points chauds sur la vue radar avec un timer de "fade-out" basé sur le `scanInterval` avant effacement (simulation de la persistance rétinienne radar).
