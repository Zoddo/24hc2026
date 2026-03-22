# ⚔️ PREDATOR BOT - Guide de Déploiement

## 📊 Caractéristiques

| Stat | Valeur | Description |
|------|--------|-------------|
| **HP (H)** | 7 | 81 PV - Tank moyen |
| **Attack (A)** | 6 | ~60 DMG laser - Dégâts solides |
| **Speed (S)** | 4 | Portée 60 - Mouvement limité |
| **Radar (R)** | 7 | Détection 100u - Radar bon |

## 🚀 Démarrage

### Option 1: Predator (Par défaut ✨)
```bash
cd /home/hamonj/Documents/24HDC_FTP/24hc2026/backend
npm start
```

### Option 2: IronFortress (Si préféré)
```bash
cd /home/hamonj/Documents/24HDC_FTP/24hc2026/backend
CHAMPION_AI=ironfortress npm start
```

## 🧠 Stratégie Tactique de Predator

### 1️⃣ Survie (Priorité 1)
- **HP Critique (<10)** → Fuite complète loin de tout ennemi
- **Astéroïdes proches** → Évasion immédiate
- **Énergie basse** → Chercher ressources

### 2️⃣ Chasse (Priorité 2)
- **Ennemi détecté** → Poursuite active
- **À courte portée (<100u)** → Attaque
- **Prédiction de mouvement** → Vise l'endroit où sera l'ennemi

### 3️⃣ Combat Intelligent

#### Choix d'armes (ordre de préférence):
1. **Laser** ⚡
   - Coût: 50 énergie
   - Portée: 100u
   - Dégâts: 20
   - Meilleur DPS si énergie haute

2. **IEM + Torpille** 🔶🔸
   - Paralyse l'ennemi (5 sec)
   - Puis torpille garantit
   - Très efficace

3. **Torpille seule** 🔸
   - Coût: 10 énergie (optimal!)
   - Portée: 200u
   - Peut être lancée plusieurs fois

4. **IEM seul** 🔶
   - Paralyse sans dégâts
   - Utile pour finir faible

5. **Mine** 💣
   - Pièges quand trop proche
   - Gain de distance

### 4️⃣ Gestion d'Énergie

| Niveau | Action |
|--------|--------|
| 100-80 | Attaque laser (DPS max) |
| 80-40 | Torpilles répétées |
| 40-25 | Chase + torpille |
| 25-15 | Recherche ressources |
| <15 | Fuite + regen |

### 5️⃣ Gestion des Ressources
- Détecte automatiquement les ressources (+20 énergie/sec au contact)
- Prioritaire si énergie < 15
- Permet de rester en combat plus longtemps

## 📡 Système Radar

```
Scan = 5 énergie
Interval = 2.5 sec
Range = 100 unités
```

Cache les éléments détectés:
- **Vaisseaux ennemis**: 6 sec
- **Astéroïdes**: 5 sec  
- **Ressources**: 4 sec

## 🎯 Cas d'Usage

### Contre des vaisseaux lents (S=1-2)
→ Chasser + Laser si possible

### Contre des vaisseaux rapides (S=7-9)
→ Poser mines + IEM pour ralentir

### Sans ressources à proximité
→ Économiser énergie → Chasser + torpille

### Près d'astéroïdes
→ Utiliser comme couvert
→ Piéger ennemis dedans

## 🔄 Cycle de Décision

```
TICK (1000ms)
  ├─ SCAN si besoin (2.5s)
  └─ DECIDE
       ├─ HP CRITIQUE? → FUITE
       ├─ ASTÉROÏDE PROCHE? → ÉVADE
       ├─ ENNEMI VISIBLE? → ATTAQUE ou CHASSE
       ├─ ÉNERGIE BASSE? → RESSOURCES
       └─ PATROUILLE + SCAN
```

## 📊 Logs en Combat

```
[Predator] ⚡ LASER attack! (dist: 45.3, hp: 70)
[Predator] 🔶 IEM + TORPEDO combo! (dist: 120.0)
[Predator] 🎯 PURSUING enemy (dist: 80.5, energy: 45)
[Predator] 🚨 CRITICAL HP! (8) - FULL RETREAT
[Predator] 🔄 Patrolling... (angle: 180°)
```

## 🔧 Optimisations Possibles

- Augmenter `PATROL_DISTANCE` pour explorer plus
- Modifier `ENERGY_HUNT` pour chasser plus souvent
- Réduire `SCAN_INTERVAL` pour plus de détections
- Tweaker `DANGER_ZONE` pour éviter les astéroïdes plus tôt

## 📝 Notes importantes

- **Positions en 3D**: [x, y, z] - l'univers est 3D!
- **Collisions**: Les astéroïdes et mines bloquent le mouvement
- **Énergie regen**: 4/sec automatique
- **IEM freeze**: 5 secondes de paralysie totale
- **Torpilles** peuventêtre esquivées par les ennemis rapides

---

**Bon combat! 🎮⚔️**
