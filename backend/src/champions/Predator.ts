/**
 * CHAMPION : PREDATOR (Nouveau Bot Intelligent)
 * Statistiques : [7, 6, 4, 7] (H=7, A=6, S=4, R=7)
 * Rôle : Chasseur Agressif & Efficace en Énergie
 * 
 * Objectifs:
 * - Survie maximale par esquive des astéroïdes
 * - Destruction des autres vaisseaux (prioritaire)
 * - Gestion intelligente de l'énergie
 * - Récupération de ressources quand nécessaire
 */

import Vessel from '../Vessel.ts';
import log from '../utils/log.ts';
import { Position, Target } from './types.ts';
import * as actionLog from './actionLog.ts';

// ════════════════════════════════════════════════════════════════
// CONFIGURATION PREDATOR
// ════════════════════════════════════════════════════════════════

const CONFIG = {
    // Distances de combat
    LASER_RANGE: 100,
    TORPEDO_RANGE: 200,
    IEM_RANGE: 240,
    DANGER_ZONE: 45,
    SAFE_ZONE: 100,
    RESOURCE_RANGE: 70,
    
    // Seuils d'énergie (optimisé pour [7,6,4,7])
    ENERGY_MIN: 5,              // Minimal pour rester actif
    ENERGY_CRITICAL: 15,        // Chercher ressources
    ENERGY_LOW: 25,             // Pas d'attaque
    ENERGY_HUNT: 40,            // Combat actif
    ENERGY_MAX: 100,
    ENERGY_FOR_SCAN: 5,
    
    // Seuils HP
    HP_CRITICAL: 10,
    HP_LOW: 20,
    
    // Timing en ms
    TICK_RATE: 1000,            // Décision chaque 1 seconde
    SCAN_INTERVAL: 2500,        // Scan tous les 2.5 sec
    
    // Mouvements
    PATROL_DISTANCE: 15,
    PURSUIT_FORCE: 20,
    EVASION_FORCE: 25,
};

const COSTS = {
    move: 5,
    scan: 5,
    torpedo: 10,
    mine: 10,
    iem: 30,
    laser: 50,
};

// ════════════════════════════════════════════════════════════════
// UTILITAIRES
// ════════════════════════════════════════════════════════════════

function distance3D(pos: Position): number {
    return Math.sqrt(pos[0] * pos[0] + pos[1] * pos[1] + pos[2] * pos[2]);
}

function normalize(pos: Position, len?: number): Position {
    const d = len || distance3D(pos);
    if (d === 0) return [1, 0, 0];
    return [pos[0] / d, pos[1] / d, pos[2] / d];
}

function vectorMultiply(dir: Position, scalar: number): Position {
    return [dir[0] * scalar, dir[1] * scalar, dir[2] * scalar];
}

function vectorOpposite(dir: Position, force: number): Position {
    const norm = normalize(dir);
    return vectorMultiply(norm, -force);
}

/**
 * Prédit la position d'une cible à temps t (en ticks)
 */
function predictTargetPosition(target: Target, ticksAhead: number): Position {
    const predictedPos: Position = [...target.pos];
    if (target.movement) {
        predictedPos[0] += (target.movement[0] || 0) * ticksAhead * 0.2;
        predictedPos[1] += (target.movement[1] || 0) * ticksAhead * 0.2;
        predictedPos[2] += (target.movement[2] || 0) * ticksAhead * 0.2;
    }
    return predictedPos;
}

function getClosestTarget(targets: Target[]): Target | null {
    if (targets.length === 0) return null;
    return targets.reduce((closest, current) => {
        const currentDist = distance3D(current.pos);
        const closestDist = distance3D(closest.pos);
        return currentDist < closestDist ? current : closest;
    });
}

// ════════════════════════════════════════════════════════════════
// CLASSE PRINCIPALE PREDATOR
// ════════════════════════════════════════════════════════════════

export default class Predator {
    private vessel: Vessel;
    private state: string = 'INITIALIZING';
    private tickCount: number = 0;
    private lastScan: number = 0;
    private lastDamageTime: number = 0;
    private patrolAngle: number = Math.random() * Math.PI * 2;
    private tickInterval?: NodeJS.Timeout;
    
    // Cache des scans radar
    private enemyVessels: Target[] = [];
    private asteroids: Target[] = [];
    private resources: Target[] = [];

    constructor(vessel: Vessel) {
        this.vessel = vessel;
        log(`[Predator] Initialized with vessel${vessel.id}`);
    }

    // ════════════════════════════════════════════════════════════════
    // DÉMARRAGE / ARRÊT
    // ════════════════════════════════════════════════════════════════

