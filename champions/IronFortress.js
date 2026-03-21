/**
 * CHAMPION : IRON_FORTRESS
 * Statistiques : [9, 5, 3, 8] (H=9, A=5, S=3, R=8)
 * Rôle : Tank Autonome / Survivant
 *
 * Philosophie :
 * - Un seul vaisseau ultra-résistant (H=9 → ~90+ HP) avec un radar immense (R=8)
 * - Compense la faible vitesse (S=3, Move_Lut=90) par une détection précoce
 * - Gestion d'énergie stricte : torpilles (10) en priorité, laser (50) en excédent
 * - IEM défensif (30) uniquement quand un ennemi se rapproche dangereusement
 * - Collecte de ressources pour maintenir l'énergie haute
 * - Mouvement erratique pour esquiver les torpilles et lasers
 *
 * FSM : INITIALIZING → PATROLLING → HUNTING → KITING → RESOURCE_RUN → LAST_STAND
 */

const WebSocket = require('ws');

// ══════════════════════════════════════════════════════════
// ██ CONFIGURATION & CONSTANTES
// ══════════════════════════════════════════════════════════

const CONFIG = {
    URL: "wss://24hc26.haum.org/ws",
    TEAM_NAME: "FTP@B",
    TEAM_KEY: "wgYOAZ5wZKj6iP",
    STATS: [9, 5, 3, 8],  // [HP, Attack, Speed, Radar]

    // Timing
    TICK_RATE: 450,          // Cycle de décision (ms)
    TARGET_EXPIRY: 6000,     // Durée de validité d'une cible (ms)
    PASSIVE_EXPIRY: 4000,    // Durée de validité d'un scan passif (ms)

    // Distances (relatives, issues du scan radar)
    LASER_MAX_RANGE: 100,    // Portée effective laser
    TORPEDO_MAX_RANGE: 200,  // Portée raisonnable torpille
    IEM_MAX_RANGE: 240,      // Portée IEM
    DANGER_ZONE: 40,         // Trop proche → kiting
    COMFORT_ZONE: 80,        // Distance idéale de combat
    RESOURCE_GRAB_RANGE: 60, // Distance max pour aller chercher une ressource

    // Seuils d'énergie
    ENERGY_CRITICAL: 15,     // Ne plus attaquer en dessous
    ENERGY_LOW: 35,          // Préférer torpilles uniquement
    ENERGY_COMFORTABLE: 60,  // Autoriser laser
    ENERGY_SEEK_RESOURCE: 40,// Aller chercher des ressources en dessous

    // Seuils HP
    HP_CRITICAL: 15,         // Mode Last Stand
    HP_LOW: 35,              // Mode prudent
    HP_KITE_THRESHOLD: 45,   // Commencer à kiter si HP bas + ennemi proche

    // Mouvement
    MOVE_MAX: 90,            // Move_Lut[3] = 90 (stat Speed=3)
    PATROL_STEP: 25,         // Amplitude de patrouille
    EVASION_AMPLITUDE: 15,   // Amplitude de mouvement évasif
};

// Coûts énergétiques (référence serveur Python)
const COST = {
    move: 5,
    scan_radar: 5,
    fire_torpedo: 10,
    drop_mine: 10,
    fire_iem: 30,
    fire_laser: 50,
};

// ══════════════════════════════════════════════════════════
// ██ CLASSE PRINCIPALE
// ══════════════════════════════════════════════════════════

class IronFortress {
    constructor() {
        this.ws = null;
        this.vesselId = null;

        // État vital
        this.hp = 90;           // Estimation H=9 → 90 HP
        this.energy = 100;
        this.isFrozen = false;

        // Cartographie (positions relatives au vaisseau)
        this.targets = new Map();       // id → { pos, type, time, movement }
        this.passiveTargets = new Map(); // id → { movement, time }
        this.knownResources = new Map(); // id → { pos, time }
        this.knownAsteroids = [];        // [{pos, time}]

        // Machine à états
        this.state = 'INITIALIZING';
        this.lastScanTime = 0;
        this.tickCount = 0;
        this.lastDamageTime = 0;
        this.consecutiveDamage = 0;

        // Anti-torpille : direction de mouvement alterné
        this.evasionAngle = 0;
        this.patrolAngle = Math.random() * Math.PI * 2;
    }

