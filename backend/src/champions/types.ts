/**
 * Types et interfaces pour IronFortress
 */

export type State = 'INITIALIZING' | 'PATROLLING' | 'HUNTING' | 'KITING' | 'RESOURCE_RUN' | 'LAST_STAND';
/**
 * 3D Position: [x, y, z]
 * All positions are now 3-dimensional
 */
export type Position = [number, number, number];

export interface Target {
    pos: Position;
    type: string;
    time: number;
    movement?: Position;
    id?: string;
}
