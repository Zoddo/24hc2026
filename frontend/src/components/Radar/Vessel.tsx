import React from 'react';
import { Vessel as VesselType } from '../../types/game.types';

interface Props {
    vessel: VesselType;
    mapWidth: number;
    mapHeight: number;
}

export const Vessel: React.FC<Props> = ({ vessel }) => {
    const CELL_SIZE = 40; // Correspond à la taille de la grille dans RadarView (40px 40px)

    // Si pas de position, on les centre, mais on les décale très légèrement avec un hash de leur nom 
    // pour qu'ils ne se superposent pas parfaitement au centre s'ils sont immobiles et sans coordonnées
    const nameHash = vessel.name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    
    // Position (gridX, gridY)
    let gridX = 0;
    let gridY = 0;

    if (vessel.position && Array.isArray(vessel.position)) {
        gridX = vessel.position[0];
        gridY = vessel.position[1];
    } else {
        // Offset artificiel si aucune position n'est connue
        gridX = (nameHash % 5) - 2; 
        gridY = ((nameHash * 2) % 5) - 2;
    }

    // Centrage exact sur la case (50% = centre de l'écran, ensuite on décale d'une case entière)
    const left = `calc(50% + ${gridX * CELL_SIZE}px)`;
    const top = `calc(50% + ${gridY * CELL_SIZE}px)`;

    const getVesselStyle = () => {
        // En fonction du type ou si en combat
        if (vessel.inBattle) {
            return 'bg-red-500 shadow-[0_0_15px_#ef4444] animate-pulse z-10';
        }

        switch (vessel.type) {
            case 'SCOUT': 
                return 'bg-cyan-400 shadow-[0_0_12px_#22d3ee]';
            case 'FIGHTER': 
                return 'bg-orange-500 shadow-[0_0_12px_#f97316]';
            case 'CRUISER': 
                return 'bg-purple-600 shadow-[0_0_15px_#9333ea]';
            default: 
                return 'bg-green-400 shadow-[0_0_10px_#4ade80]'; // Default
        }
    };

    return (
        <div
            className={`absolute flex items-center justify-center transform -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${getVesselStyle()}`}
            style={{ 
                left, 
                top,
                width: `${CELL_SIZE - 4}px`, // Remplit la case - 4px pour garder un petit contour
                height: `${CELL_SIZE - 4}px`,
                borderRadius: '8px' // Fait un carré arrondi (style Sci-Fi Case)
            }}
            title={`Name: ${vessel.name} | HP: ${vessel.hp} | Stats: [${vessel.stats.join(',')}]`}
        >
            <span className="text-[10px] font-bold text-black opacity-80 select-none">
                {vessel.name.substring(vessel.name.length - 2).toUpperCase()}
            </span>
        </div>
    );
};