    // ──────────────────────────────────────────────────
    // CONNEXION & AUTHENTIFICATION
    // ──────────────────────────────────────────────────

    start() {
        this.ws = new WebSocket(CONFIG.URL);

        this.ws.on('open', () => {
            console.log("[IRON_FORTRESS] Connexion établie.");
            this.authenticate();
        });

        this.ws.on('message', (raw) => {
            try {
                this.handleMessage(JSON.parse(raw));
            } catch (e) {
                console.error("[IRON_FORTRESS] Erreur parse:", e.message);
            }
        });

        this.ws.on('error', (err) => {
            console.error("[IRON_FORTRESS] WS Error:", err.message);
        });

        this.ws.on('close', (code, reason) => {
            console.log(`[IRON_FORTRESS] WS fermé (${code}): ${reason}`);
            // Reconnexion automatique après 3s
            if (code === 1006) {
                setTimeout(() => this.start(), 3000);
            }
        });

        // Boucle de décision
        this._tickInterval = setInterval(() => this.tick(), CONFIG.TICK_RATE);
    }

    authenticate() {
        this.send({
            type: "start",
            team: CONFIG.TEAM_NAME,
            vessels: [CONFIG.STATS],
            key: CONFIG.TEAM_KEY
        });
    }

    // ──────────────────────────────────────────────────
    // RÉCEPTION DES MESSAGES
    // ──────────────────────────────────────────────────

    handleMessage(msg) {
        switch (msg.type) {
            case 'new_vessels':
                this.vesselId = msg.vessels[0];
                console.log("[IRON_FORTRESS] Vessel ID:", this.vesselId);
                this.send({ type: "connect", id: this.vesselId, key: CONFIG.TEAM_KEY });
                break;

            case 'start_battle':
                this.state = 'PATROLLING';
                this.tickCount = 0;
                console.log("[IRON_FORTRESS] Combat lancé !");
                break;

            case 'active_scan':
                this.processActiveScan(msg);
                break;

            case 'passive_scan':
                this.processPassiveScan(msg);
                break;

            case 'damage':
                this.hp = msg.hp;
                this.lastDamageTime = Date.now();
                this.consecutiveDamage++;
                console.log(`[IRON_FORTRESS] Dégâts reçus ! HP: ${this.hp}`);

                // Si on prend des dégâts répétés → on est sous le feu, esquiver
                if (this.consecutiveDamage >= 2 && this.state !== 'LAST_STAND') {
                    this.state = 'KITING';
                }
                if (this.hp <= CONFIG.HP_CRITICAL) {
                    this.state = 'LAST_STAND';
                }
                if (this.hp <= 0) {
                    console.log("[IRON_FORTRESS] Détruit.");
                    clearInterval(this._tickInterval);
                }
                break;

            case 'iem_damage':
            case 'iem_frozen':
                this.isFrozen = true;
                console.log("[IRON_FORTRESS] Gelé par IEM !");
                setTimeout(() => { this.isFrozen = false; }, 5000);
                break;

            case 'low_energy':
                this.energy = 0;
                console.log("[IRON_FORTRESS] Énergie à 0 !");
                break;

            case 'energy_update':
                this.energy = msg.energy;
                break;

            case 'stats':
                this.hp = msg.hp;
                console.log(`[IRON_FORTRESS] Stats reçues - HP: ${msg.hp}`);
                break;
        }
    }

    processActiveScan(msg) {
        const now = Date.now();
        const pos = msg.position; // Position RELATIVE au vaisseau

        if (!pos) return;

        switch (msg.what) {
            case 'vessel': {
                const id = msg.vessel || `vessel_${pos[0]}_${pos[1]}`;
                // Ne pas tracker nos propres vaisseaux
                if (id.startsWith(CONFIG.TEAM_NAME + ':') || id.startsWith(CONFIG.TEAM_NAME + '@')) break;
                this.targets.set(id, { pos, type: 'vessel', time: now });
                break;
            }
            case 'resource':
                this.knownResources.set(`res_${pos[0]}_${pos[1]}`, { pos, time: now });
                break;
            case 'asteroid':
                this.knownAsteroids.push({ pos, time: now });
                break;
            case 'mine':
                // Stocker les mines pour les éviter
                this.targets.set(`mine_${pos[0]}_${pos[1]}`, { pos, type: 'mine', time: now });
                break;
            case 'explosion':
            case 'laser':
            case 'missile':
            case 'iem':
                // Info contextuelle de danger
                this.targets.set(`danger_${pos[0]}_${pos[1]}`, { pos, type: msg.what, time: now });
                break;
        }
    }

