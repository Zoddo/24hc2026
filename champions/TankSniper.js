/**
 * CHAMPION : TANK_SNIPER
 * Statistique : [7, 6, 4, 7] (H, A, S, R)
 * Rôle : Defensive Fortress / Stationary Sniper
 * 
 * Stratégie : 
 * - Peu de vitesse (4) → Reste en position stationnaire et scanne régulièrement
 * - Excellent radar (7) → Détecte les ennemis à grande distance
 * - Bon HP (7) → Peut tolérer les dégâts et rester agressif
 * - Attack décent (6) → Utilise les lasers pour punir les ennemis
 * - FSM: INITIALIZING → DEFENDING → AGGRESSIVE (si cible proche)
 */

const WebSocket = require('ws');

// --- Configuration ---
const CONFIG = {
    URL: "wss://24hc26.haum.org/ws",
    TEAM_NAME: "FTP",
    TEAM_KEY: "wgYOAZ5wZKj6iP",
    STATS: [7, 6, 4, 7],  // [HP, Attack, Speed, Radar]
    TICK_RATE: 400,       // Cycle de décision rapide
    HOLD_DISTANCE: 50,    // Distance de tenue de position
    LASER_RANGE: 110,     // Portée du laser
    IEM_RANGE: 240,       // Portée IEM pour paralyser
    TORPEDO_RANGE: 150,   // Portée torpille
    CRITICAL_HP: 2        // Déclencher la défense d'urgence
};

class TankSniperChampion {
    constructor() {
        this.ws = null;
        this.vesselId = null;
        this.hp = 70;  // 7 * 10 (estimation)
        this.energy = 100;
        this.position = [0, 0];
        this.basePosition = [0, 0];  // Point de retrait défensif
        this.targets = new Map();    // id -> {pos, type, lastSeen, hp}
        this.state = 'INITIALIZING';
        this.isIemFrozen = false;
        this.combatMode = false;
    }

    start() {
        this.ws = new WebSocket(CONFIG.URL);
        this.ws.on('open', () => this.authenticate());
        this.ws.on('message', (data) => {
            try {
                this.handleMessage(JSON.parse(data));
            } catch (e) {
                console.error("Erreur parse:", e);
            }
        });
        this.ws.on('error', (err) => console.error("WS Error:", err));
        
        // Boucle de décision FSM
        setInterval(() => this.update(), CONFIG.TICK_RATE);
    }

