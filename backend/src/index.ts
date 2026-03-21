import { WebSocketServer } from 'ws';
import WS from './websocket.ts';
import Vessel from './Vessel.ts';

const server = new WebSocketServer({ port: 8080 });

server.on('connection', (socket) => {
    console.log('Client connected.');
    socket.send(JSON.stringify({
        type: 'hello',
        vessels: [
            vessel1.data,
            vessel2.data,
        ],
     }));

    socket.on('message', (message) => {
        console.log('Received message from client:', message);
    });

    socket.on('close', () => {
        console.log('Client disconnected.');
    });
});

/*const wsMain = new WS('main', server);
wsMain.send(JSON.stringify({
    "type": "start",
    "team": "FTP",
    "vessels": [
        [7, 6, 1, 1],
        [1, 0, 4, 5],
    ],
}));
wsMain.once('new_vessels', () => {wsMain.ws.close()});*/

const vessel1 = new Vessel(1, 'FTP:1:SWsSU', server);
const vessel2 = new Vessel(2, 'FTP:2:bxzJe', server);