    processPassiveScan(msg) {
        if (!msg.vessel || !msg.movement) return;
        // Ne pas tracker nos propres vaisseaux
        if (msg.vessel.startsWith(CONFIG.TEAM_NAME + ':') || msg.vessel.startsWith(CONFIG.TEAM_NAME + '@')) return;

        const now = Date.now();
        const existing = this.targets.get(msg.vessel);

        if (existing && existing.type === 'vessel') {
            // Mettre à jour la position estimée avec le vecteur de mouvement
            existing.pos = [
                existing.pos[0] - msg.movement[0],
                existing.pos[1] - msg.movement[1]
            ];
            existing.time = now;
            existing.movement = msg.movement;
        } else {
            // On sait qu'un ennemi bouge mais on n'a pas sa position exacte
            this.passiveTargets.set(msg.vessel, {
                movement: msg.movement,
                time: now
            });
        }
    }

    // ──────────────────────────────────────────────────
    // BOUCLE DE DÉCISION (FSM)
    // ──────────────────────────────────────────────────

    tick() {
        if (this.state === 'INITIALIZING' || this.isFrozen) return;
        this.tickCount++;

        // Reset compteur de dégâts consécutifs si pas de dégâts récents
        if (Date.now() - this.lastDamageTime > 3000) {
            this.consecutiveDamage = 0;
        }

        // Nettoyage des données périmées
        this.cleanup();

        // Régénération locale d'énergie (estimation, le serveur fait +4/sec)
        // On ne la simule pas, on se fie aux messages du serveur

        // Phase 1: Scan radar si on a assez d'énergie et pas trop récent
        const now = Date.now();
        if (now - this.lastScanTime > 2500 && this.energy >= COST.scan_radar + 5) {
            this.send({ type: 'scan_radar' });
            this.lastScanTime = now;
        }

        // Phase 2: Analyse tactique
        const enemies = this.getEnemyVessels();
        const closestEnemy = this.getClosestTarget(enemies);
        const closestResource = this.getClosestResource();
        const mines = this.getNearbyMines();

        // Phase 3: Évitement de mines (priorité absolue)
        if (mines.length > 0) {
            const closestMine = mines[0];
            const mineDist = this.dist(closestMine.pos);
            if (mineDist < 15) {
                this.moveAwayFrom(closestMine.pos, 20);
                return;
            }
        }

        // Phase 4: Machine à États
        switch (this.state) {
            case 'PATROLLING':
                this.doPatrol(closestEnemy, closestResource);
                break;

            case 'HUNTING':
                this.doHunt(closestEnemy, closestResource);
                break;

            case 'KITING':
                this.doKite(closestEnemy);
                break;

            case 'RESOURCE_RUN':
                this.doResourceRun(closestResource, closestEnemy);
                break;

            case 'LAST_STAND':
                this.doLastStand(closestEnemy);
                break;
        }
    }

    // ──────────────────────────────────────────────────
    // COMPORTEMENTS PAR ÉTAT
    // ──────────────────────────────────────────────────

    /**
     * PATROLLING : Pas d'ennemi connu → explorer, scanner, collecter
     */
    doPatrol(closestEnemy, closestResource) {
        // Transition : ennemi détecté → passer en HUNTING
        if (closestEnemy) {
            console.log("[IRON_FORTRESS] Ennemi détecté → HUNTING");
            this.state = 'HUNTING';
            return;
        }

        // Transition : énergie basse + ressource connue → RESOURCE_RUN
        if (closestResource && this.energy < CONFIG.ENERGY_SEEK_RESOURCE) {
            this.state = 'RESOURCE_RUN';
            return;
        }

        // Patrouille : mouvement circulaire lent pour explorer
        this.patrolAngle += 0.15;
        const px = Math.cos(this.patrolAngle) * CONFIG.PATROL_STEP;
        const py = Math.sin(this.patrolAngle) * CONFIG.PATROL_STEP;
        this.sendMove([px, py]);
    }

