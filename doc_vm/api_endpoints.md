# API et Commandes de Vaisseau (Serveur Python)

Tous les échanges passent par l'unique route WebSocket `/ws`.
Voici les commandes supportées par les clients (dédiées au combat), implémentées dans `messages/vessels.py` et interceptées par `vessel.py`.

## Connexion et Équipe

- **`start`** : Demande l'insertion de l'équipe dans un lobby ou tournoi.
  - *Payload* : `{ "type": "start", "team": "NomEquipe", "vessels": [[H, A, S, R], ...], "key": "SecretKey" }`
- **`connect`** : Permet à un client de prendre le contrôle d'un vaisseau spécifique après le `start`.
  - *Payload* : `{ "type": "connect", "id": "NomEquipe:1:xxxxx" }`

## Commandes de Combat (Consomment de l'Énergie)

Toutes ces commandes obéissent à un dictionnaire JSON strict. Les vecteurs `direction` sont passés sous la forme `[dx, dy]`.

### Déplacement
- **`move`** (Coût : Scalable `min(dlen/dmax * 5, 5)`)
  - *Payload* : `{ "type": "move", "direction": [dx, dy] }`
  - *Effet* : Modifie le vecteur vitesse local du vaisseau qui se mettra à jour au fil des Ticks d'univers.

### Scanners
- **`scan_radar`** (Coût : 5)
  - *Payload* : `{ "type": "scan_radar" }`
  - *Effet* : Scanne autour du vaisseau (dans le rayon de son radar calculé d'après sa stat `R`) et renvoie au client des messages `{"type": "active_scan", "what": "vessel|mine|asteroid|...", "position": [x,y]}`.

### Armes et Effets
- **`fire_torpedo`** (Coût : 10)
  - *Payload* : `{ "type": "fire_torpedo", "direction": [dx, dy] }`
  - *Effet* : Tire un projectile persistant qui avance vers sa cible.
- **`fire_laser`** (Coût : 50)
  - *Payload* : `{ "type": "fire_laser", "direction": [dx, dy] }`
  - *Effet* : Attaque instantanée sur une ligne de vue de type `hypervoxels_line`. 20 de dégâts au premier vaisseau touché.
- **`fire_iem`** (Coût : 30)
  - *Payload* : `{ "type": "fire_iem", "direction": [dx, dy] }`
  - *Effet* : Attaque de zone en ligne (traverse tout). Paralyse les vaisseaux touchés pendant 5 secondes (IEM).
- **`drop_mine`** (Coût : 10)
  - *Payload* : `{ "type": "drop_mine", "delay": temps_en_secondes }`
  - *Effet* : Pose une mine stationnaire qui explose après `delay`.
- **`autodestruction`** (Coût : N/A)
  - *Payload* : `{ "type": "autodestruction" }`
  - *Effet* : Détruit le vaisseau et inflige 20 dégâts en AoE (Area of Effect) à rayon de 5 cases.

## Retour au Client

Le serveur python enverra nativement des messages tels que :
- `{ "type": "start_battle" }` : Signal de départ pour lancer l'IA.
- `{ "type": "damage", "hp": int }` : Si le vaisseau subit des dégâts.
- `{ "type": "low_energy" }` : Tentative d'action non-autorisée et pénalisée d'1 dégât.
- `{ "type": "iem_damage" }` / `{ "type": "iem_frozen" }` : Feedback visuel du statut de paralysie.
