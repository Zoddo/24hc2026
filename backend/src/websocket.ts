import { EventEmitter } from 'node:events';
import { WebSocketServer } from 'ws';
import log from './utils/log.ts';

interface ReconnectState {
    attemptCount: number;
    lastAttempt: number;
    nextDelay: number;
}

export default class WS extends EventEmitter {
    public ws = new WebSocket("wss://24hc26.haum.org/ws");
    private _heartbeat?: NodeJS.Timeout;
    private _timeout?: NodeJS.Timeout;
    private _reconnectTimeout?: NodeJS.Timeout;
    private _lastMessageTime = Date.now();
    private _reconnectState: ReconnectState = {
        attemptCount: 0,
        lastAttempt: 0,
        nextDelay: 1000
    };

    // Configuration
    private readonly HEARTBEAT_INTERVAL = 30000; // 30 secondes
    private readonly MESSAGE_TIMEOUT = 60000; // 60 secondes
    private readonly MAX_RECONNECT_ATTEMPTS = 10;
    private readonly MAX_BACKOFF_DELAY = 60000; // 60 secondes

    constructor(public readonly name: string, private readonly server: WebSocketServer) {
        super();
        this.setupEvents();
    }

    private setupEvents() {
        this.ws.onopen = () => {
            log(`[${this.name}] ✅ WebSocket connection established.`);
            this._lastMessageTime = Date.now();
            this._reconnectState.attemptCount = 0;
            this._reconnectState.nextDelay = 1000;
            
            // Démarrer heartbeat
            this._heartbeat = setInterval(() => this.sendHeartbeat(), this.HEARTBEAT_INTERVAL);
            
            // Démarrer timeout pour détecter les connexions mortes
            this._timeout = setInterval(() => this.checkTimeout(), this.MESSAGE_TIMEOUT);
            
            this.emit('ws_open');
            this.relaytoClients({ status: 'connected' }, 'ws_status');
        };

        this.ws.onmessage = (event) => {
            this._lastMessageTime = Date.now(); // Réinitialiser le timeout
            
            try {
                const data = JSON.parse(event.data);
                
                // Ignorer les pongs/pings automatiques
                if (data.type === 'pong' || data.type === 'ping') {
                    log(`[${this.name}] 💓 Heartbeat received`);
                    return;
                }
                
                log(`[${this.name}] 📨 Received message:`, data.type);
                this.emit(data.type, data);
                this.relaytoClients(data);
            } catch (err) {
                log(`[${this.name}] ❌ Failed to parse message:`, err);
            }
        };

        this.ws.onerror = (error) => {
            log(`[${this.name}] ⚠️ WebSocket error:`, error);
        };

        this.ws.onclose = (event) => {
            log(`[${this.name}] 🔌 WebSocket closed (Code: ${event.code}, Reason: ${event.reason || 'none'})`);
            this.clearTimers();
            this.emit('ws_close', event);
            this.relaytoClients({ code: event.code, reason: event.reason }, 'ws_close');
            
            // Tentare de reconnecter si c'est une fermeture anormale (1006)
            if (event.code === 1006 || event.reason === 'Battle not started' || event.code !== 1000) {
                this.attemptReconnect();
            }
        };
    }

    private checkTimeout() {
        const timeSinceLastMessage = Date.now() - this._lastMessageTime;
        if (timeSinceLastMessage > this.MESSAGE_TIMEOUT) {
            log(`[${this.name}] ⏱️ Timeout! No message received in ${timeSinceLastMessage}ms`);
            this.ws.close(1000, 'Timeout detected');
        }
    }

    private attemptReconnect() {
        const { attemptCount, nextDelay } = this._reconnectState;
        
        if (attemptCount >= this.MAX_RECONNECT_ATTEMPTS) {
            log(`[${this.name}] ❌ Max reconnection attempts reached (${this.MAX_RECONNECT_ATTEMPTS}). Giving up.`);
            this.relaytoClients({ 
                error: 'Max reconnection attempts reached',
                attempts: attemptCount 
            }, 'ws_error');
            return;
        }

        log(`[${this.name}] 🔄 Reconnecting... (Attempt ${attemptCount + 1}/${this.MAX_RECONNECT_ATTEMPTS}, waiting ${nextDelay}ms)`);
        this.relaytoClients({ 
            status: 'reconnecting',
            attempt: attemptCount + 1,
            delay: nextDelay 
        }, 'ws_status');

        this._reconnectTimeout = setTimeout(() => {
            this.reconnect();
        }, nextDelay);
    }

    private reconnect() {
        try {
            this.clearTimers();
            this.ws.close();
            
            this.ws = new WebSocket("wss://24hc26.haum.org/ws");
            
            // Mise à jour du backoff exponentiel
            this._reconnectState.attemptCount++;
            this._reconnectState.nextDelay = Math.min(
                this._reconnectState.nextDelay * 2,
                this.MAX_BACKOFF_DELAY
            );
            this._reconnectState.lastAttempt = Date.now();
            
            this.setupEvents();
        } catch (err) {
            log(`[${this.name}] ❌ Reconnection failed:`, err);
            this.attemptReconnect();
        }
    }

    private sendHeartbeat() {
        this.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
    }

    private clearTimers() {
        if (this._heartbeat) clearInterval(this._heartbeat);
        if (this._timeout) clearInterval(this._timeout);
        if (this._reconnectTimeout) clearTimeout(this._reconnectTimeout);
    }

    public send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void {
        if (this.ws.readyState !== WebSocket.OPEN) {
            const listener = () => {
                this.send(data);
                this.ws.removeEventListener('open', listener);
            };
            this.ws.addEventListener('open', listener, { once: true });
            return;
        }

        try {
            log(`[${this.name}] 📤 Sending message`);
            this.ws.send(data);
            this.relaytoClients(data, 'send');
        } catch (err) {
            log(`[${this.name}] ❌ Failed to send message:`, err);
        }
    }

    public relaytoClients(data: any, type = 'recv'): void {
        this.server.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
                try {
                    client.send(JSON.stringify({
                        name: this.name,
                        type,
                        stype: data?.type,
                        data,
                    }));
                } catch (err) {
                    log(`[${this.name}] ❌ Failed to relay to client:`, err);
                }
            }
        });
    }

    public shutdown() {
        log(`[${this.name}] 🛑 Shutting down WebSocket connection`);
        this.clearTimers();
        this.removeAllListeners();
        this.ws.close(4000, 'Server shutdown');
    }

    public getStatus() {
        return {
            name: this.name,
            state: this.ws.readyState,
            reconnectAttempts: this._reconnectState.attemptCount,
            lastMessageTime: this._lastMessageTime,
            timeoutDuration: this.MESSAGE_TIMEOUT
        };
    }
}
