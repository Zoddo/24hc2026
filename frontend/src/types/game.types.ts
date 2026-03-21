export type Position = [number, number] | [number, number, number] | [number, number, number, number];

export type VesselType = 'SCOUT' | 'FIGHTER' | 'CRUISER' | string;

export interface ScannedObject {
    id: string;
    scannedBy: string; // Nom du vaisseau qui a fait le scan
    what: 'vessel' | 'asteroid' | 'mine' | 'torpedo' | 'resource' | 'explosion' | string;
    position: Position; // [dx, dy] ou [dx, dy, dz] ou [dx, dy, dz, dw] relatif au vaisseau
    timestamp: number;  // Heure d'apparition pour gérer le fade-out
    scanInterval: number; // Temps de visibilité avant fade-out en ms
    lastMovement?: Position; // Vecteur de déplacement (2D, 3D ou 4D)
}

export interface LogMessage {
    id: string;
    timestamp: number;
    text: string;
    type: 'info' | 'warning' | 'error' | 'success';
}

export interface Vessel {
    name: string;
    hp: number;
    inBattle: boolean;
    stats: [number, number, number, number]; // [Points de vie (H), Attaque (A), Vitesse (S), Radar (R)]
    
    // Propriétés optionnelles selon ce que le backend envoie durant la partie
    position?: Position;
    energy?: number;
    heading?: number;
    type?: VesselType;
    owner?: string;
    scanInterval?: number; // L'intervalle de scan en ms (donné dans hello)
    lastAction?: {
        type: string;
        dx: number;
        dy: number;
        timestamp: number;
    };
    lastError?: {
        type: string;
        timestamp: number;
    };
    destroyed?: {
        reason: string;
        timestamp: number;
    };
}

export interface GameState {
    vessels: Vessel[];
    scannedObjects: ScannedObject[];
    logs: LogMessage[];
    mapWidth: number;
    mapHeight: number;
    tick: number;
}

export type ConnectionStatus = 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
