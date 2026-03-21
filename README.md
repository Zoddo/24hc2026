# 24hc2026

Un projet full-stack contenant un backend (Node.js) et un frontend. Le projet est entièrement conteneurisé et configuré pour s'exécuter facilement avec Docker.

## Structure du projet

- `/backend` : Code source de l'application backend (Node.js).
- `/frontend` : Code source de l'interface utilisateur frontend (React / Node).
- `docker-compose.yml` : Fichier de configuration pour orchestrer le lancement simultané des conteneurs backend et frontend.

## Prérequis

Afin de pouvoir exécuter ce projet sur votre machine, vous devez avoir installé :
- [Docker](https://www.docker.com/get-started)
- [Docker Compose](https://docs.docker.com/compose/install/)

## Démarrage rapide

Pour construire les images et lancer l'application complète via Docker, exécutez la commande suivante à la racine du projet :

```bash
docker compose up --build
```

Une fois les conteneurs lancés, les services devraient être accessibles sur les ports définis dans votre `docker-compose.yml` (généralement `http://localhost:3000` pour le frontend).

## Arrêter les services

Pour arrêter l'application, vous pouvez utiliser le raccourci `Ctrl + C` dans le terminal où s'exécute le processus, ou bien exécuter la commande suivante :

```bash
docker compose down
```

## Licence

Voir le fichier [LICENSE](./LICENSE) pour plus d'informations sur les conditions d'utilisation et de distribution.
