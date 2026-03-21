import React from 'react';

export const ChatTab: React.FC = () => {
    return (
        <div className="flex-1 flex flex-col p-5 w-96 h-full">
            <h2 className="text-cyan-400 font-mono text-xl uppercase tracking-widest border-b border-cyan-900/50 pb-3 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-cyan-500 rounded-sm animate-pulse" />
                Comms Link
            </h2>
            <div className="flex-1 overflow-y-auto font-mono text-sm text-gray-300 space-y-3 bg-black/40 p-3 rounded border border-gray-800 mb-4">
                <div className="space-y-1">
                    <span className="text-purple-400 text-xs">@HQ</span>
                    <p className="bg-purple-900/20 px-3 py-2 rounded border border-purple-900/30">Fleet status is nominal. Proceed to sector 7.</p>
                </div>
            </div>
            <input 
                type="text" 
                placeholder="Transmit message..." 
                className="bg-gray-950 border border-gray-700 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded px-3 py-3 text-sm font-mono text-gray-200 outline-none transition-all"
            />
        </div>
    );
};
