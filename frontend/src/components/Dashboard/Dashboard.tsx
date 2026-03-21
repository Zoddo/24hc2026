import React from 'react';
import { useGameWebSocket } from '../../hooks/useGameWebSocket';
import { ConnectionStatus } from './ConnectionStatus';
import { RadarView } from '../Radar/RadarView';
import { Sidebar } from '../Sidebar/Sidebar';

export const Dashboard: React.FC = () => {
    // La logique WebSocket est séparée de l'UI grâce à ce hook
    const { status, gameState, sendCommand } = useGameWebSocket();

    // Détermine le format de la grille en fonction du nombre de vaisseaux (1 à 6)
    const getGridClass = (count: number) => {
        if (count === 1) return 'grid-cols-1 grid-rows-1';
        if (count === 2) return 'grid-cols-2 grid-rows-1';
        if (count <= 4) return 'grid-cols-2 grid-rows-2';
        return 'grid-cols-3 grid-rows-2'; // 5 ou 6 vaisseaux
    };

    const vesselCount = gameState?.vessels?.length || 0;

    return (
        <div className="flex w-screen h-screen bg-[#050505] text-gray-100 font-sans selection:bg-cyan-900 selection:text-white overflow-hidden">
            
            {/* Conteneur principal qui se rétrécit quand la sidebar s'ouvre */}
            <div className={`flex-1 relative transition-all duration-300 ${vesselCount > 0 ? 'grid gap-1 bg-cyan-900/20 ' + getGridClass(vesselCount) : 'flex'}`}>
                {!gameState || vesselCount === 0 ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#050505] w-full h-full">
                        <div className="absolute inset-0 opacity-20 pointer-events-none" 
                             style={{ backgroundImage: 'linear-gradient(#06b6d4 1px, transparent 1px), linear-gradient(90deg, #06b6d4 1px, transparent 1px)', backgroundSize: '40px 40px', backgroundPosition: 'calc(50% - 20px) calc(50% - 20px)' }} />
                        <div className="bg-black/80 border border-cyan-900 px-6 py-4 rounded-xl shadow-[0_0_20px_rgba(6,182,212,0.2)] backdrop-blur-md z-10">
                            <div className="text-cyan-500 font-mono animate-pulse tracking-widest text-lg flex items-center gap-3">
                                <span className="w-3 h-3 bg-cyan-500 rounded-full animate-ping" />
                                [ ACQUIRING RADAR SIGNAL... ]
                            </div>
                        </div>
                    </div>
                ) : (
                    gameState.vessels.map(v => (
                        <RadarView 
                            key={v.name} 
                            vessel={v} 
                            scannedObjects={(gameState.scannedObjects || []).filter(o => o.scannedBy === v.name)} 
                            tick={gameState.tick} 
                        />
                    ))
                )}

                {/* Floating Header */}
                <header className="absolute top-0 left-0 w-full p-6 flex justify-center pointer-events-none z-20">
                    <div className="pointer-events-auto bg-black/60 backdrop-blur-md p-4 rounded-xl border border-gray-800 shadow-[0_10px_30px_rgba(0,0,0,0.8)] flex flex-col items-center">
                        <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-500 tracking-tighter uppercase drop-shadow-sm leading-none">
                            Space Ants
                        </h1>
                        <p className="text-[10px] font-mono text-gray-400 tracking-widest mt-2 uppercase">
                            Fleet Command Interface // v1.1.0
                        </p>
                    </div>
                </header>
                
                <div className="absolute top-6 right-6 z-20 pointer-events-auto">
                    <ConnectionStatus status={status} />
                </div>
            </div>

            {/* Sidebar Coulissante à Droite dans le flex layout */}
            <Sidebar gameState={gameState} sendCommand={sendCommand} />
            
        </div>
    );
};
