import React from 'react';
import { Vessel as VesselType } from '../../types/game.types';

interface Props {
    vessel: VesselType;
    mapWidth?: number;
    mapHeight?: number;
    isCenter?: boolean;
}

export const Vessel: React.FC<Props> = ({ vessel, isCenter }) => {
    const CELL_SIZE = 40; // Correspond à la taille de la grille dans RadarView (40px 40px)

    // Position (gridX, gridY)
    let gridX = 0;
    let gridY = 0;

    if (isCenter) {
        // Le vaisseau principal est toujours parfaitement au centre de son radar (0, 0 relatif)
        gridX = 0;
        gridY = 0;
    } else if (vessel.position && Array.isArray(vessel.position)) {
        gridX = vessel.position[0];
        gridY = vessel.position[1];
    } else {
        // Offset artificiel si aucune position n'est connue et ce n'est pas le centre
        const nameHash = vessel.name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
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
                return 'bg-green-400 shadow-[0_0_10px_#4ade80] z-20'; // Default
        }
    };

    // Logique d'animation des propulseurs au "Move"
    const hasRecentMove = vessel.lastAction?.type === 'move' && (Date.now() - vessel.lastAction.timestamp < 1000);
    const moveAngle = vessel.lastAction?.type === 'move' 
        ? Math.atan2(vessel.lastAction.dy || 0, vessel.lastAction.dx || 0) * (180 / Math.PI)
        : 0;
    
    // Logique d'erreur de mouvement
    const hasRecentError = vessel.lastError?.type === 'move_aborded' && (Date.now() - vessel.lastError.timestamp < 1500);
    
    // Logique de destruction du vaisseau
    const isDestroyed = vessel.destroyed !== undefined;
    
    // Calcul du pourcentage de HP (en supposant HP max = 100)
    const maxHp = 100;
    const hpPercent = Math.max(0, Math.min(100, (vessel.hp / maxHp) * 100));
    
    // Couleur de la barre de HP selon le % restant
    const getHpBarColor = () => {
        if (hpPercent > 50) return '#4ade80'; // Vert
        if (hpPercent > 20) return '#eab308'; // Jaune
        return '#ef4444'; // Rouge
    };
    
    // Affichage des dimensions supplémentaires (Z, W)
    const extraDimensions = vessel.position && vessel.position.length > 2 
        ? ` | Z: ${vessel.position[2]}${vessel.position.length > 3 ? ` | W: ${vessel.position[3]}` : ''}`
        : '';

    return (
        <div
            className={`absolute flex items-center justify-center transform -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${isDestroyed ? 'opacity-40' : getVesselStyle()}`}
            style={{ 
                left, 
                top,
                width: `${CELL_SIZE - 4}px`,
                height: `${CELL_SIZE - 4}px`,
                borderRadius: '8px',
                ...(isDestroyed && {
                    backgroundColor: '#1a1a1a',
                    border: '2px solid #666',
                    filter: 'grayscale(100%)'
                })
            }}
            title={`Name: ${vessel.name} | HP: ${vessel.hp} | Stats: [${vessel.stats.join(',')}]${extraDimensions}`}
        >
            {/* Traînée de propulseur (jet de moteur) dans le sens inverse du mouvement */}
            {hasRecentMove && (
                <div 
                    key={`trail-${vessel.lastAction!.timestamp}`} 
                    className="absolute inset-0 flex items-center justify-center pointer-events-none z-0"
                    style={{ transform: `rotate(${moveAngle}deg)` }}
                >
                    <div className="absolute right-full w-10 h-3 bg-gradient-to-r from-transparent to-cyan-300 opacity-80 blur-[1px] animate-thrust-trail" 
                         style={{ marginRight: '6px', borderRadius: '4px 0 0 4px' }} 
                    />
                </div>
            )}

            {/* Aura de poussée du vaisseau */}
            {hasRecentMove && (
                <div 
                    key={`pulse-${vessel.lastAction!.timestamp}`}
                    className="absolute inset-0 rounded-lg border-2 border-cyan-200 animate-thrust-pulse pointer-events-none z-10"
                />
            )}

            {/* Erreur de déplacement */}
            {hasRecentError && (
                <div 
                    key={`error-${vessel.lastError!.timestamp}`}
                    className="absolute inset-0 rounded-lg border-2 border-red-500 pointer-events-none z-10 animate-pulse"
                    style={{
                        boxShadow: '0 0 10px rgba(239, 68, 68, 0.8), inset 0 0 8px rgba(239, 68, 68, 0.3)'
                    }}
                />
            )}

            {/* Destruction du vaisseau */}
            {isDestroyed && (
                <>
                    {/* Halo de destruction intense */}
                    <div 
                        key={`destroyed-glow-${vessel.destroyed!.timestamp}`}
                        className="absolute inset-0 rounded-lg pointer-events-none z-0"
                        style={{
                            boxShadow: '0 0 30px rgba(239, 68, 68, 0.9), inset 0 0 20px rgba(255, 100, 0, 0.6), 0 0 60px rgba(239, 68, 68, 0.5)',
                            animation: 'pulse 1s ease-in-out infinite'
                        }}
                    />
                    
                    {/* Bordure destructrice */}
                    <div 
                        key={`destroyed-border-${vessel.destroyed!.timestamp}`}
                        className="absolute inset-0 rounded-lg border-3 pointer-events-none z-10"
                        style={{
                            borderColor: 'rgb(239, 68, 68)',
                            boxShadow: '0 0 15px rgba(239, 68, 68, 1)',
                            animation: 'pulse 0.5s ease-in-out infinite'
                        }}
                    />
                    
                    {/* Texte DESTROYED */}
                    <div 
                        className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center flex-col"
                    >
                        <div className="text-4xl mb-1 scale-100" style={{
                            animation: 'pulse 0.8s ease-in-out infinite'
                        }}>
                            💥
                        </div>
                        <div className="text-[8px] font-black text-red-500 tracking-widest" style={{
                            textShadow: '0 0 10px rgba(239, 68, 68, 0.8), 0 0 4px rgba(255, 100, 0, 0.6)',
                            animation: 'pulse 1s ease-in-out infinite'
                        }}>
                            DESTROYED
                        </div>
                    </div>

                    {/* Éclats de destruction (particules) */}
                    <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden rounded-lg">
                        <div className="absolute w-1 h-1 bg-red-500 rounded-full" style={{
                            top: '30%', left: '20%',
                            animation: 'debris-spin-1 0.8s ease-out forwards'
                        }} />
                        <div className="absolute w-1 h-1 bg-orange-500 rounded-full" style={{
                            top: '70%', left: '80%',
                            animation: 'debris-spin-2 0.9s ease-out forwards'
                        }} />
                        <div className="absolute w-0.5 h-0.5 bg-yellow-400 rounded-full" style={{
                            top: '50%', left: '50%',
                            animation: 'debris-spin-3 1s ease-out forwards'
                        }} />
                    </div>
                </>
            )}
            
            {/* Barre de HP */}
            {!isDestroyed && (
                <div 
                    className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-10 h-1 bg-black/50 rounded-full border border-gray-600/50 pointer-events-none z-30 overflow-hidden"
                    title={`HP: ${vessel.hp}/${maxHp}`}
                >
                    <div 
                        className="h-full transition-all duration-300 rounded-full"
                        style={{
                            width: `${hpPercent}%`,
                            backgroundColor: getHpBarColor(),
                            boxShadow: `0 0 4px ${getHpBarColor()}`
                        }}
                    />
                </div>
            )}

            <span className="text-[10px] font-bold text-black opacity-80 select-none z-20">
                {vessel.name.substring(vessel.name.length - 2).toUpperCase()}
            </span>
        </div>
    );
};
