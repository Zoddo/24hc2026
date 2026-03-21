import { WebSocketServer } from 'ws';
import WS from './websocket.ts';

export default class Vessel {
    public readonly ws: WS;
    public stats: [number, number, number, number] = [0, 0, 0, 0];
    public hp = 0;
    public inBattle = false

    constructor(
        public readonly id: number,
        private readonly token: string,
        private readonly server: WebSocketServer
    ) {
        this.ws = new WS(`vessel${id}`, server);
        this.ws.send(JSON.stringify({
            type: 'connect',
            id: this.token,
        }));

        this.ws.on('stats', (data) => this.onStats(data));
        this.ws.on('start_battle', () => { this.inBattle = true; });
    }

    private onStats(data: any) {
        this.stats = data.stats;
        this.hp = data.hp;
    }

    public get data() {
        return {
            name: `vessel${this.id}`,
            stats: this.stats,
            hp: this.hp,
            inBattle: this.inBattle,
        };
    }
}
