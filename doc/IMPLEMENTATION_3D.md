# 3D Game View Implementation

## Vue d'ensemble

Le frontend a été refactorisé pour supporter une **visualisation 3D cubique** des champs de bataille. Les vaisseaux et les objets sont désormais affichés dans un espace 3D avec les axes X, Y et Z.

## Changements Clés

### 1. Types 3D (`frontend/src/types/game.types.ts`)

**Avant (2D seulement):**
```typescript
export type Position = [number, number]; // [x, y]
```

**Après (3D compatible):**
```typescript
export type Position = [number, number]; // Rétrocompat 2D
export type Position3D = [number, number, number]; // [x, y, z] - Nouveau

// ScannedObject contient maintenant:
interface ScannedObject {
    position: Position;        // 2D (rétrocompat)
    position3D: Position3D;    // 3D (nouveau)
    lastMovement?: Position;        // 2D (rétrocompat)
    lastMovement3D?: Position3D;    // 3D (nouveau)
}

// Vessel contient aussi:
interface Vessel {
    position?: Position;       // 2D (rétrocompat)
    position3D?: Position3D;   // 3D (nouveau)
    lastAction?: {
        type: string;
        dx: number;
        dy: number;
        dz?: number;           // Nouveau
        timestamp: number;
    }
}
```

### 2. Utilitaires 3D (`frontend/src/utils/coordinates3D.ts`)

Nouveaux utilitaires pour gérer les calculs 3D :

- **`getToricDistance3D()`** : Calcule la distance euclidienne dans un tore 3D. Prend en compte le wrapping sur X, Y et Z.
- **`wrapCoordinate3D()`** : Ramène une coordonnée dans les limites.
- **`project3DToIsometric()`** : Projette un point 3D vers 2D en perspective isométrique (parfait pour Canvas 2D).
- **`project3DTo2D()`** : Projection alternative avec rotation de caméra.
- **`calculateDepth()`** : Retourne la "profondeur" d'un point pour le Z-sorting (tri des layers).

### 3. Composant Canvas3DView (`frontend/src/components/Radar/Canvas3DView.tsx`)

**Remplace le RadarView 2D par un rendu 3D isométrique.**

Fonctionnalités:
- **Zoom**: Molette de souris (x0.1 à x5)
- **Rotation**: Clic droit + drag (optionnel, développement futur)
- **Clic**: Sélectionner une cible
  - Clic simple = MOVE vers cette position
  - Shift+clic = ATTACK vers cette position
- **Z-sorting**: Les objets sont triés par profondeur puis affichés en ordre de profondeur (loin → près)
- **Vecteurs de mouvement**: Les flèches indiquent le mouvement des vaisseaux
- **Styles dynamiques**: Couleurs selon le type (`vessel` = cyan, `laser` = rose, etc.)

**Canvas Features**:
```
┌──────────────────────────────────┐
│         3D CUBE VIEW             │ <- 
│                                  │
│      [G] Vaisseau joueur         │
│     /●\                          │
│    ╱   ╲ Z (profondeur)          │
│   ║  O  ║ Y (haut-bas)           │
│   ╱  │  ╲ X (gauche-droite)      │
│  ● ──┼── ○ (ennemis)             │
│      │                           │
└──────────────────────────────────┘
```

### 4. Contrôles 3D (`frontend/src/components/Dashboard/Controls3D.tsx` & ActionTab)

**Interface utilisateur pour commander en 3D**:

- **MOVE 3D**: 
  - Inputs [X, Y, Z]
  - Boutons rapides: +X, -X, +Y, -Y, +Z, -Z (jump rapide par 50 unités)
  - Barre HP et ENERGY
  
- **ATTACK 3D**:
  - Inputs [X, Y, Z] pour ciblage
  - Types: Normal (laser), Missile, IEM
  - Auto-fill depuis clic sur le Canvas

### 5. WebSocket Hook 3D (`frontend/src/hooks/useGameWebSocket.ts`)

Améliorations:
- Parse `position3D` des payloads reçus (fallback à [x, y, 0] si absent)
- Gère `lastMovement3D` pour les vecteurs 3D
- `sendCommand()` supporte maintenant les directions 3D: `[dx, dy, dz]`
- `addLocalEffect()` accepte `dz` optionnel

### 6. Dashboard Amélioré (`frontend/src/components/Dashboard/Dashboard.tsx`)

- Utilise **Canvas3DView** au lieu de RadarView
- Passe les coordonnées 3D aux handlers de sélection de cible

## Schéma d'Affichage Isométrique

```
         Z (UP)
         ^
         |
     y   |   x
     ^   |  /
     | \ | /
     |  \|/
Y ←─┼───●─── X →
```

Projection isométrique classique:
```typescript
screenX = (x - y) * scale + centerX;
screenY = (x + y) * 0.5 - z * 0.5 * scale + centerY;
```

## Rétrocompatibilité

**Le code 2D demeure opérationnel**:
- Les `position` 2D sont conservées
- Les `position3D` initialisées à `[x, y, 0]` par défaut
- Les vieux payloads sans Z fonctionnent (fallback à 0)

## Améliorations Possibles (Futures)

1. **Three.js intégration**: Remplacer Canvas par un rendu WebGL 3D vrai
2. **Caméra rotative**: Rotation complète de l'espace de jeu
3. **Niveaux Z**: Visualisation par couche (ex: Vue supérieure des niveaux)
4. **Minimap 3D**: Bande représentant la profondeur
5. **Culling avancé**: Ne rendre que les objets visibles
6. **Animations**: Smooth interpolation des mouvements

## Tests

Pour tester l'implémentation 3D:

1. Lancer le projet: `docker-compose up` (backend + frontend)
2. Naviguer vers le frontend (ex: `http://localhost:5173`)
3. Attendre la connexion radar
4. Cliquer sur Canvas3D pour bouger
5. Shift+cliquer pour attaquer
6. Utiliser la molette pour zoomer

## Fichiers Modifiés

- ✅ `frontend/src/types/game.types.ts` - Types 3D
- ✅ `frontend/src/utils/coordinates3D.ts` - Nouveau (utilitaires 3D)
- ✅ `frontend/src/components/Radar/Canvas3DView.tsx` - Nouveau (rendu 3D)
- ✅ `frontend/src/components/Dashboard/Controls3D.tsx` - Nouveau (contrôles 3D)
- ✅ `frontend/src/hooks/useGameWebSocket.ts` - Parser 3D
- ✅ `frontend/src/components/Dashboard/Dashboard.tsx` - Utilise Canvas3D
- ✅ `frontend/src/components/Sidebar/Tabs/ActionTab.tsx` - Support inputs Z
- ✅ `frontend/src/components/Sidebar/Sidebar.tsx` - Types 3D

## Prochaines Étapes

1. Intégrer Three.js pour des visuels époustouflants
2. Ajouter la rotation de caméra (clic droit)
3. Implémenter les niveaux de zoom avec minimap
4. Optimiser le rendu (frustum culling)
5. Ajouter des particules et effets 3D
