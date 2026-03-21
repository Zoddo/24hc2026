import React from 'react';
import { GameState } from '../../../types/game.types';

interface Props {
    gameState: GameState | null;
}

export const LogsTab: React.FC<Props> = ({ gameState }) => {
    return (
        <div className="flex-1 flex flex-col p-5 w-96 h-full">
            <h2 className="text-cyan-400 font-mono text-xl uppercase tracking-widest border-b border-cyan-900/50 pb-3 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-cyan-500 rounded-sm animate-pulse" />
                System Logs
            </h2>
            <div className="flex-1 overflow-y-auto font-mono text-xs space-y-2 bg-black/40 p-3 rounded border border-gray-800 flex flex-col-reverse">
                {/* On inverse flex pour que les messages les plus récents s'affichent en bas ou en haut selon ta préférence (flex-col-reverse met en bas) */}
                
                {!gameState || !gameState.logs || gameState.logs.length === 0 ? (
                    <p className="text-gray-500">[00:00:00] Awaiting external connections...</p>
                ) : (
                    gameState.logs.slice().reverse().map(log => {
                        const timeStr = new Date(log.timestamp).toLocaleTimeString();
                        
                        let colorClass = 'text-gray-400';
                        if (log.type === 'error') colorClass = 'text-red-500';
                        if (log.type === 'warning') colorClass = 'text-yellow-500';
                        if (log.type === 'success') colorClass = 'text-green-500';
                        if (log.type === 'info') colorClass = 'text-cyan-500';

                        return (
                            <p key={log.id} className={`${colorClass} break-words`}>
                                [{timeStr}] {log.text}
                            </p>
                        );
                    })
                )}
            </div>
        </div>
    );
};
