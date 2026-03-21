import { useState, useEffect, useCallback, useRef } from 'react';
import { GameState, ConnectionStatus } from '../types/game.types';

const WS_URL = 'ws://10.118.173.143:8080/';

export const useGameWebSocket = () => {
    const [status, setStatus] = useState<ConnectionStatus>('DISCONNECTED');
    const [gameState, setGameState] = useState<GameState | null>(null);
    const wsRef = useRef<WebSocket | null>(null);
    const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const connect = useCallback(() => {
        setStatus('CONNECTING');
        try {
            const ws = new WebSocket(WS_URL);

            ws.onopen = () => setStatus('CONNECTED');
            
            ws.onclose = () => {
                setStatus('DISCONNECTED');
                // Auto-reconnect after 3 seconds
                reconnectTimeoutRef.current = setTimeout(() => connect(), 3000);
            };
            
            ws.onerror = () => {
                setStatus('ERROR');
                // Browser might close the socket after error, onclose will trigger reconnect
            };

            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    
                    console.log("📥 WS Message:", data); // Ajout d'un log pour voir la structure exacte

                    // Gestion du message "hello" ou "GAME_STATE"
                    if (data.type === 'hello' || data.event === 'hello' || data.message === 'hello') {
                        // On suppose que le message hello contient un tableau de vaisseaux
                        const vesselsInfo = data.vessels || data.payload?.vessels || data.data?.vessels || [];
                        
                        setGameState(prev => ({
                            vessels: vesselsInfo,
                            scannedObjects: prev?.scannedObjects || [],
                            // Fallback par défaut si la taille de la map n'est pas dans le hello
                            mapWidth: prev?.mapWidth || data.mapWidth || 1000, 
                            mapHeight: prev?.mapHeight || data.mapHeight || 1000,
                            tick: prev?.tick || data.tick || 0
                        }));
                    } else if (data.type === 'GAME_STATE') {
                        setGameState(data.payload);
                    } else if (data.type === 'recv' && data.name && (data.stype === 'active_scan' || data.data?.type === 'active_scan')) {
                        // Cas où l'on reçoit une position relative d'un scan
                        setGameState(prev => {
                            if (!prev) return prev;
                            const scanData = data.data;
                            if (!scanData || !scanData.position) return prev;
                            
                            const now = Date.now();
                            // ID unique par case et par type pour pouvoir l'écraser s'il est rafraîchi par un nouveau scan
                            const newObjId = `${data.name}-${scanData.what}-${scanData.position[0]}-${scanData.position[1]}`;
                            
                            // On retrouve le vaisseau pour lire son scanInterval (ou fallback par défaut de 6s)
                            const vessel = prev.vessels.find(v => v.name === data.name);
                            const scanInterval = vessel?.scanInterval || 6000;

                            const newObj = {
                                id: newObjId,
                                scannedBy: data.name,
                                what: scanData.what,
                                position: scanData.position as [number, number],
                                timestamp: now,
                                scanInterval: scanInterval
                            };

                            // On retire les vieux objets (dont le temps de scan est dépassé) pour nettoyer le DOM, 
                            // et l'objet à la même position s'il existe déjà pour le remplacer (remettre l'opacité à 1)
                            const filteredObjects = prev.scannedObjects.filter(o => 
                                o.id !== newObjId && (now - o.timestamp < o.scanInterval)
                            );
                            
                            return {
                                ...prev,
                                scannedObjects: [...filteredObjects, newObj]
                            };
                        });
                    } else if (data.type === 'energy_update' && data.name && typeof data.energy === 'number') {
                        // Mise à jour de l'énergie d'un vaisseau
                        setGameState(prev => {
                            if (!prev) return prev;
                            return {
                                ...prev,
                                vessels: prev.vessels.map(v => 
                                    v.name === data.name ? { ...v, energy: data.energy } : v
                                )
                            };
                        });
                    } else if (data.vessels) {
                        // Si le payload brut contient 'vessels'
                        setGameState(prev => ({
                            vessels: data.vessels,
                            scannedObjects: prev?.scannedObjects || [],
                            mapWidth: data.mapWidth || prev?.mapWidth || 1000,
                            mapHeight: data.mapHeight || prev?.mapHeight || 1000,
                            tick: data.tick || prev?.tick || 0
                        }));
                    }
                } catch (err) {
                    console.error('Failed to parse WS message:', err);
                }
            };

            wsRef.current = ws;
        } catch (err) {
            console.error('WebSocket connection failed:', err);
            setStatus('ERROR');
            reconnectTimeoutRef.current = setTimeout(() => connect(), 3000);
        }
    }, []);

    const sendCommand = useCallback((command: unknown) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(command));
        } else {
            console.warn('Cannot send command: WebSocket is not open.');
        }
    }, []);

    useEffect(() => {
        connect();
        return () => {
            if (reconnectTimeoutRef.current) {
                clearTimeout(reconnectTimeoutRef.current);
            }
            if (wsRef.current) {
                // Prevent onclose from trying to reconnect when unmounting
                wsRef.current.onclose = null;
                wsRef.current.close();
            }
        };
    }, [connect]);

    return { status, gameState, sendCommand };
};