    /**
     * HUNTING : Ennemi repéré → approche et engagement
     */
    doHunt(closestEnemy, closestResource) {
        if (!closestEnemy) {
            this.state = 'PATROLLING';
            return;
        }

        // Si HP bas → kiter au lieu de foncer
        if (this.hp <= CONFIG.HP_KITE_THRESHOLD) {
            this.state = 'KITING';
            return;
        }

        // Si énergie critique → chercher des ressources
        if (this.energy < CONFIG.ENERGY_CRITICAL && closestResource) {
            this.state = 'RESOURCE_RUN';
            return;
        }

        const enemyDist = this.dist(closestEnemy.pos);
        const enemyDir = closestEnemy.pos;

        // ─── Engagement par priorité coût/efficacité ───

        // Trop proche → poser mine + reculer (combo défensif)
        if (enemyDist < CONFIG.DANGER_ZONE) {
            if (this.energy >= COST.drop_mine + COST.move) {
                this.send({ type: 'drop_mine', delay: 2 });
                this.moveAwayFrom(enemyDir, 30);
                return;
            }
            // Pas assez d'énergie pour mine → juste reculer
            this.moveAwayFrom(enemyDir, 25);
            return;
        }

        // À portée laser ET énergie confortable → laser (20 dégâts instantanés)
        if (enemyDist <= CONFIG.LASER_MAX_RANGE && this.energy >= CONFIG.ENERGY_COMFORTABLE) {
            console.log(`[IRON_FORTRESS] LASER → ${closestEnemy.id} (dist: ${enemyDist.toFixed(0)})`);
            this.send({ type: 'fire_laser', direction: this.normalize(enemyDir, enemyDist) });
            // Mouvement évasif après tir
            this.evasiveMove();
            return;
        }

        // À portée torpille → torpille (rapport dégâts/énergie optimal)
        if (enemyDist <= CONFIG.TORPEDO_MAX_RANGE && this.energy >= COST.fire_torpedo + 5) {
            console.log(`[IRON_FORTRESS] TORPEDO → ${closestEnemy.id} (dist: ${enemyDist.toFixed(0)})`);
            // Prédiction : viser devant la cible si on connaît son mouvement
            const aimDir = this.predictAim(closestEnemy);
            this.send({ type: 'fire_torpedo', direction: aimDir });
            this.evasiveMove();
            return;
        }

        // Ennemi à portée IEM + on n'a pas assez pour laser → IEM pour le geler
        if (enemyDist <= CONFIG.IEM_MAX_RANGE && this.energy >= COST.fire_iem + 5
            && this.energy < CONFIG.ENERGY_COMFORTABLE) {
            console.log(`[IRON_FORTRESS] IEM → ${closestEnemy.id} (dist: ${enemyDist.toFixed(0)})`);
            this.send({ type: 'fire_iem', direction: this.normalize(enemyDir, enemyDist) });
            return;
        }

        // Ennemi hors de portée → se rapprocher à la COMFORT_ZONE
        if (enemyDist > CONFIG.COMFORT_ZONE) {
            // Approche avec léger angle pour éviter les tirs en ligne droite
            const approach = this.approachWithAngle(enemyDir, enemyDist);
            this.sendMove(approach);
        } else {
            // À bonne distance mais pas d'énergie pour tirer → évasive en attendant recharge
            this.evasiveMove();
        }
    }

    /**
     * KITING : HP bas ou sous le feu → reculer tout en tirant
     */
    doKite(closestEnemy) {
        if (!closestEnemy) {
            // Plus d'ennemi → retour patrouille
            this.state = this.hp > CONFIG.HP_LOW ? 'PATROLLING' : 'PATROLLING';
            return;
        }

        // Si HP remonte et qu'on n'est plus sous le feu → retour hunting
        if (this.hp > CONFIG.HP_KITE_THRESHOLD && this.consecutiveDamage === 0) {
            this.state = 'HUNTING';
            return;
        }

        const enemyDist = this.dist(closestEnemy.pos);
        const enemyDir = closestEnemy.pos;

        // Toujours reculer d'abord
        this.moveAwayFrom(enemyDir, 20);

        // Tirer en reculant si on a l'énergie (torpilles = pas cher)
        if (enemyDist <= CONFIG.TORPEDO_MAX_RANGE && this.energy >= COST.fire_torpedo + COST.move) {
            const aimDir = this.predictAim(closestEnemy);
            this.send({ type: 'fire_torpedo', direction: aimDir });
        }
        // Drop mine en fuyant si ennemi très proche
        else if (enemyDist < CONFIG.DANGER_ZONE + 20 && this.energy >= COST.drop_mine + COST.move) {
            this.send({ type: 'drop_mine', delay: 3 });
        }
    }

