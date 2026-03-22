/**
 * Comportements pour IronFortress
 */

import Vessel from '../Vessel.ts';
import log from '../utils/log.ts';
import { Position, Target, State } from './types.ts';
import { CONFIG, COST } from './config.ts';
import { 
    dist, 
    moveAwayFromDir, 
    approachWithAngle, 
    predictAim, 
    normalize,
    isCollisionImminent,
    getEvasionDirectionAroundAsteroid,
    generateAlternativeDirections
} from './utils.ts';

export class Behaviors {
    constructor(private vessel: Vessel) {}

    /**
     * Patrouille circulaire lente + évitement astéroïdes
     */
    public doPatrol(
        closestEnemy: Target | null,
        closestResource: Target | null,
        asteroids: Target[],
        patrolAngle: number
    ): [State, number] {
        // Transition : ennemi détecté AND assez d'énergie → passer en HUNTING
        if (closestEnemy && this.vessel.energy > CONFIG.ENERGY_LOW) {
            log(`[IronFortress] Enemy detected → HUNTING`);
            return ['HUNTING', patrolAngle];
        }

        // Transition : ressource trouvée → aller la récolter
        if (closestResource) {
            return ['RESOURCE_RUN', patrolAngle];
        }

        // 🔋 En PATROLLING, économiser l'énergie : bouger que si assez d'énergie
        if (this.vessel.energy < CONFIG.ENERGY_SCAN_PRIORITY) {
            // Trop peu d'énergie → ne pas bouger, attendre la régénération
            return ['PATROLLING', patrolAngle];
        }

        // Patrouille circulaire avec plus de variation - augmenter l'angle rapidement
        patrolAngle += 0.25;  // Augmenté de 0.05 à 0.25 pour changer la trajectoire chaque move
        let px = Math.cos(patrolAngle) * CONFIG.PATROL_STEP;
        let py = Math.sin(patrolAngle) * CONFIG.PATROL_STEP;
        let pz = 0;  // 3D: Position en Z
        const moveDirection: Position = [px, py, pz];

        // ⚠️ PRÉDICTION DE COLLISION : Est-ce que ma trajectoire croise un astéroïde ?
        // RENFORCÉ: Vérification stricte avec marge de sécurité multiple
        if (asteroids.length > 0) {
            const vesselPos: Position = [0, 0, 0];
            let asteroidBlocking = false;
            
            for (const asteroid of asteroids) {
                // Première vérification: trajectoire (seuil: 40 - très strict en patrouille)
                if (isCollisionImminent(vesselPos, moveDirection, asteroid.pos, 40)) {
                    const evasion = getEvasionDirectionAroundAsteroid(vesselPos, moveDirection, asteroid.pos, CONFIG.PATROL_STEP);
                    px = evasion[0];
                    py = evasion[1];
                    pz = evasion[2];
                    asteroidBlocking = true;
                    log(`[IronFortress] ⚠️ PATROL: Asteroid collision predicted! Evading [${asteroid.pos[0]}, ${asteroid.pos[1]}, ${asteroid.pos[2]}]`);
                    break;
                }
                // Deuxième vérification: distance directe (très aggressive)
                if (dist(asteroid.pos) < 35) {
                    const evasion = getEvasionDirectionAroundAsteroid(vesselPos, moveDirection, asteroid.pos, CONFIG.PATROL_STEP);
                    px = evasion[0];
                    py = evasion[1];
                    pz = evasion[2];
                    asteroidBlocking = true;
                    log(`[IronFortress] ⚠️ PATROL: Asteroid too close (${dist(asteroid.pos).toFixed(0)}u)! Evading [${asteroid.pos[0]}, ${asteroid.pos[1]}, ${asteroid.pos[2]}]`);
                    break;
                }
            }
        }

        // Utiliser move() qui a la sécurité integrale via hypervoxelsLine
        if (!this.vessel.move([px, py, pz])) {
            // Path blocked by asteroid/mine, try alternative routes
            log(`[IronFortress] 📍 PATROL: Direct path blocked, trying alternatives...`);
            const alternatives = generateAlternativeDirections([px, py, pz], CONFIG.PATROL_STEP);
            let moved = false;
            for (const alt of alternatives) {
                if (this.vessel.move(alt)) {
                    log(`[IronFortress] ✅ PATROL: Alternative route succeeded [${alt[0].toFixed(0)}, ${alt[1].toFixed(0)}, ${alt[2].toFixed(0)}]`);
                    moved = true;
                    break;
                }
            }
            if (!moved) {
                log(`[IronFortress] ⚠️  PATROL: All escape routes blocked, holding position`);
            }
        }
        return ['PATROLLING', patrolAngle];
    }

