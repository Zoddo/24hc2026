import React from 'react';
import { ConnectionStatus as StatusType } from '../../types/game.types';

interface Props {
    status: StatusType;
}

export const ConnectionStatus: React.FC<Props> = ({ status }) => {
    const getStatusColor = () => {
        switch (status) {
            case 'CONNECTED': 
                return 'bg-green-500 shadow-[0_0_10px_#22c55e]';
            case 'CONNECTING': 
                return 'bg-yellow-500 shadow-[0_0_10px_#eab308] animate-pulse';
            case 'DISCONNECTED':
            case 'ERROR': 
                return 'bg-red-500 shadow-[0_0_10px_#ef4444]';
            default: 
                return 'bg-gray-500';
        }
    };

    return (
        <div className="flex items-center gap-2 px-4 py-2 border border-gray-700 rounded-md bg-gray-900/50 backdrop-blur-sm">
            <div className={`w-3 h-3 rounded-full ${getStatusColor()}`} />
            <span className="text-sm font-mono text-gray-300 tracking-wider">
                {status}
            </span>
        </div>
    );
};
