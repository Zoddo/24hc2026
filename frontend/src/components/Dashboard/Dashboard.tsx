import React from 'react';
import { useGameWebSocket } from '../../hooks/useGameWebSocket';
import { ConnectionStatus } from './ConnectionStatus';
import { RadarView } from '../Radar/RadarView';
import { Sidebar } from '../Sidebar/Sidebar';

export const Dashboard: React.FC = () => {
    // La logique WebSocket est séparée de l'UI grâce à ce hook
    const { status, gameState, sendCommand } = useGameWebSocket();

    return (
        <div className="flex w-screen h-screen bg-[#050505] text-gray-100 font-sans selection:bg-cyan-900 selection:text-white overflow-hidden">
            
            {/* Conteneur principal qui se rétrécit quand la sidebar s'ouvre */}
            <div className="flex-1 relative transition-all duration-300">
                <RadarView gameState={gameState} />

                {/* Floating Header */}
                <header className="absolute top-0 left-0 w-full p-6 flex justify-between items-start pointer-events-none z-10">
                    <div className="pointer-events-auto bg-black/60 backdrop-blur-md p-4 rounded-xl border border-gray-800 shadow-[0_10px_30px_rgba(0,0,0,0.8)]">
                        <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-500 tracking-tighter uppercase drop-shadow-sm leading-none">
                            Space Ants
                        </h1>
                        <p className="text-[10px] font-mono text-gray-400 tracking-widest mt-2 uppercase">
                            Fleet Command Interface // v1.1.0
                        </p>
                    </div>
                    
                    <div className="pointer-events-auto">
                        <ConnectionStatus status={status} />
                    </div>
                </header>
            </div>

            {/* Sidebar Coulissante à Droite dans le flex layout */}
            <Sidebar gameState={gameState} sendCommand={sendCommand} />
            
        </div>
    );
};
