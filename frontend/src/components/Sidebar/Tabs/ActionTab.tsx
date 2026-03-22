import React, { useState, useEffect } from 'react';
import { GameState } from '../../../types/game.types';

interface Props {
    gameState: GameState | null;
    sendCommand: (cmd: unknown) => void;
    addLocalEffect: (vesselName: string, type: string, dx: number, dy: number, dz?: number) => void;
    selectedTarget?: { x: number; y: number; z: number; type: 'attack' | 'move'; vesselName?: string } | null;
}

export const ActionTab: React.FC<Props> = ({ gameState, sendCommand, addLocalEffect, selectedTarget }) => {
    const [commandStr, setCommandStr] = useState('');
    
    // States issus de Attack_view (3D support)
    const [attackState, setAttackState] = useState<{vessel: string, type: 'normal' | 'missile' | 'iem'} | null>(null);
    const [targetX, setTargetX] = useState('');
    const [targetY, setTargetY] = useState('');
    const [targetZ, setTargetZ] = useState(''); // Nouvel état pour Z
    
    // Remplir automatiquement les coordonnées quand une cible est sélectionnée
    useEffect(() => {
        if (selectedTarget) {
            if (selectedTarget.type === 'move') {
                // Remplir les coordonnées de déplacement pour le vaisseau qui a cliqué
                const vesselName = selectedTarget.vesselName;
                if (vesselName) {
                    setMoveVectors(prev => ({
                        ...prev,
                        [vesselName]: [Math.round(selectedTarget.x), Math.round(selectedTarget.y), Math.round(selectedTarget.z)]
                    }));
                }
            } else {
                // Remplir les coordonnées d'attaque
                setTargetX(String(Math.round(selectedTarget.x)));
                setTargetY(String(Math.round(selectedTarget.y)));
                setTargetZ(String(Math.round(selectedTarget.z)));
            }
        }
    }, [selectedTarget]);

    // State issu de main (3D support)
    const [moveVectors, setMoveVectors] = useState<Record<string, [number, number, number]>>({});
    
    // State pour les mines
    const [mineDelays, setMineDelays] = useState<Record<string, number>>({});

    const handleSend = (e: React.FormEvent) => {
        e.preventDefault();
        if (!commandStr.trim()) return;
        try {
            const cmdPayload = commandStr.trim().startsWith('{') 
                ? JSON.parse(commandStr) 
                : { type: 'RAW_COMMAND', payload: commandStr };
            sendCommand(cmdPayload);
            setCommandStr('');
        } catch (err) {
            console.error("Format JSON invalide");
        }
    };

    const handleMoveChange = (vesselName: string, index: 0 | 1 | 2, value: number) => {
        setMoveVectors(prev => {
            const current = prev[vesselName] || [0, 0, 0];
            const newVec: [number, number, number] = [...current] as [number, number, number];
            newVec[index] = isNaN(value) ? 0 : value;
            return { ...prev, [vesselName]: newVec };
        });
    };

    const handleSendMove = (vesselName: string) => {
        const vec = moveVectors[vesselName] || [0, 0, 0];
        sendCommand({
            name: vesselName,
            data: {
                type: "move",
                direction: vec
            }
        });
    };

    const handleDropMine = (vesselName: string) => {
        const delay = mineDelays[vesselName] ?? 3.0;
        sendCommand({
            name: vesselName,
            data: {
                type: "drop_mine",
                delay: delay
            }
        });
        // Ajouter une visualisation locale de la mine posée
        addLocalEffect(vesselName, 'mine', 0, 0);
    };

    return (
        <div className="flex-1 flex flex-col p-5 w-96 h-full">
            <h2 className="text-cyan-400 font-mono text-xl uppercase tracking-widest border-b border-cyan-900/50 pb-3 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-cyan-500 rounded-sm animate-pulse" />
                Fleet Control
            </h2>
            
            <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-2">
                {!gameState || !gameState.vessels || gameState.vessels.length === 0 ? (
                    <div className="text-gray-500 text-sm font-mono italic p-3 bg-black/40 rounded border border-gray-800">
                        No vessels detected.
                    </div>
                ) : (
                    gameState.vessels.map(v => {
                        const isVesselDead = v.destroyed !== undefined || v.hp <= 0;
                        return (
                        <div key={v.name} className={`bg-black/60 border rounded-lg p-3 flex flex-col gap-2 transition-colors ${isVesselDead ? 'border-gray-700/40 opacity-50' : v.inBattle ? 'border-red-900/40 hover:border-red-500/60 shadow-[inset_0_0_10px_rgba(239,68,68,0.1)]' : 'border-cyan-900/40 hover:border-cyan-500/60'}`}>
                            <div className="flex justify-between items-center border-b border-gray-800 pb-2">
                                <span className="text-cyan-300 font-bold text-sm tracking-wider flex items-center gap-2">
                                    {v.name}
                                    {isVesselDead ? <span className="w-1.5 h-1.5 bg-red-600 rounded-full animate-pulse" title="Vessel destroyed!" /> : v.inBattle && <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" title="In Battle!" />}
                                </span>
                                {isVesselDead ? <span className="text-[10px] uppercase text-red-600 bg-red-950 border border-red-700 px-2 py-0.5 rounded font-bold">DESTROYED</span> : v.type && <span className="text-[10px] uppercase text-gray-400 bg-gray-900 border border-gray-700 px-2 py-0.5 rounded">{v.type}</span>}
                            </div>
                            
                            {isVesselDead ? (
                                <div className="bg-red-950/30 border border-red-900/50 rounded p-3 text-center">
                                    <div className="text-red-500 font-mono text-sm font-bold">▼ VESSEL DESTROYED ▼</div>
                                    <div className="text-red-600 font-mono text-xs mt-1">{v.destroyed?.reason || 'Lost contact'}</div>
                                </div>
                            ) : (
                                <>
                            {/* Statistiques H.A.S.R */}
                            <div className="grid grid-cols-4 gap-1 mt-1">
                                <div className="flex flex-col items-center bg-gray-900/50 rounded py-1 border border-gray-800/80">
                                    <span className="text-[8px] text-green-500 font-bold">HP</span>
                                    <span className="text-white text-xs">{v.stats?.[0] ?? v.hp}</span>
                                </div>
                                <div className="flex flex-col items-center bg-gray-900/50 rounded py-1 border border-gray-800/80">
                                    <span className="text-[8px] text-red-500 font-bold">ATK</span>
                                    <span className="text-white text-xs">{v.stats?.[1] ?? 0}</span>
                                </div>
                                <div className="flex flex-col items-center bg-gray-900/50 rounded py-1 border border-gray-800/80">
                                    <span className="text-[8px] text-yellow-500 font-bold">SPD</span>
                                    <span className="text-white text-xs">{v.stats?.[2] ?? 0}</span>
                                </div>
                                <div className="flex flex-col items-center bg-gray-900/50 rounded py-1 border border-gray-800/80">
                                    <span className="text-[8px] text-blue-500 font-bold">RAD</span>
                                    <span className="text-white text-xs">{v.stats?.[3] ?? 0}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-y-2 gap-x-1 text-xs font-mono text-gray-400 mt-2">
                                <div className="flex items-center gap-1">
                                    <span className="text-gray-600">NRG:</span> 
                                    <div className="flex-1 bg-gray-800 h-2 rounded overflow-hidden">
                                        <div className="bg-cyan-500 h-full" style={{ width: `${v.energy ?? 100}%` }} />
                                    </div>
                                    <span className="text-cyan-400 w-6 text-right">{v.energy ?? 100}</span>
                                </div>
                                <div><span className="text-gray-600">DIR:</span> <span className="text-white">{v.heading ?? 0}°</span></div>
                            </div>

                            {/* Actions Panel */}
                            <div className="flex flex-col gap-2 mt-2 border-t border-gray-800/50 pt-3">
                                {/* Panneau de Déplacement (Fusion main) */}
                                <div className="flex flex-col gap-1.5">
                                    <span className="text-[10px] text-gray-500 font-mono">MOVE 3D:</span>
                                    <div className="flex items-stretch gap-1">
                                        <input 
                                            type="number" 
                                            value={moveVectors[v.name]?.[0] ?? 0}
                                            onChange={e => handleMoveChange(v.name, 0, parseInt(e.target.value))}
                                            placeholder="X"
                                            className="w-10 bg-gray-900 border border-gray-700 text-center text-xs text-white rounded py-0.5 px-1 outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" 
                                            title="X axis"
                                            min="-999"
                                            max="999"
                                        />
                                        <input 
                                            type="number" 
                                            value={moveVectors[v.name]?.[1] ?? 0}
                                            onChange={e => handleMoveChange(v.name, 1, parseInt(e.target.value))}
                                            placeholder="Y"
                                            className="w-10 bg-gray-900 border border-gray-700 text-center text-xs text-white rounded py-0.5 px-1 outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" 
                                            title="Y axis"
                                            min="-999"
                                            max="999"
                                        />
                                        <input 
                                            type="number" 
                                            value={moveVectors[v.name]?.[2] ?? 0}
                                            onChange={e => handleMoveChange(v.name, 2, parseInt(e.target.value))}
                                            placeholder="Z"
                                            className="w-10 bg-gray-900 border border-gray-700 text-center text-xs text-white rounded py-0.5 px-1 outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" 
                                            title="Z axis (depth)"
                                            min="-999"
                                            max="999"
                                        />
                                        <button 
                                            onClick={() => handleSendMove(v.name)}
                                            className="flex-1 bg-cyan-950/40 hover:bg-cyan-900/80 text-cyan-100 text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded transition-all border border-cyan-800/50 hover:border-cyan-500 whitespace-nowrap">
                                            GO
                                        </button>
                                    </div>
                                </div>
                                
                                {/* Panneau d'Attaque (Fusion Attack_view) */}
                                <div className="flex gap-1">
                                    <button 
                                        onClick={() => setAttackState({vessel: v.name, type: 'normal'})}
                                        className="flex-1 bg-red-950/40 hover:bg-red-900/80 text-red-100 text-[10px] font-mono uppercase tracking-widest py-1.5 rounded transition-all border border-red-800/50 hover:border-red-500"
                                        title="Normal Attack"
                                    >
                                        NRM
                                    </button>
                                    <button 
                                        onClick={() => setAttackState({vessel: v.name, type: 'missile'})}
                                        className="flex-1 bg-orange-950/40 hover:bg-orange-900/80 text-orange-100 text-[10px] font-mono uppercase tracking-widest py-1.5 rounded transition-all border border-orange-800/50 hover:border-orange-500"
                                        title="Missile"
                                    >
                                        MSL
                                    </button>
                                    <button 
                                        onClick={() => setAttackState({vessel: v.name, type: 'iem'})}
                                        className="flex-1 bg-purple-950/40 hover:bg-purple-900/80 text-purple-100 text-[10px] font-mono uppercase tracking-widest py-1.5 rounded transition-all border border-purple-800/50 hover:border-purple-500"
                                        title="IEM"
                                    >
                                        IEM
                                    </button>
                                </div>
                                
                                {/* Panneau des Mines */}
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-gray-500 font-mono w-10">MINE:</span>
                                    <input 
                                        type="number" 
                                        step="0.1"
                                        min="0"
                                        value={mineDelays[v.name] ?? 3.0}
                                        onChange={e => setMineDelays(prev => ({ ...prev, [v.name]: parseFloat(e.target.value) || 0 }))}
                                        placeholder="delay (s)"
                                        className="w-20 bg-gray-900 border border-gray-700 text-center text-xs text-white rounded p-1 outline-none focus:border-yellow-500 transition-colors" 
                                        title="Armement delay en secondes"
                                    />
                                    <button 
                                        onClick={() => handleDropMine(v.name)}
                                        className="flex-1 bg-yellow-950/40 hover:bg-yellow-900/80 text-yellow-100 text-[10px] font-mono uppercase tracking-widest py-1.5 rounded transition-all border border-yellow-800/50 hover:border-yellow-500"
                                        title="Poser une mine (10 NRG)"
                                    >
                                        DROP
                                    </button>
                                </div>
                            </div>

                            {/* Attack Form Inline (Branche Attack_view) */}
                            {attackState?.vessel === v.name && (
                                <div className="mt-2 p-2 bg-red-950/20 border border-red-900/50 rounded flex flex-col gap-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] text-red-400 font-mono uppercase">Targeting: {attackState.type} (3D)</span>
                                        <button onClick={() => setAttackState(null)} className="text-gray-500 hover:text-white text-[10px]">✕</button>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2">
                                        <input 
                                            type="number" 
                                            placeholder="X" 
                                            value={targetX}
                                            onChange={e => setTargetX(e.target.value)}
                                            className="bg-black border border-red-900/50 text-white text-xs px-2 py-1 rounded" 
                                        />
                                        <input 
                                            type="number" 
                                            placeholder="Y" 
                                            value={targetY}
                                            onChange={e => setTargetY(e.target.value)}
                                            className="bg-black border border-red-900/50 text-white text-xs px-2 py-1 rounded" 
                                        />
                                        <input 
                                            type="number" 
                                            placeholder="Z" 
                                            value={targetZ}
                                            onChange={e => setTargetZ(e.target.value)}
                                            className="bg-black border border-red-900/50 text-white text-xs px-2 py-1 rounded" 
                                        />
                                    </div>
                                    <button 
                                        onClick={() => {
                                            const dx = parseInt(targetX || '0');
                                            const dy = parseInt(targetY || '0');
                                            const dz = parseInt(targetZ || '0');
                                            let payload: any = { name: v.name, data: {} };
                                            
                                            switch(attackState.type) {
                                                case 'normal':
                                                    payload.data = { type: 'fire_laser', direction: [dx, dy, dz] };
                                                    addLocalEffect(v.name, 'laser', dx, dy, dz);
                                                    break;
                                                case 'missile':
                                                    payload.data = { type: 'fire_torpedo', direction: [dx, dy, dz] };
                                                    addLocalEffect(v.name, 'missile', dx, dy, dz);
                                                    break;
                                                case 'iem':
                                                    payload.data = { type: 'fire_iem', direction: [dx, dy, dz] };
                                                    addLocalEffect(v.name, 'iem', dx, dy, dz);
                                                    break;
                                            }
                                            sendCommand(payload);
                                            setAttackState(null);
                                            setTargetX('');
                                            setTargetY('');
                                            setTargetZ('');
                                        }}
                                        className="w-full bg-red-900/50 hover:bg-red-600/80 text-white text-[10px] font-bold tracking-widest py-1 rounded border border-red-500/50 transition-all uppercase"
                                    >
                                        FIRE
                                    </button>
                                </div>
                                )}
                            </>
                            )}
                        </div>
                    );
                    })
                )}
            </div>

            <form onSubmit={handleSend} className="flex flex-col gap-3 pt-4 border-t border-gray-800 shrink-0">
                <span className="text-[10px] text-cyan-700 font-mono uppercase tracking-widest">Manual Protocol</span>
                <input
                    type="text"
                    value={commandStr}
                    onChange={(e) => setCommandStr(e.target.value)}
                    placeholder="Enter command or JSON..."
                    className="bg-gray-950 border border-gray-700 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded px-3 py-3 text-sm font-mono text-gray-200 outline-none transition-all placeholder:text-gray-600"
                />
                <button 
                    type="submit"
                    className="bg-cyan-900/30 hover:bg-cyan-800/60 text-cyan-300 font-mono text-xs uppercase tracking-widest py-3 rounded border border-cyan-800 transition-all active:scale-95 shadow-[0_0_10px_rgba(6,182,212,0.1)] hover:shadow-[0_0_15px_rgba(6,182,212,0.3)]"
                >
                    Transmit Order
                </button>
            </form>
        </div>
    );
};