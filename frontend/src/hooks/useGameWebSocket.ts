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
                            logs: prev?.logs || [{
                                id: Date.now().toString(),
                                timestamp: Date.now(),
                                text: `System connected. Detected ${vesselsInfo.length} vessels.`,
                                type: 'success'
                            }],
                            // Fallback par défaut si la taille de la map n'est pas dans le hello
                            mapWidth: prev?.mapWidth || data.mapWidth || 1000, 
                            mapHeight: prev?.mapHeight || data.mapHeight || 1000,
                            tick: prev?.tick || data.tick || 0
                        }));
                    } else if (data.type === 'GAME_STATE') {
                        setGameState(data.payload);
                    } else if (data.type === 'recv' && data.name && (
                        data.stype === 'active_scan' || data.stype === 'passive_scan' || 
                        data.data?.type === 'active_scan' || data.data?.type === 'passive_scan'
                    )) {
                        // Cas où l'on reçoit une position relative d'un scan (actif ou passif)
                        setGameState(prev => {
                            if (!prev) return prev;
                            const scanData = data.data;
                            if (!scanData) return prev;
                            
                            const now = Date.now();
                            // On retrouve le vaisseau pour lire son scanInterval (ou fallback par défaut de 6s)
                            const vessel = prev.vessels.find(v => v.name === data.name);
                            const scanInterval = vessel?.scanInterval || 6000;

                            let newScannedObjects = prev.scannedObjects;
                            let newLogs = prev.logs;

                            // Nettoyage des vieux objets
                            newScannedObjects = newScannedObjects.filter(o => (now - o.timestamp < o.scanInterval));

                            // Si le scan passif est un mouvement (sans position absolue, on a juste movement=[dx,dy])
                            if ((data.stype === 'passive_scan' || scanData.type === 'passive_scan') && scanData.what === 'move') {
                                const moveId = `${data.name}-move-${now}`;
                                const enemyName = scanData.vessel; // Nom de l'ennemi (ex: 'Equipe:3')
                                const movement = scanData.movement as [number, number]; // [dx, dy] vecteur de déplacement

                                // On regarde si on connait déjà ce vaisseau grâce à un scan actif précédent
                                const existingEnemyIndex = newScannedObjects.findIndex(o => o.what === 'vessel' && o.scannedBy === data.name && o.id.includes(enemyName || ''));

                                if (existingEnemyIndex !== -1 && movement) {
                                    // On met à jour sa position estimée sur le radar !
                                    const oldPos = newScannedObjects[existingEnemyIndex].position;
                                    const newPos: [number, number] = [oldPos[0] + movement[0], oldPos[1] + movement[1]];
                                    
                                    newScannedObjects[existingEnemyIndex] = {
                                        ...newScannedObjects[existingEnemyIndex],
                                        position: newPos,
                                        timestamp: now, // On reset le timer de disparition vu qu'on a une info fraîche
                                        lastMovement: movement // On sauvegarde le mouvement pour la flèche
                                    };
                                    
                                    newLogs = [...newLogs, {
                                        id: moveId,
                                        timestamp: now,
                                        text: `[${data.name}] Tracked movement of ${enemyName} to [${newPos[0]}, ${newPos[1]}]`,
                                        type: 'info'
                                    }];
                                } else {
                                    // Si on ne le connaissait pas, on le met juste dans les logs
                                    newLogs = [...newLogs, {
                                        id: moveId,
                                        timestamp: now,
                                        text: `[${data.name}] Detected movement of unknown ${enemyName || 'vessel'} by vector [${movement?.join(', ')}]`,
                                        type: 'warning'
                                    }];
                                }
                            } else if (scanData.position) {
                                // Scans actifs ou explosions
                                // Si c'est un vaisseau, on stocke son nom dans l'id pour pouvoir le retrouver lors d'un move passif
                                const objName = scanData.what === 'vessel' && scanData.vessel ? scanData.vessel : scanData.what;
                                const newObjId = `${data.name}-${objName}-${scanData.position[0]}-${scanData.position[1]}`;
                                
                                let customScanInterval = scanInterval;
                                if (scanData.what === 'explosion') customScanInterval = 3000;
                                else if (scanData.what === 'laser') customScanInterval = 500;
                                else if (scanData.what === 'missile') customScanInterval = 1000;
                                else if (scanData.what === 'iem') customScanInterval = 1500;

                                const newObj: ScannedObject = {
                                    id: newObjId,
                                    scannedBy: data.name,
                                    what: scanData.what,
                                    position: scanData.position as [number, number],
                                    timestamp: now,
                                    scanInterval: customScanInterval,
                                    lastMovement: (scanData.vector || scanData.movement) as [number, number] | undefined
                                };

                                // On retire l'objet s'il existait déjà pour le remplacer
                                // Si c'est un vaisseau scanné, on retire ses anciennes positions potentielles
                                if (scanData.what === 'vessel' && scanData.vessel) {
                                    newScannedObjects = newScannedObjects.filter(o => !(o.what === 'vessel' && o.id.includes(scanData.vessel)));
                                } else {
                                    newScannedObjects = newScannedObjects.filter(o => o.id !== newObjId);
                                }
                                
                                newScannedObjects.push(newObj);

                                if (scanData.what === 'explosion') {
                                    newLogs = [...newLogs, {
                                        id: `${newObjId}-log`,
                                        timestamp: now,
                                        text: `[${data.name}] Explosion detected at relative [${scanData.position.join(', ')}]`,
                                        type: 'error'
                                    }];
                                } else if (['laser', 'missile', 'iem'].includes(scanData.what)) {
                                    newLogs = [...newLogs, {
                                        id: `${newObjId}-log`,
                                        timestamp: now,
                                        text: `[${data.name}] Detected ${scanData.what.toUpperCase()} at relative [${scanData.position.join(', ')}]`,
                                        type: 'warning'
                                    }];
                                }
                            }
                            
                            // On limite à 50 logs max
                            if (newLogs.length > 50) newLogs = newLogs.slice(-50);

                            return {
                                ...prev,
                                scannedObjects: newScannedObjects,
                                logs: newLogs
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
                            logs: prev?.logs || [],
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

    const addLocalEffect = useCallback((vesselName: string, type: string, dx: number, dy: number) => {
        setGameState(prev => {
            if (!prev) return prev;
            const now = Date.now();
            let customScanInterval = 1000;
            if (type === 'laser') customScanInterval = 500;
            if (type === 'missile') customScanInterval = 1000;
            if (type === 'iem') customScanInterval = 1500;

            const newObj = {
                id: `local-${vesselName}-${type}-${now}`,
                scannedBy: vesselName,
                what: type,
                position: [dx, dy] as [number, number],
                timestamp: now,
                scanInterval: customScanInterval
            };

            return {
                ...prev,
                scannedObjects: [...prev.scannedObjects, newObj]
            };
        });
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

    return { status, gameState, sendCommand, addLocalEffect };
};
