import React from 'react';
import { GameState } from '../../types/game.types';
import { Vessel } from './Vessel';

interface Props {
    gameState: GameState | null;
}

export const RadarView: React.FC<Props> = ({ gameState }) => {
    if (!gameState) {
        return (
            <div className="absolute inset-0 bg-[#050505] flex items-center justify-center">
                <div className="text-cyan-600 font-mono animate-pulse tracking-widest text-lg z-10">
                    [ ACQUIRING RADAR SIGNAL... ]
                </div>
            </div>
        );
    }

    return (
        <div className="absolute inset-0 bg-[#050505] overflow-hidden">
            {/* Grid Background torique */}
            <div className="absolute inset-0 opacity-20 pointer-events-none" 
                 style={{
                     backgroundImage: 'linear-gradient(#06b6d4 1px, transparent 1px), linear-gradient(90deg, #06b6d4 1px, transparent 1px)',
                     backgroundSize: '40px 40px'
                 }}
            />
            
            {/* Toric Wrap Indicator (Glow aux bords pour montrer la boucle spatiale) */}
            <div className="absolute inset-0 shadow-[inset_0_0_150px_rgba(6,182,212,0.1)] pointer-events-none" />

            {/* Radar Content : Affichage pur des vaisseaux */}
            <div className="relative w-full h-full">
                {gameState.vessels.map((v) => (
                    <Vessel 
                        key={v.id} 
                        vessel={v} 
                        mapWidth={gameState.mapWidth} 
                        mapHeight={gameState.mapHeight} 
                    />
                ))}
            </div>

            {/* HUD Overlay d'infos (placé en bas à gauche pour ne pas gêner la sidebar à droite) */}
            <div className="absolute bottom-6 left-6 text-cyan-500 font-mono text-sm bg-black/60 px-4 py-2 rounded-lg border border-cyan-900/50 backdrop-blur-md shadow-lg pointer-events-none">
                TICK: <span className="text-white font-bold">{gameState.tick}</span>
            </div>
        </div>
    );
};
