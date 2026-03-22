/**
 * Traitement des scans radar et maintenance des données pour IronFortress
 */

import { Target } from './types.ts';
import { CONFIG } from './config.ts';
import { dist } from './utils.ts';

export class RadarScan {
    private targets = new Map<string, Target>();
    private passiveTargets = new Map<string, Omit<Target, 'pos'>>();
    private knownResources = new Map<string, Target>();
    private knownAsteroids: Target[] = [];

    /**
     * Traite un scan actif
     */
    public processActiveScan(msg: any): void {
        const now = Date.now();
        const pos = msg.position;

        if (!pos) return;

        switch (msg.what) {
            case 'vessel': {
                const id = msg.vessel || `vessel_${pos[0]}_${pos[1]}`;
                // Ne pas tracker nos propres vaisseaux
                if (id.startsWith('FTP@B:') || id.startsWith('FTP@B@')) break;
                this.targets.set(id, { pos, type: 'vessel', time: now, id });
                break;
            }
            case 'resource':
                this.knownResources.set(`res_${pos[0]}_${pos[1]}`, { pos, type: 'resource', time: now });
                break;
            case 'asteroid':
                this.knownAsteroids.push({ pos, type: 'asteroid', time: now });
                break;
            case 'mine':
                this.targets.set(`mine_${pos[0]}_${pos[1]}`, { pos, type: 'mine', time: now });
                break;
            case 'explosion':
            case 'laser':
            case 'missile':
            case 'iem':
                this.targets.set(`danger_${pos[0]}_${pos[1]}`, { pos, type: msg.what, time: now });
                break;
        }
    }

    /**
     * Traite un scan passif
     */
    public processPassiveScan(msg: any): void {
        if (!msg.vessel || !msg.movement) return;
        if (msg.vessel.startsWith('FTP@B:') || msg.vessel.startsWith('FTP@B@')) return;

        const now = Date.now();
        const existing = this.targets.get(msg.vessel);

        if (existing && existing.type === 'vessel') {
            existing.pos = [
                existing.pos[0] - msg.movement[0],
                existing.pos[1] - msg.movement[1],
                existing.pos[2] - msg.movement[2],
            ];
            existing.time = now;
            existing.movement = msg.movement;
        } else {
            this.passiveTargets.set(msg.vessel, {
                type: 'vessel',
                time: now,
                movement: msg.movement,
            });
        }
    }

    /**
     * Nettoie les données périmées
     */
    public cleanup(): void {
        const now = Date.now();

        for (const [id, t] of this.targets) {
            if (now - t.time > CONFIG.TARGET_EXPIRY) {
                this.targets.delete(id);
            }
        }

        for (const [id, t] of this.passiveTargets) {
            if (now - t.time > CONFIG.PASSIVE_EXPIRY) {
                this.passiveTargets.delete(id);
            }
        }

        for (const [id, r] of this.knownResources) {
            if (now - r.time > CONFIG.TARGET_EXPIRY * 2) {
                this.knownResources.delete(id);
            }
        }

        this.knownAsteroids = this.knownAsteroids.filter(a => now - a.time < CONFIG.TARGET_EXPIRY * 3);
    }

    /**
     * Retourne tous les vaisseaux ennemis
     */
    public getEnemyVessels(): Target[] {
        const result: Target[] = [];
        for (const [, t] of this.targets) {
            if (t.type === 'vessel') {
                result.push(t);
            }
        }
        return result;
    }

    /**
     * Retourne la ressource la plus proche
     */
    public getClosestResource(): Target | null {
        let closest: Target | null = null;
        let minDist = Infinity;
        for (const [, r] of this.knownResources) {
            const d = dist(r.pos);
            if (d < minDist && d < CONFIG.RESOURCE_GRAB_RANGE) {
                minDist = d;
                closest = r;
            }
        }
        return closest;
    }

    /**
     * Retourne les mines proches
     */
    public getNearbyMines(): Target[] {
        const result: Target[] = [];
        for (const [, t] of this.targets) {
            if (t.type === 'mine' && dist(t.pos) < 25) {
                result.push(t);
            }
        }
        return result.sort((a, b) => dist(a.pos) - dist(b.pos));
    }

    /**
     * Retourne les astéroïdes proches
     */
    public getNearbyAsteroids(): Target[] {
        const result: Target[] = [];
        for (const asteroid of this.knownAsteroids) {
            if (dist(asteroid.pos) < 100) {
                result.push(asteroid);
            }
        }
        return result.sort((a, b) => dist(a.pos) - dist(b.pos));
    }
}
