import { EventEmitter } from 'node:events';
import { WebSocketServer } from 'ws';
import log from './utils/log.ts';

export default class WS extends EventEmitter {
    public readonly ws = new WebSocket("wss://24hc26.haum.org/ws");
    private _heartbeat?: NodeJS.Timeout;

    constructor(public readonly name: string, private readonly server: WebSocketServer) {
        super();
        this.ws.onopen = () => {
            log(`[${this.name}] WebSocket connection established.`);
            this._heartbeat = setInterval(() => this.sendHeartbeat(), 30000);
        };

        this.ws.onmessage = (event) => {
            log(`[${this.name}] Received message:`, event.data);
            const data = JSON.parse(event.data);
            this.emit(data.type, data);
            this.relaytoClients(data);
        };

        this.ws.onerror = (error) => {
            log(`[${this.name}] WebSocket error:`, error);
        };

        this.ws.onclose = (event) => {
            log(`[${this.name}] WebSocket connection closed: ${event.reason} (Code: ${event.code})`);
            if (this._heartbeat) clearInterval(this._heartbeat);
            this.relaytoClients({ code: event.code, reason: event.reason }, 'ws_close');
        };
    }

    private sendHeartbeat() {
        this.send(JSON.stringify({ type: 'ping' }));
    }

    public send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void {
        if (this.ws.readyState !== WebSocket.OPEN) {
            this.ws.addEventListener('open', () => {
                this.send(data);
            }, { once: true });
            return;
        }

        log(`[${this.name}] Sending message:`, data);
        this.ws.send(data);
        this.relaytoClients(data, 'send');
    }

    private relaytoClients(data: any, type = 'recv'): void {
        this.server.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({
                    name: this.name,
                    type,
                    stype: data?.type,
                    data,
                }));
            }
        });
    }

    public shutdown() {
        if (this._heartbeat) clearInterval(this._heartbeat);
        this.ws.close();

        this.ws.addEventListener('close', () => {
            this.removeAllListeners();
        }, { once: true });
    }
}
