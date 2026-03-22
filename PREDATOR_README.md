# 🎮 PREDATOR - Bot Combat SpaceBattle

> Une IA autonome agressive pour dominer l'univers de SpaceBattle 2026

## 🚀 Lancement Rapide

### 1. Préparation
```bash
cd /home/hamonj/Documents/24HDC_FTP/24hc2026/backend
npm install    # Si nécessaire
```

### 2. Lancer Predator (Par défaut)
```bash
npm start
```

**Alternativement avec le script shell:**
```bash
bash ../../run-predator.sh
```

### 3. Lancer IronFortress (Si préféré)
```bash
CHAMPION_AI=ironfortress npm start
```

## 📊 Configuration

### Variables d'environnement

| Variable | Défaut | Description |
|----------|--------|-------------|
| `CHAMPION_AI` | `predator` | Champion à utiliser |
| `TEAM_NAME` | `FTP` | Nom de l'équipe |
| `PORT` | `8080` | Port du serveur |
| `STATE_FILE` | `state.json` | Fichier de configuration |

### Fichier `.env`
```bash
cp backend/.env.example backend/.env
# Éditer backend/.env selon vos besoins
```

## 🎯 Predator vs IronFortress

### Predator [7, 6, 4, 7]
✅ **Avantages**:
- Agressif et mobile
- Meilleur radar (7)
- Tactical combat prédictif
- Idéal pour 1v1 rapide

❌ **Désavantages**:
- Moins de HP (81 vs 146)
- Vitesse limitée (60 portée)
- HP plus fragile

### IronFortress [9, 5, 3, 8]
✅ **Avantages**:
- Tank extrême (146 HP)
- Survie très longue
- Radar incroyable (8)
- Peut prendre coups

❌ **Désavantages**:
- Moins mobile
- Attaque faible
- Peut être contourné

## 🧠 Comment Fonctionne Predator

### 🔄 Boucle de Décision (1 sec cycles)

```
TICK (1000ms)
  ├─ SCAN RADAR (2.5s interval)
  │   └─ Détecte: vaisseaux, astéroïdes, ressources
  │
  └─ DECIDE (basé sur situation)
      ├─ HP CRITIQUE? → FUITE
      ├─ ASTÉROÏDE DANGEREUX? → ÉVADE
      ├─ ENNEMI À PROXIMITÉ? → ATTAQUE
      ├─ ÉNERGIE BASSE? → RESSOURCES
      └─ PATROUILLE
```

### 💥 Ordre d'Attaque

| Condition | Arme | Coût | Portée |
|-----------|------|------|--------|
| Énergie ultra haute | **Laser** ⚡ | 50 | 100 |
| Énergie haute | **IEM + Torpille** 🔶🔸 | 40 | 240 |
| Énergie moyenne | **Torpille** 🔸 | 10 | 200 |
| Énergie basse | **IEM** 🔶 | 30 | 240 |
| Trop proche | **Mine** 💣 | 10 | 0 |

### 📡 Détection

```
Radar Scan:  2.5 sec interval
Range:       100 units 3D
Active:      Détection directe
Passive:     Mouvements détectés
Cache temps: 6 secondes
```

## 🎮 Exemple de Combat

```
[08:45:22] [Predator] 🔄 Patrolling... (angle: 45°)
[08:45:24] 📡 SCAN radar (energy: 95)
[08:45:25] [Predator] 🎯 Enemy vessel detected!
[08:45:26] [Predator] 🎯 PURSUING enemy (dist: 85.0, energy: 90)
[08:45:27] [Predator] 🎯 PURSUING enemy (dist: 60.0, energy: 85)
[08:45:28] [Predator] ⚡ LASER attack! (dist: 45.3, hp: 70)
[08:45:29] [Predator] 💥 HIT! Enemy down to 30 HP
[08:45:30] [Predator] 🔸 TORPEDO attack! (dist: 50.0)
[08:45:31] [Predator] 💀 Enemy destroyed!
[08:45:32] [Predator] 🔋 Moving to resource (dist: 120.0)
```

## 🔧 Configuration Avancée

### Modifier Constantes dans `Predator.ts`

```typescript
// distances de combat
LASER_RANGE: 100,          // Portée laser
TORPEDO_RANGE: 200,        // Portée torpille
DANGER_ZONE: 45,           // Alerte astéroïde

// Seuils d'énergie
ENERGY_HUNT: 40,          // Énergie pour chasser
ENERGY_CRITICAL: 15,      // Chercher ressources
ENERGY_LOW: 25,           // Ne pas attaquer

// Timing
TICK_RATE: 1000,          // Boucle chaque X ms
SCAN_INTERVAL: 2500,      // Scan chaque X ms
```

## 📊 Logs et Debug

```bash
# Logs verbose
DEBUG=true npm start

# Logs minimaux
npm start
```

**Messages clés:**
- `🎯 Enemy detected` = Ennemi trouvé
- `⚡ LASER attack` = Attaque laser
- `🚨 CRITICAL HP` = Fuite urgente
- `🔧 ASTEROID COLLISION` = Évade astéroïde

## 🚨 Troubleshooting

### Le bot ne démarre pas
```bash
# Vérifier state.json
ls -la backend/state.json

# Vérifier connexion réseau
ping 24hc26.haum.org
```

### Le bot ne scanne pas
```bash
# Vérifier énergie initial
cat backend/state.json | grep energy

# Vérifier logs pour erreurs
npm start 2>&1 | grep ERROR
```

### Le bot ne tire pas
- **Problème**: Pas assez d'énergie
- **Solution**: Patienter pour recharge (4 énergie/sec)

## 📈 Performances Objectifs

**Minimum de survie**: 60 secondes
**Kills objectif**: 3-5 par combat
**Énergie moyenne**: 40-60 (bien maintenue)

## 💾 Fichiers Importants

```
/24hc2026/
├── backend/
│   ├── src/
│   │   ├── champions/
│   │   │   └── Predator.ts    ⭐ Mon champion!
│   │   ├── Vessel.ts          (Vaisseau)
│   │   ├── websocket.ts       (Communication)
│   │   └── index.ts           (Point d'entrée)
│   └── state.json             (Tokens/config)
├── PREDATOR_GUIDE.md          (Ce fichier)
├── PREDATOR_STRATEGY.md       (Stratégie détaillée)
└── run-predator.sh            (Script lancement)
```

## 🔗 Ressources Externes

- **Univers Game**: `/repo_vm/24hc26_spacebattle/`
- **API Endpoints**: `doc/api_endpoints.md`
- **Architecture**: `ARCHITECTURE.md`

## 📜 Notes

- **3D Coordinates**: Toutes les positions sont en [x, y, z]
- **Énergie regen**: 4 points/seconde automatique
- **IEM freeze**: 5 secondes de paralysie totale
- **Collisions**: Astéroïdes et mines bloquent le mouvement

---

**Status**: ✅ READY FOR BATTLE

**Bon combat!** 🎮⚔️