    public start(): void {
        this.state = 'PATROLLING';
        this.tickInterval = setInterval(() => this.tick(), CONFIG.TICK_RATE);
        log(`[Predator] Battle started - Decision loop active (${CONFIG.TICK_RATE}ms intervals)`);

        // Écouter les résultats des scans ACTIFS
        this.vessel.ws.on('active_scan', (msg: any) => {
            this.processScanResult(msg);
        });

        // Écouter les scans PASSIFS (mouvements ennemis détectés)
        this.vessel.ws.on('passive_scan', (msg: any) => {
            if (msg.what === 'move') {
                log(`[Predator] 👁️ Passive detection: vessel movement at [${msg.position}]`);
                // Ajouter/mettre à jour position découverte passivement
                const target: Target = {
                    pos: msg.position,
                    type: 'vessel',
                    time: Date.now(),
                    id: msg.vessel,
                    movement: msg.movement,
                };
                
                const existing = this.enemyVessels.find(t => t.id === msg.vessel);
                if (existing) {
                    existing.pos = msg.position;
                    existing.movement = msg.movement;
                    existing.time = Date.now();
                } else {
                    this.enemyVessels.push(target);
                    log(`[Predator] 🎯 New enemy detected via passive scan!`);
                }
            }
        });
    }

    public shutdown(): void {
        if (this.tickInterval) clearInterval(this.tickInterval);
        log(`[Predator] Shutdown`);
    }

    // ════════════════════════════════════════════════════════════════
    // TRAITEMENT DES SCANS
    // ════════════════════════════════════════════════════════════════

    private processScanResult(data: any): void {
        const target: Target = {
            pos: data.position,
            type: data.what,
            time: Date.now(),
            id: data.vessel || data.id,
            movement: data.movement, // Garder le mouvement si disponible
        };

        if (data.what === 'vessel') {
            // Garder les ennemis récents
            this.enemyVessels = this.enemyVessels.filter(t => Date.now() - t.time < 6000);
            const existing = this.enemyVessels.find(t => t.id === target.id);
            if (existing) {
                // Mettre à jour position et mouvement
                existing.pos = target.pos;
                existing.movement = target.movement;
                existing.time = target.time;
            } else {
                this.enemyVessels.push(target);
                log(`[Predator] 🎯 Enemy vessel detected! (${this.enemyVessels.length} known)`);
            }
        } else if (data.what === 'asteroid') {
            // Ajouter avec déduplicate par position
            const existing = this.asteroids.find(t => 
                t.pos[0] === data.position[0] && 
                t.pos[1] === data.position[1] && 
                t.pos[2] === data.position[2]
            );
            if (!existing) {
                this.asteroids.push(target);
            }
        } else if (data.what === 'resource') {
            const existing = this.resources.find(t =>
                t.pos[0] === data.position[0] && 
                t.pos[1] === data.position[1] && 
                t.pos[2] === data.position[2]
            );
            if (!existing) {
                this.resources.push(target);
                log(`[Predator] 💎 Resource detected!`);
            }
        }

        // Nettoyer les anciens éléments
        this.asteroids = this.asteroids.filter(t => {
            const age = Date.now() - t.time;
            return age < 5000; // Garder 5 sec
        });
        this.resources = this.resources.filter(t => Date.now() - t.time < 4000);
    }

    // ════════════════════════════════════════════════════════════════
    // BOUCLE PRINCIPALE
    // ════════════════════════════════════════════════════════════════

    private tick(): void {
        if (this.state === 'INITIALIZING' || this.vessel.iemFrozen) return;

        const now = Date.now();

        // ÉTAPE 1: Demander un scan radar
        if (now - this.lastScan > CONFIG.SCAN_INTERVAL) {
            if (this.vessel.energy >= CONFIG.ENERGY_FOR_SCAN) {
                if (this.vessel.scanRadar()) {
                    this.lastScan = now;
                }
            }
            return; // Attendre les résultats du scan
        }

        // ÉTAPE 2: Analyser la situation et prendre une décision
        this.decide();
    }

    // ════════════════════════════════════════════════════════════════
    // SYSTÈME DE DÉCISION
    // ════════════════════════════════════════════════════════════════

