import React, { useRef, useState, useEffect } from 'react';
import { Vessel as VesselType, ScannedObject } from '../../types/game.types';
import { Vessel } from './Vessel';
import { ScannedItem } from './ScannedItem';

interface Props {
    vessel: VesselType;
    scannedObjects: ScannedObject[];
    tick: number;
}

export const RadarView: React.FC<Props> = ({ vessel, scannedObjects, tick }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [userZoom, setUserZoom] = useState<number>(1); // Multiplicateur de zoom manuel

    // Déterminer la dimensionnalité de l'univers basée sur les objets détectés
    const universeDimension = scannedObjects.reduce<number>((maxDim, obj) => {
        return Math.max(maxDim, obj.position.length);
    }, vessel.position ? vessel.position.length : 2);

    // Permet de connaître la taille physique (en pixels) du container radar
    useEffect(() => {
        if (!containerRef.current) return;
        const observer = new ResizeObserver(entries => {
            for (let entry of entries) {
                setDimensions({
                    width: entry.contentRect.width,
                    height: entry.contentRect.height
                });
            }
        });
        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    // Gestion du zoom à la molette de la souris
    const handleWheel = (e: React.WheelEvent) => {
        // Optionnel : e.preventDefault() peut nécessiter une ref avec { passive: false }, 
        // mais le scroll global est déjà bloqué par le CSS de base.
        const zoomSensitivity = 0.002;
        setUserZoom(prev => {
            const newZoom = prev - e.deltaY * zoomSensitivity;
            return Math.max(0.1, Math.min(newZoom, 5)); // Bloqué entre x0.1 et x5
        });
    };

    // 1. On cherche la distance maximum (en X ou Y) parmi tous les objets scannés
    // On met un minimum de 8 cases depuis le centre pour ne pas être trop zoomé de base.
    // Supporte 2D, 3D et 4D : on prend juste X et Y pour le calcul du zoom
    const maxCoord = scannedObjects.reduce((max, obj) => {
        return Math.max(
            max, 
            Math.abs(obj.position[0]), 
            Math.abs(obj.position[1])
        );
    }, 8);

    // 2. On rajoute 2 cases de padding pour que les objets sur les bords ne touchent pas les bords de l'écran
    const padding = 2;
    // Le nombre de cases TOTALES de bout en bout sera le rayon (maxCoord + padding) * 2
    const totalCells = (maxCoord + padding) * 2;
    // La taille du conteneur (en pixels virtuels avant zoom)
    const basePixelSize = totalCells * 40;

    // 3. On calcule le zoom (scale) pour que tout ça rentre dans les dimensions physiques du <div />
    let scale = 1;
    if (dimensions.width > 0 && dimensions.height > 0) {
        scale = Math.min(
            dimensions.width / basePixelSize,
            dimensions.height / basePixelSize
        );
        // Optionnel : ne pas zoomer plus de x1.5 pour ne pas que ce soit "trop gros" si la map est vide
        if (scale > 1.5) scale = 1.5;
    }

    const finalScale = scale * userZoom;

    return (
        <div 
            ref={containerRef} 
            className="relative w-full h-full bg-[#050505] overflow-hidden border-cyan-900/30 group"
            onWheel={handleWheel}
        >
            {/* Conteneur virtuel (Caméra) : s'ajuste avec `transform: scale()` */}
            <div 
                className="relative w-full h-full flex items-center justify-center transition-transform duration-200 ease-out"
                style={{ 
                    transform: `scale(${finalScale})`,
                    transformOrigin: 'center center'
                }}
            >
                <div 
                    className="relative"
                    style={{ 
                        width: `${basePixelSize}px`, 
                        height: `${basePixelSize}px`
                    }}
                >
                    {/* Grid Background torique (toujours visible) centré sur 50% 50% */}
                    <div className="absolute inset-0 opacity-20 pointer-events-none" 
                         style={{
                             backgroundImage: 'linear-gradient(#06b6d4 1px, transparent 1px), linear-gradient(90deg, #06b6d4 1px, transparent 1px)',
                             backgroundSize: '40px 40px',
                             backgroundPosition: 'calc(50% - 20px) calc(50% - 20px)'
                         }}
                    />

                    {/* Radar Content : Affichage pur des vaisseaux */}
                    {/* Le Vaisseau lui-même, forcé au centre de SON radar (50%, 50%) */}
                    <Vessel key={vessel.name} vessel={vessel} isCenter={true} />

                    {/* Les objets scannés par ce vaisseau */}
                    {scannedObjects.map((obj) => (
                        <ScannedItem key={obj.id} obj={obj} />
                    ))}
                </div>
            </div>

            {/* OVERLAYS FIXES (Ne sont pas affectés par le zoom) */}
            
            {/* Toric Wrap Indicator */}
            <div className="absolute inset-0 shadow-[inset_0_0_150px_rgba(6,182,212,0.1)] pointer-events-none" />
            
            {/* Label Radar pour différencier et afficher l'énergie */}
            <div className="absolute top-4 left-4 z-10 bg-black/60 p-3 rounded border border-cyan-800/50 flex flex-col gap-2 backdrop-blur-md">
                <div className="flex items-center justify-between gap-4">
                    <div className="text-cyan-400 font-mono text-xs">
                        RADAR LINK: <span className="text-white font-bold">{vessel.name}</span>
                    </div>
                    <div className="text-[10px] text-gray-400 font-mono px-2 py-1 bg-gray-900/50 rounded border border-gray-700/50">
                        {universeDimension}D
                    </div>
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
                
                {/* Barre d'HP */}
                <div className="flex items-center gap-2">
                    <span className="text-[10px] text-gray-500 font-mono">HP:</span>
                    <div className="w-24 bg-gray-800 h-2 rounded overflow-hidden">
                        <div 
                            className="h-full transition-all duration-300" 
                            style={{ 
                                width: `${Math.max(0, Math.min(100, (vessel.hp / 100) * 100))}%`,
                                backgroundColor: vessel.hp > 50 ? '#4ade80' : vessel.hp > 20 ? '#eab308' : '#ef4444',
                                boxShadow: `0 0 4px ${vessel.hp > 50 ? '#4ade80' : vessel.hp > 20 ? '#eab308' : '#ef4444'}`
                            }} 
                        />
                    </div>
                    <span className="text-[10px] text-white font-mono font-bold w-6 text-right">
                        {vessel.hp}
                    </span>
                </div>
            </div>

            {/* HUD Overlay d'infos */}
            <div className="absolute bottom-6 left-6 text-cyan-500 font-mono text-sm bg-black/60 px-4 py-2 rounded-lg border border-cyan-900/50 backdrop-blur-md shadow-lg pointer-events-none">
                TICK: <span className="text-white font-bold">{tick}</span>
            </div>

            {/* Boutons de contrôle du Zoom manuel */}
            <div className="absolute bottom-6 right-6 flex flex-col gap-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <button 
                    onClick={() => setUserZoom(z => Math.min(z + 0.2, 5))}
                    className="w-8 h-8 flex items-center justify-center bg-black/60 border border-cyan-900/50 text-cyan-400 rounded hover:bg-cyan-900/40 backdrop-blur-md font-mono transition-colors"
                    title="Zoom In"
                >
                    +
                </button>
                {userZoom !== 1 && (
                    <button 
                        onClick={() => setUserZoom(1)}
                        className="w-8 h-8 flex items-center justify-center bg-black/60 border border-cyan-900/50 text-cyan-400 rounded hover:bg-cyan-900/40 backdrop-blur-md font-mono text-[10px] transition-colors"
                        title="Reset Zoom"
                    >
                        RST
                    </button>
                )}
                <button 
                    onClick={() => setUserZoom(z => Math.max(z - 0.2, 0.1))}
                    className="w-8 h-8 flex items-center justify-center bg-black/60 border border-cyan-900/50 text-cyan-400 rounded hover:bg-cyan-900/40 backdrop-blur-md font-mono transition-colors"
                    title="Zoom Out"
                >
                    -
                </button>
            </div>
        </div>
    );
};
