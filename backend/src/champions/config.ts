/**
 * Configuration et constantes pour IronFortress
 */

export const CONFIG = {
    // Distances (relatives, issues du scan radar)
    LASER_MAX_RANGE: 100,
    TORPEDO_MAX_RANGE: 200,
    IEM_MAX_RANGE: 240,
    DANGER_ZONE: 40,
    COMFORT_ZONE: 80,
    RESOURCE_GRAB_RANGE: 60,

    // Seuils d'énergie (CRITIQUEMENT OPTIMISÉS)
    ENERGY_CRITICAL: 8,          // Seuil minimum pour rester actif
    ENERGY_LOW: 20,              // Pas d'attaque, économiser l'énergie
    ENERGY_COMFORTABLE: 40,      // Autoriser attaques simples (torpille)
    ENERGY_SEEK_RESOURCE: 25,    // Chercher ressources si en dessous
    ENERGY_FOR_SCAN: 6,          // Minimum pour faire un scan
    ENERGY_SCAN_PRIORITY: 20,    // Faire priorité aux scans

    // Seuils HP
    HP_CRITICAL: 15,
    HP_LOW: 35,
    HP_KITE_THRESHOLD: 45,

    // Mouvement (RÉDUIT pour économiser énergie)
    MOVE_MAX: 90,
    PATROL_STEP: 10,             // Réduit de 25 → 10 (économise ~40%)
    EVASION_AMPLITUDE: 8,        // Réduit de 15 → 8 (économise ~47%)
    COMBAT_MOVE_FORCE: 15,       // Pour le combat uniquement

    // Timing (AUGMENTÉ pour moins d'actions)
    TICK_RATE: 1500,             // Augmenté de 450ms → 1500ms (3x moins de décisions)
    SCAN_INTERVAL: 3000,         // Scan toutes les 3s (pas 2.5s)
    TARGET_EXPIRY: 6000,
    PASSIVE_EXPIRY: 4000,
};

export const COST = {
    move: 5,
    scan_radar: 5,
    fire_torpedo: 10,
    drop_mine: 10,
    fire_iem: 30,
    fire_laser: 50,
};
