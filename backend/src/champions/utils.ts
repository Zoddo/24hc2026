/**
 * Fonctions utilitaires pour IronFortress
 */

import { Position, Target } from './types.ts';

/**
 * Calcule la distance euclidienne
 */
export function dist(pos: Position): number {
    return Math.sqrt(pos[0] * pos[0] + pos[1] * pos[1]);
}

/**
 * Normalise une position en direction unitaire
 */
export function normalize(pos: Position, len: number): Position {
    if (len === 0) return [1, 0];
    return [pos[0] / len, pos[1] / len];
}

/**
 * Prédit la position d'une cible en mouvement
 */
export function predictAim(target: Target): Position {
    const dir: Position = [...target.pos];
    if (target.movement) {
        const travelTime = dist(target.pos) / 50;
        dir[0] += target.movement[0] * travelTime * 0.5;
        dir[1] += target.movement[1] * travelTime * 0.5;
    }
    return dir;
}

/**
 * Génère une direction d'approche oblique (moins direct = moins conspicué)
 */
export function approachWithAngle(enemyDir: Position, enemyDist: number): Position {
    if (enemyDist === 0) return [0, 0];
    const nx = enemyDir[0] / enemyDist;
    const ny = enemyDir[1] / enemyDist;
    const angle = Math.PI / 6;
    const rx = nx * Math.cos(angle) - ny * Math.sin(angle);
    const ry = nx * Math.sin(angle) + ny * Math.cos(angle);
    // 🔋 Mouvement d'approche réduit (économie d'énergie)
    const moveStrength = Math.min(12, enemyDist * 0.2);  // Réduit de 20 → 12
    return [rx * moveStrength, ry * moveStrength];
}

/**
 * Calcule une direction d'évasion (opposée à la cible)
 */
export function moveAwayFromDir(enemyDir: Position, force: number): Position {
    const d = dist(enemyDir);
    if (d === 0) return [0, 0];
    const nx = -enemyDir[0] / d;
    const ny = -enemyDir[1] / d;
    const reducedForce = Math.max(force * 0.6, 8);  // Min 8 pour échapper
    return [nx * reducedForce, ny * reducedForce];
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
 * ⚠️ DÉTECTION DE COLLISION PRÉDICTIVE
 * 
 * Calcule si un astéroïde sera sur la trajectoire du vaisseau
 * dans les prochaines 2-3 secondes avec sa direction de mouvement actuelle.
 * 
 * @param vesselPos Position actuelle du vaisseau
 * @param moveDirection Direction que le vaisseau va prendre
 * @param asteroid Position de l'astéroïde
 * @param asteroidRadius Rayon de collision (default 15 units)
 * @returns Distance minimale entre trajectory et astéroïde. Si < asteroidRadius = collision!
 */
export function predictCollisionDistance(
    vesselPos: Position,
    moveDirection: Position,
    asteroid: Position,
    asteroidRadius: number = 15
): number {
    // Si le vaisseau ne bouge pas → pas de danger
    const moveSpeed = dist(moveDirection);
    if (moveSpeed < 0.1) {
        // Véhicule quasi-statique, distance = distance actuelle
        return dist(asteroid);
    }

    // Direction unitaire du mouvement
    const moveUnit = normalize(moveDirection, moveSpeed);
    
    // Vecteur du vaisseau à l'astéroïde
    const toAsteroid: Position = [asteroid[0] - vesselPos[0], asteroid[1] - vesselPos[1]];
    const astDist = dist(toAsteroid);
    
    if (astDist === 0) return 0;  // Déjà en collision!
    const astUnit = normalize(toAsteroid, astDist);

    // Produit scalaire = composante de l'astéroïde dans la direction du mouvement
    const dotProduct = toAsteroid[0] * moveUnit[0] + toAsteroid[1] * moveUnit[1];

    // Si dotProduct < 0 : l'astéroïde est derrière nous → pas de collision
    if (dotProduct < 0) {
        return astDist;  // Éloignement
    }

    // Distance perpendiculaire (en cross product) = distance minimale à la trajectoire
    // cross(moveUnit, toAsteroid) = |moveUnit × toAsteroid|
    const perpendicularDist = Math.abs(moveUnit[0] * toAsteroid[1] - moveUnit[1] * toAsteroid[0]);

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
    const toAsteroid: Position = [asteroid[0] - vesselPos[0], asteroid[1] - vesselPos[1]];
    
    // Direction perpendiculaire gauche (90° anti-clockwise)
    const leftPerpendicular: Position = [-toAsteroid[1], toAsteroid[0]];
    const leftDist = dist(leftPerpendicular);
    
    if (leftDist === 0) {
        // Astéroïde exactement sur nous, fuir dans n'importe quelle direction
        return [force, 0];
    }

    // Normaliser et appliquer la force
    return [
        (leftPerpendicular[0] / leftDist) * force,
        (leftPerpendicular[1] / leftDist) * force,
    ];
}
