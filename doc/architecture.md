# Architecture du projet "Space Ants"

## Vue d'ensemble Technologique
Ce projet implémente l'interface de visualisation et de commandement pour des batailles de flottes spatiales programmées. 
Il se compose de deux grandes parties distinctes :

1. **Frontend (Interface React)**
   - **Framework:** React + Vite.js.
   - **Langage:** TypeScript (strict).
   - **Style:** Tailwind CSS (thème Sci-Fi / Cyberpunk).
   - **Rôle:** Afficher l'état du jeu (Radar torique torique, Dashboard, Logs) et envoyer des commandes. Il n'intègre pas la logique du jeu, mais parse les messages WebSocket via un custom Hook robuste.

2. **Backend (Proxy Node.js)**
   - **Technologie:** Node.js pur avec le module `ws`.
   - **Rôle:** Se connecte au vrai serveur de jeu (`wss://24hc26.haum.org/ws`) et relaye les informations vers une connexion locale pour le Frontend (ex: `ws://10.118.173.143:8080/` ou `localhost:8080`).
   - Gère le ping / heartbeat automatiquement.

3. **Infrastructure (Docker)**
   - **Outil:** `docker-compose.yml`.
   - **Rôle:** Lance le backend (port 5000 / 8080) et le frontend (port 3000) dans des conteneurs isolés, permettant le hot-reload React en développement.

## Organisation des Dossiers
```text
/
├── backend/
│   ├── src/
│   │   ├── index.ts        # Point d'entrée, configure le WS Serveur local (8080)
│   │   ├── websocket.ts    # Classe WS proxy pour communiquer avec le serveur maître
│   │   └── Vessel.ts       # Représente la connexion d'un vaisseau sur le proxy
│   └── Dockerfile          # Image Node locale
│
├── frontend/
│   ├── src/
│   │   ├── components/     # Composants d'interface (Dashboard, Radar, Sidebar)
│   │   ├── hooks/          # Logique métier pure React (ex: useGameWebSocket.ts)
│   │   ├── types/          # Contrats TypeScript (game.types.ts)
│   │   └── utils/          # Fonctions pures, calculs toriques (coordinates.ts)
│   └── Dockerfile          # Image Vite locale
│
├── doc/                    # Documentation technique
└── docker-compose.yml      # Orchestration
```

## Principes de Conception Frontend (Strictes)
- **Séparation des Responsabilités:** Les composants React ne font que de l'UI. Le parsing JSON, le socket handling et le tracking (mouvements passifs / scans actifs) se trouvent dans `/hooks/useGameWebSocket.ts`.
- **Un Composant = Un Fichier:** Pas de composants monolithiques.
- **Typage Fort:** Tous les événements et l'état global sont dans `types/game.types.ts`.
