# Vue d'ensemble de l'Architecture (Moteur Python Spacebattle)

Ce dossier (`repo_vm/24hc26_spacebattle/server`) contient le moteur de jeu "Spacebattle" développé en Python, servant de backend de simulation pour l'événement des 24h du Code 2026.

## Organisation des dossiers

- `/server/main.py` : Le point d'entrée du serveur. Initialise un serveur HTTP/WebSocket asynchrone via `aiohttp` et gère le cycle de vie de la boucle `asyncio`.
- `/server/game/` : Cœur de la simulation spatiale.
  - **`game.py`** : Moteur de session qui instancie et gère les différentes `Universe` (lobbies vs tournois). Valide les clés d'équipe et route les connexions.
  - **`universe.py`** : Gère l'environnement spatial. Garde trace de tous les objets par "groupes" (ex: `vessel`, `collidable`, `update`, `radar`) grâce à des `WeakSet`.
  - **`vessel.py`** : Logique centrale d'un vaisseau, ses statistiques, l'exécution des commandes des joueurs (déplacement, tirs, scans) et sa boucle locale de mise à jour (`onUpdate`).
  - **`vector.py`** : Fonctions d'aide mathématique pour calculer les déplacements et les lignes d'effets dans la grille torique (modulo `u.size`).
  - **`torpedo.py`, `mine.py`, `asteroid.py`, `resource.py`** : Différentes entités peuplant l'univers.
- `/server/messages/` : Schémas JSON (`jsonschema`) pour valider rigoureusement toutes les commandes envoyées par les équipes via WebSocket.

## Architecture Technologique

- **Langage** : Python 3.
- **Serveur Asynchrone** : `aiohttp` (pour les WebSockets et les routes HTTP d'administration/documentation) piloté par la boucle native `asyncio`.
- **Mécanique spatiale** :
  - **Système de Ticks** : Le jeu n'est pas "tour par tour" mais "temps réel cadencé" (`while len(teams) > 1: asyncio.sleep(delay)` dans `game.py`). Le tick rate est approximativement de 10 FPS (100ms de `delay`).
  - **Cartographie** : L'univers est fermé, avec des déplacements et des distances calculés modulo `size` (topologie torique/Pac-Man).
- **Communication** : JSON sur WebSockets purs (`ws://<ip>:8080/ws`).
