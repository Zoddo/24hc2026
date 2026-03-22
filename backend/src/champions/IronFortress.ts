/**
 * CHAMPION : IRON_FORTRESS (Intégré au Backend)
 * Statistiques : [9, 5, 3, 8] (H=9, A=5, S=3, R=8)
 * Rôle : Tank Autonome / Survivant
 *
 * Architecture refactorisée en modules :
 * - types.ts : Types et interfaces
 * - config.ts : Configuration et constantes
 * - utils.ts : Fonctions utilitaires
 * - behaviors.ts : Comportements et états
 * - scanning.ts : Gestion des radars et cartographie
 * - IronFortress.ts : Classe principale
 */

import Vessel from '../Vessel.ts';
import log from '../utils/log.ts';
import { State, Position, Target } from './types.ts';
import { CONFIG, COST } from './config.ts';
import { dist, getClosestTarget } from './utils.ts';
import { RadarScan } from './scanning.ts';
import { Behaviors } from './behaviors.ts';


export default class IronFortress {
    private vessel: Vessel;
    private state: State = 'INITIALIZING';
    private tickCount: number = 0;
    private lastScanTime: number = 0;
    private lastDamageTime: number = 0;
    private consecutiveDamage: number = 0;
    private evasionAngle: number = 0;
    private patrolAngle: number = Math.random() * Math.PI * 2;

    // Modules
    private radar: RadarScan;
    private behaviors: Behaviors;

    // Tick loop
    private tickInterval?: NodeJS.Timeout;

    constructor(vessel: Vessel) {
        this.vessel = vessel;
        this.radar = new RadarScan();
        this.behaviors = new Behaviors(vessel);
        log(`[IronFortress] Initialized with vessel${vessel.id}`);
    }

    /**
     * Démarre la boucle de décision du champion
     */
    public start(): void {
        this.state = 'PATROLLING';
        this.tickInterval = setInterval(() => this.tick(), CONFIG.TICK_RATE);
        log(`[IronFortress] Decision loop started (${CONFIG.TICK_RATE}ms intervals)`);

        // Hook sur les scans radar
        this.vessel.ws.on('active_scan', (msg: any) => this.radar.processActiveScan(msg));
        this.vessel.ws.on('passive_scan', (msg: any) => this.radar.processPassiveScan(msg));
    }

    /**
     * Arrête le champion
     */
    public shutdown(): void {
        if (this.tickInterval) clearInterval(this.tickInterval);
        log(`[IronFortress] Shutdown requested`);
    }

    // ══════════════════════════════════════════════════════════
    // BOUCLE DE DÉCISION
    // ══════════════════════════════════════════════════════════

    private tick(): void {
        if (this.state === 'INITIALIZING' || this.vessel.iemFrozen) return;
        this.tickCount++;

        // Reset compteur de dégâts si pas d'attaque récente
        if (Date.now() - this.lastDamageTime > 3000) {
            this.consecutiveDamage = 0;
        }

        // Nettoyage des données périmées
        this.radar.cleanup();

        // ✅ PRIORITÉ 1 : SCAN (crucial pour la conscience situationnelle)
        const now = Date.now();
        if (now - this.lastScanTime > CONFIG.SCAN_INTERVAL) {
            // Scanner dès qu'on peut, même avec peu d'énergie
            if (this.vessel.energy >= CONFIG.ENERGY_FOR_SCAN) {
                if (this.vessel.scanRadar()) {
                    this.lastScanTime = now;
                    log(`[IronFortress] 📡 SCAN radar (energy: ${this.vessel.energy})`);
                }
            }
            // Si énergie vraiment basse, attendre et ne pas bouger
            else {
                return;
            }
        }

        // Analyse tactique
        const enemies = this.radar.getEnemyVessels();
        const closestEnemy = getClosestTarget(enemies);
        const closestResource = this.radar.getClosestResource();
        const asteroids = this.radar.getNearbyAsteroids();

        // ✅ PRIORITÉ 2 : Évitement d'astéroïdes (danger de collision)
        // NOTE: move() a une sécurité integrale via hypervoxelsLine qui empêche tout collision
        if (asteroids.length > 0 && asteroids[0]) {
            const asteroidDist = dist(asteroids[0].pos);
            // Si astéroïde très proche, s'en écarter d'urgence
            if (asteroidDist < 20) {
                log(`[IronFortress] ⚠️  Asteroid too close! (${asteroidDist.toFixed(0)}u)`);
                const retreat = this.moveAwayFromPos(asteroids[0].pos, CONFIG.COMBAT_MOVE_FORCE + 10);
                if (!this.vessel.move(retreat)) {
                    log(`[IronFortress] ⚠️  Move blocked by asteroid - path unsafe!`);
                }
                return;
            }
        }

        // ✅ PRIORITÉ 3 : Décision stratégique (FSM)
        this.updateFSM(closestEnemy, closestResource);

        // ✅ PRIORITÉ 4 : Exécution état
        this.executeState(closestEnemy, closestResource, asteroids);
    }

