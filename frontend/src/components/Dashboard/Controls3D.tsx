import React, { useState } from 'react';
import { Vessel } from '../../types/game.types';

interface Props {
    vessel: Vessel;
    onMove?: (dx: number, dy: number, dz: number) => void;
    onAttack?: (dx: number, dy: number, dz: number) => void;
    isLoading?: boolean;
}

export const Controls3D: React.FC<Props> = ({ vessel, onMove, onAttack, isLoading = false }) => {
    const [moveX, setMoveX] = useState(0);
    const [moveY, setMoveY] = useState(0);
    const [moveZ, setMoveZ] = useState(0);
    const [attackX, setAttackX] = useState(0);
    const [attackY, setAttackY] = useState(0);
    const [attackZ, setAttackZ] = useState(0);

    const handleMoveSubmit = () => {
        if (onMove) {
            onMove(moveX, moveY, moveZ);
            setMoveX(0);
            setMoveY(0);
            setMoveZ(0);
        }
    };

    const handleAttackSubmit = () => {
        if (onAttack) {
            onAttack(attackX, attackY, attackZ);
            setAttackX(0);
            setAttackY(0);
            setAttackZ(0);
        }
    };

    // Boutons rapides pour directions cardinales
    const quickMoveButtons = [
        { label: '+X', x: 50, y: 0, z: 0 },
        { label: '-X', x: -50, y: 0, z: 0 },
        { label: '+Y', x: 0, y: 50, z: 0 },
        { label: '-Y', x: 0, y: -50, z: 0 },
        { label: '+Z', x: 0, y: 0, z: 50 },
        { label: '-Z', x: 0, y: 0, z: -50 },
    ];

    return (
        <div className="space-y-4">
            {/* Affichage de l'énergie et de la vie */}
            <div className="bg-cyan-900/30 border border-cyan-700/50 rounded p-3 space-y-2">
                <div className="flex justify-between items-center">
                    <span className="text-cyan-400 font-mono text-sm">HP</span>
                    <div className="flex-1 mx-2 bg-black/50 border border-red-700/30 rounded h-4 overflow-hidden">
                        <div
                            style={{ width: `${(vessel.hp / 100) * 100}%` }}
                            className="h-full bg-red-500/70"
                        />
                    </div>
                    <span className="text-red-400 font-mono text-sm">{vessel.hp.toFixed(0)}</span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-cyan-400 font-mono text-sm">ENERGY</span>
                    <div className="flex-1 mx-2 bg-black/50 border border-yellow-700/30 rounded h-4 overflow-hidden">
                        <div
                            style={{ width: `${(vessel.energy || 0) / 100 * 100}%` }}
                            className="h-full bg-yellow-500/70"
                        />
                    </div>
                    <span className="text-yellow-400 font-mono text-sm">{(vessel.energy || 0).toFixed(0)}</span>
                </div>
            </div>

            {/* MOVE 3D */}
            <div className="bg-cyan-900/20 border border-cyan-700/30 rounded p-3 space-y-2">
                <h3 className="text-cyan-400 font-bold text-sm">MOVE 3D</h3>

                {/* Inputs numériques */}
                <div className="grid grid-cols-3 gap-2">
                    <div>
                        <label className="text-xs text-cyan-500/70">X Axis</label>
                        <input
                            type="number"
                            value={moveX}
                            onChange={(e) => setMoveX(Number(e.target.value))}
                            disabled={isLoading}
                            className="w-full bg-black/50 border border-cyan-700/50 rounded px-2 py-1 text-cyan-400 font-mono text-sm focus:outline-none focus:border-cyan-500"
                            placeholder="0"
                            min="-500"
                            max="500"
                        />
                    </div>
                    <div>
                        <label className="text-xs text-cyan-500/70">Y Axis</label>
                        <input
                            type="number"
                            value={moveY}
                            onChange={(e) => setMoveY(Number(e.target.value))}
                            disabled={isLoading}
                            className="w-full bg-black/50 border border-cyan-700/50 rounded px-2 py-1 text-cyan-400 font-mono text-sm focus:outline-none focus:border-cyan-500"
                            placeholder="0"
                            min="-500"
                            max="500"
                        />
                    </div>
                    <div>
                        <label className="text-xs text-cyan-500/70">Z Axis</label>
                        <input
                            type="number"
                            value={moveZ}
                            onChange={(e) => setMoveZ(Number(e.target.value))}
                            disabled={isLoading}
                            className="w-full bg-black/50 border border-cyan-700/50 rounded px-2 py-1 text-cyan-400 font-mono text-sm focus:outline-none focus:border-cyan-500"
                            placeholder="0"
                            min="-500"
                            max="500"
                        />
                    </div>
                </div>

                {/* Boutons rapides */}
                <div className="grid grid-cols-3 gap-1 text-xs">
                    {quickMoveButtons.map((btn, i) => (
                        <button
                            key={i}
                            onClick={() => {
                                setMoveX(btn.x);
                                setMoveY(btn.y);
                                setMoveZ(btn.z);
                            }}
                            disabled={isLoading}
                            className="bg-cyan-700/40 hover:bg-cyan-600/60 disabled:opacity-50 border border-cyan-600/50 rounded px-2 py-1 text-cyan-300 font-mono transition"
                        >
                            {btn.label}
                        </button>
                    ))}
                </div>

                {/* Submit */}
                <button
                    onClick={handleMoveSubmit}
                    disabled={isLoading || (moveX === 0 && moveY === 0 && moveZ === 0)}
                    className="w-full bg-cyan-600/70 hover:bg-cyan-500 disabled:opacity-50 border border-cyan-500 rounded py-2 text-cyan-100 font-bold transition"
                >
                    MOVE [{moveX}, {moveY}, {moveZ}]
                </button>
            </div>

            {/* ATTACK 3D */}
            <div className="bg-red-900/20 border border-red-700/30 rounded p-3 space-y-2">
                <h3 className="text-red-400 font-bold text-sm">ATTACK 3D</h3>

                {/* Inputs numériques */}
                <div className="grid grid-cols-3 gap-2">
                    <div>
                        <label className="text-xs text-red-500/70">X Axis</label>
                        <input
                            type="number"
                            value={attackX}
                            onChange={(e) => setAttackX(Number(e.target.value))}
                            disabled={isLoading}
                            className="w-full bg-black/50 border border-red-700/50 rounded px-2 py-1 text-red-400 font-mono text-sm focus:outline-none focus:border-red-500"
                            placeholder="0"
                            min="-500"
                            max="500"
                        />
                    </div>
                    <div>
                        <label className="text-xs text-red-500/70">Y Axis</label>
                        <input
                            type="number"
                            value={attackY}
                            onChange={(e) => setAttackY(Number(e.target.value))}
                            disabled={isLoading}
                            className="w-full bg-black/50 border border-red-700/50 rounded px-2 py-1 text-red-400 font-mono text-sm focus:outline-none focus:border-red-500"
                            placeholder="0"
                            min="-500"
                            max="500"
                        />
                    </div>
                    <div>
                        <label className="text-xs text-red-500/70">Z Axis</label>
                        <input
                            type="number"
                            value={attackZ}
                            onChange={(e) => setAttackZ(Number(e.target.value))}
                            disabled={isLoading}
                            className="w-full bg-black/50 border border-red-700/50 rounded px-2 py-1 text-red-400 font-mono text-sm focus:outline-none focus:border-red-500"
                            placeholder="0"
                            min="-500"
                            max="500"
                        />
                    </div>
                </div>

                {/* Submit */}
                <button
                    onClick={handleAttackSubmit}
                    disabled={isLoading || (attackX === 0 && attackY === 0 && attackZ === 0)}
                    className="w-full bg-red-600/70 hover:bg-red-500 disabled:opacity-50 border border-red-500 rounded py-2 text-red-100 font-bold transition"
                >
                    ATTACK [{attackX}, {attackY}, {attackZ}]
                </button>
            </div>

            {/* Infos vaiseau */}
            <div className="bg-black/50 border border-cyan-700/20 rounded p-2 text-xs font-mono space-y-1">
                <div className="text-cyan-400">Name: {vessel.name}</div>
                <div className="text-cyan-400">Type: {vessel.type || 'UNKNOWN'}</div>
                <div className="text-cyan-400">Stats: H={vessel.stats[0]} A={vessel.stats[1]} S={vessel.stats[2]} R={vessel.stats[3]}</div>
                <div className="text-cyan-400">Pos: {vessel.position3D ? `[${vessel.position3D.join(', ')}]` : '[?, ?, ?]'}</div>
            </div>
        </div>
    );
};
