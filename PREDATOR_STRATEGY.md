# 🤖 PREDATOR - Notes Stratégiques et Améliorations

## 📊 Stats actuelles: [7, 6, 4, 7]

```
HP:     7/10  → 81 PV (tank léger)
Attack: 6/10  → ~60 DMG laser
Speed:  4/10  → Portée 60 (lent!)
Radar:  7/10  → Détection 100u (bon)
```

## 🎯 Stratégie Actuelle

### Phase 1: PATROUILLE + SCAN
- Patrouille circulaire 3D
- Scan chaque 2.5 sec
- Cherche ressources et ennemis

### Phase 2: CHASSE
- Détecte ennemi → Poursuite
- Se rapproche avec mouvements 3D
- Panne enemis si trop rapides

### Phase 3: COMBAT
1. **Énergie TRÈS haute** → LASER (DPS max)
2. **Énergie haute** → IEM + Torpille
3. **Énergie moyenne** → Torpilles répétées
4. **Énergie basse** → IEM seul / Retreat

### Phase 4: SURVIE
- HP critique → Fuite totale
- Astéroïdes → Évade
- Énergie nulle → Recharge passive

## 🔧 Améliorations Possibles

### Niveau 1: Quick Wins (Facile)

- [ ] **Meilleure estimation d'énergie ennemie**
  - Adapter attaques selon probabilité que l'ennemi peut riposter
  - Agressif si ennemi à énergie nulle

- [ ] **Logique de mine améliorée**
  - Poser mines NOT seulement quand dangereux
  - Placer stratégiquement avant combat (zone d'attente)

- [ ] **Cache positions ennemis**
  - Garder trace des derniers mouvements
  - Prédire mieux la position future

- [ ] **Énergie alliée pour broadcast**
  - Communiquer position/état si plusieurs vaisseaux

### Niveau 2: Medium (Modéré)

- [ ] **État de combat "KITING"**
  - Reculer tout en tirant
  - Maintenir distance optimale
  - Bonus vitesse de retraite

- [ ] **Détection d'embuscade**
  - Si ennemi apparaît soudain = piège?
  - Évasion immédiate

- [ ] **Système d'évaluation d'ennemi**
  ```
  Force = basée sur:
  - Distance au vaisseau
  - Nombre de mouvements détectés = vitesse?
  - Nombre de torpilles tirées
  ```
  - Fuir si trop fort
  - Agresser si faible

- [ ] **Amélioration approche perp 3D**
  - Mouvements moins prévisibles
  - Spiral attack patterns
  - Oscillations en Z pour esquader

### Niveau 3: Advanced (Complexe)

- [ ] **Système de ressources "farming"**
  - Mapper les ressources
  - Route optimale entre elles
  - Peut attendre pour recharger sûrement

- [ ] **Tactique d'astéroïdes**
  - Utiliser comme couvert
  - Entraîner ennemis dans les champs
  - Piéger entre astéroides

- [ ] **Apprentissage des patterns**
  - Ennemis reviennent toujours? Prédire
  - Mouvements répétitifs? Anticiper
  - Historique de combat par vaisseau

- [ ] **Calcul de damage réel**
  - Laser = X dmg basé sur STATS[1]
  - Torpille = Y dmg
  - Évaluer si on peut one-shot
  - Décider (finish vs escape)

## 🔴 Défis Identifiés

### 1. **Vaisseau Lent (S=4)**
   **Problème**: Difficulté à échapper aux rapides
   **Solutions**:
   - Utiliser astéroides comme blocs
   - Miner zones de poursuite
   - Placer pièges IEM

### 2. **Énergie limitée (100 max)**
   **Problème**: Pas assez pour spam laser
   **Solutions**:
   - Torpilles + économie
   - Chercher ressources agressivement
   - Timing IEM + Torpille combo

### 3. **HP fragile (81 PV only)**
   **Problème**: Peut être one-shot par laser ennemi
   **Solutions**:
   - Approche très agressive (first strike)
   - Évite confrontation 1v1 avec tanks
   - Utiliser mouvements 3D pour esquader

### 4. **Radar bon mais pas meilleur**
   **Problème**: Ennemis peuvent avoir meilleur radar
   **Solutions**:
   - Scan souvent (détecte avant d'être détecté)
   - Passive scan = info gratuite
   - Écouter sons/"tremors"

## 📈 Métriques de Succès

```
SURVIE LONGUE DURÉE:
- Nombre de kills avant mort
- Nombre de ressources collectées
- Temps survie moyen

COMBAT EFFICACE:
- Kill/Death ratio
- Énergie moyenne maintenue
- HP moyenne à fin combat
```

## 🎮 Cas de Test Possibles

| Cas | Description | Stratégie |
|-----|-------------|-----------|
| 1v1 | Combat direct vs 1 ennemi | Agg attaque rapide |
| 1v2 | 2 ennemis | Fuite + ressource |
| Zone astéroides | Combat en champ | Couvert + piège |
| Sans ressources | Énergie rare | Ultra économe |
| Fast enemy | Ennemi vitesse 9 | Mine + IEM |
| Slow enemy | Ennemi vitesse 1 | Chasse laser |

## 💡 Notes Dev

- **Prédiction mouvement**: Actuelle = simple linéaire
  - Pourrait améliorer avec historique
  - Détecter accélération/frein

- **Logs**: Debug complet mais spammant
  - Réduire logs en produção
  - Ajouter timestamp pour timing

- **Cache radar**: Cleans tous les 5sec
  - Pourrait être plus agressif (3sec)
  - Garder astéroides plus longtemps?

--- 

**Statut**: ⚡ PRODUCTION READY
**Version**: 1.0
**Dernière modif**: [Date activation]
