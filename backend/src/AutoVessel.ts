import { WebSocketServer } from 'ws';
import Vessel, { Position, RadarResult } from './Vessel.ts';
import log from './utils/log.ts';

/**
 * AutoVessel — Autonomous battle AI extending the base Vessel class.
 *
 * FSM States:
 *   IDLE     → waiting for battle
 *   PATROL   → no enemies, explore & collect resources
 *   ENGAGE   → enemy detected, attack & maneuver
 *   FLEE     → HP critical or sustained fire, retreat & harass
 *   RECHARGE → low energy, head to resources
 *
 * Priorities:
 *   1. Avoid asteroids at all costs (inherited from Vessel.move + safeMove fallbacks)
 *   2. Destroy enemy vessels (torpedo → laser → IEM depending on energy)
 *   3. Collect resources to sustain energy
 *   4. Stay alive via evasive movement
 */

type AIState = 'IDLE' | 'PATROL' | 'ENGAGE' | 'FLEE' | 'RECHARGE';

const Move_Lut = [15, 30, 60, 90, 120, 150, 180, 210, 255, 300];

// ── Thresholds ──
const ENERGY_COMFORTABLE = 55;
const RESOURCE_SEEK      = 45;
const HP_CRITICAL         = 20;
const HP_FLEE             = 35;
const DANGER_ZONE         = 25;

// ── Costs (for budget checks before firing) ──
const TORPEDO_COST = 10;
const LASER_COST   = 50;
const IEM_COST     = 30;
const MINE_COST    = 10;
const MOVE_RESERVE = 6;    // always keep enough to dodge

// ── Timing ──
const AI_TICK_MS      = 500;
const SCAN_EXTRA_MS   = 2000;  // extra scan cadence during combat

export default class AutoVessel extends Vessel {
    private aiState: AIState = 'IDLE';
    private aiHandle?: NodeJS.Timeout;
    private lastHitTime = 0;
    private hitStreak = 0;
    private angle: number;
    private side = 1;
    private lastExtraScan = 0;
    private readonly team: string;

    constructor(id: number, key: string, token: string, server: WebSocketServer) {
        super(id, key, token, server);
        this.angle = Math.random() * Math.PI * 2;
        this.team = token.split(':')[0]!;
        this.scanInterval = 5_000; // scan every 5 s (parent default is 10 s)

        this.ws.on('start_battle', () => this.bootAI());
        this.ws.on('damage', (data: any) => {
            this.lastHitTime = Date.now();
            this.hitStreak++;
            if (data.hp <= 0) this.stopAI();
        });
        this.ws.on('won', () => this.stopAI());
        this.ws.on('end', () => this.stopAI());
    }

    // ════════════════════════════════════════════════════
    // AI LIFECYCLE
    // ════════════════════════════════════════════════════

    private bootAI() {
        this.stopAI();
        this.aiState = 'PATROL';
        this.inBattle = true;
        log(`[${this.name}/AI] Battle started → PATROL`);
        this.aiHandle = setInterval(() => this.aiTick(), AI_TICK_MS);
    }

    private stopAI() {
        if (this.aiHandle) {
            clearInterval(this.aiHandle);
            this.aiHandle = undefined;
        }
        this.aiState = 'IDLE';
        this.inBattle = false;
        log(`[${this.name}/AI] AI stopped`);
    }

    private aiTick() {
        if (this.aiState === 'IDLE' || !this.inBattle || this.hp <= 0 || this.iemFrozen) return;

        // Reset hit-streak after calm period
        if (Date.now() - this.lastHitTime > 3000) this.hitStreak = 0;

        // Trigger extra scans in combat states for fresher radar data
        const now = Date.now();
        if ((this.aiState === 'ENGAGE' || this.aiState === 'FLEE')
            && now - this.lastExtraScan > SCAN_EXTRA_MS
            && this.energy > 20) {
            this.scanRadar();
            this.lastExtraScan = now;
        }

        // Analyze radar
        const enemies   = this.getEnemies();
        const resources = this.radar.filter(r => r.what === 'resource');
        const enem      = this.nearest(enemies);
        const res       = this.nearest(resources);

        // Decide & act
        this.transition(enem, res);
        switch (this.aiState) {
            case 'PATROL':   this.doPatrol(enem, res);  break;
            case 'ENGAGE':   this.doEngage(enem);       break;
            case 'FLEE':     this.doFlee(enem, res);    break;
            case 'RECHARGE': this.doRecharge(res, enem); break;
        }
    }

