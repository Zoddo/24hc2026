import React from 'react';

export const LogsTab: React.FC = () => {
    return (
        <div className="flex-1 flex flex-col p-5 w-96 h-full">
            <h2 className="text-cyan-400 font-mono text-xl uppercase tracking-widest border-b border-cyan-900/50 pb-3 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-cyan-500 rounded-sm animate-pulse" />
                System Logs
            </h2>
            <div className="flex-1 overflow-y-auto font-mono text-xs text-gray-400 space-y-2 bg-black/40 p-3 rounded border border-gray-800">
                <p className="text-green-500">[00:00:00] System initialized.</p>
                <p className="text-gray-500">[00:00:01] Awaiting external connections...</p>
                <p className="text-cyan-500">[00:00:05] Radar module online.</p>
                <p className="text-yellow-500">[00:00:06] Warning: Unknown entities detected.</p>
            </div>
        </div>
    );
};
