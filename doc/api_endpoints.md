# Contrats d'Interface et WebSockets

Le projet utilise exclusivement des WebSockets. Voici la structure des événements majeurs.

## 1. Messages du Backend vers le Serveur Python (Moteur Spacebattle)

- **Authentification (`main`)** :
  ```json
  { "type": "start", "team": "FTP", "vessels": [[7, 6, 1, 1], [1, 0, 4, 5]], "key": "secret_key" }
  ```
- **Connexion de vaisseau (`vesselX`)** :
  ```json
  { "type": "connect", "id": "<token>", "key": "<key>" }
  ```
- **Actions de combat (`vesselX`)** :
  ```json
  { "type": "scan_radar" }
  ```
  *(D'autres commandes d'action devront être implémentées comme le tir, le déplacement, etc.)*

## 2. Messages du Backend vers le Frontend React

Le Backend "enrobe" les messages originaux du moteur distant pour y ajouter un contexte d'origine (`name`, `type`, `stype`). Format relayé par `WS.ts` :
```json
{
  "name": "vessel1",
  "type": "recv", 
  "stype": "active_scan",
  "data": { /* charge utile d'origine */ }
}
```

### Événements de cycle de vie Frontend
- **hello** : Envoyé dès la connexion initiale du client au proxy local.
  ```json
  { 
    "type": "hello", 
    "vessels": [ { "name": "vessel1", "hp": 100, "energy": 100, "stats": [7,6,1,1] } ] 
  }
  ```
- **energy_update** : Envoyé par le proxy toutes les secondes si une variation a eu lieu.
  ```json
  { "name": "vessel1", "type": "energy_update", "energy": 84 }
  ```

### Événements du Radar
Interprétés dans le Frontend avec les conditions de parsing suivantes (`stype` = `active_scan` ou `passive_scan`) :

- **Scan Actif (Position révélée)** :
  ```json
  { 
    "what": "vessel", 
    "vessel": "EquipeEnnemie:3", 
    "position": [10, -5] 
  }
  ```
  *(Autres types de `what` pour un actif : `explosion`, `laser`, `missile`, `iem`, `mine`, `asteroid`, `resource`...)*

- **Scan Passif (Déplacement détecté, sans position absolue)** :
  ```json
  { 
    "what": "move", 
    "vessel": "EquipeEnnemie:3", 
    "movement": [2, 1] 
  }
  ```

### Événements de dégâts (HP)
Les dégâts arrivent généralement via l'enveloppe proxy (`type: "recv"`) avec `stype` égal à `damage` (et parfois `dammage` selon la source).

- **Format relayé (cas nominal)** :
  ```json
  {
    "name": "vessel1",
    "type": "recv",
    "stype": "damage",
    "data": { "type": "damage", "hp": 73 }
  }
  ```

- **Compatibilité typo source** :
  ```json
  {
    "name": "vessel1",
    "type": "recv",
    "stype": "dammage",
    "data": { "type": "dammage", "dammage": 20 }
  }
  ```

Règle Frontend: si `hp` est fourni, il remplace la valeur courante; sinon si un montant de dégâts (`damage`/`dammage`/`amount`) est fourni, le Frontend recalcule `hp = max(0, hp_courant - dégâts)`.
