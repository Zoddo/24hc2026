# Vue d'ensemble de l'Architecture (24h du Code 2026 - Spacebattle)

Ce repository (`24hc2026`) contient un projet Full-Stack (Node.js / React) qui fait l'interface avec le moteur de jeu Spacebattle distant en Python (ou en local via `repo_vm`). L'application est entièrement conteneurisée via Docker.

## Organisation des dossiers

- `/backend/` : Serveur Node.js (TypeScript) intermédiaire.
  - **Rôle principal** : Sert de proxy entre le moteur de jeu Spacebattle (`wss://24hc26.haum.org/ws`) et les clients Frontend (`ws://<ip>:8080/`).
  - **Fonctionnalités clés** :
    - Gestion autonome de l'état des vaisseaux (instances de `Vessel`).
    - Simulation des cycles de régénération d'énergie (+4/sec, max 100).
    - Déclenchement automatique des commandes (ex: `scan_radar`).
    - Relai des messages (websocket) aux clients connectés pour affichage.
- `/frontend/` : Application React (Vite / TypeScript / Tailwind CSS).
  - **Rôle principal** : Visualisation en temps réel de la bataille, tableau de bord, logs et positionnement relatif (radar).
  - **Fonctionnalités clés** :
    - Interface utilisateur divisée en composants (Dashboard, Sidebar, RadarView).
    - Gestion complexe de l'état asynchrone WebSocket via le hook custom `useGameWebSocket.ts`.
    - Interprétation des scans actifs et passifs (tracking vectoriel et positionnel).
- `/doc/` : Documentation technique d'auto-référence pour l'IA et les développeurs.
- `/docker-compose.yml` : Orchestration permettant de lancer simultanément Backend et Frontend dans un environnement isolé.

## Architecture Technologique

- **Backend** : Node.js (v20+), TypeScript natif (`ts-node` ou compilé), librairie `ws`.
- **Frontend** : React 18, Vite, Tailwind CSS pour le style rapide, TypeScript pour la robustesse.
- **Protocoles** : WebSockets purs (`ws://` / `wss://`). Le backend agit de façon duale : **Client WS** (vers le serveur du HAUM) et **Serveur WS** (pour le Frontend React).