    /**
     * Combat agressif avec gestion d'énergie
     */
    public doHunt(
        closestEnemy: Target | null,
        closestResource: Target | null,
        asteroids: Target[]
    ): State {
        if (!closestEnemy) {
            return 'PATROLLING';
        }

        if (this.vessel.hp <= CONFIG.HP_KITE_THRESHOLD) {
            return 'KITING';
        }

        // 🔋 OPTIMISATION : Pas assez d'énergie pour combattre → chercher ressources
        if (this.vessel.energy < CONFIG.ENERGY_COMFORTABLE && closestResource) {
            log(`[IronFortress] Low energy during hunt → RESOURCE_RUN`);
            return 'RESOURCE_RUN';
        }

        const enemyDist = dist(closestEnemy.pos);
        const enemyDir = closestEnemy.pos;

        // Trop proche → reculer d'urgence
        if (enemyDist < CONFIG.DANGER_ZONE) {
            // Poser une mine avec délai si assez d'énergie
            if (this.vessel.energy >= COST.drop_mine) {
                this.vessel.dropMine(0.5);
            }
            // Retraite immédiate - move() prendra en charge la sécurité collision
            const retreat = moveAwayFromDir(enemyDir, CONFIG.COMBAT_MOVE_FORCE);
            if (!this.vessel.move(retreat)) {
                log(`[IronFortress] 💨 HUNT: Retreat path blocked by asteroid, trying perpendicular`);
                const perpendicular: Position = [-retreat[1], retreat[0], -retreat[2]];
                this.vessel.move(perpendicular);
            }
            return 'HUNTING';
        }

        // 💥 STRATÉGIE D'ARMES INTELLIGENTE
        // Prioriser par efficacité énergétique et situation tactique
        
        // 1️⃣ IEM + Torpille combo (paralyse puis frappe)
        if (enemyDist <= CONFIG.IEM_MAX_RANGE && this.vessel.energy >= COST.fire_iem + COST.fire_torpedo + 5) {
            log(`[IronFortress] 🔶 IEM COMBO → enemy (dist: ${enemyDist.toFixed(0)}u)`);
            this.vessel.fireIEM(normalize(enemyDir, enemyDist));
            return 'HUNTING';
        }
        
        // 2️⃣ Laser prioritaire (haute énergie disponible)
        if (enemyDist <= CONFIG.LASER_MAX_RANGE && this.vessel.energy >= CONFIG.ENERGY_COMFORTABLE + 15) {
            log(`[IronFortress] ⚡ LASER → enemy (dist: ${enemyDist.toFixed(0)}u, dmg: 20)`);
            this.vessel.fireLaser(normalize(enemyDir, enemyDist));
            return 'HUNTING';
        }
        
        // 3️⃣ Torpille (optimal: faible coût)
        if (enemyDist <= CONFIG.TORPEDO_MAX_RANGE && this.vessel.energy >= COST.fire_torpedo + 3) {
            log(`[IronFortress] 🔸 TORPEDO → enemy (dist: ${enemyDist.toFixed(0)}u)`);
            const aimDir = predictAim(closestEnemy);
            this.vessel.fireTorpedo(aimDir);
            return 'HUNTING';
        }
        
        // 4️⃣ IEM seul (paralyse si énergie basse)
        if (enemyDist <= CONFIG.IEM_MAX_RANGE && this.vessel.energy >= COST.fire_iem + 2) {
            log(`[IronFortress] 🔶 IEM FREEZE → enemy (dist: ${enemyDist.toFixed(0)}u)`);
            this.vessel.fireIEM(normalize(enemyDir, enemyDist));
            return 'HUNTING';
        }

        // Hors de portée + assez d'énergie → approcher lentement avec évitement RENFORCÉ des astéroïdes
        if (enemyDist > CONFIG.COMFORT_ZONE && this.vessel.energy > CONFIG.ENERGY_LOW) {
            let approach = approachWithAngle(enemyDir, enemyDist);
            
            // ⚠️ ÉVITEMENT MULTI-COUCHE DES ASTÉROÏDES
            const vesselPos: Position = [0, 0, 0];
            let safeToApproach = true;
            
            for (const asteroid of asteroids) {
                const astDist = dist(asteroid.pos);
                
                // Premier filtre: distance directe (très strict: 45 units)
                if (astDist < 45) {
                    approach = getEvasionDirectionAroundAsteroid(vesselPos, approach, asteroid.pos, 10);
                    log(`[IronFortress] ⚠️ HUNT: Asteroid too close (${astDist.toFixed(0)}u)! Evading`);
                    safeToApproach = false;
                    break;
                }
                
                // Deuxième filtre: trajectoire (seuil: 38 - très strict)
                if (isCollisionImminent(vesselPos, approach, asteroid.pos, 38)) {
                    approach = getEvasionDirectionAroundAsteroid(vesselPos, approach, asteroid.pos, 10);
                    log(`[IronFortress] ⚠️ HUNT: Trajectory collision! Evading asteroid`);
                    safeToApproach = false;
                    break;
                }
            }
            
            // move() gère la sécurité collision automatiquement via hypervoxelsLine
            // Ajouter une variation aléatoire (wobble ±10%) pour ne pas être prévisible
            const wobble = 0.1;
            const moveDir: Position = [
                approach[0] * 0.5 * (1 + (Math.random() - 0.5) * wobble),
                approach[1] * 0.5 * (1 + (Math.random() - 0.5) * wobble),
                approach[2] * 0.5 * (1 + (Math.random() - 0.5) * wobble)
            ];
            if (!this.vessel.move(moveDir)) {
                log(`[IronFortress] 📋 HUNT: Approach blocked - trying alternative routes`);
                const alternatives = generateAlternativeDirections(moveDir, 12);
                let moved = false;
                for (const alt of alternatives) {
                    if (this.vessel.move(alt)) {
                        log(`[IronFortress] ✅ HUNT: Alternative succeeded`);
                        moved = true;
                        break;
                    }
                }
                if (!moved) {
                    log(`[IronFortress] ⚠️  HUNT: All movement routes blocked`);
                }
            }
        }
        // Sinon attendre (économie passive)

        return 'HUNTING';
    }

