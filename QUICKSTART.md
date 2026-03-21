# Quick Start : IronFortress Champion

## ⚡ Lancement Immédiat

### Windows (PowerShell)
```powershell
cd C:\Users\binar\Documents\dev\24hc2026
.\run-ironfortress.ps1
```

### Linux / Mac (Bash)
```bash
cd ~/24hc2026
./run-ironfortress.sh
```

### Mode Manuel
```bash
cd backend
npm install  # Si première fois
export CHAMPION_AI=ironfortress
npm run dev
```

---

## 📋 Étapes du Lancement

1. **Compilation TypeScript** (si nécessaire)
   ```
   > tsc
   ```

2. **Démarrage du Backend**
   ```
   [websocket.ts] [main] WebSocket connection established.
   [websocket.ts] [vessel1] WebSocket connection established.
   Attaching IronFortress AI to vessel 1...
   [IronFortress] Initialized with vessel1
   ```

3. **Attente du Combat**
   ```
   [websocket.ts] [main] Received message: { type: 'start_battle', ... }
   [vessel1] Starting attached AI...
   [IronFortress] Decision loop started (450ms intervals)
   ```

4. **Combat Actif**
   ```
   [IronFortress] Ennemi détecté → HUNTING
   [IronFortress] LASER → enemy (dist: 85)
   [IronFortress] Tir de torpille → enemy (dist: 120)
   [vessel1] Energy updated: 45
   ```

---

## 🔍 Vérifier que Ça Marche

### Via Logs du Backend
Cherchez les messages avec `[IronFortress]` :
```bash
npm run dev 2>&1 | grep IronFortress
```

### Via Frontend React
1. Ouvrez http://localhost:3000
2. Regardez le **Radar View** pour voir les mouvements
3. Regardez le **Dashboard** pour HP et Energy
4. Regardez le **Log View** pour les actions

### Via API Websocket (Test Manual)
```bash
wscat -c ws://localhost:8080
> {"name": "main", "data": {"type": "start", "team": "Testeurs", "vessels": [[9,5,3,8]], "key": "test_key"}}
```

---

## ⚙️ Configuration

### Variables d'Environnement Disponibles

```bash
# Activer IronFortress (REQUIS)
export CHAMPION_AI=ironfortress

# Nom de l'équipe
export TEAM_NAME=FTP@B

# Port du backend
export PORT=8080

# Fichier d'état
export STATE_FILE=state.json

# Exemple complet
CHAMPION_AI=ironfortress TEAM_NAME=MonTeam PORT=8080 npm run dev
```

### Modifiez les Stats du Champion

Dans `/backend/src/index.ts`, ligne ~57:
```typescript
if (process.env.CHAMPION_AI === 'ironfortress' && IronFortress) {
    vesselStats = [9, 5, 3, 8]; // Modifiez ici !
    // ...
}
```

---

## 🐛 Troubleshooting

### "CHAMPION_AI not found"
```bash
# Vérifiez que la variable est définie
echo $env:CHAMPION_AI    # PowerShell
echo $CHAMPION_AI        # Bash

# Relancez avec la variable
CHAMPION_AI=ironfortress npm run dev
```

### "IronFortress champion not available"
```bash
# Compilez le TypeScript
npx tsc

# Vérifiez que le fichier existe
ls -la backend/src/champions/IronFortress.ts
```

### "Champion attached but not starting"
1. Vérifiez que `start_battle` est envoyé par le serveur SpaceBattle
2. Regardez les logs avec `grep -i "starting attached"`
3. Vérifiez que `vessel.ai.start()` est appelé dans `Vessel.onStartBattle()`

### Erreurs de Compilation TypeScript
```bash
# Nettoyez et recompilée
rm -rf backend/dist
npx tsc
```

---

## 📊 Métriques de Performance

### CPU / Memory (Estimation)
- **Backend + Champion** : ~40MB RAM, <5% CPU (au repos)
- **Lors du combat** : ~60MB RAM, 10-15% CPU (boucle à 450ms)

### Latence (Estimation)
- **Décision → Action** : <50ms (en-process)
- **Radar scan → Processing** : <100ms

### Communication
- **Messages/sec** : ~2-5 (dépend de l'activité)
- **Bande passante** : <10KB/min

---

## 🎯 Prochaines Étapes

### 1️⃣ Valider le Fonctionnement
- [ ] Lancer le backend
- [ ] Voir les logs du champion
- [ ] Vérifier le radar sur http://localhost:3000

### 2️⃣ Tester en Compétition  
- [ ] Rejoindre un tournoi
- [ ] Laisser IronFortress combattre
- [ ] Analyzer les logs de combat

### 3️⃣ Créer un Nouveau Champion (Optionnel)
- [ ] Copiez `/backend/src/champions/IronFortress.ts`
- [ ] Modifiez la logique FSM
- [ ] Lancez avec `CHAMPION_AI=mynewchampion`

### 4️⃣ Optimisations
- `tick()` frequency
- Seuils de décision (distances, énergie)
- Stratégies de ciblage

---

## 📚 Documentation Connexe

- **[CHAMPION_GUIDE.md](./CHAMPION_GUIDE.md)** — Guide complet des champions
- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Diagrammes avant/après
- **[/backend/src/champions/IronFortress.ts](./backend/src/champions/IronFortress.ts)** — Code source

---

## 🆘 Support

Si ça ne fonctionne pas :

1. Vérifiez les logs
   ```bash
   CHAMPION_AI=ironfortress npm run dev 2>&1 | tee backend.log
   ```

2. Vérifiez la compilation
   ```bash
   npx tsc --listFiles | grep IronFortress
   ```

3. Vérifiez la connexion WebSocket
   ```bash
   grep -i "websocket" backend.log | tail -20
   ```

4. Vérifiez le démarrage du combat
   ```bash
   grep -i "start_battle\|attached\|decision" backend.log
   ```

Bonne chance! 🚀
