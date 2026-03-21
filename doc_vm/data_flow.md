# Flux de Données et Interactions Majeures (Moteur Spacebattle)

Le serveur maintient un cycle de simulation asynchrone où il calcule la physique et résout les événements, tout en réagissant aux paquets entrants sur les WebSockets.

## Schéma Global du Flux

```text
[Client Node.js / Autre équipe]
       ^       | 
       |       | (JSON WS Payload)
       v       v
[ aiohttp (main.py) ] --> Validation JSonschema (messages/__init__.py)
       |       ^
   Route       | (Envoi d'events: active_scan, damage, etc.)
       v       |
[ game.py (Game instance) ] --> Trouve le bon Vaisseau (WeakRef)
       |
       v
[ vessel.py (onMsg_XXX) ] --> Action (Tir, Move, Scan)
       |
       v
[ universe.py ] --> Mise à jour de l'état global et collision
```

### 1. Routine de Ticks (`universe_update_task`)
Dans `game.py`, chaque univers possède une boucle infinie asynchrone qui cadence la partie (environ toutes les 100ms) :
1. Mise à jour de l'horloge interne `u.t`.
2. Appel à `o.onUpdate(dt, t)` sur tous les objets appartenant au groupe `"update"`.
3. C'est ici que les vaisseaux avancent s'ils avaient une cible (`self.move`), que les torpilles se déplacent et que les mines explosent (en fin de timer).

### 2. Validation et Routage des Commandes
1. `main.py` reçoit un payload texte, le parse en JSON.
2. Appelle `route_message()` qui passe le payload à `validate_msg()` (défini dans `messages/__init__.py`). Si le JSON est invalide, une erreur est retournée immédiatement.
3. Le payload est routé dynamiquement : `getattr(obj, 'onMsg_' + data['type'])` (ex: `onMsg_fire_torpedo`).

### 3. Logique de Vaisseau et Énergie
- Chaque action (sauf les pings) requiert et consomme de l'énergie (définie dans `ENERGY` sur `vessel.py`).
- Les actions sont protégées par des décorateurs pythoniques vitaux :
  - `@playing_only` : Bloque si la bataille n'est pas encore démarrée.
  - `@iem_sensitive` : Bloque si le vaisseau est actuellement sous l'effet d'une IEM (`iemed_until > u.t`).
  - `@use_energy(amount)` : Déduit l'énergie avant d'autoriser l'action (échoue et inflige 1 dégât si énergie insuffisante).

### 4. Diffusion (Passive vs Active)
- **Actif** : Lorsqu'un vaisseau lance un `scan_radar`, il reçoit des réponses directes (`active_scan`) depuis sa propre boucle `onMsg_scan_radar`.
- **Passif** : Lorsqu'un événement survient (déplacement d'un autre vaisseau ou tir de laser), le moteur émet un événement vers les radars locaux. La méthode `onPassiveScan()` filtre via la distance de Manhattan (`radar_radius`) et envoie silencieusement un événement `passive_scan` au client.
