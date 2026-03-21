// Calcul de la distance la plus courte dans un tore (carte bouclée)
export const getToricDistance = (x1: number, y1: number, x2: number, y2: number, width: number, height: number): number => {
    let dx = Math.abs(x2 - x1);
    let dy = Math.abs(y2 - y1);
    
    // Traverser la bordure est plus rapide ?
    if (dx > width / 2) dx = width - dx;
    if (dy > height / 2) dy = height - dy;
    
    return Math.sqrt(dx * dx + dy * dy);
};

// Ramène une coordonnée dans les limites de la carte
export const wrapCoordinate = (val: number, max: number): number => {
    return ((val % max) + max) % max;
};