    /**
     * Retraite stratégique avec tir opportuniste
     */
    public doKite(closestEnemy: Target | null, asteroids: Target[]): State {
        if (!closestEnemy) {
            return this.vessel.hp > CONFIG.HP_LOW ? 'PATROLLING' : 'PATROLLING';
        }

        if (this.vessel.hp > CONFIG.HP_KITE_THRESHOLD && /* consecutiveDamage */ 0 === 0) {
            return 'HUNTING';
        }

        const enemyDist = dist(closestEnemy.pos);
        const enemyDir = closestEnemy.pos;

        // 🔋 Reculer en priorité - avec évitement RENFORCÉ des astéroïdes
        const retreat = moveAwayFromDir(enemyDir, CONFIG.COMBAT_MOVE_FORCE);
        const vesselPos: Position = [0, 0, 0];

        // ⚠️ ÉVITEMENT MULTI-COUCHE PENDANT LA RETRAITE
        let finalRetreat = retreat;
        for (const asteroid of asteroids) {
            const astDist = dist(asteroid.pos);
            
            // Distance directe: très strict en retraite (40 units)
            if (astDist < 40) {
                finalRetreat = getEvasionDirectionAroundAsteroid(vesselPos, retreat, asteroid.pos, CONFIG.COMBAT_MOVE_FORCE * 0.8);
                log(`[IronFortress] ⚠️ KITE: Asteroid blocking! Distance: ${astDist.toFixed(0)}u. Evading laterally`);
                break;
            }
            
            // Trajectoire de retraite (seuil: 35)
            if (isCollisionImminent(vesselPos, finalRetreat, asteroid.pos, 35)) {
                finalRetreat = getEvasionDirectionAroundAsteroid(vesselPos, finalRetreat, asteroid.pos, CONFIG.COMBAT_MOVE_FORCE * 0.8);
                log(`[IronFortress] ⚠️ KITE: Retreat path blocked! Evading`);
                break;
            }
        }

        // move() gère la collision automatiquement
        // Ajouter une variation aléatoire (wobble ±10%) à la retraite aussi
        const wobbleKite = 0.1;
        const finalRetreatWithWobble: Position = [
            finalRetreat[0] * (1 + (Math.random() - 0.5) * wobbleKite),
            finalRetreat[1] * (1 + (Math.random() - 0.5) * wobbleKite),
            finalRetreat[2] * (1 + (Math.random() - 0.5) * wobbleKite)
        ];
        if (!this.vessel.move(finalRetreatWithWobble)) {
            log(`[IronFortress] 📍 KITE: Retreat blocked - trying alternatives`);
            const alternatives = generateAlternativeDirections(finalRetreat, CONFIG.COMBAT_MOVE_FORCE);
            let moved = false;
            for (const alt of alternatives) {
                if (this.vessel.move(alt)) {
                    log(`[IronFortress] ✅ KITE: Alternative escape succeeded`);
                    moved = true;
                    break;
                }
            }
            if (!moved) {
                log(`[IronFortress] ⚠️  KITE: Trapped by asteroids`);
            }
        }

        // Tirer SEULEMENT si très proche et assez d'énergie
        if (enemyDist < CONFIG.DANGER_ZONE + 15 && this.vessel.energy >= COST.fire_torpedo + 2) {
            const aimDir = predictAim(closestEnemy);
            this.vessel.fireTorpedo(aimDir);
        }

        return 'KITING';
    }

