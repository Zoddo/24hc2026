import React, { useState, useMemo } from 'react';
import { useGameWebSocket } from '../../hooks/useGameWebSocket';
import { ConnectionStatus } from './ConnectionStatus';
import { Canvas3DView } from '../Radar/Canvas3DView';
import { Sidebar } from '../Sidebar/Sidebar';

export const Dashboard: React.FC = () => {
    // La logique WebSocket est séparée de l'UI grâce à ce hook
    const { status, gameState, sendCommand, addLocalEffect } = useGameWebSocket();
    
    // État pour la cible sélectionnée
    const [selectedTarget, setSelectedTarget] = useState<{ x: number; y: number; z: number; type: 'attack' | 'move'; vesselName?: string } | null>(null);

    // Détermine le format de la grille en fonction du nombre de vaisseaux (1 à 6)
    const getGridClass = (count: number) => {
        if (count === 1) return 'grid-cols-1 grid-rows-1';
        if (count === 2) return 'grid-cols-2 grid-rows-1';
        if (count <= 4) return 'grid-cols-2 grid-rows-2';
        return 'grid-cols-3 grid-rows-2'; // 5 ou 6 vaisseaux
    };

    const vesselCount = gameState?.vessels?.length || 0;

    // Mémoriser les objets scannés filtrés pour éviter les re-rendus inutiles
    const filteredScannedObjects = useMemo(() => {
        if (!gameState?.vessels || !gameState?.scannedObjects) return {};
        const result: Record<string, typeof gameState.scannedObjects> = {};
        for (const vessel of gameState.vessels) {
            result[vessel.name] = gameState.scannedObjects.filter(o => o.scannedBy === vessel.name);
        }
        return result;
    }, [gameState?.vessels, gameState?.scannedObjects]);

    return (
        <div className="flex w-screen h-screen bg-[#050505] text-gray-100 font-sans selection:bg-cyan-900 selection:text-white overflow-hidden">
            
            {/* Conteneur principal qui se rétrécit quand la sidebar s'ouvre */}
            <div className={`flex-1 relative transition-all duration-300 ${vesselCount > 0 ? 'grid gap-6 bg-cyan-900/20 p-4 ' + getGridClass(vesselCount) : 'flex'}`}>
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
                        <div
                            key={v.name}
                            className="border-2 border-cyan-700/60 rounded-lg overflow-hidden shadow-[0_0_15px_rgba(6,182,212,0.3)] backdrop-blur-sm bg-black/40 hover:border-cyan-500/80 hover:shadow-[0_0_25px_rgba(6,182,212,0.5)] transition-all duration-300"
                        >
                            <Canvas3DView 
                                vessel={v} 
                                scannedObjects={filteredScannedObjects[v.name] || []} 
                                tick={gameState.tick}
                                onSelectTarget={(x, y, z, type, vesselName) => setSelectedTarget({ x, y, z, type, vesselName })}
                            />
                        </div>
                    ))
                )}

                {/* Floating Header */}
                <header className="absolute top-0 left-0 w-full p-6 flex justify-end items-start pointer-events-none z-20">
                    <div className="pointer-events-auto">
                        <ConnectionStatus status={status} />
                    </div>
                </header>
            </div>

            {/* Sidebar Coulissante à Droite dans le flex layout */}
            <Sidebar gameState={gameState} sendCommand={sendCommand} addLocalEffect={addLocalEffect} selectedTarget={selectedTarget} />
            
        </div>
    );
};
