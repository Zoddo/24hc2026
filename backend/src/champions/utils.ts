/**
 * Fonctions utilitaires pour IronFortress
 */

import { Position, Target } from './types.ts';

/**
 * Calcule la distance euclidienne en 3D
 */
export function dist(pos: Position): number {
    return Math.sqrt(pos[0] * pos[0] + pos[1] * pos[1] + pos[2] * pos[2]);
}

/**
 * Normalise une position en direction unitaire (3D)
 */
export function normalize(pos: Position, len: number): Position {
    if (len === 0) return [1, 0, 0];
    return [pos[0] / len, pos[1] / len, pos[2] / len];
}

/**
 * Prédit la position d'une cible en mouvement (3D)
 */
export function predictAim(target: Target): Position {
    const dir: Position = [...target.pos];
    if (target.movement) {
        const travelTime = dist(target.pos) / 50;
        dir[0] += target.movement[0] * travelTime * 0.5;
        dir[1] += target.movement[1] * travelTime * 0.5;
        dir[2] += target.movement[2] * travelTime * 0.5;
    }
    return dir;
}

/**
 * Génère une direction d'approche oblique en 3D
 */
export function approachWithAngle(enemyDir: Position, enemyDist: number): Position {
    if (enemyDist === 0) return [0, 0, 0];
    const nx = enemyDir[0] / enemyDist;
    const ny = enemyDir[1] / enemyDist;
    const nz = enemyDir[2] / enemyDist;
    const angle = Math.PI / 6;
    // Approche en 3D: rotation dans plan XY + composante Z
    const rx = nx * Math.cos(angle) - ny * Math.sin(angle);
    const ry = nx * Math.sin(angle) + ny * Math.cos(angle);
    const rz = nz;  // Garde la composante Z
    // 🔋 Mouvement d'approche réduit (économie d'énergie)
    const moveStrength = Math.min(12, enemyDist * 0.2);
    return [rx * moveStrength, ry * moveStrength, rz * moveStrength];
}

/**
 * Calcule une direction d'évasion 3D (opposée à la cible)
 */
export function moveAwayFromDir(enemyDir: Position, force: number): Position {
    const d = dist(enemyDir);
    if (d === 0) return [0, 0, 0];
    const nx = -enemyDir[0] / d;
    const ny = -enemyDir[1] / d;
    const nz = -enemyDir[2] / d;
    const reducedForce = Math.max(force * 0.6, 8);
    return [nx * reducedForce, ny * reducedForce, nz * reducedForce];
}

/**
 * Troupe la cible la plus proche d'une liste
 */
export function getClosestTarget(targets: Target[]): Target | null {
    let closest: Target | null = null;
    let minDist = Infinity;
    for (const t of targets) {
        const d = dist(t.pos);
        if (d < minDist) {
            minDist = d;
            closest = t;
        }
    }
    return closest;
}

/**
 * ⚠️ DÉTECTION DE COLLISION PRÉDICTIVE 3D
 * 
 * Calcule si un astéroïde sera sur la trajectoire du vaisseau en 3D.
 * 
 * @param vesselPos Position actuelle du vaisseau [x, y, z]
 * @param moveDirection Direction que le vaisseau va prendre [dx, dy, dz]
 * @param asteroid Position de l'astéroïde [x, y, z]
 * @param asteroidRadius Rayon de collision (default 15 units)
 * @returns Distance minimale entre trajectory et astéroïde
 */