    private decide(): void {
        const closestEnemy = getClosestTarget(this.enemyVessels);
        const closestAsteroid = getClosestTarget(this.asteroids);
        const closestResource = getClosestTarget(this.resources);

        const enemyDist = closestEnemy ? distance3D(closestEnemy.pos) : Infinity;
        const asteroidDist = closestAsteroid ? distance3D(closestAsteroid.pos) : Infinity;

        // 🆘 SURVIE D'ABORD: HP critique
        if (this.vessel.hp <= CONFIG.HP_CRITICAL) {
            log(`[Predator] 🚨 CRITICAL HP! (${this.vessel.hp}) - FULL RETREAT`);
            if (closestEnemy) {
                const retreat = vectorOpposite(closestEnemy.pos, CONFIG.EVASION_FORCE + 10);
                this.vessel.move(retreat);
            } else if (closestAsteroid) {
                this.evadeAsteroid(closestAsteroid);
            }
            return;
        }

        // 🚨 DANGER CRITIQUE: Astéroïde très proche
        if (asteroidDist < CONFIG.DANGER_ZONE) {
            this.evadeAsteroid(closestAsteroid!);
            return;
        }

        // 💪 Attaque active sur ennemi
        if (closestEnemy && enemyDist < CONFIG.SAFE_ZONE) {
            this.attackEnemy(closestEnemy);
            return;
        }

        // ⚡ Chercher ressources si énergie basse
        if (this.vessel.energy < CONFIG.ENERGY_CRITICAL && closestResource) {
            this.moveToResource(closestResource);
            return;
        }

        // 🎯 Chasser l'ennemi
        if (closestEnemy && this.vessel.energy > CONFIG.ENERGY_LOW) {
            this.pursuEnemy(closestEnemy);
            return;
        }

        // 🔄 Patrouiller
        this.patrol();
    }

    // ════════════════════════════════════════════════════════════════
    // COMPORTEMENTS
    // ════════════════════════════════════════════════════════════════

    /**
     * Éviter rapidement un astéroïde
     */
    private evadeAsteroid(asteroid: Target): void {
        const retreatDir = vectorOpposite(asteroid.pos, CONFIG.EVASION_FORCE);
        if (!this.vessel.move(retreatDir)) {
            // Essayer perpendiculaire si la première direction échoue
            const perpendicular: Position = [-asteroid.pos[1], asteroid.pos[0], -asteroid.pos[2]];
            this.vessel.move(vectorMultiply(normalize(perpendicular), CONFIG.EVASION_FORCE * 0.8));
        }
    }

    /**
     * Attaquer un ennemi avec tactique intelligente et prédiction
     */
    private attackEnemy(enemy: Target): void {
        const dist = distance3D(enemy.pos);
        let targetDir = normalize(enemy.pos, dist);

        // Prédiction de position: où sera l'ennemi quand mon tir l'atteindra
        if (enemy.movement && enemy.type === 'move') {
            const travelTime = dist / 60; // Approximation: torpille ~60 units/tick
            targetDir = [
                enemy.pos[0] + (enemy.movement[0] || 0) * travelTime * 0.3,
                enemy.pos[1] + (enemy.movement[1] || 0) * travelTime * 0.3,
                enemy.pos[2] + (enemy.movement[2] || 0) * travelTime * 0.3,
            ];
            targetDir = normalize(targetDir, distance3D(targetDir));
        }

        // 1️⃣ Trop proche: miner + fuir
        if (dist < CONFIG.DANGER_ZONE) {
            if (this.vessel.energy >= COSTS.mine) {
                this.vessel.dropMine(0.2);
            }
            const retreat = vectorOpposite(enemy.pos, CONFIG.EVASION_FORCE);
            if (!this.vessel.move(retreat)) {
                // Essayer direction perpendiculaire
                const perpendicular: Position = [-enemy.pos[1], enemy.pos[0], 0];
                this.vessel.move(vectorMultiply(normalize(perpendicular), CONFIG.EVASION_FORCE * 0.6));
            }
            return;
        }

        // 2️⃣ Énergie très haute: Laser (meilleur DPS)
        if (this.vessel.energy > CONFIG.ENERGY_HUNT + 20) {
            if (dist <= CONFIG.LASER_RANGE && this.vessel.energy >= COSTS.laser) {
                log(`[Predator] ⚡ LASER attack! (dist: ${dist.toFixed(0)}, hp: ${this.vessel.hp})`);
                this.vessel.fireLaser(targetDir);
                return;
            }
        }

        // 3️⃣ IEM + Torpille combo (paralyse puis frappe)
        if (dist <= CONFIG.IEM_RANGE && this.vessel.energy >= COSTS.iem + COSTS.torpedo + 5) {
            log(`[Predator] 🔶 IEM + TORPEDO combo! (dist: ${dist.toFixed(0)})`);
            this.vessel.fireIEM(targetDir);
            // Torpille utilisera la même direction (IEM paralyse 5 sec)
            return;
        }

        // 4️⃣ Torpille si bonne énergie et en portée
        if (dist <= CONFIG.TORPEDO_RANGE && this.vessel.energy >= COSTS.torpedo + 5) {
            log(`[Predator] 🔸 TORPEDO attack! (dist: ${dist.toFixed(0)})`);
            this.vessel.fireTorpedo(targetDir);
            return;
        }

        // 5️⃣ IEM seul pour paralyser (utile pour finir)
        if (dist <= CONFIG.IEM_RANGE && this.vessel.energy >= COSTS.iem) {
            log(`[Predator] 🔶 IEM freeze! (dist: ${dist.toFixed(0)})`);
            this.vessel.fireIEM(targetDir);
            return;
        }

        // 6️⃣ Pas d'énergie pour arme: stratégie de mouvement
        if (this.vessel.energy < CONFIG.ENERGY_LOW) {
            // Reculer pour régénérer
            const retreat = vectorOpposite(enemy.pos, CONFIG.PURSUIT_FORCE * 0.3);
            this.vessel.move(retreat);
        } else if (dist > CONFIG.LASER_RANGE) {
            // Approcher lentement si enn est loin
            const moveDir = vectorMultiply(targetDir, CONFIG.PURSUIT_FORCE * 0.5);
            this.vessel.move(moveDir);
        }
    }

