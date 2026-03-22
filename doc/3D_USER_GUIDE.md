# 🎮 Guide d'Utilisation du Système 3D

## Pour les Utilisateurs (Joueurs)

### Navigation 3D

#### Contrôles de Base
| Action | Commande |
|--------|----------|
| **Zoom avant/arrière** | Molette souris ↑/↓ |
| **Déplacer le vaisseau** | Clic gauche sur le canvas |
| **Attaquer une cible** | Shift + Clic gauche |
| **Rotation** | Clic droit + drag (futur) |

#### Saisir les Coordonnées 3D
1. **Par clic**: La position 3D du clic est auto-remplie
2. **Manuelle**: Entrez directement [X, Y, Z] dans les inputs
3. **Boutons rapides**: Utilisez ±X, ±Y, ±Z pour jump rapides

### Interface du Dashboard

```
┌─────────────────────────────────────────┐
│       [RADAR SIGNAL...] ●               │ <- Status
│  ╭────────────────────────────────────╮ │
│  │                                    │ │
│  │     Canvas 3D Isométrique         │ │ <- Vaisseau au centre (vert ●)
│  │    [Ennemis = points colorés]     │ │
│  │                                    │ │
│  ╰────────────────────────────────────╯ │
│                                         │
│  [ACTION] [LOGS] [CHAT]     [Sidebar]  │
└─────────────────────────────────────────┘
```

### Panneau d'Actions (ACTION Tab)

#### MOVE 3D
```
┌─ MOVE 3D ────────────────┐
│ X: [50] Y: [50] Z: [10]  │
│ [Quick Buttons per direction]
│ [GO 버튼 pour exécuter]  │
└──────────────────────────┘
```

**Exemple**: Pour sauter 50 unités à droite et 10 vers le haut:
1. Cliquez le bouton rapide `+X` (X=50)
2. Cliquez le bouton rapide `+Z` (Z=10)
3. Appuyez `GO`

#### ATTACK 3D
```
┌─ ATTACK 3D ──────────────┐
│ Type: [Laser] [Missile]  │
│ Target: X: [100] Y: [0]  │
│ Z: [50]                  │
│ [FIRE]                   │
└──────────────────────────┘
```

### Projection Isométrique Expliquée

Chaque point 3D (X, Y, Z) s'affiche en 2D sur le canvas selon:

```
Screen X = (X - Y) * scale
Screen Y = (X + Y) * 0.5 - Z * 0.5 * scale

Résultat: Vue de l'espace de haut à ~45°
```

**Avantages**:
- ✅ Affiche les 3 dimensions clairement
- ✅ Pas de perspective déformante
- ✅ Z-sorting simple pour depth

---

## Pour les Développeurs

### Architecture 3D

#### Pipeline Données
```
WebSocket → useGameWebSocket → ScannedObject.position3D → Canvas3DView
   (reçoit [x,y,z])           (parse & gère)              (affiche)
                                    ↓
                             ActionTab (input [x,y,z])
                                    ↓
                            sendCommand([dx,dy,dz])
```

#### Type System

```typescript
// Position 3D
type Position3D = [number, number, number]

// Objet scanné avec 3D
interface ScannedObject {
  position3D: Position3D;      // [dx, dy, dz] relatif au vaisseau
  lastMovement3D?: Position3D; // Vecteur de mouvement 3D
  // ... + les champs 2D pour rétrocompat
}

// Vaisseau avec 3D
interface Vessel {
  position3D?: Position3D;     // Position absolue 3D
  lastAction?: {
    dx: number;
    dy: number;
    dz?: number;               // Nouveau
  };
  // ... + les champs 2D pour rétrocompat
}
```

### Ajouter du Nouveau Contenu 3D

#### Cas 1: Nouveau Type d'Objet

1. **Ajouter dans `game.types.ts`**:
   ```typescript
   type ScannedObject.what: 'new_type' | ... // chez ScannedObject
   ```

2. **Ajouter couleur dans `Canvas3DView.tsx`**:
   ```typescript
   const getColorForType = (what: string) => {
     const colors = {
       new_type: '#ff00ff', // magenta
       ...
     }
   }
   ```

3. **Parser dans `useGameWebSocket.ts`**:
   ```typescript
   // Dans newObj création
   const newObj: ScannedObject = {
     position3D: [...] // Inclure Z!
     what: 'new_type',
     ...
   }
   ```

#### Cas 2: Nouvelle Commande 3D

