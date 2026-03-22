import { WebSocketServer } from 'ws';
import WS from './websocket.ts';
import log from './utils/log.ts';
import { hypervoxelsLine } from './utils/vector.ts';
import * as actionLog from './champions/actionLog.ts';

export type Position = [number, number, number];

export type RadarResult = {
    what: string;
    position: Position;
}

/**
 * Interface pour les champions IA autonomes
 */
export interface Champion {
    start(): void;
    shutdown(): void;
}

const Move_Lut = [15, 30, 60, 90, 120, 150, 180, 210, 255, 300];

const Cost = {
    move: 5,
    fire_torpedo: 10,
    drop_mine: 10,
    fire_iem: 30,
    fire_laser: 50,
    scan_radar: 5,
    broadcast: 40,
    autodestruction: 0,
};

export default class Vessel {
    public readonly ws: WS;
    public stats: [number, number, number, number] = [0, 0, 0, 0];
    public hp = 0;
    public energy = 100;
    public iemFrozen = false;
    public scanInterval = 10_000;
    public inBattle = false;
    public ai?: Champion;

    public radar: RadarResult[];
    private radar_new: RadarResult[];

    #energyInterval: NodeJS.Timeout;
    #scanInterval?: NodeJS.Timeout;
    #resourceChargeInterval: NodeJS.Timeout[] = [];

