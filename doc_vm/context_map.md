# Map du Contexte Moteur Python (Aide-mémoire IA)

Ce fichier sert de point d'entrée rapide pour un agent IA ou développeur souhaitant modifier la logique fondamentale de la simulation Spacebattle en Python.

## 🛠 Cœur du Moteur (`server/game/`)

- **`game.py`** : **Le Chef d'orchestre global**
  - Crée les instances de `Universe`.
  - Lance la boucle asynchrone `universe_update_task(u)` (le moteur de Ticks temps-réel à ~10 FPS).
  - 👉 **Action** : À modifier si l'on souhaite changer les règles de victoire, l'intervalle des Ticks de jeu, ou la génération aléatoire initiale d'astéroïdes et de ressources.
- **`universe.py`** : **Le Gestionnaire spatial**
  - Très bas niveau. Il regroupe simplement les entités en set (ex: `u.iter('collidable')`).
  - Gère les entrées/sorties de la map, l'effacement global (`clean()`).
- **`vessel.py`** : **L'Avatar du Joueur (LE PLUS IMPORTANT)**
  - Contient toute la logique des actions.
  - Chaque méthode `onMsg_XXX()` représente l'implémentation d'une commande (ex: `onMsg_fire_laser` calcule la ligne de tir avec `hypervoxels_line`).
  - Contient la méthode `onUpdate(dt, t)` appelée 10 fois par seconde qui applique physiquement les vecteurs `self.move`.
  - 👉 **Action** : C'est ICI qu'il faut coder de nouvelles armes, ajuster les coûts en `ENERGY`, modifier les dégâts infligés (`await o.damage(20)`) ou changer les multiplicateurs des LUT (Look-Up Tables : `HP_LUT`, `RADAR_LUT`).
- **`messages/__init__.py` et `messages/vessels.py`** : **Validation des schémas JSON**
  - Les requêtes sont formellement validées par la librairie `jsonschema`.
  - 👉 **Action** : Pour créer un nouveau message entrant du joueur, il faut : 1. Créer le dictionnaire de schéma JSON dans `vessels.py` ; 2. L'ajouter à la liste `validators` dans `__init__.py` ; 3. Coder la fonction `onMsg_xxx` correspondante dans `vessel.py`.

## 🔧 Workflow express : Ajouter une nouvelle arme "Canon Lourd"

1. **Définir le schéma JSON** : Dans `server/messages/vessels.py`, ajouter un dict `MSG_FIRE_CANON` nécessitant un vecteur de direction.
2. **Enregistrer le schéma** : Dans `server/messages/__init__.py`, relier `"fire_canon": MSG_FIRE_CANON` dans le tableau `validators`.
3. **Créer la constante énergétique** : Dans `server/game/vessel.py` (`class ENERGY`), ajouter `canon = 60`.
4. **Implémenter la logique de tir** : Toujours dans `vessel.py`, coder une méthode asynchrone :
   ```python
   @playing_only
   @iem_sensitive
   @use_energy(ENERGY.canon)
   async def onMsg_fire_canon(self, data):
       # Calculs de trajectoire
       # Application des dégâts avec await o.damage()
   ```