    /**
     * Recherche de ressources pour recharger l'énergie
     */
    public doResourceRun(
        closestResource: Target | null,
        closestEnemy: Target | null,
        asteroids: Target[]
    ): State {
        // Énergie OK → Retour au combat
        if (this.vessel.energy >= CONFIG.ENERGY_COMFORTABLE) {
            const nextState = closestEnemy ? 'HUNTING' : 'PATROLLING';
            log(`[IronFortress] Energy recovered → ${nextState}`);
            return nextState;
        }

        // Plus de ressource → abandon
        if (!closestResource) {
            return closestEnemy ? 'HUNTING' : 'PATROLLING';
        }

        // Ennemi TRÈS proche → défense avant récolte
        if (closestEnemy) {
            const enemyDist = dist(closestEnemy.pos);
            if (enemyDist < CONFIG.DANGER_ZONE + 10) {
                return 'KITING';
            }
        }

        // 🔋 Se diriger vers la ressource avec évitement RENFORCÉ des astéroïdes
        const resourceDist = dist(closestResource.pos);
        if (resourceDist > 5) {
            let approach = approachWithAngle(closestResource.pos, resourceDist);
            
            // ⚠️ ÉVITEMENT MULTI-COUCHE VERS LES RESSOURCES (très strict: don't die for resources!)
            const vesselPos: Position = [0, 0, 0];
            for (const asteroid of asteroids) {
                const astDist = dist(asteroid.pos);
                
                // Distance directe: ultra-strict (48 units sur la route des ressources)
                if (astDist < 48) {
                    approach = getEvasionDirectionAroundAsteroid(vesselPos, approach, asteroid.pos, 8);
                    log(`[IronFortress] ⚠️ RESOURCE: Asteroid too close (${astDist.toFixed(0)}u)! Evading`);
                    break;
                }
                
                // Trajectoire (seuil: 42 - très strict)
                if (isCollisionImminent(vesselPos, approach, asteroid.pos, 42)) {
                    approach = getEvasionDirectionAroundAsteroid(vesselPos, approach, asteroid.pos, 8);
                    log(`[IronFortress] ⚠️ RESOURCE: Trajectory collision! Evading`);
                    break;
                }
            }
            
            // move() gère la sécurité automatiquement
            // Ajouter une variation aléatoire (wobble ±10%) pour ne pas être prévisible
            const wobble2 = 0.1;
            const moveDir: Position = [
                approach[0] * 0.5 * (1 + (Math.random() - 0.5) * wobble2),
                approach[1] * 0.5 * (1 + (Math.random() - 0.5) * wobble2),
                approach[2] * 0.5 * (1 + (Math.random() - 0.5) * wobble2)
            ];
            if (!this.vessel.move(moveDir)) {
                log(`[IronFortress] 📍 RESOURCE: Path blocked - trying alternatives`);
                const alternatives = generateAlternativeDirections(moveDir, 10);
                let moved = false;
                for (const alt of alternatives) {
                    if (this.vessel.move(alt)) {
                        log(`[IronFortress] ✅ RESOURCE: Alternative route succeeded`);
                        moved = true;
                        break;
                    }
                }
                if (!moved) {
                    log(`[IronFortress] ⚠️  RESOURCE: No path to resource available`);
                }
            }
        }

        return 'RESOURCE_RUN';
    }