    constructor(
        public readonly id: number,
        private readonly key: string,
        private readonly token: string,
        private readonly server: WebSocketServer
    ) {
        this.ws = new WS(`vessel${id}`, server);
        this.ws.on('ws_open', () => {
            this.ws.send(JSON.stringify({
                type: 'connect',
                id: this.token,
                key: this.key,
            }));
        });
        this.ws.on('ws_close', (event) => {
            if (this.#scanInterval) clearInterval(this.#scanInterval);
            if (['Invalid connect'].includes(event.reason)) this.dead(); // Normal closure, mark vessel as dead
        });

        this.radar = this.radar_new = [];

        this.#energyInterval = setInterval(() => this.addEnergy(4), 1000);

        this.ws.on('stats', this.onStats.bind(this));
        this.ws.on('start_battle', this.onStartBattle.bind(this));
        this.ws.on('active_scan', (data) => this.radar_new.push(data));
        this.ws.on('passive_scan', (data) => {
            if (data.what === 'move' && this.token.startsWith(data.vessel)) {
                this.onSelfMove(data.movement);
            }
        });
        this.ws.on('resource_depleted', () => {
            const interval = this.#resourceChargeInterval.pop();
            if (interval) clearInterval(interval);
        });
        this.ws.on('low_energy', () => {
            this.energy = 0;
            this.sendEnergyUpdate();
        })
        this.ws.on('damage', (data) => {
            if (data.hp <= 0) this.dead();
        });
        this.ws.on('iem_damage', () => {
            this.iemFrozen = true;
            setTimeout(() => {
                this.iemFrozen = false;
            }, 5_000);
        });
    }

    public get name() {
        return `vessel${this.id}`;
    }

    public get data() {
        return {
            name: this.name,
            stats: this.stats,
            hp: this.hp,
            energy: Math.round(this.energy * 100) / 100,
            scanInterval: this.scanInterval,
            inBattle: this.inBattle,
        };
    }

    private onStats(data: any) {
        this.stats = data.stats;
        this.hp = data.hp;
        if (data.hp <= 0) this.dead();
    }

    private onStartBattle() {
        this.inBattle = true;
        if (this.#scanInterval) clearInterval(this.#scanInterval);
        // this.scanRadar();
        // this.#scanInterval = setInterval(this.scanRadar.bind(this), this.scanInterval);

        // Démarrer l'IA attachée si elle existe
        if (this.ai) {
            log(`[vessel${this.id}] Starting attached AI...`);
            this.ai.start();
        }
    }

    private onSelfMove(movement: Position) {
        // Stop previous resource charging
        for (const interval of this.#resourceChargeInterval) {
            clearInterval(interval);
        }
        this.#resourceChargeInterval = [];

        // Check if we are moving onto an object
        const objects = this.radar.filter(o => o.position.join() === movement.join());
        // If we go on a resource, add 20 energy per second
        for (const _ of objects.filter(o => o.what === 'resource')) {
            this.#resourceChargeInterval.push(setInterval(() => this.addEnergy(20), 1000));
        }

        // Update radar position of self vessel on move, to reduce radar scan delay effect
        this.radar = this.radar.map(r => {
            return {
                what: r.what,
                position: r.position.map((x, i) => x + movement[i]!) as Position,
            };
        });
    }

    private addEnergy(amount: number) {
        const newEnergy = Math.min(this.energy + amount, 100);
        if (newEnergy !== this.energy) {
            this.energy = newEnergy;
            this.sendEnergyUpdate();
        }
    }

    private consumeEnergy(amount: number) {
        if (this.iemFrozen) {
            log(`Vessel ${this.id} is frozen by IEM and cannot perform this action.`);
            return false;
        }
        if (this.energy - 4 < amount) {
            log(`Vessel ${this.id} does not have enough energy to perform this action.`);
            return false;
        }
        this.energy -= amount;
        this.sendEnergyUpdate();
        return true;
    }

    private sendEnergyUpdate() {
        const energy = Math.round(this.energy * 100) / 100;
        log(`[vessel${this.id}] Energy updated: ${energy}`);
        this.server.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({
                    name: `vessel${this.id}`,
                    type: 'energy_update',
                    energy,
                }));
            }
        });
    }

    public send(command: { type: keyof typeof Cost; direction?: number[]; [key: string]: any }) {
        if (!this.inBattle) return false;
        if (Cost[command.type]) {
            let energy = Cost[command.type];

            // Special rule for move command: energy cost proportional to distance
            if (command.type === 'move' && command.direction) {
                const dlen = command.direction.reduce((acc, val) => acc + Math.abs(val), 0);
                const dmax = Move_Lut[this.stats[2]]!;
                energy = Math.min(dlen/dmax * Cost['move'], Cost['move']);

            }

            if (!this.consumeEnergy(energy)) return false;
        }

        // 🔒 SÉCURITÉ: Arrondir toutes les positions en entiers (serveur attend des entiers)
        const finalCommand = { ...command };
        if (finalCommand.direction && Array.isArray(finalCommand.direction)) {
            finalCommand.direction = finalCommand.direction.map(v => Math.round(v));
        }

        this.ws.send(JSON.stringify(finalCommand));
        return true;
    }

    public move(direction: Position) {
        if (!this.inBattle) return false;
        for (const pos of hypervoxelsLine([0, 0, 0], direction)) {
            const objects = this.radar.filter(o => o.position.join() === pos.join());
            if (objects.find(o => ['asteroid', 'mine'].includes(o.what))) {
                log(`Move blocked by ${objects.map(o => o.what).join(', ')} at position [${pos.join(', ')}]`);
                // Log le mouvement échoué
                actionLog.logMoveFailed(direction as [number, number, number], 'collision');
                return false;
            }
        }
        const success = this.send({ type: 'move', direction });
        if (success) {
            actionLog.logMove(direction as [number, number, number]);
        } else {
            // Log le mouvement échoué si l'envoi échoue aussi
            actionLog.logMoveFailed(direction as [number, number, number], 'send_failed');
        }
        return success;
    }

    public fireTorpedo(direction: Position) {
        if (!this.inBattle) return false;
        const success = this.send({ type: 'fire_torpedo', direction });
        if (success) {
            actionLog.logTorpedo(direction as [number, number, number]);
        }
        return success;
    }

    public dropMine(delay: number) {
        if (!this.inBattle) return false;
        const success = this.send({ type: 'drop_mine', delay });
        if (success) {
            actionLog.logMine(delay);
        }
        return success;
    }

    public fireLaser(direction: Position) {
        if (!this.inBattle) return false;
        const success = this.send({ type: 'fire_laser', direction });
        if (success) {
            actionLog.logLaser(direction as [number, number, number]);
        }
        return success;
    }

    public fireIEM(direction: Position) {
        if (!this.inBattle) return false;
        const success = this.send({ type: 'fire_iem', direction });
        if (success) {
            actionLog.logIEM(direction as [number, number, number]);
        }
        return success;
    }

    public scanRadar() {
        if (!this.inBattle) return false; // Only scan radar during battle
        if (!this.send({ type: 'scan_radar' })) return false;
        this.radar_new = [];
        setTimeout(() => { this.radar = this.radar_new; }, 500);
        return true;
    }

    public broadcast(message: string) {
        if (!this.inBattle) return false;
        return this.send({ type: 'broadcast', message });
    }

    public autodestruction() {
        if (!this.inBattle) return false;
        return this.send({ type: 'autodestruction' });
    }

    private dead() {
        log(`[vessel${this.id}] Vessel has been destroyed.`);
        clearInterval(this.#energyInterval);
        if (this.#scanInterval) clearInterval(this.#scanInterval);
        this.hp = 0;
        this.energy = 0;

        this.ws.relaytoClients({ type: 'damage', hp: 0 }); // Fake damange event to update clients.
        this.sendEnergyUpdate();
    }

    public shutdown() {
        clearInterval(this.#energyInterval);
        if (this.#scanInterval) clearInterval(this.#scanInterval);

        // Arrêter l'IA attachée si elle existe
        if (this.ai) {
            this.ai.shutdown();
        }

        this.ws.shutdown();
    }
}