1. **Ajouter dans `ActionTab.tsx`**:
   ```typescript
   // Ajouter state
   const [commandZ, setCommandZ] = useState(0);
   
   // Ajouter input
   <input value={commandZ} onChange={e => setCommandZ(parseInt(e.target.value))} />
   
   // Ajouter handler
   const handleNewCommand = () => {
     sendCommand({
       name: vessel.name,
       data: {
         type: "new_command",
         direction: [cmdX, cmdY, cmdZ]  // Inclure Z!
       }
     });
   }
   ```

2. **Parser dans `useGameWebSocket.ts`**:
   ```typescript
   if (cmd.data.type === 'new_command') {
     // Gérer la réaction 3D
     setGameState(prev => ({
       ...prev,
       vessels: prev.vessels.map(v =>
         v.name === cmd.name
           ? { ...v, lastAction: { type: 'new_command', 
                 dx: dx, dy: dy, dz: dz, timestamp: now } }
           : v
       )
     }));
   }
   ```

### Travailler avec Coordonnées 3D

#### Calcul Distance Torique 3D

```typescript
import { getToricDistance3D } from '@/utils/coordinates3D';

// Distance entre deux points en tore 3D
const dist = getToricDistance3D(
  x1: 10, y1: 20, z1: 5,
  x2: 100, y2: 50, z2: 15,
  mapWidth: 1000, 
  mapHeight: 1000, 
  mapDepth: 1000
); // → ~91.2 unités
```

#### Projection 3D vers Canvas 2D

```typescript
import { project3DToIsometric, calculateDepth } from '@/utils/coordinates3D';

// Project point 3D vers screen 2D
const [screenX, screenY] = project3DToIsometric(
  x: 50, y: 30, z: 10,
  centerX: 500, centerY: 300,
  scale: 2
);

// Calc depth pour Z-sorting
const depth = calculateDepth(x: 50, y: 30, z: 10);
// → Objects triés: lesser depth d'abord (loin), higher depth après (près)
```

### Wireframe: Comment Fonctionne Canvas3DView

```typescript
export const Canvas3DView = ({ vessel, scannedObjects, ... }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  
  // 1. Calc centre
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  
  // 2. Trier par profondeur
  const sorted = scannedObjects.sort((a, b) => 
    calculateDepth(...a) - calculateDepth(...b)
  );
  
  // 3. Dessiner du plus loin au plus près
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  for (const obj of sorted) {
    // Project 3D vers 2D
    const [sx, sy] = project3DToIsometric(
      obj.position3D[0], obj.position3D[1], obj.position3D[2],
      centerX, centerY, zoom * 2
    );
    
    // Dessiner cercle
    ctx.fillStyle = getColorForType(obj.what);
    ctx.arc(sx, sy, size, 0, Math.PI * 2);
    ctx.fill();
  }
}
```

### Tests Unitaires Recommandés

```typescript
// Test projection isométrique
test('project3DToIsometric: [100, 50, 25] → [100, 87.5]', () => {
  const [x, y] = project3DToIsometric(100, 50, 25, 0, 0, 1);
  expect(x).toBe(50);      // (100 - 50) * 1
  expect(y).toBe(75 - 12.5); // (100 + 50) * 0.5 - 25 * 0.5
});

// Test tore 3D distance
test('getToricDistance3D: wrapping', () => {
  const dist = getToricDistance3D(990, 500, 500, 10, 500, 500, 1000, 1000, 1000);
  expect(dist).toBeLessThan(50); // Distance via les bords
});
```

### Optimisations Futures

1. **Culling**: Ne rendre que objets visibles (viewport frustum)
2. **LOD**: Objects lointains = less detail
3. **Frustum Culling**: Skiper objets off-camera
4. **VBO/VAO**: Buffer geometry pour haute perf
5. **Three.js Migration**: Pour WebGL 3D réelle

---

## Troubleshooting

| Problème | Solution |
|----------|----------|
| **Position3D non définie** | Vérifier `useGameWebSocket` parse z, fallback [x,y,0] |
| **Z ne change rien au rendu** | Vérifier `project3DToIsometric` formula |
| **Objets chevauchants mal triés** | Vérifier `calculateDepth()` ordre tri |
| **Clic ne sélectionne pas** | Debug collision circle dans `Canvas3DView` |
| **Zoom pas fluide** | Limiter zoom min/max (0.1 à 5x) |

