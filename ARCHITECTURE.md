# Architecture : Avant vs Après

## 🔴 AVANT - Modèle Autonome (Problématique)

```
┌─────────────────────────────────────────────────────────────┐
│                    Serveur SpaceBattle                      │
│                  wss://24hc26.haum.org/ws                   │
└────────────┬──────────────────────────↑─────────────────────┘
             │                          │
        DUPLEX                      DUPLEX
      WebSocket                   WebSocket
             │                          │
    ┌────────▼──────────┐      ┌────────┴────────────┐
    │  IronFortress.js  │      │   Autre Backend     │
    │  (Processus       │      │   (TypeScript)      │
    │   Autonome)       │      │                     │
    │                   │      │  ✓ Gère Frontend    │
    │ ✓ Logique IA      │      │  ✓ Proxy WebSocket  │
    │ ✓ Boucle tick     │      │  ✗ Champions       │
    │ ✗ Intégré         │      │                     │
    │ ✗ Scalable        │      │   Clients React     │
    │ ✗ Difficile       │      │   (Visualisation)   │
    │   à maintenir     │      │                     │
    └───────────────────┘      └─────────────────────┘

❌ PROBLÈMES :
- Deux processus séparés
- Gestion complexe des dépendances
- Recréation du serveur par IronFortress
- Maintenance difficile
- État partagé problématique
```

---

## 🟢 APRÈS - Modèle Intégré (Optimal)

```
┌──────────────────────────────────────────────────────────────┐
│                   Serveur SpaceBattle                        │
│                 wss://24hc26.haum.org/ws                     │
└────────┬──────────────────────────────┬──────────────────────┘
         │                              │
      DUPLEX                         DUPLEX
    WebSocket                      WebSocket
         │                              │
    ┌────▼───────────────────────────────▼──────┐
    │        Backend Node.ts (Processus Unique) │
    │                                            │
    │  ┌──────────────────────────────────────┐ │
    │  │     WebSocket Proxy (WS.ts)          │ │
    │  │  ↓ Relaie messages vers Frontend     │ │
    │  └──────────────────────────────────────┘ │
    │                   ↑                        │
    │                   │                        │
    │  ┌────────────────┼──────────────┐         │
    │  │   Vessel #1    │   Vessel #2  │         │
    │  ├─ HP: 90        ├─ HP: 200     │         │
    │  ├─ Energy: 100   ├─ Energy: 100 │         │
    │  ├─ Stats: [9,5,  ├─ Stats: [7,6 │         │
    │  │         3,8]   │         4,7] │         │
    │  │                │              │         │
    │  │  ✅ AI Attached │  ❌ No AI    │         │
    │  │  ┌─────────────┐ │              │         │
    │  │  │ IronFortress│ │              │         │
    │  │  │   (Champion)│ │              │         │
    │  │  │             │ │              │         │
    │  │  │ - FSM Loop  │ │              │         │
    │  │  │ - Radar     │ │              │         │
    │  │  │ - Targeting │ │              │         │
    │  │  │ - Movement  │ │              │         │
    │  │  └─────────────┘ │              │         │
    │  │                │              │         │
    │  └─────┬──────────┼──────────────┘         │
    │        │          │                        │
    │  Commands        Commands                 │
    │  via send()      via send()                │
    │        │          │                        │
    └────────┼──────────┼────────────────────────┘
             │          │
          [move]     [scan_radar]
          [fire_*]   [drop_mine]
             │          │
             └────┬──────┘
                  ▼
          Serveur SpaceBattle
          (Traite les actions)

                    ↓

           Feedback (damage, energy, etc.)

                    ↓
         
   ┌─ Reçu par Vessel & Champion
   │
   ├─ Vessel update (HP, Energy)
   │
   └─ Champion reçoit via
      ws.on('active_scan', ...)
      ws.on('passive_scan', ...)

   Clients React
   (ws://localhost:8080)
   ↑
   │ Messages relayés
   │
   Backend WS Server

✅ AVANTAGES :
- ✓ Architecture unique et cohérente
- ✓ Pas de duplication de code
- ✓ Gestion centralisée de l'état
- ✓ Champions comme plugins du backend
- ✓ Facilement extensible
- ✓ Monitoring & logging uniformes
- ✓ Scalabilité : N champions dans 1 backend
```

