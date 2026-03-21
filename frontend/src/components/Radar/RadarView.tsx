import React from 'react';
import { GameState, Vessel as VesselType, ScannedObject } from '../../types/game.types';
import { Vessel } from './Vessel';
import { ScannedItem } from './ScannedItem';

interface Props {
    vessel: VesselType;
    scannedObjects: ScannedObject[];
    tick: number;
}

export const RadarView: React.FC<Props> = ({ vessel, scannedObjects, tick }) => {
    return (
        <div className="relative w-full h-full bg-[#050505] overflow-hidden border-cyan-900/30">
            {/* Grid Background torique (toujours visible) centré sur 50% 50% */}
            <div className="absolute inset-0 opacity-20 pointer-events-none" 
                 style={{
                     backgroundImage: 'linear-gradient(#06b6d4 1px, transparent 1px), linear-gradient(90deg, #06b6d4 1px, transparent 1px)',
                     backgroundSize: '40px 40px',
                     backgroundPosition: 'calc(50% - 20px) calc(50% - 20px)'
                 }}
            />
            
            {/* Toric Wrap Indicator */}
            <div className="absolute inset-0 shadow-[inset_0_0_150px_rgba(6,182,212,0.1)] pointer-events-none" />

            {/* Label Radar pour différencier et afficher l'énergie */}
            <div className="absolute top-4 left-4 z-10 bg-black/60 p-3 rounded border border-cyan-800/50 flex flex-col gap-2 backdrop-blur-md">
                <div className="text-cyan-400 font-mono text-xs">
                    RADAR LINK: <span className="text-white font-bold">{vessel.name}</span>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-[10px] text-gray-500 font-mono">NRG:</span>
                    <div className="w-24 bg-gray-800 h-2 rounded overflow-hidden">
                        <div 
                            className="bg-cyan-500 h-full transition-all duration-300" 
                            style={{ width: `${vessel.energy ?? 100}%` }} 
                        />
                    </div>
                    <span className="text-[10px] text-cyan-400 font-mono font-bold w-6 text-right">
                        {vessel.energy ?? 100}
                    </span>
                </div>
            </div>

            {/* Radar Content : Affichage pur des vaisseaux */}
            <div className="relative w-full h-full">
                {/* Le Vaisseau lui-même, forcé au centre de SON radar */}
                <Vessel key={vessel.name} vessel={vessel} isCenter={true} />

                {/* Les objets scannés par ce vaisseau */}
                {scannedObjects.map((obj) => (
                    <ScannedItem key={obj.id} obj={obj} />
                ))}
            </div>

            {/* HUD Overlay d'infos */}
            <div className="absolute bottom-6 left-6 text-cyan-500 font-mono text-sm bg-black/60 px-4 py-2 rounded-lg border border-cyan-900/50 backdrop-blur-md shadow-lg pointer-events-none">
                TICK: <span className="text-white font-bold">{tick}</span>
            </div>
        </div>
    );
};