export function predictCollisionDistance(
    vesselPos: Position,
    moveDirection: Position,
    asteroid: Position,
    asteroidRadius: number = 15
): number {
    const moveSpeed = dist(moveDirection);
    if (moveSpeed < 0.1) {
        return dist(asteroid);
    }

    const moveUnit = normalize(moveDirection, moveSpeed);
    const toAsteroid: Position = [asteroid[0] - vesselPos[0], asteroid[1] - vesselPos[1], asteroid[2] - vesselPos[2]];
    const astDist = dist(toAsteroid);
    
    if (astDist === 0) return 0;

    // Produit scalaire 3D
    const dotProduct = toAsteroid[0] * moveUnit[0] + toAsteroid[1] * moveUnit[1] + toAsteroid[2] * moveUnit[2];

    if (dotProduct < 0) {
        return astDist;
    }

    // Distance perpendiculaire 3D = ||(toAsteroid - (dotProduct * moveUnit)) ||
    const projection: Position = [moveUnit[0] * dotProduct, moveUnit[1] * dotProduct, moveUnit[2] * dotProduct];
    const perpendicular: Position = [toAsteroid[0] - projection[0], toAsteroid[1] - projection[1], toAsteroid[2] - projection[2]];
    const perpendicularDist = dist(perpendicular);

    return perpendicularDist;
}

/**
 * Détecte si un astéroïde sera dangereux sur la trajectoire prévue
 * 
 * @returns true si collision imminente, false sinon
 */
export function isCollisionImminent(
    vesselPos: Position,
    moveDirection: Position,
    asteroid: Position,
    collisionThreshold: number = 20
): boolean {
    const minDist = predictCollisionDistance(vesselPos, moveDirection, asteroid, 15);
    return minDist < collisionThreshold;
}

/**
 * Trouve une direction d'esquive perpendiculaire qui évite l'astéroïde
 * Tourne autour de l'astéroïde plutôt que de reculer
 */
export function getEvasionDirectionAroundAsteroid(
    vesselPos: Position,
    currentMove: Position,
    asteroid: Position,
    force: number = 15
): Position {
    const toAsteroid: Position = [asteroid[0] - vesselPos[0], asteroid[1] - vesselPos[1], asteroid[2] - vesselPos[2]];
    
    // Perpendiculaire 3D: produit vectoriel avec [0, 0, 1]
    // cross(toAsteroid, [0, 0, 1]) = [toAsteroid[1], -toAsteroid[0], 0]
    const perpendicular: Position = [toAsteroid[1], -toAsteroid[0], 0];
    const perpDist = dist(perpendicular);
    
    if (perpDist === 0) {
        // Astéroïde sur axe Z, fuir en XY
        return [force, 0, 0];
    }

    // Normaliser et appliquer la force
    const zEvasion = toAsteroid[2] > 0 ? -force * 0.3 : force * 0.3;
    return [
        (perpendicular[0] / perpDist) * force,
        (perpendicular[1] / perpDist) * force,
        zEvasion,
    ];
}

/**
 * Génère plusieurs directions alternatives différentes
 * Utile quand la direction principale est bloquée
 */
export function generateAlternativeDirections(
    primaryDirection: Position,
    force: number = 10
): Position[] {
    const alternatives: Position[] = [];
    
    // Alternative 1 : Perpendiculaire (rotation 90°)
    alternatives.push([primaryDirection[1], -primaryDirection[0], -primaryDirection[2]]);
    
    // Alternative 2 : Perpendiculaire inverse (rotation -90°)
    alternatives.push([-primaryDirection[1], primaryDirection[0], primaryDirection[2]]);
    
    // Alternative 3 : Direction opposée (180°)
    alternatives.push([-primaryDirection[0], -primaryDirection[1], -primaryDirection[2]]);
    
    // Alternative 4 : Rotation 45° + variation Z
    const angle = Math.PI / 4;
    const cos45 = Math.cos(angle);
    const sin45 = Math.sin(angle);
    alternatives.push([
        primaryDirection[0] * cos45 - primaryDirection[1] * sin45,
        primaryDirection[0] * sin45 + primaryDirection[1] * cos45,
        -primaryDirection[2] * 0.5
    ]);
    
    // Alternative 5 : Pure Z escape si planéisé verticalement
    alternatives.push([primaryDirection[0] * 0.3, primaryDirection[1] * 0.3, -primaryDirection[2] * force]);
    
    // Normaliser et appliquer la force
    return alternatives.map(dir => {
        const len = dist(dir);
        if (len === 0) return [force * 0.5, 0, 0];
        return [
            (dir[0] / len) * force,
            (dir[1] / len) * force,
            (dir[2] / len) * force
        ];
    });
}