    /**
     * RESOURCE_RUN : Aller collecter une ressource pour recharger
     */
    doResourceRun(closestResource, closestEnemy) {
        // Transition : énergie OK → retour
        if (this.energy >= CONFIG.ENERGY_COMFORTABLE) {
            this.state = closestEnemy ? 'HUNTING' : 'PATROLLING';
            return;
        }

        // Transition : plus de ressource connue → patrouille
        if (!closestResource) {
            this.state = closestEnemy ? 'HUNTING' : 'PATROLLING';
            return;
        }

        // Si ennemi très proche pendant la récolte → défense
        if (closestEnemy) {
            const enemyDist = this.dist(closestEnemy.pos);
            if (enemyDist < CONFIG.DANGER_ZONE) {
                this.state = 'KITING';
                return;
            }
        }

        // Se diriger vers la ressource la plus proche
        this.moveTo(closestResource.pos);
    }

    /**
     * LAST_STAND : HP critique → tout pour l'attaque, dernier baroud d'honneur
     */
    doLastStand(closestEnemy) {
        if (!closestEnemy) {
            // On survit → chercher des ressources ou patrouiller
            if (this.hp > CONFIG.HP_CRITICAL) {
                this.state = 'PATROLLING';
            }
            return;
        }

        const enemyDist = this.dist(closestEnemy.pos);
        const enemyDir = closestEnemy.pos;

        // À portée laser → laser (maximiser les dégâts)
        if (enemyDist <= CONFIG.LASER_MAX_RANGE && this.energy >= COST.fire_laser) {
            this.send({ type: 'fire_laser', direction: this.normalize(enemyDir, enemyDist) });
            return;
        }

        // IEM pour l'immobiliser puis torpedo
        if (enemyDist <= CONFIG.IEM_MAX_RANGE && this.energy >= COST.fire_iem) {
            this.send({ type: 'fire_iem', direction: this.normalize(enemyDir, enemyDist) });
            return;
        }

        // Torpille en dernier recours
        if (this.energy >= COST.fire_torpedo) {
            const aimDir = this.predictAim(closestEnemy);
            this.send({ type: 'fire_torpedo', direction: aimDir });
            return;
        }

        // Plus d'énergie → autodestruction si ennemi à portée AoE (5 cases)
        if (enemyDist <= 8) {
            console.log("[IRON_FORTRESS] AUTODESTRUCTION !");
            this.send({ type: 'autodestruction' });
            return;
        }

        // Foncer vers l'ennemi pour l'autodestruction
        this.moveTo(enemyDir);
    }

    // ──────────────────────────────────────────────────
    // UTILITAIRES DE MOUVEMENT
    // ──────────────────────────────────────────────────

    /**
     * Envoie une commande de mouvement avec clamping au Move_Lut max
     */
    sendMove(direction) {
        const len = Math.abs(direction[0]) + Math.abs(direction[1]);
        if (len === 0) return;
        // Le coût est min(dlen/dmax * 5, 5), on veut rester sous nos moyens
        if (this.energy < COST.move + 3) return;

        // Clamper la distance Manhattan au Move_Lut max
        if (len > CONFIG.MOVE_MAX) {
            const scale = CONFIG.MOVE_MAX / len;
            direction = [direction[0] * scale, direction[1] * scale];
        }
        this.send({ type: 'move', direction });
    }

    moveTo(pos) {
        this.sendMove(pos);
    }

    moveAwayFrom(pos, strength) {
        const dist = this.dist(pos);
        if (dist === 0) {
            // Fuite aléatoire si exactement sur l'ennemi
            this.sendMove([Math.random() * 40 - 20, Math.random() * 40 - 20]);
            return;
        }
        const scale = strength / dist;
        this.sendMove([-pos[0] * scale, -pos[1] * scale]);
    }

