import React from 'react';
import { Vessel as VesselType } from '../../types/game.types';

interface Props {
    vessel: VesselType;
    mapWidth: number;
    mapHeight: number;
}

export const Vessel: React.FC<Props> = ({ vessel, mapWidth, mapHeight }) => {
    // Calcul de la position relative pour un univers torique (pourcentages)
    const left = `${(vessel.position.x / mapWidth) * 100}%`;
    const top = `${(vessel.position.y / mapHeight) * 100}%`;

    const getVesselStyle = () => {
        switch (vessel.type) {
            case 'SCOUT': 
                return 'bg-cyan-400 shadow-[0_0_12px_#22d3ee] w-2 h-2';
            case 'FIGHTER': 
                return 'bg-orange-500 shadow-[0_0_12px_#f97316] w-3 h-3';
            case 'CRUISER': 
                return 'bg-purple-600 shadow-[0_0_15px_#9333ea] w-4 h-4';
            default: 
                return 'bg-white w-2 h-2';
        }
    };

    return (
        <div
            className={`absolute rounded-full transform -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${getVesselStyle()}`}
            style={{ left, top }}
            title={`ID: ${vessel.id} | Type: ${vessel.type} | HP: ${vessel.health}`}
        />
    );
};