---

## 🔄 Cycle de Vie du Champion

```
BACKEND STARTUP
    │
    ├─ index.ts: Import all champions
    │  └─ if (CHAMPION_AI === 'ironfortress')
    │     └─ IronFortress class loaded
    │
    ├─ ConnectToSpaceBattle
    │  └─ Create Vessel instances
    │     └─ Attach AI to Vessel #1
    │        └─ vessel.ai = new IronFortress(vessel)
    │
    └─ Listen for battle start
       │
       ▼
SERVER SENDS 'start_battle'
    │
    ├─ Vessel.onStartBattle()
    │  │
    │  ├─ Start radar scan loop
    │  │
    │  └─ IF vessel.ai exists:
    │     └─ vessel.ai.start()
    │        │
    │        ▼
    │    IronFortress.start()
    │    │
    │    ├─ Set state = PATROLLING
    │    │
    │    ├─ Hook into ws events:
    │    │  ├─ ws.on('active_scan', ...)
    │    │  └─ ws.on('passive_scan', ...)
    │    │
    │    └─ Start tick loop (450ms intervals)
    │       │
    │       ▼
    │    Every 450ms:
    │    ├─ Read vessel HP, energy, radar
    │    ├─ Process recent scans
    │    ├─ Analyse threats
    │    ├─ Execute FSM state
    │    └─ Send command: vessel.send({...})
    │       │
    │       ├─ Vessel.send()
    │       │  ├─ Check energy
    │       │  ├─ Deduct cost
    │       │  ├─ Send to SpaceBattle
    │       │  └─ Relay to clients
    │       │
    │       └─ Community reacts
    │          ├─ Vessel takes damage
    │          ├─ Energy regenerates (+4/s)
    │          └─ Radar reports new contacts
    │
    └─ LOOP continues until vessel destroyed
       │
       ▼
VESSEL DESTROYED / BACKEND SHUTDOWN
    │
    ├─ Vessel.shutdown()
    │  │
    │  └─ IF vessel.ai exists:
    │     └─ vessel.ai.shutdown()
    │        └─ Clear all intervals
    │
    └─ Cleanup
```

---

## 🎮 Les Trois États du Jeu

### En Multiplayer Réel
IronFortress se bat contre d'autres équipes en temps réel sur `wss://24hc26.haum.org/ws`

### Visualisation Frontend
```
Browser (http://localhost:3000)
    ├─ Dashboard (HP, Energy, Stats)
    ├─ Radar View (Position relative des ennemis)
    ├─ Log View (Actions du champion)
    └─ Connected via: ws://localhost:8080
       (Backend relay)
```

### En Local (Mode Test)
Pour tester localement avec `repo_vm`, modifier `websocket.ts`:
```typescript
public ws = new WebSocket("ws://localhost:9999"); // VM local
```

---

## 📊 Comparaison de Performance

| Aspect | Avant (Autonome) | Après (Intégré) |
|--------|-----|-----|
| **Processus** | 2 (Backend + IronFortress) | 1 (Backend seul) |
| **Ports** | 5000 + 10000+ | Portrait |
| **État partagé** | Dubousement synchronisé | Centralisé |
| **Latence IA** | +100: ms (IPC overhead) | <5ms (en-process) |
| **Logs** | Mélangés, difficiles à tracer | Unifiés |
| **Déploiement** | Complexe | Trivial: `CHAMPION_AI=ironfortress` |
| **Scaling** | N processus = N ports | 1 backend = N champions |
| **Maintenance** | Haute complexité | Faible complexité |

---

## 🎯 Cas d'Usage

### Tester Rapidement le Champion
```bash
./run-ironfortress.ps1
# ou
CHAMPION_AI=ironfortress npm run dev
```

### Plusieurs Champions (à implémenter)
```bash
# Lancer après avoir créé /backend/src/champions/MyChampion.ts
CHAMPION_AI=mychampion npm run dev

# Ou faire combattre deux équipes différentes
# (Aurait besoin de modifications pour créer 2 équipes)
```

### Produire en Compétition
```bash
npm run build
CHAMPION_AI=ironfortress npm start
```
