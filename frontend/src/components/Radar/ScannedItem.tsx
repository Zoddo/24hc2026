import React from 'react';
import { ScannedObject } from '../../types/game.types';

interface Props {
    obj: ScannedObject;
    onSelectTarget?: () => void;
}

const ScannedItemComponent: React.FC<Props> = ({ obj, onSelectTarget }) => {
    const CELL_SIZE = 40;
    
    // dx and dy (relatif au vaisseau, le vaisseau est à 0,0)
    const [dx, dy] = obj.position;
    
    const left = `calc(50% + ${dx * CELL_SIZE}px)`;
    const top = `calc(50% + ${dy * CELL_SIZE}px)`;

    const getStyle = () => {
        switch (obj.what) {
            case 'vessel': return 'bg-red-500 border-red-400 text-red-100 shadow-[0_0_10px_#ef4444] animate-pulse';
            case 'asteroid': return 'bg-orange-800 border-orange-600 text-orange-200 shadow-[0_0_10px_#9a3412]';
            case 'mine': return 'bg-yellow-400 border-yellow-200 text-yellow-900 shadow-[0_0_15px_#fbbf24_,_inset_0_0_8px_#fbbf24]';
            case 'torpedo': return 'bg-purple-500 border-purple-300 text-white shadow-[0_0_10px_#a855f7]';
            case 'resource': return 'bg-emerald-500 border-emerald-300 text-emerald-900 shadow-[0_0_10px_#10b981]';
            case 'explosion': return 'bg-red-600 border-yellow-400 text-yellow-100 shadow-[0_0_20px_#ef4444] z-20';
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
            case 'explosion': return '💥';
            case 'iem': return '';
            case 'missile': return '';
            case 'laser': return '';
            default: return '?';
        }
    };

    // Calcul de l'angle (en degrés) pour la flèche de direction, en fonction du vecteur dx, dy de mouvement
    const getRotationAngle = () => {
        if (!obj.lastMovement) return 0;
        const [mx, my] = obj.lastMovement;
        // Math.atan2 retourne l'angle en radians par rapport à l'axe X (droite).
        // On convertit en degrés. 0 deg = droite, 90 deg = bas, etc.
        const angle = Math.atan2(my, mx) * (180 / Math.PI);
        return angle;
    };

    // Calcul de l'angle depuis le centre (0,0) vers l'objet pour orienter les lasers/missiles
    const getOriginAngle = () => {
        return Math.atan2(dy, dx) * (180 / Math.PI);
    };

    const getAttackAngle = () => {
        if (obj.lastMovement) {
            const [mx, my] = obj.lastMovement;
            return Math.atan2(my, mx) * (180 / Math.PI);
        }
        return getOriginAngle();
    };

    if (obj.what === 'laser') {
        const angle = getAttackAngle();
        // Distance du laser = sqrt(dx² + dy²)
        const distance = Math.sqrt(dx * dx + dy * dy) * CELL_SIZE;
        return (
            <div 
                key={obj.timestamp}
                className="absolute z-10 pointer-events-none"
                style={{
                    left: '50%',
                    top: '50%',
                    transform: `translate(-50%, -50%) rotate(${angle}deg)`,
                }}
            >
                <div 
                    className="bg-red-500 shadow-[0_0_20px_#ef4444] origin-left animate-weapon-fade"
                    style={{
                        position: 'absolute',
                        left: 0,
                        top: '50%',
                        width: `${distance}px`,
                        height: '4px',
                        transform: 'translateY(-50%)',
                        animationDuration: `${obj.scanInterval}ms`
                    }}
                />
            </div>
        );
    }

    if (obj.what === 'iem') {
        // IEM : trait partant du vaisseau, explosion à la cible
        const distance = Math.sqrt(dx * dx + dy * dy) * CELL_SIZE;
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);
        const explosionSize = Math.max(400, distance * 1.5);
        
        return (
            <>
                {/* Trait d'événement IEM du vaisseau à la cible */}
                <div 
                    key={`${obj.timestamp}-trail`}
                    className="absolute z-10 pointer-events-none animate-weapon-fade"
                    style={{
                        left: '50%',
                        top: '50%',
                        width: `${distance}px`,
                        height: '2px',
                        backgroundColor: '#06b6d4',
                        boxShadow: '0 0 20px #06b6d4',
                        transform: `translate(-50%, -50%) rotate(${angle}deg)`,
                        transformOrigin: 'left center',
                        animationDuration: `${obj.scanInterval * 0.6}ms`
                    }}
                />
                {/* Explosion à la position cible */}
                <div 
                    key={`${obj.timestamp}-boom`}
                    className="absolute z-10 rounded-full border-cyan-400 shadow-[0_0_50px_#06b6d4] pointer-events-none animate-shockwave"
                    style={{
                        left: `calc(50% + ${dx * CELL_SIZE}px)`,
                        top: `calc(50% + ${dy * CELL_SIZE}px)`,
                        width: `${explosionSize}px`,
                        height: `${explosionSize}px`,
                        transform: 'translate(-50%, -50%)',
                        animationDuration: `${obj.scanInterval}ms`,
                        animationDelay: `${obj.scanInterval * 0.5}ms`
                    }}
                />
            </>
        );
    }

    if (obj.what === 'missile') {
        const angle = getAttackAngle();
        const distance = Math.sqrt(dx * dx + dy * dy) * CELL_SIZE;
        return (
            <>
                {/* Missile en vol */}
                <div 
                    key={`${obj.timestamp}-missile`}
                    className="absolute z-20 pointer-events-none"
                    style={{
                        left: '50%',
                        top: '50%',
                        transform: `translate(-50%, -50%) rotate(${angle}deg)`,
                    }}
                >
                    <div 
                        className="animate-missile-fly"
                        style={{
                            animationDuration: `${obj.scanInterval}ms`,
                            '--missile-dist': `${distance}px`
                        } as React.CSSProperties}
                    >
                        <div 
                            className="bg-orange-600 border border-red-500 shadow-[0_0_15px_#f97316] rounded-[4px_12px_12px_4px]"
                            style={{
                                width: '30px', 
                                height: '10px',
                                transform: 'translateY(-50%)'
                            }}
                        />
                    </div>
                </div>
                
                {/* Explosion d'impact à la position cible */}
                <div 
                    key={`${obj.timestamp}-explosion`}
                    className="absolute z-20 pointer-events-none animate-missile-explosion"
                    style={{
                        left: `calc(50% + ${dx * CELL_SIZE}px)`,
                        top: `calc(50% + ${dy * CELL_SIZE}px)`,
                        transform: 'translate(-50%, -50%)',
                        width: '80px',
                        height: '80px',
                        borderRadius: '50%',
                        backgroundColor: 'rgba(255, 107, 53, 0.8)',
                        boxShadow: '0 0 30px #f97316',
                        animationDuration: `${obj.scanInterval * 0.3}ms`,
                        animationDelay: `${obj.scanInterval * 0.9}ms`
                    }}
                />
            </>
        );
    }

    return (
        <div
            // key={obj.timestamp} force le React component à se remonter quand le timestamp change, relançant l'animation !
            key={obj.timestamp}
            onClick={() => {
                if (onSelectTarget && ['vessel', 'asteroid', 'resource'].includes(obj.what)) {
                    onSelectTarget();
                }
            }}
            className={`absolute flex items-center justify-center border-2 ${obj.what === 'mine' ? 'animate-mine-armed' : obj.what === 'explosion' ? 'animate-explosion' : 'animate-scan-fade'} ${getStyle()} ${['vessel', 'asteroid', 'resource'].includes(obj.what) ? 'cursor-pointer hover:shadow-[0_0_20px_rgba(0,255,0,0.6)]' : ''}`}
            style={{ 
                left, 
                top,
                width: `${CELL_SIZE - 6}px`,
                height: `${CELL_SIZE - 6}px`,
                borderRadius: obj.what === 'asteroid' ? '50%' : '6px',
                animationDuration: `${obj.scanInterval}ms`, // Dynamiquement appliqué basé sur le hello payload
                transform: 'translate(-50%, -50%)',
                transition: 'box-shadow 0.2s ease'
            }}
            title={`${obj.what.toUpperCase()} at [${dx}, ${dy}]`}
        >
            {/* Icône du vaisseau */}
            <span className="text-[7px] font-normal opacity-90 select-none">
                {getIcon()}
            </span>

            {/* Flèche directionnelle, affichée seulement si on a un lastMovement (déplacement traqué) */}
            {obj.what === 'vessel' && obj.lastMovement && (
                <div 
                    className="absolute w-full h-full flex items-center justify-center"
                    style={{ transform: `rotate(${getRotationAngle()}deg)` }}
                >
                    {/* La flèche pointe toujours vers la "droite" absolue du conteneur tourné, 
                        donc on la décale vers l'extérieur du composant */}
                    <div className="absolute right-[-14px] w-0 h-0 
                                  border-t-[4px] border-t-transparent 
                                  border-b-[4px] border-b-transparent 
                                  border-l-[6px] border-l-red-500 opacity-80" 
                    />
                </div>
            )}
        </div>
    );
};

export const ScannedItem = React.memo(ScannedItemComponent);
