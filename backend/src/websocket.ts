import { EventEmitter } from 'node:events';
import WebSocket, { WebSocketServer } from 'ws';
import log from './utils/log.ts';

export default class WS extends EventEmitter {
    public ws: WebSocket;
    private _heartbeat?: NodeJS.Timeout;

    constructor(public readonly name: string, private readonly server: WebSocketServer) {
        super();
        this.ws = this.createSocket();
    }

    private createSocket(): WebSocket {
        const ws = new WebSocket("wss://24hc26.haum.org/ws");

        ws.on('open', () => {
            log(`[${this.name}] WebSocket connection established.`);
            if (this._heartbeat) clearInterval(this._heartbeat);
            this._heartbeat = setInterval(() => this.sendHeartbeat(), 30000);
            this.emit('ws_open');
        });

        ws.on('message', (raw) => {
            const msg = raw.toString();
            const data = JSON.parse(msg);
            if (data.type !== 'active_scan' || data.what === 'vessel') {
                log(`[${this.name}] Received message:`, msg);
            }
            this.emit(data.type, data);
            this.relaytoClients(data);
        });

        ws.on('error', (error) => {
            log(`[${this.name}] WebSocket error:`, error);
        });

        ws.on('close', (code: number, reason: Buffer) => {
            const reasonStr = reason.toString();
            log(`[${this.name}] WebSocket connection closed: ${reasonStr} (Code: ${code})`);
            if (this._heartbeat) clearInterval(this._heartbeat);
            this.emit('ws_close', { code, reason: reasonStr });
            this.relaytoClients({ code, reason: reasonStr }, 'ws_close');
            // Only reconnect if this is still the active socket
            if (ws !== this.ws) return;
            if (code === 1006 || reasonStr === 'Battle not started') {
                log(`[${this.name}] Attempting to reconnect...`);
                this.reconnect();
            }
        });

        return ws;
    }

    private reconnect() {
        if (this._heartbeat) clearInterval(this._heartbeat);
        // Remove all listeners from old socket to prevent ghost callbacks
        this.ws.removeAllListeners();
        this.ws.terminate();
        this.ws = this.createSocket();
    }

    private sendHeartbeat() {
        if (this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'ping' }));
        }
    }

    public send(data: string): void {
        if (this.ws.readyState === WebSocket.CONNECTING) {
            this.ws.once('open', () => this.send(data));
            return;
        }
        if (this.ws.readyState !== WebSocket.OPEN) return;

        log(`[${this.name}] Sending message:`, data);
        this.ws.send(data);
        this.relaytoClients(data, 'send');
    }

    public relaytoClients(data: any, type = 'recv'): void {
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
        this.removeAllListeners();
        this.ws.removeAllListeners();
        this.ws.close(4000);
    }
}
