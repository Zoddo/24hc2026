import React, { useState } from 'react';
import { GameState } from '../../../types/game.types';

interface Props {
    gameState: GameState | null;
    sendCommand: (cmd: unknown) => void;
}

export const ActionTab: React.FC<Props> = ({ gameState, sendCommand }) => {
    const [commandStr, setCommandStr] = useState('');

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

    return (
        <div className="flex-1 flex flex-col p-5 w-96 h-full">
            <h2 className="text-cyan-400 font-mono text-xl uppercase tracking-widest border-b border-cyan-900/50 pb-3 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-cyan-500 rounded-sm animate-pulse" />
                Fleet Control
            </h2>
            
            <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-2">
                {!gameState || gameState.vessels.length === 0 ? (
                    <div className="text-gray-500 text-sm font-mono italic p-3 bg-black/40 rounded border border-gray-800">
                        No vessels detected.
                    </div>
                ) : (
                    gameState.vessels.map(v => (
                        <div key={v.id} className="bg-black/60 border border-cyan-900/40 rounded-lg p-3 flex flex-col gap-2 hover:border-cyan-500/60 transition-colors">
                            <div className="flex justify-between items-center border-b border-gray-800 pb-2">
                                <span className="text-cyan-300 font-bold text-sm tracking-wider">{v.id}</span>
                                <span className="text-[10px] uppercase text-gray-400 bg-gray-900 border border-gray-700 px-2 py-0.5 rounded">{v.type}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-y-2 gap-x-1 text-xs font-mono text-gray-400 mt-1">
                                <div className="flex items-center gap-1">
                                    <span className="text-gray-600">HP:</span> 
                                    <div className="flex-1 bg-gray-800 h-2 rounded overflow-hidden">
                                        <div className="bg-green-500 h-full" style={{ width: `${Math.min(100, (v.health / 100) * 100)}%` }} />
                                    </div>
                                    <span className="text-green-400 w-6 text-right">{v.health}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <span className="text-gray-600">NRG:</span> 
                                    <div className="flex-1 bg-gray-800 h-2 rounded overflow-hidden">
                                        <div className="bg-yellow-500 h-full" style={{ width: `${v.energy ?? 100}%` }} />
                                    </div>
                                    <span className="text-yellow-400 w-6 text-right">{v.energy ?? 100}</span>
                                </div>
                                <div><span className="text-gray-600">DIR:</span> <span className="text-white">{v.heading ?? 0}°</span></div>
                                <div><span className="text-gray-600">POS:</span> [{Math.round(v.position.x)}, {Math.round(v.position.y)}]</div>
                            </div>
                            <div className="flex gap-2 mt-2">
                                <button className="flex-1 bg-cyan-950/40 hover:bg-cyan-900/80 text-cyan-100 text-[10px] font-mono uppercase tracking-widest py-1.5 rounded transition-all border border-cyan-800/50 hover:border-cyan-500">
                                    Move
                                </button>
                                <button className="flex-1 bg-red-950/40 hover:bg-red-900/80 text-red-100 text-[10px] font-mono uppercase tracking-widest py-1.5 rounded transition-all border border-red-800/50 hover:border-red-500">
                                    Attack
                                </button>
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
