# Guide d'Intégration des Champions IA

## Architecture

Le système de champions a été intégré directement dans le backend Node.ts. Les champions IA s'exécutent comme des modules autonomes au sein du processus backend, sans créer de serveurs séparés.

### Structure

```
/backend/src/
├── index.ts              # Point d'entrée - charge et attache les champions
├── Vessel.ts             # Classe Vessel modifiée avec support pour IA (interface Champion)
├── champions/
│   └── IronFortress.ts   # Champion IronFortress (IA autonome)
```

## Champion : IronFortress

**Statistiques :** `[9, 5, 3, 8]` (HP=9, Attack=5, Speed=3, Radar=8)

**Rôle :** Tank autonome ultra-résistant avec stratégie défensive et gestion d'énergie stricte.

**Machine à États :**
- `PATROLLING` : Exploration, pas d'ennemi connu
- `HUNTING` : Ennemi détecté, approche et engagement
- `KITING` : HP bas ou sous le feu, retraite tactique
- `RESOURCE_RUN` : Rechargement énergétique
- `LAST_STAND` : HP critique, tir maximal sur l'ennemi

## Configuration & Lancement

### Option 1 : Lancer avec le backend TypeScript (⭐ RECOMMANDÉ)

**Compiler et démarrer avec le champion activé :**

```bash
cd backend
export CHAMPION_AI=ironfortress
npm run dev
```

Le backend va :
1. Compiler le TypeScript (`src/` → `dist/`)
2. Se connecter au serveur Spacebattle distant
3. Créer une équipe avec les stats du champion
4. Attacher IronFortress au premier vaisseau
5. Lancer la boucle de décision du champion au démarrage du combat

### Configuration via Variables d'Environnement

```bash
# Lancer avec championAI
CHAMPION_AI=ironfortress npm run dev

# Personnaliser le nom de l'équipe
TEAM_NAME=MyTeam CHAMPION_AI=ironfortress npm run dev

# Utiliser un fichier state personnalisé
STATE_FILE=state-custom.json CHAMPION_AI=ironfortress npm run dev

# Si vous n'avez pas NODE_PATH configuré corretement
NODE_PATH=/path/to/backend/node_modules npm run dev
```

### Option 2 : Builder et Lancer (Production)

```bash
cd backend
npm run build
NODE_PATH=./node_modules CHAMPION_AI=ironfortress node ./dist/index.js
```

## Comment Ça Marche

### Cycle de Vie

1. **Initialisation** : Au démarrage du backend
   - Importe la classe `IronFortress` depuis `src/champions/`
   - Crée une instance `Vessel` avec les stats de IronFortress `[9, 5, 3, 8]`
   - Attache une instance d'`IronFortress` au vaisseau

2. **Démarrage du Combat** : Quand le serveur Spacebattle envoie `start_battle`
   - Le `Vessel` reçoit l'événement
   - Appelle `vessel.ai.start()` si une IA est attachée
   - La boucle de décision du champion démarre (interval de 450ms)

3. **Boucle de Décision** (tous les 450ms)
   - Récupère l'état du radar et les infos du vaisseau
   - Analyse les ennemis, ressources, mines
   - Prend une décision basée sur la machine à états
   - Envoie les commandes (move, scan_radar, fire_laser, etc.) via `vessel.send()`

4. **Communication** : Les commandes du champion
   - Passent par `Vessel.send()` qui gère l'énergie
   - Sont envoyées au serveur Spacebattle via WebSocket
   - Les dégâts / événements reviennent au `Vessel`
   - The Vessel met à jour son état HP, énergie
   - IronFortress met à jour son état interne et réagit

## Ajouter un Nouveau Champion

### Template

```typescript
// backend/src/champions/MyChampion.ts

import Vessel from '../Vessel.ts';
import log from '../utils/log.ts';

export default class MyChampion {
    constructor(vessel: Vessel) {
        this.vessel = vessel;
    }

    public start(): void {
        // Appelé quand le combat démarre
        // Initialiser la boucle de décision
    }

    public shutdown(): void {
        // Appelé à l'arrêt
        // Nettoyer les ressources (intervals, etc.)
    }
}
```

### Enregistrement

```typescript
// backend/src/index.ts

let MyChampion: any = null;
try {
    const champion = await import('./champions/MyChampion.ts');
    MyChampion = champion.default;
} catch (e) {
    log('MyChampion not available');
}

// Puis lors de la création du vaisseau :
if (process.env.CHAMPION_AI === 'mychampion' && MyChampion) {
    vessels[index].ai = new MyChampion(vessels[index]);
}
```

## Monitoring

Le champion enregistre ses actions dans les logs du backend :

```
[IronFortress] Initialized with vessel1
[IronFortress] Decision loop started (450ms intervals)
[IronFortress] LASER → enemy (dist: 85)
[IronFortress] Ennemi détecté → HUNTING
```

Accédez au frontend React sur `http://localhost:3000` pour visualiser le radar et les actions du champion en temps réel.

## Points Clés

✅ **Un seul fichier par champion** (portable, pas de dépendances externes)
✅ **Utilise le backend existant** (pas de nouveau serveur)
✅ **Identifiable et configurable** via `CHAMPION_AI` et `TEAM_NAME`
✅ **Intégration complète** avec le système Vessel (énergie, HP, radar)
✅ **Gestion d'état FSM** robuste et prévisible
✅ **Arrêt gracieux** lors du shutdown du backend

## Troubleshooting

### Le champion ne démarre pas

```bash
# Vérifier que la variable est bien définie
echo $env:CHAMPION_AI

# Vérifier les logs du backend
CHAMPION_AI=ironfortress npm run dev 2>&1 | grep -i iron
```

### Erreurs de compilation TypeScript

```bash
# Nettoyer et recompiler
rm -rf dist
npx tsc
```

### Le champion existe mais ne reçoit pas les mises à jour du radar

Assurez-vous que le hooking sur `vessel.ws.on('active_scan', ...)` est bien établi dans la méthode `start()` du champion.