    /**
     * Mouvement évasif perpendiculaire → esquiver les tirs en ligne droite
     */
    evasiveMove() {
        this.evasionAngle += Math.PI * 0.6; // Alterner les côtés
        const ex = Math.cos(this.evasionAngle) * CONFIG.EVASION_AMPLITUDE;
        const ey = Math.sin(this.evasionAngle) * CONFIG.EVASION_AMPLITUDE;
        this.sendMove([ex, ey]);
    }

    /**
     * Approche avec angle latéral pour ne pas foncer droit sur l'ennemi
     */
    approachWithAngle(enemyDir, enemyDist) {
        if (enemyDist === 0) return [0, 0];
        // Vecteur normalisé vers l'ennemi
        const nx = enemyDir[0] / enemyDist;
        const ny = enemyDir[1] / enemyDist;
        // Vecteur perpendiculaire (rotation ~30°)
        const angle = Math.PI / 6;
        const rx = nx * Math.cos(angle) - ny * Math.sin(angle);
        const ry = nx * Math.sin(angle) + ny * Math.cos(angle);
        const moveStrength = Math.min(20, enemyDist * 0.3);
        return [rx * moveStrength, ry * moveStrength];
    }

    // ──────────────────────────────────────────────────
    // UTILITAIRES DE CIBLAGE
    // ──────────────────────────────────────────────────

    /**
     * Prédiction de tir : si on connaît le mouvement de la cible, viser devant
     */
    predictAim(target) {
        const dir = [...target.pos];
        // Si on a un vecteur de mouvement, ajouter une légère prédiction
        if (target.movement) {
            const travelTime = this.dist(target.pos) / 50; // Estimation grossière vitesse torpille
            dir[0] += target.movement[0] * travelTime * 0.5;
            dir[1] += target.movement[1] * travelTime * 0.5;
        }
        return dir;
    }

    /**
     * Normalise un vecteur direction (pour les commandes de tir)
     */
    normalize(pos, len) {
        if (len === 0) return [1, 0];
        return [pos[0] / len, pos[1] / len];
    }

    /**
     * Distance euclidienne depuis le vaisseau (positions relatives → distance au centre [0,0])
     */
    dist(pos) {
        return Math.sqrt(pos[0] * pos[0] + pos[1] * pos[1]);
    }

    /**
     * Retourne tous les vaisseaux ennemis connus
     */
    getEnemyVessels() {
        const result = [];
        for (const [id, t] of this.targets) {
            if (t.type === 'vessel') {
                result.push({ id, ...t });
            }
        }
        return result;
    }

    /**
     * Retourne la cible la plus proche d'un ensemble
     */
    getClosestTarget(targets) {
        let closest = null;
        let minDist = Infinity;
        for (const t of targets) {
            const d = this.dist(t.pos);
            if (d < minDist) {
                minDist = d;
                closest = t;
            }
        }
        return closest;
    }

    /**
     * Retourne la ressource la plus proche
     */
    getClosestResource() {
        let closest = null;
        let minDist = Infinity;
        for (const [, r] of this.knownResources) {
            const d = this.dist(r.pos);
            if (d < minDist && d < CONFIG.RESOURCE_GRAB_RANGE) {
                minDist = d;
                closest = r;
            }
        }
        return closest;
    }

    /**
     * Retourne les mines proches (à éviter)
     */
    getNearbyMines() {
        const result = [];
        for (const [, t] of this.targets) {
            if (t.type === 'mine' && this.dist(t.pos) < 25) {
                result.push(t);
            }
        }
        return result.sort((a, b) => this.dist(a.pos) - this.dist(b.pos));
    }

    // ──────────────────────────────────────────────────
    // NETTOYAGE DES DONNÉES PÉRIMÉES
    // ──────────────────────────────────────────────────

    cleanup() {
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

        // Limiter les astéroïdes mémorisés
        this.knownAsteroids = this.knownAsteroids.filter(a => now - a.time < CONFIG.TARGET_EXPIRY * 3);
    }

    // ──────────────────────────────────────────────────
    // ENVOI WS
    // ──────────────────────────────────────────────────

    send(data) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }
}

// ══════════════════════════════════════════════════════════
// ██ LANCEMENT
// ══════════════════════════════════════════════════════════

const fortress = new IronFortress();
fortress.start();
