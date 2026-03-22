import React, { useState } from 'react';
import { GameState } from '../../types/game.types';
import { LogsTab } from './Tabs/LogsTab';
import { ChatTab } from './Tabs/ChatTab';
import { ActionTab } from './Tabs/ActionTab';

type TabType = 'LOGS' | 'CHAT' | 'ACTION' | null;

interface Props {
    gameState: GameState | null;
    sendCommand: (cmd: unknown) => void;
    addLocalEffect: (vesselName: string, type: string, dx: number, dy: number, dz?: number) => void;
    selectedTarget?: { x: number; y: number; z: number; type: 'attack' | 'move'; vesselName?: string } | null;
}

export const Sidebar: React.FC<Props> = ({ gameState, sendCommand, addLocalEffect, selectedTarget }) => {
    // Commence sans volet ouvert pour voir toute la map par défaut, 
    // ou mets 'ACTION' si tu veux qu'il soit ouvert d'office.
    const [activeTab, setActiveTab] = useState<TabType>(null);

    const toggleTab = (tab: TabType) => {
        setActiveTab(prev => prev === tab ? null : tab);
    };

    return (
        <div className="h-full flex z-20 pointer-events-none transition-all duration-300">
            {/* Panneau de contenu coulissant */}
            <div 
                className={`h-full bg-black/80 backdrop-blur-xl border-l border-cyan-900/50 shadow-[-10px_0_30px_rgba(0,0,0,0.5)] transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] pointer-events-auto flex flex-col shrink-0 ${activeTab ? 'w-96' : 'w-0 overflow-hidden border-none'}`}
            >
                {activeTab === 'LOGS' && <LogsTab gameState={gameState} />}
                {activeTab === 'CHAT' && <ChatTab />}
                {activeTab === 'ACTION' && <ActionTab gameState={gameState} sendCommand={sendCommand} addLocalEffect={addLocalEffect} selectedTarget={selectedTarget} />}
            </div>

            {/* Barre de boutons des volets (à l'extrême droite) */}
            <div className="w-14 h-full bg-[#050505]/90 border-l border-gray-800/80 backdrop-blur-md pointer-events-auto flex flex-col items-center py-6 gap-4 shrink-0 shadow-[-5px_0_20px_rgba(0,0,0,0.8)]">
                <TabButton isActive={activeTab === 'ACTION'} onClick={() => toggleTab('ACTION')} label="ACTIONS" icon="ACT" />
                <TabButton isActive={activeTab === 'LOGS'} onClick={() => toggleTab('LOGS')} label="LOGS" icon="LOG" />
                <TabButton isActive={activeTab === 'CHAT'} onClick={() => toggleTab('CHAT')} label="COMMS" icon="COM" />
            </div>
        </div>
    );
};

const TabButton = ({ isActive, onClick, label, icon }: { isActive: boolean, onClick: () => void, label: string, icon: string }) => (
    <div className="relative group">
        <button 
            onClick={onClick}
            className={`w-10 h-16 flex items-center justify-center rounded font-mono text-xs font-bold transition-all border rotate-180 [writing-mode:vertical-lr] ${isActive ? 'bg-cyan-900/40 text-cyan-300 border-cyan-500 shadow-[0_0_15px_rgba(6,182,212,0.4)]' : 'bg-gray-900 text-gray-500 border-gray-800 hover:bg-gray-800 hover:text-gray-300'}`}
        >
            {icon}
        </button>
        {/* Tooltip */}
        <div className="absolute top-1/2 -translate-y-1/2 right-14 bg-black border border-cyan-900/50 text-cyan-400 font-mono text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none tracking-widest uppercase">
            {label}
        </div>
    </div>
);
