import React, { useState } from 'react';
import { GameState } from '../../../types/game.types';

interface Props {
    gameState: GameState | null;
    sendCommand: (cmd: unknown) => void;
}

export const ActionTab: React.FC<Props> = ({ gameState, sendCommand }) => {
    const [commandStr, setCommandStr] = useState('');
    // Stocke les vecteurs [dx, dy] pour chaque vaisseau
    const [moveVectors, setMoveVectors] = useState<Record<string, [number, number]>>({});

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

    const handleMoveChange = (vesselName: string, index: 0 | 1, value: number) => {
        setMoveVectors(prev => {
            const current = prev[vesselName] || [0, 0];
            const newVec: [number, number] = [...current] as [number, number];
            newVec[index] = isNaN(value) ? 0 : value;
            return { ...prev, [vesselName]: newVec };
        });
    };

    const handleSendMove = (vesselName: string) => {
        const vec = moveVectors[vesselName] || [0, 0];
        sendCommand({
            name: vesselName,
            data: {
                type: "move",
                direction: vec
            }
        });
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
                    gameState.vessels.map(v => (
                        <div key={v.name} className={`bg-black/60 border rounded-lg p-3 flex flex-col gap-2 transition-colors ${v.inBattle ? 'border-red-900/40 hover:border-red-500/60 shadow-[inset_0_0_10px_rgba(239,68,68,0.1)]' : 'border-cyan-900/40 hover:border-cyan-500/60'}`}>
                            <div className="flex justify-between items-center border-b border-gray-800 pb-2">
                                <span className="text-cyan-300 font-bold text-sm tracking-wider flex items-center gap-2">
                                    {v.name}
                                    {v.inBattle && <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" title="In Battle!" />}
                                </span>
                                {v.type && <span className="text-[10px] uppercase text-gray-400 bg-gray-900 border border-gray-700 px-2 py-0.5 rounded">{v.type}</span>}
                            </div>
                            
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
                            <div className="flex flex-col gap-2 mt-2 border-t border-gray-800/50 pt-3">
                                {/* Panneau de Déplacement */}
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-gray-500 font-mono w-10">MOVE:</span>
                                    <div className="flex gap-1">
                                        <input 
                                            type="number" 
                                            value={moveVectors[v.name]?.[0] ?? 0}
                                            onChange={e => handleMoveChange(v.name, 0, parseInt(e.target.value))}
                                            placeholder="dx"
                                            title="dx (axe X)"
                                            className="w-14 bg-gray-900 border border-gray-700 text-center text-xs text-white rounded p-1 outline-none focus:border-cyan-500 transition-colors" 
                                        />
                                        <input 
                                            type="number" 
                                            value={moveVectors[v.name]?.[1] ?? 0}
                                            onChange={e => handleMoveChange(v.name, 1, parseInt(e.target.value))}
                                            placeholder="dy"
                                            title="dy (axe Y)"
                                            className="w-14 bg-gray-900 border border-gray-700 text-center text-xs text-white rounded p-1 outline-none focus:border-cyan-500 transition-colors" 
                                        />
                                    </div>
                                    <button 
                                        onClick={() => handleSendMove(v.name)}
                                        className="flex-1 bg-cyan-950/40 hover:bg-cyan-900/80 text-cyan-100 text-[10px] font-mono uppercase tracking-widest py-1.5 rounded transition-all border border-cyan-800/50 hover:border-cyan-500 shadow-[0_0_5px_rgba(6,182,212,0.1)] hover:shadow-[0_0_10px_rgba(6,182,212,0.3)]">
                                        GO
                                    </button>
                                </div>
                                
                                {/* Autres actions futures (Attack...) */}
                                <div className="flex gap-2">
                                    <button className="flex-1 bg-red-950/40 hover:bg-red-900/80 text-red-100 text-[10px] font-mono uppercase tracking-widest py-1.5 rounded transition-all border border-red-800/50 hover:border-red-500">
                                        Attack
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))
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
