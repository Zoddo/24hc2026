/**
 * CHAMPION : SNIPER_ELITE
 * Statistique : [3, 9, 9, 4] (H, A, S, R)
 * Rôle : Glass Cannon / Sniper
 * 
 * Stratégie : 
 * - Maintient une "Safe Zone" entre 70 et 100 unités des ennemis.
 * - Utilise l'IEM (portée 240) pour geler les cibles mouvantes détectées par scan passif.
 * - Utilise le Laser (portée 100) pour infliger de lourds dégâts une fois à portée radar.
 * - Consomme les ressources dès que l'énergie tombe sous 40%.
 */

const WebSocket = require('ws');

// --- Configuration ---
const CONFIG = {
    URL: "wss://24hc26.haum.org/ws",
    TEAM_NAME: "FTP",
    TEAM_KEY: "wgYOAZ5wZKj6iP", // À adapter selon le tournoi
    STATS: [7, 6, 4, 7],
    TICK_RATE: 500, // Ms entre chaque cycle de décision
    SAFETY_DISTANCE: 80,
    ENGAGE_DISTANCE: 100,
    IEM_DISTANCE: 240
};

class SniperChampion {
    constructor() {
        this.ws = null;
        this.vesselId = null;
        this.hp = 61;
        this.energy = 100;
        this.position = [0, 0];
        this.targets = new Map(); // id -> {pos, type, lastSeen}
        this.state = 'INITIALIZING';
        this.isIemFrozen = false;
    }

    start() {
        this.ws = new WebSocket(CONFIG.URL);
        this.ws.on('open', () => this.authenticate());
        this.ws.on('message', (data) => this.handleMessage(JSON.parse(data)));
        
        // Boucle de décision (FSM)
        setInterval(() => this.update(), CONFIG.TICK_RATE);
    }

    authenticate() {
        console.log("Connecting to battle...");
        this.ws.send(JSON.stringify({
            type: "start",
            team: CONFIG.TEAM_NAME,
            vessels: [CONFIG.STATS],
            key: CONFIG.TEAM_KEY
        }));
    }

    handleMessage(msg) {
        switch (msg.type) {
            case 'new_vessels':
                this.vesselId = msg.vessels[0];
                this.ws.send(JSON.stringify({ type: "connect", id: this.vesselId }));
                break;
            case 'start_battle':
                this.state = 'SEARCHING';
                console.log("Battle Started!");
                break;
            case 'active_scan':
                this.targets.set(msg.vessel || 'target_' + Math.random(), {
                    pos: msg.position,
                    type: msg.what,
                    time: Date.now()
                });
                break;
            case 'damage':
                this.hp = msg.hp;
                if (this.hp < 20) this.state = 'FLEEING';
                break;
            case 'iem_damage':
                this.isIemFrozen = true;
                setTimeout(() => { this.isIemFrozen = false; }, 5000);
                break;
            case 'energy_update':
                this.energy = msg.energy;
                break;
        }
    }

    update() {
        if (this.state === 'INITIALIZING' || this.isIemFrozen) return;

        // 1. Scan Radar systématique (Coût 5)
        if (this.energy > 10) {
            this.send({ type: 'scan_radar' });
        }

        // 2. Analyse des cibles
        const closestVessel = this.getClosest('vessel');
        const closestResource = this.getClosest('resource');

        // 3. Machine à États
        switch (this.state) {
            case 'SEARCHING':
                if (closestVessel) {
                    this.state = 'ENGAGING';
                } else if (closestResource && this.energy < 80) {
                    this.state = 'HARVESTING';
                } else {
                    this.moveRandomly();
                }
                break;

            case 'ENGAGING':
                if (!closestVessel) {
                    this.state = 'SEARCHING';
                    break;
                }
                this.handleCombat(closestVessel);
                break;

            case 'HARVESTING':
                if (!closestResource || this.energy > 95) {
                    this.state = 'SEARCHING';
                } else {
                    this.moveTo(closestResource.pos);
                }
                break;

            case 'FLEEING':
                if (closestVessel) {
                    this.moveAwayFrom(closestVessel.pos);
                } else {
                    this.state = 'SEARCHING';
                }
                break;
        }

        // Cleanup des vieilles cibles
        const now = Date.now();
        for (let [id, target] of this.targets) {
            if (now - target.time > 5000) this.targets.delete(id);
        }
    }

    handleCombat(target) {
        const dist = Math.sqrt(target.pos[0]**2 + target.pos[1]**2);

        // Trop proche : Fuite tactique (Kiting)
        if (dist < CONFIG.SAFETY_DISTANCE) {
            this.moveAwayFrom(target.pos);
        } 
        // Portée idéale Laser : Tirer
        else if (dist <= CONFIG.ENGAGE_DISTANCE && this.energy >= 50) {
            console.log("Firing Laser!");
            this.send({ type: 'fire_laser', direction: target.pos });
        }
        // Portée IEM : Paralyser
        else if (dist <= CONFIG.IEM_DISTANCE && this.energy >= 35) {
            console.log("Firing IEM!");
            this.send({ type: 'fire_iem', direction: target.pos });
        }
        // Approche
        else if (dist > CONFIG.ENGAGE_DISTANCE) {
            this.moveTo(target.pos);
        }
    }

    // --- Utilitaires de mouvement ---
    moveTo(pos) {
        this.send({ type: 'move', direction: pos });
    }

    moveAwayFrom(pos) {
        const escapeDir = [-pos[0], -pos[1]];
        this.send({ type: 'move', direction: escapeDir });
    }

    moveRandomly() {
        const dir = [Math.random() * 40 - 20, Math.random() * 40 - 20];
        this.send({ type: 'move', direction: dir });
    }

    getClosest(type) {
        let closest = null;
        let minDist = Infinity;
        for (let target of this.targets.values()) {
            if (target.type === type) {
                const dist = Math.sqrt(target.pos[0]**2 + target.pos[1]**2);
                if (dist < minDist) {
                    minDist = dist;
                    closest = target;
                }
            }
        }
        return closest;
    }

    send(data) {
        if (this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }
}

const bot = new SniperChampion();
bot.start();