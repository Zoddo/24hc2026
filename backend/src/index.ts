import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { WebSocketServer } from 'ws';

import WS from './websocket.ts';
import Vessel from './Vessel.ts';
import log from './utils/log.ts';

// Importer les champions disponibles
let IronFortress: any = null;
let Predator: any = null;

try {
    const fortress = await import('./champions/IronFortress.ts');
    IronFortress = fortress.default;
} catch (e) {
    log('IronFortress champion not available');
}

try {
    const predator = await import('./champions/Predator.ts');
    Predator = predator.default;
} catch (e) {
    log('Predator champion not available');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const stateFile = `${__dirname}/../${process.env.STATE_FILE || 'state.json'}`;

const state = JSON.parse(await fs.readFile(stateFile, 'utf-8'));

// Créer le serveur WebSocket avec configuration améliorée
const server = new WebSocketServer({ 
    port: +(process.env.PORT || 8080),
    perMessageDeflate: false // Optimiser les performances
});

// Configuration du heartbeat serveur pour détecter les clients morts
const CLIENT_TIMEOUT = 60000; // 60 secondes
const HEARTBEAT_INTERVAL = 30000; // 30 secondes

interface ClientMetadata {
    isAlive: boolean;
    lastPingTime: number;
}

// Ajouter des données de heartbeat pour chaque client
server.on('connection', (socket: any) => {
    socket.isAlive = true;
    socket.lastPingTime = Date.now();
    
    socket.on('pong', () => {
        socket.isAlive = true;
        socket.lastPingTime = Date.now();
        log('💓 Client pong received');
    });
});

// Heartbeat interval pour tous les clients
setInterval(() => {
    server.clients.forEach((socket: any) => {
        const timeSinceLastPing = Date.now() - socket.lastPingTime;
        
        // Si le client s'est timeout, le fermer
        if (timeSinceLastPing > CLIENT_TIMEOUT) {
            log(`⏱️ Client timeout detected (${timeSinceLastPing}ms), terminating`);
            socket.terminate();
            return;
        }
        
        // Sinon, envoyer un ping
        if (socket.isAlive === false) {
            log('⚠️ Client did not respond to ping, terminating');
            socket.terminate();
            return;
        }
        
        socket.isAlive = false;
        socket.ping();
        log('💓 Sending heartbeat ping to client');
    });
}, HEARTBEAT_INTERVAL);

const wsMain = new WS('main', server);
const vessels: Vessel[] = [];

server.on('connection', (socket) => {
    socket.isAlive = true;
    socket.lastPingTime = Date.now();
    
    log('🔗 Client connected.');
    socket.send(JSON.stringify({
        type: 'hello',
        vessels: vessels.map(v => v.data),
     }));

    socket.on('message', (message) => {
        socket.lastPingTime = Date.now(); // Réinitialiser le timeout
        
        try {
            const msg = JSON.parse(message.toString());
            
            // Gérer les pings/pongs du client
            if (msg.type === 'ping') {
                socket.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
                log('💓 Client ping received, sending pong');
                return;
            }

            log(`Received message from client: ${message}`);

            if (msg.name === 'main') wsMain.send(JSON.stringify(msg.data));

            if (msg.name.startsWith('vessel')) {
                const vessel = vessels.find(v => v.name === msg.name);
                if (vessel) {
                    vessel.send(msg.data);
                }
            }
        } catch (err) {
            log(`Failed to parse client message: ${err}`);
        }
    });

    socket.on('close', () => {
        log('🔌 Client disconnected.');
    });

    socket.on('pong', () => {
        socket.isAlive = true;
        socket.lastPingTime = Date.now();
        log('💓 Client pong received');
    });
});

if (state.vessels.length === 0) {
    // Déterminer les stats du vaisseau selon le champion activé
    let vesselStats = [7, 6, 4, 7]; // Stats Predator (par défaut)
    let championName = 'Predator';
    
    if (process.env.CHAMPION_AI === 'ironfortress' && IronFortress) {
        vesselStats = [9, 5, 3, 2]; // Stats d'IronFortress
        championName = 'IronFortress';
        log('Using IronFortress stats: [9, 5, 3, 8]');
    }

    log(`Using ${championName} champion with stats: [${vesselStats.join(', ')}]`);

    wsMain.send(JSON.stringify({
        "type": "start",
        "team": process.env.TEAM_NAME || "FTP",
        "vessels": [
            vesselStats,
        ],
        "key": state.key,
    }));

    // Ugly ack to wait for vessels data
    const data = await new Promise((resolve) => {
        wsMain.on('new_vessels', resolve);
    }) as { vessels: string[] };

    for (const [index, vessel] of data.vessels.entries()) {
        state.vessels[index] = vessel;
    }
    void fs.writeFile(stateFile, JSON.stringify(state, null, 2));
}

for (const [index, token] of state.vessels.entries()) {
    vessels[index] = new Vessel(index + 1, state.key, token, server);
    
    // Attacher le champion IA
    if (index === 0) {
        if (process.env.CHAMPION_AI === 'ironfortress' && IronFortress) {
            log('Attaching IronFortress AI to vessel 1...');
            vessels[index].ai = new IronFortress(vessels[index]);
        } else if (Predator) {
            // Predator par défaut
            log('Attaching Predator AI to vessel 1...');
            vessels[index].ai = new Predator(vessels[index]);
        }
    }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

function shutdown() {
    log('Shutting down gracefully...');
    server.close();
    vessels.forEach(v => v.shutdown());
    wsMain.shutdown();

    setTimeout(() => { process.exit(0); }, 1000).unref();
};