    // ════════════════════════════════════════════════════
    // RADAR HELPERS
    // ════════════════════════════════════════════════════

    /** Filter radar to enemy vessels only (exclude our team) */
    private getEnemies(): RadarResult[] {
        return this.radar.filter(r => {
            if (r.what !== 'vessel') return false;
            const v = (r as any).vessel as string | undefined;
            return !v || !v.startsWith(this.team + ':');
        });
    }

    // ════════════════════════════════════════════════════
    // STATE MACHINE TRANSITIONS
    // ════════════════════════════════════════════════════

    private transition(enem: RadarResult | null, res: RadarResult | null) {
        const prev = this.aiState;

        if (this.hp <= HP_CRITICAL) {
            this.aiState = 'FLEE';
        } else if (this.hitStreak >= 3 && this.hp < HP_FLEE) {
            this.aiState = 'FLEE';
        } else if (this.aiState === 'FLEE' && this.hp > HP_FLEE && this.hitStreak === 0) {
            this.aiState = enem ? 'ENGAGE' : 'PATROL';
        } else if (this.energy < RESOURCE_SEEK && res && this.aiState !== 'FLEE') {
            this.aiState = 'RECHARGE';
        } else if (this.aiState === 'RECHARGE' && this.energy >= ENERGY_COMFORTABLE) {
            this.aiState = enem ? 'ENGAGE' : 'PATROL';
        } else if (enem && this.aiState !== 'FLEE' && this.aiState !== 'RECHARGE') {
            this.aiState = 'ENGAGE';
        } else if (!enem && this.aiState === 'ENGAGE') {
            this.aiState = 'PATROL';
        }

        if (prev !== this.aiState) {
            log(`[${this.name}/AI] ${prev} → ${this.aiState}`);
        }
    }

    // ════════════════════════════════════════════════════
    // STATE BEHAVIORS
    // ════════════════════════════════════════════════════

    /** PATROL — explore, pick up resources */
    private doPatrol(_enem: RadarResult | null, res: RadarResult | null) {
        // Head to resource if energy isn't full
        if (res && this.energy < 85) {
            this.safeMove(this.clamp(res.position));
            return;
        }
        // Spiral exploration pattern
        this.angle += 0.18;
        const r = 35;
        this.safeMove([
            Math.round(Math.cos(this.angle) * r),
            Math.round(Math.sin(this.angle) * r),
            0,
        ] as Position);
    }

    /** ENGAGE — attack enemy, maneuver */
    private doEngage(enem: RadarResult | null) {
        if (!enem) return;
        const d = this.manh(enem.position);

        // Enemy too close → mine + retreat
        if (d < DANGER_ZONE) {
            if (this.energy >= MINE_COST + MOVE_RESERVE) this.dropMine(2);
            this.away(enem.position, 35);
            return;
        }

        // Laser — expensive but instant guaranteed damage (20 HP)
        if (this.energy >= LASER_COST + MOVE_RESERVE && d < 120) {
            log(`[${this.name}/AI] LASER d=${d}`);
            this.fireLaser(enem.position);
            this.juke();
            return;
        }

        // Torpedo — cheap ranged projectile
        if (this.energy >= TORPEDO_COST + MOVE_RESERVE) {
            log(`[${this.name}/AI] TORPEDO d=${d}`);
            this.fireTorpedo(enem.position);
            this.juke();
            return;
        }

        // IEM — freeze enemy, follow up later
        if (this.energy >= IEM_COST + MOVE_RESERVE && d < 200) {
            log(`[${this.name}/AI] IEM d=${d}`);
            this.fireIEM(enem.position);
            return;
        }

        // Can't afford weapons → close in with lateral offset
        this.approach(enem.position);
    }

