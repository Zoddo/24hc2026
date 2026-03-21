import React from 'react';
import { ScannedObject } from '../../types/game.types';

interface Props {
    obj: ScannedObject;
}

export const ScannedItem: React.FC<Props> = ({ obj }) => {
    const CELL_SIZE = 40;
    
    // dx and dy (relatif au vaisseau, le vaisseau est à 0,0)
    const [dx, dy] = obj.position;
    
    const left = `calc(50% + ${dx * CELL_SIZE}px)`;
    const top = `calc(50% + ${dy * CELL_SIZE}px)`;

    const getStyle = () => {
        switch (obj.what) {
            case 'vessel': return 'bg-red-500 border-red-400 text-red-100 shadow-[0_0_10px_#ef4444] animate-pulse';
            case 'asteroid': return 'bg-orange-800 border-orange-600 text-orange-200 shadow-[0_0_10px_#9a3412]';
            case 'mine': return 'bg-yellow-500 border-yellow-300 text-yellow-900 shadow-[0_0_10px_#eab308]';
            case 'torpedo': return 'bg-purple-500 border-purple-300 text-white shadow-[0_0_10px_#a855f7]';
            case 'resource': return 'bg-emerald-500 border-emerald-300 text-emerald-900 shadow-[0_0_10px_#10b981]';
            default: return 'bg-gray-500 border-gray-400';
        }
    };

    const getIcon = () => {
        switch (obj.what) {
            case 'vessel': return 'V';
            case 'asteroid': return 'A';
            case 'mine': return 'M';
            case 'torpedo': return 'T';
            case 'resource': return 'R';
            default: return '?';
        }
    };

    return (
        <div
            // key={obj.timestamp} force le React component à se remonter quand le timestamp change, relançant l'animation !
            key={obj.timestamp}
            className={`absolute flex items-center justify-center transform -translate-x-1/2 -translate-y-1/2 border-2 animate-scan-fade ${getStyle()}`}
            style={{ 
                left, 
                top,
                width: `${CELL_SIZE - 6}px`,
                height: `${CELL_SIZE - 6}px`,
                borderRadius: obj.what === 'asteroid' ? '50%' : '6px',
                animationDuration: `${obj.scanInterval}ms` // Dynamiquement appliqué basé sur le hello payload
            }}
            title={`${obj.what.toUpperCase()} at [${dx}, ${dy}]`}
        >
            <span className="text-[12px] font-bold opacity-90 select-none">
                {getIcon()}
            </span>
        </div>
    );
};