    /**
     * Poursuivre un ennemi détecté - très agressif avec mouvement 3D
     */
    private pursuEnemy(enemy: Target): void {
        const dist = distance3D(enemy.pos);
        if (dist === 0) return;

        // Prédire la position future de l'ennemi
        const predictedPos = predictTargetPosition(enemy, 2);
        const predictedDist = distance3D(predictedPos);

        // Si l'ennemi se rapproche rapide, presser plus
        const speedFactor = dist < 60 ? 1.3 : 1.0;
        const moveStrength = Math.min(CONFIG.PURSUIT_FORCE * speedFactor, predictedDist * 0.5);

        let dir = normalize(predictedPos, predictedDist || dist);

        // Tenter un mouvement d'encerclement en 3D si l'ennemi est proche
        if (dist < CONFIG.SAFE_ZONE * 0.7) {
            const angle = (Date.now() / 3000) * Math.PI * 2; // Rotation lente
            const offsetX = Math.cos(angle) * 5;
            const offsetY = Math.sin(angle) * 5;
            dir = [
                dir[0] * 0.8 + offsetX * 0.2,
                dir[1] * 0.8 + offsetY * 0.2,
                dir[2] + Math.sin(angle * 2) * 2,
            ];
            dir = normalize(dir, distance3D(dir));
        }

        const moveDir = vectorMultiply(dir, moveStrength);

        if (!this.vessel.move(moveDir)) {
            // Si bloqué, essayer perpendiculaire
            const perpendicular: Position = [-enemy.pos[1], enemy.pos[0], 0];
            this.vessel.move(vectorMultiply(normalize(perpendicular), CONFIG.PURSUIT_FORCE * 0.8));
        }

        log(`[Predator] 🎯 PURSUING enemy (dist: ${dist.toFixed(0)}, pred: ${predictedDist.toFixed(0)}, energy: ${this.vessel.energy})`);
    }

    /**
     * Se déplacer vers une ressource
     */
    private moveToResource(resource: Target): void {
        const dist = distance3D(resource.pos);
        if (dist === 0) return;

        const dir = normalize(resource.pos, dist);
        const moveDir = vectorMultiply(dir, CONFIG.PURSUIT_FORCE);
        
        this.vessel.move(moveDir);
        log(`[Predator] 🔋 Moving to resource (dist: ${dist.toFixed(0)})`);
    }

    /**
     * Patrouille circulaire active avec scans
     */
    private patrol(): void {
        // Tourner plus vite pour explorer
        this.patrolAngle += 0.15;

        // Calculer direction patrouille 3D
        const px = Math.cos(this.patrolAngle) * CONFIG.PATROL_DISTANCE;
        const py = Math.sin(this.patrolAngle) * CONFIG.PATROL_DISTANCE;
        const pz = Math.sin(this.patrolAngle * 0.35) * 8; // Variation Z

        // Haut des mouvements de patrouille
        if (this.vessel.energy > CONFIG.ENERGY_MIN + 2) {
            this.vessel.move([px, py, pz]);
        }

        // En patrouille, faire des scans plus souvent
        const now = Date.now();
        if (now - this.lastScan > CONFIG.SCAN_INTERVAL * 0.7) {
            if (this.vessel.energy >= CONFIG.ENERGY_FOR_SCAN) {
                if (this.vessel.scanRadar()) {
                    this.lastScan = now;
                }
            }
        }

        log(`[Predator] 🔄 Patrolling... (angle: ${(this.patrolAngle * 180 / Math.PI).toFixed(0)}°)`);
    }
}