    /** FLEE — retreat, harass, survive */
    private doFlee(enem: RadarResult | null, res: RadarResult | null) {
        if (enem) {
            const d = this.manh(enem.position);
            // Cheap shot while retreating
            if (d < 150 && this.energy >= TORPEDO_COST + MOVE_RESERVE + 5) {
                this.fireTorpedo(enem.position);
            }
            // Drop mine in our wake
            if (d < 60 && this.energy >= MINE_COST + MOVE_RESERVE) {
                this.dropMine(3);
            }
            this.away(enem.position, 45);
        } else if (res && this.energy < ENERGY_COMFORTABLE) {
            // No enemies visible, head to resource to recover
            this.safeMove(this.clamp(res.position));
        } else {
            // Random flee
            this.angle += 0.35;
            this.safeMove([
                Math.round(Math.cos(this.angle) * 45),
                Math.round(Math.sin(this.angle) * 45),
                0,
            ] as Position);
        }
    }

    /** RECHARGE — go to resources, self-defense only */
    private doRecharge(res: RadarResult | null, enem: RadarResult | null) {
        if (!res) {
            this.aiState = enem ? 'ENGAGE' : 'PATROL';
            return;
        }
        // Self-defense if enemy is dangerously close
        if (enem && this.manh(enem.position) < DANGER_ZONE
            && this.energy >= TORPEDO_COST + MOVE_RESERVE) {
            this.fireTorpedo(enem.position);
            this.away(enem.position, 30);
            return;
        }
        // Navigate to resource
        this.safeMove(this.clamp(res.position));
    }

    // ════════════════════════════════════════════════════
    // MOVEMENT
    // ════════════════════════════════════════════════════

    /**
     * Try to move in the given direction.
     * If blocked by asteroid/mine (Vessel.move returns false),
     * try rotated fallback directions to path around.
     */
    private safeMove(dir: Position): boolean {
        if (this.move(dir)) return true;

        // Try absolute alternative directions (independent of failed dir)
        const step = 25;
        const alternatives: Position[] = [
            [step, step, 0], [-step, step, 0], [step, -step, 0], [-step, -step, 0],
            [step, 0, 0], [-step, 0, 0], [0, step, 0], [0, -step, 0],
            [0, 0, step], [0, 0, -step],
            [step, 0, step], [-step, 0, -step], [0, step, step], [0, -step, -step],
        ];
        for (const alt of alternatives) {
            if (this.move(alt)) return true;
        }
        return false;
    }

    /** Move away from a position */
    private away(from: Position, strength: number) {
        const d = this.manh(from) || 1;
        const s = strength / d;
        this.safeMove([
            Math.round(-from[0] * s),
            Math.round(-from[1] * s),
            Math.round(-(from[2] || 0) * s),
        ] as Position);
    }

    /** Perpendicular dodge after firing — makes us harder to hit */
    private juke() {
        this.side *= -1;
        const amp = 18;
        this.safeMove([
            Math.round(Math.cos(this.angle + Math.PI / 2) * amp * this.side),
            Math.round(Math.sin(this.angle + Math.PI / 2) * amp * this.side),
            0,
        ] as Position);
    }

    /** Approach target with lateral offset → avoid head-on fire */
    private approach(target: Position) {
        this.side *= -1;
        const off = 0.25;
        this.safeMove(this.clamp([
            Math.round(target[0] * 0.7 + (target[1] || 0) * off * this.side),
            Math.round((target[1] || 0) * 0.7 - target[0] * off * this.side),
            Math.round((target[2] || 0) * 0.7),
        ] as Position));
    }

    /** Clamp direction vector to max Move_Lut distance so the asteroid check doesn't over-scan */
    private clamp(dir: Position): Position {
        const max = Move_Lut[this.stats[2]] ?? 120;
        const len = Math.abs(dir[0]) + Math.abs(dir[1]) + Math.abs(dir[2] || 0);
        if (len <= max || len === 0) return dir;
        const sc = max / len;
        return [
            Math.round(dir[0] * sc),
            Math.round(dir[1] * sc),
            Math.round((dir[2] || 0) * sc),
        ];
    }

    // ════════════════════════════════════════════════════
    // UTILITY
    // ════════════════════════════════════════════════════

    private manh(p: Position): number {
        return Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2] || 0);
    }

    private nearest(items: RadarResult[]): RadarResult | null {
        if (!items.length) return null;
        return items.reduce((best, cur) =>
            this.manh(cur.position) < this.manh(best.position) ? cur : best
        );
    }

    public override shutdown() {
        if (this.aiHandle) clearInterval(this.aiHandle);
        super.shutdown();
    }
}
