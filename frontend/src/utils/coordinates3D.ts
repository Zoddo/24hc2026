import { Position3D } from '../types/game.types';

/**
 * Calcul de la distance la plus courte dans un tore 3D
 * (la carte wrappe en x, y ET z)
 */
export const getToricDistance3D = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    width: number,
    height: number,
    depth: number
): number => {
    let dx = Math.abs(x2 - x1);
    let dy = Math.abs(y2 - y1);
    let dz = Math.abs(z2 - z1);

    // Traverser la bordure est plus rapide ?
    if (dx > width / 2) dx = width - dx;
    if (dy > height / 2) dy = height - dy;
    if (dz > depth / 2) dz = depth - dz;

    return Math.sqrt(dx * dx + dy * dy + dz * dz);
};

/**
 * Ramène une coordonnée dans les limites de la carte 3D
 */
export const wrapCoordinate3D = (val: number, max: number): number => {
    return ((val % max) + max) % max;
};

/**
 * Ramène un vecteur [x, y, z] dans les limites du tore 3D
 */
export const wrapPosition3D = (
    pos: Position3D,
    width: number,
    height: number,
    depth: number
): Position3D => {
    return [
        wrapCoordinate3D(pos[0], width),
        wrapCoordinate3D(pos[1], height),
        wrapCoordinate3D(pos[2], depth)
    ];
};

/**
 * Projection isométrique 2D d'un point 3D pour affichage sur canvas 2D
 * Formule classique isométrique
 */
export const project3DToIsometric = (
    x: number,
    y: number,
    z: number,
    centerX: number = 0,
    centerY: number = 0,
    scale: number = 1
): [number, number] => {
    // Projection isométrique standard
    const screenX = (x - y) * scale + centerX;
    const screenY = (x + y) * 0.5 - z * 0.5 * scale + centerY;
    return [screenX, screenY];
};

/**
 * Projection en persepctive simple 3D (vue top-down légèrement en angle)
 */
export const project3DTo2D = (
    x: number,
    y: number,
    z: number,
    centerX: number = 0,
    centerY: number = 0,
    scale: number = 1,
    cameraAngle: number = 0.5 // En radians
): [number, number] => {
    // Rotation d'angle de vue (donne une perspective)
    const cosA = Math.cos(cameraAngle);
    const sinA = Math.sin(cameraAngle);
    
    const rotX = x * cosA - z * sinA;
    const rotZ = x * sinA + z * cosA;
    
    // Projection orthographique
    const screenX = rotX * scale + centerX;
    const screenY = (y - rotZ * 0.5) * scale + centerY;
    
    return [screenX, screenY];
};

/**
 * Calcule la "profondeur" d'un point 3D pour le tri des éléments (z-sorting)
 */
export const calculateDepth = (x: number, y: number, z: number): number => {
    // Plus la valeur est grande, plus l'objet est "derrière"
    return z + y * 0.5 + x * 0.1;
};

/**
 * Applique une rotation 3D à un point autour des axes Y et Z
 * rotY: rotation autour de l'axe Y (en radians)
 * rotZ: rotation autour de l'axe Z (en radians)
 */
export const rotate3D = (
    x: number,
    y: number,
    z: number,
    rotY: number,
    rotZ: number
): [number, number, number] => {
    // Rotation autour de l'axe Y (horizontal)
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;

    // Rotation autour de l'axe Z (vertical)
    const cosZ = Math.cos(rotZ);
    const sinZ = Math.sin(rotZ);
    const x2 = x1 * cosZ - y * sinZ;
    const y2 = x1 * sinZ + y * cosZ;

    return [x2, y2, z1];
};
