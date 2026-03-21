/**
 * Types et interfaces pour IronFortress
 */

export type State = 'INITIALIZING' | 'PATROLLING' | 'HUNTING' | 'KITING' | 'RESOURCE_RUN' | 'LAST_STAND';
export type Position = [number, number];

export interface Target {
    pos: Position;
    type: string;
    time: number;
    movement?: Position;
    id?: string;
}
