# Carte de Contexte Rapide (Context Map)

Ce document sert de référence rapide pour savoir "où toucher" lorsqu'on veut modifier une fonctionnalité sans relire toute l'architecture.

## 1. Fichiers Stratégiques Frontend

| Fichier | Responsabilité Principale | Quand le modifier ? |
|---------|---------------------------|---------------------|
| `/frontend/src/types/game.types.ts` | Contrats et types d'objets (Vessel, GameState, ScannedObject). | Ajouter un attribut reçu par le serveur (ex: `cooldown`). |
| `/frontend/src/hooks/useGameWebSocket.ts` | **Cœur Logique.** Gère la connexion locale et le calcul de la state (`setGameState`). Parse les JSON des scans. | Nouveau message reçu ? Nouveau comportement de radar ? Un vaisseau ne s'affiche pas ? **C'est ici.** |
| `/frontend/src/components/Dashboard/Dashboard.tsx` | Layout principal. Affiche une grille de `RadarView`. | Changer la disposition globale des fenêtres. |
| `/frontend/src/components/Radar/RadarView.tsx` | Composant Radar. Affiche un vaisseau et *ses* objets scannés. Gère le fond torique. | Stylisation du radar, affichage de l'énergie. |
| `/frontend/src/components/Radar/Vessel.tsx` | Affiche l'icône / style du vaisseau local. | Changer l'icône, animer le centre du radar. |
| `/frontend/src/components/Radar/ScannedItem.tsx` | Affiche un ennemi, un astéroïde ou une explosion sur le radar. | Ajouter la flèche directionnelle (`lastMovement`), changer la couleur d'une explosion. |
| `/frontend/src/components/Sidebar/Tabs/LogsTab.tsx` | UI pour les logs (`GameState.logs`). | Formater les logs en couleur. |
| `/frontend/src/utils/coordinates.ts` | Logique d'univers torique et positionnement relatif (CSS left/top/transform). | Fixer un bug d'affichage où un objet ne wrap pas correctement sur les bords. |

## 2. Fichiers Stratégiques Backend Proxy

| Fichier | Responsabilité Principale | Quand le modifier ? |
|---------|---------------------------|---------------------|
| `/backend/src/websocket.ts` | Proxifie le serveur de jeu. Maintient un ping. | Si le socket se déconnecte, si on veut filtrer des events avant de les envoyer au frontend. |
| `/backend/src/Vessel.ts` | Instancie une connexion WS par vaisseau (avec son token). | Ajouter un nouveau vaisseau de l'équipe, gérer les initial stats. |

## 3. Flux Rapide de Debug

**Cas : Un nouvel événement "bonus_pickup" a été ajouté par le serveur de jeu.**
1. Ajouter `'bonus_pickup'` au type `what` dans `ScannedObject` (dans `game.types.ts`).
2. Mettre à jour `useGameWebSocket.ts` (section `data.type === 'recv'`) pour parser cet event, générer une clé d'objet, et l'ajouter au `prev.scannedObjects`.
3. Mettre à jour `ScannedItem.tsx` pour afficher un icône spécifique (ex: une étoile dorée) si `obj.what === 'bonus_pickup'`.
