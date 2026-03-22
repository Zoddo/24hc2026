export type Position = [number, number];
export type Position3D = [number, number, number]; // [x, y, z]

export type VesselType = 'SCOUT' | 'FIGHTER' | 'CRUISER' | string;

export interface ScannedObject {
    id: string;
    scannedBy: string; // Nom du vaisseau qui a fait le scan
    what: 'vessel' | 'asteroid' | 'mine' | 'torpedo' | 'resource' | 'explosion' | 'iem' | 'missile' | 'laser' | string;
    position: Position; // [dx, dy] relatif au vaisseau (rétrocompat 2D)
    position3D: Position3D; // [dx, dy, dz] relatif au vaisseau (3D)
    timestamp: number;  // Heure d'apparition pour gérer le fade-out
    scanInterval: number; // Temps de visibilité avant fade-out en ms
    lastMovement?: Position; // [dx, dy] utilisé pour dessiner un vecteur de direction (flèche) - 2D
    lastMovement3D?: Position3D; // [dx, dy, dz] vecteur 3D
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
    position3D?: Position3D; // [x, y, z] en 3D
    energy?: number;
    heading?: number;
    type?: VesselType;
    owner?: string;
    scanInterval?: number; // L'intervalle de scan en ms (donné dans hello)
    lastAction?: {
        type: string;
        dx: number;
        dy: number;
        dz?: number; // Nouvellement en 3D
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
