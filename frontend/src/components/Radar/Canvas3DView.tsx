import React, { useRef, useState, useEffect, useMemo } from 'react';
import { Vessel as VesselType, ScannedObject } from '../../types/game.types';
import { project3DToIsometric, calculateDepth, rotate3D } from '../../utils/coordinates3D';

interface Props {
    vessel: VesselType;
    scannedObjects: ScannedObject[];
    tick: number;
    onSelectTarget?: (x: number, y: number, z: number, type: 'attack' | 'move', vesselName?: string) => void;
}

const getColorForType = (what: string, intensity: number = 1): string => {
    const colors: Record<string, string> = {
        vessel: '#06b6d4',        // cyan
        asteroid: '#94a3b8',       // slate
        mine: '#ef4444',           // red
        torpedo: '#f59e0b',        // amber
        missile: '#f97316',        // orange
        laser: '#ec4899',          // pink
        explosion: '#facc15',      // yellow
        iem: '#8b5cf6',            // violet
        resource: '#10b981',       // emerald
    };
    return colors[what] || '#06b6d4';
};

export const Canvas3DView: React.FC<Props> = ({ 
    vessel, 
    scannedObjects, 
    tick, 
    onSelectTarget 
}) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const [userZoom, setUserZoom] = useState<number>(1);
    const [rotation, setRotation] = useState({ x: 0, y: 0.5 }); // X = haut/bas, Y = gauche/droite
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

    // Mise à jour des dimensions du canvas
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

    // Gestion du zoom
    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        const zoomSensitivity = 0.002;
        setUserZoom(prev => {
            const newZoom = prev - e.deltaY * zoomSensitivity;
            return Math.max(0.1, Math.min(newZoom, 5));
        });
    };

    // Gestion de la rotation avec clic droit maintenu
    const handleMouseDown = (e: React.MouseEvent) => {
        if (e.button === 2) { // Clic droit
            e.preventDefault();
            setIsDragging(true);
            setDragStart({ x: e.clientX, y: e.clientY });
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging) return;
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        
        // Mise à jour lisse de la rotation
        setRotation(prev => ({
            x: prev.x + dy * 0.015,  // Rotation autour axe X (haut/bas mouvement souris)
            y: prev.y + dx * 0.015   // Rotation autour axe Y (gauche/droite mouvement souris)
        }));
        setDragStart({ x: e.clientX, y: e.clientY }); // Update drag start pour continuité
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    // Tri des objets par profondeur (z-sorting) avec rotation appliquée
    const sortedObjects = useMemo(() => {
        return [...scannedObjects].sort((a, b) => {
            // Appliquer la rotation avant le calcul de profondeur
            const [xa, ya, za] = rotate3D(a.position3D[0], a.position3D[1], a.position3D[2], rotation.x, rotation.y);
            const [xb, yb, zb] = rotate3D(b.position3D[0], b.position3D[1], b.position3D[2], rotation.x, rotation.y);
            
            const depthA = calculateDepth(xa, ya, za);
            const depthB = calculateDepth(xb, yb, zb);
            return depthA - depthB;
        });
    }, [scannedObjects, rotation]);

    // Rendu du canvas 3D isométrique
    useEffect(() => {
        if (!canvasRef.current || dimensions.width === 0) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Effacer le canvas avec un fond sombre
        ctx.fillStyle = '#050505';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Grille de fond (optionnel)
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.1)';
        ctx.lineWidth = 1;
        const gridSize = 20;
        for (let i = 0; i < canvas.width; i += gridSize) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, canvas.height);
            ctx.stroke();
        }
        for (let i = 0; i < canvas.height; i += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(canvas.width, i);
            ctx.stroke();
        }

        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const scale = 2 * userZoom;

        // Dessiner le vaisseau au centre
        const [vesselScreenX, vesselScreenY] = project3DToIsometric(0, 0, 0, centerX, centerY, scale);
        ctx.fillStyle = '#00ff00';
        ctx.beginPath();
        ctx.arc(vesselScreenX, vesselScreenY, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#00ff00';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(vessel.name, vesselScreenX, vesselScreenY - 15);

        // Dessiner les objets scannés
        for (const obj of sortedObjects) {
            // Appliquer la rotation 3D avant la projection
            const [rotatedX, rotatedY, rotatedZ] = rotate3D(
                obj.position3D[0],
                obj.position3D[1],
                obj.position3D[2],
                rotation.x,
                rotation.y
            );

            const [screenX, screenY] = project3DToIsometric(
                rotatedX,
                rotatedY,
                rotatedZ,
                centerX,
                centerY,
                scale
            );

            // Vérifier si l'objet est dans les limites du canvas (culling)
            if (screenX < -50 || screenX > canvas.width + 50 ||
                screenY < -50 || screenY > canvas.height + 50) {
                continue;
            }

            const color = getColorForType(obj.what);
            const now = Date.now();
            const age = now - obj.timestamp;
            const opacity = Math.max(0, 1 - age / obj.scanInterval);

            // Taille selon le type
            let size = 4;
            if (obj.what === 'vessel') size = 7;
            else if (obj.what === 'explosion') size = 10;
            else if (obj.what === 'mine') size = 6;

            // Dessiner l'objet
            ctx.fillStyle = color.replace(')', `, ${opacity})`).replace('rgb', 'rgba');
            ctx.beginPath();
            ctx.arc(screenX, screenY, size, 0, Math.PI * 2);
            ctx.fill();

            // Ajouter une bordure pour les vaisseaux
            if (obj.what === 'vessel') {
                ctx.strokeStyle = color.replace(')', `, ${opacity * 0.7})`).replace('rgb', 'rgba');
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            // Dessiner un vecteur de mouvement si présent
            if (obj.lastMovement3D) {
                // Le vecteur est déjà roté (à partir des positions rotées)
                const [rotatedMoveX, rotatedMoveY, rotatedMoveZ] = [
                    rotatedX + obj.lastMovement3D[0],
                    rotatedY + obj.lastMovement3D[1],
                    rotatedZ + obj.lastMovement3D[2]
                ];

                const [endX, endY] = project3DToIsometric(
                    rotatedMoveX,
                    rotatedMoveY,
                    rotatedMoveZ,
                    centerX,
                    centerY,
                    scale
                );
                ctx.strokeStyle = color.replace(')', `, ${opacity * 0.5})`).replace('rgb', 'rgba');
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(screenX, screenY);
                ctx.lineTo(endX, endY);
                ctx.stroke();

                // Arrowhead
                const angle = Math.atan2(endY - screenY, endX - screenX);
                const arrowsize = 8;
                ctx.beginPath();
                ctx.moveTo(endX, endY);
                ctx.lineTo(endX - arrowsize * Math.cos(angle - Math.PI / 6), endY - arrowsize * Math.sin(angle - Math.PI / 6));
                ctx.lineTo(endX - arrowsize * Math.cos(angle + Math.PI / 6), endY - arrowsize * Math.sin(angle + Math.PI / 6));
                ctx.closePath();
                ctx.fill();
            }

            // Label optionnel pour les vaisseaux
            if (obj.what === 'vessel') {
                ctx.fillStyle = color;
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(
                    obj.id.split('-')[1] || 'Unknown',
                    screenX,
                    screenY - size - 15
                );
            }
        }

        // Afficher coordonnées du centre
        ctx.fillStyle = 'rgba(6, 182, 212, 0.5)';
        ctx.font = '10px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
            `[0, 0, 0] @ Zoom: ${userZoom.toFixed(2)}x | Objects: ${scannedObjects.length} | Rot: [${rotation.x.toFixed(2)}, ${rotation.y.toFixed(2)}]`,
            10,
            20
        );

    }, [dimensions, scannedObjects, sortedObjects, userZoom, rotation, vessel.name, tick]);

    const isVesselDead = vessel.destroyed !== undefined || vessel.hp <= 0;

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (isDragging) return; // Ignorer les clics si en train de faire tourner
        if (isVesselDead) return; // Ignorer les clics si le vaisseau est mort

        if (!canvasRef.current || !onSelectTarget) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const canvasX = e.clientX - rect.left;
        const canvasY = e.clientY - rect.top;

        const centerX = canvasRef.current.width / 2;
        const centerY = canvasRef.current.height / 2;
        const scale = 2 * userZoom;

        // Trouver l'objet cliqué (collision simple basée sur la distance)
        const clickRadius = 10;
        for (const obj of sortedObjects) {
            // Appliquer la rotation 3D avant la projection
            const [rotatedX, rotatedY, rotatedZ] = rotate3D(
                obj.position3D[0],
                obj.position3D[1],
                obj.position3D[2],
                rotation.x,
                rotation.y
            );

            const [screenX, screenY] = project3DToIsometric(
                rotatedX,
                rotatedY,
                rotatedZ,
                centerX,
                centerY,
                scale
            );

            const distance = Math.sqrt(
                Math.pow(canvasX - screenX, 2) + Math.pow(canvasY - screenY, 2)
            );

            if (distance < clickRadius) {
                const type = e.shiftKey ? 'attack' : 'move';
                onSelectTarget(
                    obj.position3D[0],
                    obj.position3D[1],
                    obj.position3D[2],
                    type,
                    obj.what === 'vessel' ? obj.id.split('-')[1] : undefined
                );
                return;
            }
        }
    };

    return (
        <div
            ref={containerRef}
            className="relative w-full h-full bg-[#050505] border border-cyan-900/30 rounded overflow-hidden"
            onWheel={handleWheel}
            onContextMenu={(e) => e.preventDefault()}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
        >
            <canvas
                ref={canvasRef}
                width={dimensions.width}
                height={dimensions.height}
                onClick={handleCanvasClick}
                style={{ display: 'block', cursor: isDragging ? 'grabbing' : 'crosshair' }}
            />
            <div className="absolute bottom-2 right-2 text-xs text-cyan-500/60 font-mono">
                <div>Scroll: Zoom</div>
                <div>Right-click: Rotate</div>
                <div>Click: Move | Shift+Click: Attack</div>
            </div>

            {/* Écran de mort du vaisseau */}
            {isVesselDead && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/90 z-50 backdrop-blur-sm">
                    <div className="text-center">
                        <div className="text-red-600 font-mono text-6xl font-bold mb-4 animate-pulse" 
                             style={{ textShadow: '0 0 20px rgba(220, 38, 38, 0.8)' }}>
                            ▲ YOU DEAD ▲
                        </div>
                        <div className="text-red-500 font-mono text-sm tracking-widest">
                            {vessel.destroyed?.reason || `Vessel destroyed at ${vessel.destroyed?.timestamp}`}
                        </div>
                        <div className="mt-6 text-cyan-400 font-mono text-xs animate-pulse">
                            [ AWAITING RESPAWN... ]
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
