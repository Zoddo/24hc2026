export interface Position {
    x: number;
    y: number;
}

export type VesselType = 'SCOUT' | 'FIGHTER' | 'CRUISER';

export interface Vessel {
    id: string;
    position: Position;
    health: number;
    energy?: number;
    heading?: number;
    type: VesselType;
    owner: string;
}

export interface GameState {
    vessels: Vessel[];
    mapWidth: number;
    mapHeight: number;
    tick: number;
}

export type ConnectionStatus = 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