    /**
     * Combat final avec tout ce qu'on a
     */
    public doLastStand(closestEnemy: Target | null, asteroids: Target[]): State {
        if (!closestEnemy) {
            return 'PATROLLING';
        }

        if (this.vessel.hp > CONFIG.HP_CRITICAL) {
            return 'HUNTING';
        }

        const enemyDist = dist(closestEnemy.pos);
        const enemyDir = closestEnemy.pos;

        // Évitement d'astéroïde en dernier recours
        if (asteroids.length > 0 && asteroids[0]) {
            const asteroidDist = dist(asteroids[0].pos);
            if (asteroidDist < 25) {
                const retreat = moveAwayFromDir(asteroids[0].pos, CONFIG.COMBAT_MOVE_FORCE + 5);
                if (!this.vessel.move(retreat)) {
                    log(`[IronFortress] ⚠️ LAST STAND: Emergency evasion`);
                    const perpendicular: Position = [-retreat[1], retreat[0], -retreat[2]];
                    this.vessel.move(perpendicular);
                }
                return 'LAST_STAND';
            }
        }

        // 💥 DERNIER COMBAT: Maximiser les dégâts - stratégie d'attaque finale
        // Priorité: Laser > Torpille > Mines > IEM
        if (enemyDist <= CONFIG.LASER_MAX_RANGE && this.vessel.energy >= COST.fire_laser) {
            log(`[IronFortress] 🔴 LAST STAND: LASER strike! (${enemyDist.toFixed(0)}u)`);
            this.vessel.fireLaser(normalize(enemyDir, enemyDist));
        } else if (enemyDist <= CONFIG.TORPEDO_MAX_RANGE && this.vessel.energy >= COST.fire_torpedo) {
            log(`[IronFortress] 🔴 LAST STAND: TORPEDO strike! (${enemyDist.toFixed(0)}u)`);
            this.vessel.fireTorpedo(normalize(enemyDir, enemyDist));
        } else if (enemyDist < CONFIG.DANGER_ZONE && this.vessel.energy >= COST.drop_mine) {
            log(`[IronFortress] 🔴 LAST STAND: Dropping MINE!`);
            this.vessel.dropMine(0.5);
        } else if (enemyDist <= CONFIG.IEM_MAX_RANGE && this.vessel.energy >= COST.fire_iem) {
            log(`[IronFortress] 🔴 LAST STAND: IEM freeze!`);
            this.vessel.fireIEM(normalize(enemyDir, enemyDist));
        }

        return 'LAST_STAND';
    }
}
