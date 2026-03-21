import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { WebSocketServer } from 'ws';

import WS from './websocket.ts';
import Vessel from './Vessel.ts';
import log from './utils/log.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const vessels: Vessel[] = [];
const server = new WebSocketServer({ port: +(process.env.PORT || 8080) });

server.on('connection', (socket) => {
    log('Client connected.');
    socket.send(JSON.stringify({
        type: 'hello',
        vessels: vessels.map(v => v.data),
     }));

    socket.on('message', (message) => {
        log(`Received message from client: ${message}`);
    });

    socket.on('close', () => {
        log('Client disconnected.');
    });
});

const wsMain = new WS('main', server);
const state = JSON.parse(await fs.readFile(`${__dirname}/../state.json`, 'utf-8'));

if (state.vessels.length === 0) {
    wsMain.send(JSON.stringify({
        "type": "start",
        "team": "FTP",
        "vessels": [
            [7, 6, 1, 1],
            [1, 0, 4, 5],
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
    void fs.writeFile(`${__dirname}/../state.json`, JSON.stringify(state, null, 2));
}

for (const [index, token] of state.vessels.entries()) {
    vessels[index] = new Vessel(index + 1, state.key, token, server);
}