    authenticate() {
        console.log("[TANK_SNIPER] Connexion au battle...");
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
                this.ws.send(JSON.stringify({ 
                    type: "connect", 
                    id: this.vesselId 
                }));
                console.log("[TANK_SNIPER] Vessel ID:", this.vesselId);
                break;

            case 'start_battle':
                this.state = 'DEFENDING';
                this.basePosition = [Math.random() * 200 - 100, Math.random() * 200 - 100];
                console.log("[TANK_SNIPER] ⚔️ Battle Started! Position défensive:", this.basePosition);
                break;

            case 'active_scan':
                const targId = msg.vessel || 'target_' + Math.random();
                this.targets.set(targId, {
                    pos: msg.position,
                    type: msg.what,
                    time: Date.now(),
                    hp: msg.hp || 100
                });
                if (msg.what === 'vessel') {
                    this.combatMode = true;
                }
                break;

            case 'damage':
                this.hp = msg.hp;
                console.log(`[TANK_SNIPER] 💔 Damage reçu! HP: ${this.hp}`);
                if (this.hp <= CONFIG.CRITICAL_HP) {
                    this.state = 'DESPERATE_DEFENSE';
                }
                break;

            case 'iem_damage':
                this.isIemFrozen = true;
                console.log("[TANK_SNIPER] ❄️ Frappé par IEM!");
                setTimeout(() => { 
                    this.isIemFrozen = false;
                }, 5000);
                break;

            case 'energy_update':
                this.energy = msg.energy;
                break;

            case 'low_energy':
                console.log("[TANK_SNIPER] ⚠️ Énergie basse!");
                break;
        }
    }

    update() {
        // Protection contre les boucles infinies
        if (this.state === 'INITIALIZING' || this.isIemFrozen) return;

        // --- Phase 1: Scan Radar (Coût 5) ---
        if (this.energy > 8) {
            this.send({ type: 'scan_radar' });
        }

        // --- Phase 2: Analyse des cibles ---
        const closestVessel = this.getClosest('vessel');
        const closestAsteroid = this.getClosest('asteroid');

        // --- Phase 3: Machine à États ---
        switch (this.state) {
            case 'DEFENDING':
                if (closestVessel) {
                    this.state = 'AGGRESSIVE';
                } else {
                    // Patrouille passive autour de la base
                    this.holdPosition();
                }
                break;

            case 'AGGRESSIVE':
                if (!closestVessel) {
                    this.state = 'DEFENDING';
                    break;
                }
                this.handleCombat(closestVessel);
                break;

            case 'DESPERATE_DEFENSE':
                if (closestVessel) {
                    // Dernier baroud d'honneur : tout pour l'attaque
                    this.desperateAttack(closestVessel);
                } else if (this.hp > CONFIG.CRITICAL_HP + 1) {
                    this.state = 'DEFENDING';
                }
                break;
        }

        // Nettoyage des vieilles cibles (> 5s)
        const now = Date.now();
        for (let [id, target] of this.targets) {
            if (now - target.time > 5000) {
                this.targets.delete(id);
            }
        }

        // Désactiver le mode combat si plus de menace
        if (!closestVessel) {
            this.combatMode = false;
        }
    }

    holdPosition() {
        // Rester près de la position de base avec micro-ajustements
        const dist = this.euclideanDist(this.position, this.basePosition);
        
        if (dist > CONFIG.HOLD_DISTANCE) {
            // Revenir vers la base
            const dx = this.basePosition[0] - this.position[0];
            const dy = this.basePosition[1] - this.position[1];
            const strength = Math.min(15, dist / 2);  // Mouvement limité (peu de speed)
            this.send({ 
                type: 'move', 
                direction: [dx * 0.1, dy * 0.1]
            });
        } else {
            // Patrouille micro locale
            const microMove = [
                Math.sin(Date.now() / 1000) * 5,
                Math.cos(Date.now() / 1000) * 5
            ];
            this.send({ 
                type: 'move', 
                direction: microMove 
            });
        }
    }

    handleCombat(target) {
        const dist = this.euclideanDist(this.position, target.pos);

        // --- Priorité 1: À portée laser → Tirer (Coût 50) ---
        if (dist <= CONFIG.LASER_RANGE && this.energy >= 55) {
            console.log(`[TANK_SNIPER] 🔥 LASER SUR CIBLE à ${dist.toFixed(1)}u`);
            this.send({ 
                type: 'fire_laser', 
                direction: target.pos 
            });
            return;
        }

        // --- Priorité 2: À portée IEM → Paralyser (Coût 30) ---
        if (dist <= CONFIG.IEM_RANGE && this.energy >= 35 && Math.random() > 0.5) {
            console.log(`[TANK_SNIPER] ❄️ IEM SUR CIBLE à ${dist.toFixed(1)}u`);
            this.send({ 
                type: 'fire_iem', 
                direction: target.pos 
            });
            return;
        }

        // --- Priorité 3: À portée torpille → Tirer (Coût 10) ---
        if (dist <= CONFIG.TORPEDO_RANGE && this.energy >= 15) {
            console.log(`[TANK_SNIPER] 💣 TORPILLE SUR CIBLE à ${dist.toFixed(1)}u`);
            this.send({ 
                type: 'fire_torpedo', 
                direction: target.pos 
            });
            return;
        }

        // --- Priorité 4: Mouvement défensif ---
        if (dist > CONFIG.LASER_RANGE * 1.2) {
            // Cible trop loin : rapprocher légèrement
            const moveStrength = 8;  // Low speed champion
            const dx = (target.pos[0] - this.position[0]) * 0.05;
            const dy = (target.pos[1] - this.position[1]) * 0.05;
            this.send({ 
                type: 'move', 
                direction: [dx * moveStrength, dy * moveStrength]
            });
        } else if (dist < CONFIG.HOLD_DISTANCE * 0.8) {
            // Cible trop proche : reculer vers la base
            const escapeStr = 10;
            const dx = (this.basePosition[0] - this.position[0]) * 0.1;
            const dy = (this.basePosition[1] - this.position[1]) * 0.1;
            this.send({ 
                type: 'move', 
                direction: [dx * escapeStr, dy * escapeStr]
            });
        } else {
            // Distance idéale : stay put
            this.holdPosition();
        }
    }

    desperateAttack(target) {
        const dist = this.euclideanDist(this.position, target.pos);

        // Mode "kamikaze" : tout pour l'attaque immédiate
        if (dist <= CONFIG.LASER_RANGE && this.energy >= 50) {
            console.log(`[TANK_SNIPER] 🔥 LASER DESPERATE`);
            this.send({ type: 'fire_laser', direction: target.pos });
        } else if (dist <= CONFIG.IEM_RANGE && this.energy >= 30) {
            console.log(`[TANK_SNIPER] ❄️ IEM DESPERATE`);
            this.send({ type: 'fire_iem', direction: target.pos });
        } else if (this.energy >= 10) {
            console.log(`[TANK_SNIPER] 💣 TORPEDO DESPERATE`);
            this.send({ type: 'fire_torpedo', direction: target.pos });
        } else {
            // Plus d'énergie : autodestruction pour faire dégâts
            console.log(`[TANK_SNIPER] 💥 AUTODESTRUCTION`);
            this.send({ type: 'autodestruction' });
        }
    }

    // --- Utilitaires ---
    euclideanDist(pos1, pos2) {
        const dx = pos2[0] - pos1[0];
        const dy = pos2[1] - pos1[1];
        return Math.sqrt(dx * dx + dy * dy);
    }

    getClosest(type) {
        let closest = null;
        let minDist = Infinity;

        for (let target of this.targets.values()) {
            if (target.type === type) {
                const dist = this.euclideanDist(this.position, target.pos);
                if (dist < minDist) {
                    minDist = dist;
                    closest = target;
                }
            }
        }
        return closest;
    }

    send(data) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }
}

// --- Initialisation ---
const champion = new TankSniperChampion();
champion.start();
