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
    getEvasionDirectionAroundAsteroid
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

        // Patrouille circulaire lente + évitement astéroïdes PRÉDICTIF
        patrolAngle += 0.05;
        let px = Math.cos(patrolAngle) * CONFIG.PATROL_STEP;
        let py = Math.sin(patrolAngle) * CONFIG.PATROL_STEP;
        const moveDirection: Position = [px, py];

        // ⚠️ PRÉDICTION DE COLLISION : Est-ce que ma trajectoire croise un astéroïde ?
        // RENFORCÉ: Vérification stricte avec marge de sécurité multiple
        if (asteroids.length > 0) {
            const vesselPos: Position = [0, 0];
            let asteroidBlocking = false;
            
            for (const asteroid of asteroids) {
                // Première vérification: trajectoire (seuil: 40 - très strict en patrouille)
                if (isCollisionImminent(vesselPos, moveDirection, asteroid.pos, 40)) {
                    const evasion = getEvasionDirectionAroundAsteroid(vesselPos, moveDirection, asteroid.pos, CONFIG.PATROL_STEP);
                    px = evasion[0];
                    py = evasion[1];
                    asteroidBlocking = true;
                    log(`[IronFortress] ⚠️ PATROL: Asteroid collision predicted! Evading [${asteroid.pos[0]}, ${asteroid.pos[1]}]`);
                    break;
                }
                // Deuxième vérification: distance directe (très aggressive)
                if (dist(asteroid.pos) < 35) {
                    const evasion = getEvasionDirectionAroundAsteroid(vesselPos, moveDirection, asteroid.pos, CONFIG.PATROL_STEP);
                    px = evasion[0];
                    py = evasion[1];
                    asteroidBlocking = true;
                    log(`[IronFortress] ⚠️ PATROL: Asteroid too close (${dist(asteroid.pos).toFixed(0)}u)! Evading [${asteroid.pos[0]}, ${asteroid.pos[1]}]`);
                    break;
                }
            }
        }

        this.vessel.send({ type: 'move', direction: [px, py] });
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
            if (this.vessel.energy >= COST.drop_mine) {
                this.vessel.send({ type: 'drop_mine', direction: [0, 0] } as any);
            }
            const retreat = moveAwayFromDir(enemyDir, CONFIG.COMBAT_MOVE_FORCE);
            this.vessel.send({ type: 'move', direction: retreat });
            return 'HUNTING';
        }

        // 💥 STRATÉGIE D'ARMES INTELLIGENTE
        // Prioriser par efficacité énergétique et situation tactique
        
        // 1️⃣ IEM + Torpille combo - paralyse puis frappe
        if (enemyDist <= CONFIG.IEM_MAX_RANGE && this.vessel.energy >= COST.fire_iem + COST.fire_torpedo + 5) {
            log(`[IronFortress] 🔶 IEM COMBO → enemy (dist: ${enemyDist.toFixed(0)})`);
                this.vessel.send({ type: 'fire_iem', direction: normalize(enemyDir, enemyDist) });
            return 'HUNTING';
        }
        
        // 2️⃣ Laser prioritaire (haute énergie disponible)
        if (enemyDist <= CONFIG.LASER_MAX_RANGE && this.vessel.energy >= CONFIG.ENERGY_COMFORTABLE + 15) {
            log(`[IronFortress] ⚡ LASER → enemy (dist: ${enemyDist.toFixed(0)}, dmg: 20)`);
            this.vessel.send({ type: 'fire_laser', direction: normalize(enemyDir, enemyDist) });
            return 'HUNTING';
        }
        
        // 3️⃣ Torpille (optimal: faible coût)
        if (enemyDist <= CONFIG.TORPEDO_MAX_RANGE && this.vessel.energy >= COST.fire_torpedo + 3) {
            log(`[IronFortress] 🔸 TORPEDO → enemy (dist: ${enemyDist.toFixed(0)})`);
            const aimDir = predictAim(closestEnemy);
            this.vessel.send({ type: 'fire_torpedo', direction: aimDir });
            return 'HUNTING';
        }
        
        // 4️⃣ IEM seul (palyse si énergie basse)
        if (enemyDist <= CONFIG.IEM_MAX_RANGE && this.vessel.energy >= COST.fire_iem + 2) {
            log(`[IronFortress] 🔶 IEM FREEZE → enemy (dist: ${enemyDist.toFixed(0)})`);
            this.vessel.send({ type: 'fire_iem', direction: normalize(enemyDir, enemyDist) });
            return 'HUNTING';
        }

        // Hors de portée + assez d'énergie → approcher lentement avec évitement RENFORCÉ des astéroïdes
        if (enemyDist > CONFIG.COMFORT_ZONE && this.vessel.energy > CONFIG.ENERGY_LOW) {
            let approach = approachWithAngle(enemyDir, enemyDist);
            
            // ⚠️ ÉVITEMENT MULTI-COUCHE DES ASTÉROÏDES
            const vesselPos: Position = [0, 0];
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
            
            this.vessel.send({ type: 'move', direction: [approach[0] * 0.5, approach[1] * 0.5] });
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
        const vesselPos: Position = [0, 0];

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

        this.vessel.send({ type: 'move', direction: finalRetreat });

        // Tirer SEULEMENT si très proche et assez d'énergie
        if (enemyDist < CONFIG.DANGER_ZONE + 15 && this.vessel.energy >= COST.fire_torpedo + 2) {
            const aimDir = predictAim(closestEnemy);
            this.vessel.send({ type: 'fire_torpedo', direction: aimDir });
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
            const vesselPos: Position = [0, 0];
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
            
            this.vessel.send({ type: 'move', direction: [approach[0] * 0.5, approach[1] * 0.5] });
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

        // Vérifier collision astéroïde imminente → unique priorité avant mourir
        // ⚠️ PRÉDICTION : même en dernier recours, éviter les astéroïdes!
        const vesselPos: Position = [0, 0];
        for (const asteroid of asteroids) {
            const retreat = moveAwayFromDir(asteroid.pos, CONFIG.COMBAT_MOVE_FORCE + 5);
            if (isCollisionImminent(vesselPos, retreat, asteroid.pos, 15)) {
                // Impossible de fuir cet astéroïde par la retraite, esquiver latéralement
                const evasion = getEvasionDirectionAroundAsteroid(vesselPos, retreat, asteroid.pos, CONFIG.COMBAT_MOVE_FORCE + 5);
                this.vessel.send({ type: 'move', direction: evasion });
                log(`[IronFortress] ⚠️ LAST STAND: Evading collision with asteroid at [${asteroid.pos[0]}, ${asteroid.pos[1]}]`);
                return 'LAST_STAND';
            }
        }

        if (asteroids.length > 0 && asteroids[0]) {
            const asteroidDist = dist(asteroids[0].pos);
            if (asteroidDist < 20) {
                const retreat = moveAwayFromDir(asteroids[0].pos, CONFIG.COMBAT_MOVE_FORCE + 5);
                this.vessel.send({ type: 'move', direction: retreat });
                return 'LAST_STAND';
            }
        }

        // 💥 DERNIER COMBAT: Maximiser les dégâts - stratégie d'attaque finale
        // Priorité: Laser > Torpille > Mines
        if (enemyDist <= CONFIG.LASER_MAX_RANGE && this.vessel.energy >= COST.fire_laser) {
            log(`[IronFortress] 🔴 LAST STAND: LASER strike! (${enemyDist.toFixed(0)}u)`);
            this.vessel.send({ type: 'fire_laser', direction: normalize(enemyDir, enemyDist) });
        } else if (enemyDist <= CONFIG.TORPEDO_MAX_RANGE && this.vessel.energy >= COST.fire_torpedo) {
            log(`[IronFortress] 🔴 LAST STAND: TORPEDO strike! (${enemyDist.toFixed(0)}u)`);
            this.vessel.send({ type: 'fire_torpedo', direction: normalize(enemyDir, enemyDist) });
        } else if (enemyDist < CONFIG.DANGER_ZONE && this.vessel.energy >= COST.drop_mine) {
            log(`[IronFortress] 🔴 LAST STAND: Dropping MINE!`);
            this.vessel.send({ type: 'drop_mine', direction: [0, 0] } as any);
        } else if (enemyDist <= CONFIG.IEM_MAX_RANGE && this.vessel.energy >= COST.fire_iem) {
            log(`[IronFortress] 🔴 LAST STAND: IEM freeze!`);
            this.vessel.send({ type: 'fire_iem', direction: normalize(enemyDir, enemyDist) });
        }

        return 'LAST_STAND';
    }
}