    /**
     * Met à jour la machine à états
     */
    private updateFSM(closestEnemy: Target | null, closestResource: Target | null): void {
        // Si HP très critique → dernier combat
        if (this.vessel.hp <= CONFIG.HP_CRITICAL) {
            this.state = 'LAST_STAND';
        }
        // Si HP bas ET ennemi proche → retraite
        else if (this.vessel.hp <= CONFIG.HP_KITE_THRESHOLD && closestEnemy) {
            const enemyDist = dist(closestEnemy.pos);
            if (enemyDist < CONFIG.COMFORT_ZONE * 1.5) {
                this.state = 'KITING';
            } else if (!closestResource) {
                // Pas de ressource, reste en hunting
                this.state = 'HUNTING';
            } else {
                this.state = 'RESOURCE_RUN';
            }
        }
        // 🎯 STRATÉGIE PRINCIPALE : Ressources en priorité
        else if (closestResource && this.vessel.energy < CONFIG.ENERGY_COMFORTABLE) {
            // Énergie moyenne → aller chercher ressources
            this.state = 'RESOURCE_RUN';
        }
        // Combat rentable si ennemi vu ET assez d'énergie
        else if (closestEnemy && this.vessel.energy > CONFIG.ENERGY_COMFORTABLE - 20) {
            this.state = 'HUNTING';
        }
        // Par défaut : chercher ressources
        else if (closestResource) {
            this.state = 'RESOURCE_RUN';
        }
        // Sinon patrouille passive
        else {
            this.state = 'PATROLLING';
        }
    }

    /**
     * Exécute le comportement correspondant à l'état actuel
     */
    private executeState(
        closestEnemy: Target | null,
        closestResource: Target | null,
        asteroids: Target[]
    ): void {
        switch (this.state) {
            case 'PATROLLING':
                [this.state, this.patrolAngle] = this.behaviors.doPatrol(
                    closestEnemy,
                    closestResource,
                    asteroids,
                    this.patrolAngle
                );
                break;
            case 'HUNTING':
                this.state = this.behaviors.doHunt(closestEnemy, closestResource, asteroids);
                break;
            case 'KITING':
                this.state = this.behaviors.doKite(closestEnemy, asteroids);
                break;
            case 'RESOURCE_RUN':
                this.state = this.behaviors.doResourceRun(closestResource, closestEnemy, asteroids);
                break;
            case 'LAST_STAND':
                this.state = this.behaviors.doLastStand(closestEnemy, asteroids);
                break;
        }
    }

    // ══════════════════════════════════════════════════════════
    // UTILITAIRES INTERNES
    // ══════════════════════════════════════════════════════════

    /**
     * Calcule une direction d'évasion rapide en 3D
     */
    private moveAwayFromPos(enemyDir: Position, force: number): Position {
        const d = dist(enemyDir);
        if (d === 0) return [0, 0, 0];
        const nx = -enemyDir[0] / d;
        const ny = -enemyDir[1] / d;
        const nz = -enemyDir[2] / d;
        const reducedForce = Math.max(force * 0.6, 8);
        return [nx * reducedForce, ny * reducedForce, nz * reducedForce];
    }
}
