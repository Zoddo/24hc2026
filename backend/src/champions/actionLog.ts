/**
 * Système de log dédié aux actions principales du champion
 * Enregistre : Scan, Mouvement, Tirs (Missile, IEM, Laser)
 */

import * as fs from 'fs';
import * as path from 'path';

// Utiliser un chemin absolu qui fonctionne dans Docker
const LOG_DIR = '/app/logs';
const LOG_FILE = path.join(LOG_DIR, 'IronFortress-actions.log');

// Créer le répertoire de logs s'il n'existe pas
try {
    if (!fs.existsSync(LOG_DIR)) {
        fs.mkdirSync(LOG_DIR, { recursive: true });
    }
} catch (err) {
    console.error(`Failed to create logs directory: ${err}`);
}

/**
 * Formate l'heure actuelle en HH:MM:SS
 */
function getTimeHHMMSS(): string {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    return `${h}:${m}:${s}`;
}

/**
 * Log une action principale
 */
export function logAction(action: string, details: string = ''): void {
    const time = getTimeHHMMSS();
    const line = `[${time}] ${action}${details ? ' - ' + details : ''}\n`;
    
    try {
        fs.appendFileSync(LOG_FILE, line);
    } catch (err) {
        console.error(`Failed to write to action log: ${err}`);
    }
}

/**
 * Log un scan radar
 */
export function logScan(): void {
    logAction('SCAN');
}

/**
 * Log un mouvement réussi
 */
export function logMove(direction: [number, number, number]): void {
    logAction('MOVE_OK', `direction=[${direction[0]},${direction[1]},${direction[2]}]`);
}

/**
 * Log un mouvement échoué
 */
export function logMoveFailed(direction: [number, number, number], reason: string = 'blocked'): void {
    logAction('MOVE_FAIL', `direction=[${direction[0]},${direction[1]},${direction[2]}] reason=${reason}`);
}

/**
 * Log un tir de missile/torpille
 */
export function logTorpedo(direction: [number, number, number]): void {
    logAction('TORPEDO', `direction=[${direction[0]},${direction[1]},${direction[2]}]`);
}

/**
 * Log un tir de laser
 */
export function logLaser(direction: [number, number, number]): void {
    logAction('LASER', `direction=[${direction[0]},${direction[1]},${direction[2]}]`);
}

/**
 * Log un tir d'IEM
 */
export function logIEM(direction: [number, number, number]): void {
    logAction('IEM', `direction=[${direction[0]},${direction[1]},${direction[2]}]`);
}

/**
 * Log un dépôt de mine
 */
export function logMine(delay: number): void {
    logAction('MINE', `delay=${delay}s`);
}
