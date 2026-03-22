import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { GameState, ConnectionStatus, ScannedObject } from '../types/game.types';

// const WS_URL = 'ws://10.118.173.143:8080/';
const WS_URL = 'ws://10.118.173.143:8080/';

interface ReconnectState {
    attemptCount: number;
    nextDelay: number;
}

export const useGameWebSocket = () => {
    const [status, setStatus] = useState<ConnectionStatus>('DISCONNECTED');
    const [gameState, setGameState] = useState<GameState | null>(null);
    const wsRef = useRef<WebSocket | null>(null);
    const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const heartbeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const timeoutIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const lastMessageTimeRef = useRef<number>(Date.now());
    
    const reconnectStateRef = useRef<ReconnectState>({
        attemptCount: 0,
        nextDelay: 1000
    });

    // Configuration
    const HEARTBEAT_INTERVAL = 30000; // 30 secondes
    const MESSAGE_TIMEOUT = 60000; // 60 secondes
    const MAX_RECONNECT_ATTEMPTS = 10;
    const MAX_BACKOFF_DELAY = 60000; // 60 secondes

    const connect = useCallback(() => {
        console.log('🔌 Attempting to connect to WebSocket...');
        setStatus('CONNECTING');
        try {
            const ws = new WebSocket(WS_URL);

            ws.onopen = () => {
                console.log('✅ WebSocket connected successfully');
                setStatus('CONNECTED');
                lastMessageTimeRef.current = Date.now();
                reconnectStateRef.current.attemptCount = 0;
                reconnectStateRef.current.nextDelay = 1000;

                // Démarrer heartbeat
                if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
                heartbeatIntervalRef.current = setInterval(() => {
                    if (ws && ws.readyState === WebSocket.OPEN) {
                        ws.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
                        console.log('💓 Sending heartbeat...');
                    }
                }, HEARTBEAT_INTERVAL);

                // Démarrer timeout pour détecter les connexions mortes
                if (timeoutIntervalRef.current) clearInterval(timeoutIntervalRef.current);
                timeoutIntervalRef.current = setInterval(() => {
                    const timeSinceLastMessage = Date.now() - lastMessageTimeRef.current;
                    if (timeSinceLastMessage > MESSAGE_TIMEOUT) {
                        console.warn(`⏱️ Timeout! No message received in ${timeSinceLastMessage}ms`);
                        ws.close(1000, 'Timeout detected');
                    }
                }, MESSAGE_TIMEOUT);
            };
            
            ws.onclose = () => {
                console.log('🔌 WebSocket closed');
                setStatus('DISCONNECTED');
                
                // Nettoyer les intervalles
                if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
                if (timeoutIntervalRef.current) clearInterval(timeoutIntervalRef.current);
                
                // Tenter de se reconnecter
                const { attemptCount, nextDelay } = reconnectStateRef.current;
                
                if (attemptCount >= MAX_RECONNECT_ATTEMPTS) {
                    console.error(`❌ Max reconnection attempts reached (${MAX_RECONNECT_ATTEMPTS})`);
                    setStatus('ERROR');
                    setGameState(prev => prev ? {
                        ...prev,
                        logs: [...(prev.logs || []), {
                            id: `error-max-reconnect-${Date.now()}`,
                            timestamp: Date.now(),
                            text: '❌ Max reconnection attempts reached. Please refresh the page.',
                            type: 'error'
                        }]
                    } : null);
                    return;
                }

                console.log(`🔄 Reconnecting... (Attempt ${attemptCount + 1}/${MAX_RECONNECT_ATTEMPTS}, waiting ${nextDelay}ms)`);
                setStatus('RECONNECTING');
                
                reconnectTimeoutRef.current = setTimeout(() => connect(), nextDelay);
            };
            
            ws.onerror = (event) => {
                console.error('⚠️ WebSocket error:', event);
                setStatus('ERROR');
            };

            ws.onmessage = (event) => {
                lastMessageTimeRef.current = Date.now(); // Réinitialiser le timeout
                try {
                    const data = JSON.parse(event.data);
                    
                    console.log("📥 WS Message:", data); // Log pour voir la structure exacte

                    // Ignorer les pings/pongs automatiques
                    if (data.type === 'ping' || data.type === 'pong') {
                        if (ws && ws.readyState === WebSocket.OPEN && data.type === 'ping') {
                            ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
                        }
                        console.log('💓 Heartbeat OK');
                        return;
                    }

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
                            let currentState = prev;
                            if (!currentState) {
                                // Fallback : on recrée un state à la volée si on a raté le 'hello'
                                currentState = {
                                    vessels: [{ name: data.name, hp: 100, inBattle: false, stats: [0, 0, 0, 0] }],
                                    scannedObjects: [], logs: [], mapWidth: 1000, mapHeight: 1000, tick: 0
                                };
                            } else if (data.name && !currentState.vessels.find(v => v.name === data.name)) {
                                // On ajoute le vaisseau s'il était inconnu
                                currentState = { ...currentState, vessels: [...currentState.vessels, { name: data.name, hp: 100, inBattle: false, stats: [0, 0, 0, 0] }] };
                            }

                            const scanData = data.data;
                            if (!scanData) return currentState;
                            
                            const now = Date.now();
                            // On retrouve le vaisseau pour lire son scanInterval (ou fallback par défaut de 6s)
                            const vessel = currentState.vessels.find(v => v.name === data.name);
                            const scanInterval = vessel?.scanInterval || 6000;

                            let newScannedObjects = currentState.scannedObjects;
                            let newLogs = currentState.logs;

                            // Nettoyage des vieux objets (mais pas les astéroïdes qui sont statiques)
                            // Les objets restent visibles 3x plus longtemps pour que les mouvements se mettent à jour
                            newScannedObjects = newScannedObjects.filter(o => 
                                o.what === 'asteroid' || (now - o.timestamp < o.scanInterval * 3)
                            );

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
                                        position3D: [newPos[0], newPos[1], newScannedObjects[existingEnemyIndex].position3D?.[2] ?? 0] as [number, number, number],
                                        timestamp: now, // On reset le timer de disparition vu qu'on a une info fraîche
                                        lastMovement: movement,
                                        lastMovement3D: [movement[0], movement[1], 0] as [number, number, number]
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
                                    position3D: [
                                        scanData.position[0] as number,
                                        scanData.position[1] as number,
                                        scanData.position[2] ?? 0
                                    ] as [number, number, number],
                                    timestamp: now,
                                    scanInterval: customScanInterval,
                                    lastMovement: (scanData.vector || scanData.movement) as [number, number] | undefined,
                                    lastMovement3D: scanData.vector3D 
                                        ? (scanData.vector3D as [number, number, number])
                                        : scanData.vector || scanData.movement 
                                            ? [scanData.vector?.[0] || scanData.movement?.[0] || 0, scanData.vector?.[1] || scanData.movement?.[1] || 0, 0] as [number, number, number]
                                            : undefined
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
                                        text: `[${data.name}] 💥 Explosion detected at relative [${scanData.position.join(', ')}]`,
                                        type: 'error'
                                    }];
                                } else if (scanData.what === 'mine') {
                                    newLogs = [...newLogs, {
                                        id: `${newObjId}-log`,
                                        timestamp: now,
                                        text: `[${data.name}] 💣 Mine detected at relative [${scanData.position.join(', ')}]`,
                                        type: 'warning'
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
                            
                            // On limite à 30 logs max pour optimiser la performance
                            if (newLogs.length > 30) newLogs = newLogs.slice(-30);

                            return {
                                ...currentState,
                                scannedObjects: newScannedObjects,
                                logs: newLogs
                            };
                        });
                    } else if (data.type === 'recv' && data.name && (data.stype === 'move_aborded' || data.data?.type === 'move_aborded')) {
                        // Gestion de l'erreur de déplacement
                        setGameState(prev => {
                            if (!prev) return prev;
                            const now = Date.now();
                            return {
                                ...prev,
                                vessels: prev.vessels.map(v => 
                                    v.name === data.name 
                                        ? { ...v, lastError: { type: 'move_aborded', timestamp: now } }
                                        : v
                                ),
                                logs: [...(prev.logs || []), {
                                    id: `${data.name}-move-abort-${now}`,
                                    timestamp: now,
                                    text: `[${data.name}] ❌ Move aborted! Distance exceeds capacity or path blocked!`,
                                    type: 'error'
                                }]
                            };
                        });
                    } else if (
                        (
                            data.type === 'damage' ||
                            data.type === 'dammage' ||
                            (
                                data.type === 'recv' &&
                                (data.stype === 'damage' || data.stype === 'dammage')
                            )
                        )
                    ) {
                        // Gestion des degats relayes: supporte `damage` et `dammage`
                        const payload = (data.type === 'recv' && data.data) ? data.data : data;
                        const explicitHp = typeof payload?.hp === 'number'
                            ? payload.hp
                            : (typeof data.hp === 'number' ? data.hp : undefined);
                        const damageAmount = typeof payload?.damage === 'number'
                            ? payload.damage
                            : typeof payload?.dammage === 'number'
                                ? payload.dammage
                                : typeof payload?.amount === 'number'
                                    ? payload.amount
                                    : (typeof data.damage === 'number' ? data.damage : undefined);

                        if (explicitHp === undefined && damageAmount === undefined) {
                            return;
                        }
                        
                        // Si pas de name, appliquer à TOUS les vaisseaux (damage global/broadcast)
                        const targetName = data.name;

                        setGameState(prev => {
                            let currentState = prev;
                            if (!currentState) {
                                currentState = {
                                    vessels: [],
                                    scannedObjects: [],
                                    logs: [],
                                    mapWidth: 1000,
                                    mapHeight: 1000,
                                    tick: 0
                                };
                            }

                            // Si targetName existe et le vaisseau n'existe pas, le créer
                            if (targetName && !currentState.vessels.find(v => v.name === targetName)) {
                                currentState = {
                                    ...currentState,
                                    vessels: [
                                        ...currentState.vessels,
                                        { name: targetName, hp: 100, inBattle: false, stats: [0, 0, 0, 0] }
                                    ]
                                };
                            }

                            const now = Date.now();
                            // Si targetName existe, appliquer à ce vaisseau spécifique
                            // Sinon, appliquer à TOUS les vaisseaux
                            const updatedVessels = currentState.vessels.map(v => {
                                if (targetName && v.name !== targetName) return v;

                                const nextHp = explicitHp !== undefined
                                    ? explicitHp
                                    : Math.max(0, v.hp - (damageAmount ?? 0));
                                const isDestroyed = nextHp <= 0;

                                return {
                                    ...v,
                                    hp: nextHp,
                                    ...(isDestroyed
                                        ? { destroyed: { reason: 'Vessel destroyed (hp: 0)', timestamp: now } }
                                        : {})
                                };
                            });

                            // Logs pour chaque vaisseau affecté
                            let newLogs = [...(currentState.logs || [])];
                            
                            if (targetName) {
                                // Damage spécifique à un vaisseau
                                const vesselHp = updatedVessels.find(v => v.name === targetName)?.hp ?? 0;
                                const isDestroyed = vesselHp <= 0;
                                const detail = explicitHp !== undefined
                                    ? `HP: ${vesselHp}`
                                    : `-${damageAmount} HP => ${vesselHp}`;
                                newLogs.push({
                                    id: `${targetName}-damage-${now}`,
                                    timestamp: now,
                                    text: `[${targetName}] 💥 DAMAGE! ${detail}${isDestroyed ? ' - VESSEL DESTROYED!' : ''}`,
                                    type: isDestroyed ? 'error' : 'warning'
                                });
                            } else {
                                // Damage global à tous les vaisseaux affectés
                                updatedVessels.forEach(v => {
                                    const isDestroyed = v.hp <= 0;
                                    const detail = explicitHp !== undefined
                                        ? `HP: ${v.hp}`
                                        : `-${damageAmount} HP => ${v.hp}`;
                                    newLogs.push({
                                        id: `${v.name}-damage-${now}`,
                                        timestamp: now,
                                        text: `[${v.name}] 💥 DAMAGE! ${detail}${isDestroyed ? ' - VESSEL DESTROYED!' : ''}`,
                                        type: isDestroyed ? 'error' : 'warning'
                                    });
                                });
                            }

                            return {
                                ...currentState,
                                vessels: updatedVessels,
                                logs: newLogs.length > 30 ? newLogs.slice(-30) : newLogs
                            };
                        });
                    } else if (data.type === 'ws_close' && data.name) {
                        // Gestion de la fermeture WebSocket = destruction du vaisseau
                        setGameState(prev => {
                            if (!prev) return prev;
                            const now = Date.now();
                            const closeReason = data.data?.reason || 'Connection closed';
                            
                            return {
                                ...prev,
                                vessels: prev.vessels.map(v => 
                                    v.name === data.name 
                                        ? { ...v, destroyed: { reason: closeReason, timestamp: now } }
                                        : v
                                ),
                                logs: [...(prev.logs || []), {
                                    id: `${data.name}-ws-close-${now}`,
                                    timestamp: now,
                                    text: `[${data.name}] 💀 WebSocket closed: ${closeReason} (Code: ${data.data?.code || 'N/A'})`,
                                    type: 'error'
                                }]
                            };
                        });
                    } else if (data.type === 'energy_update' && data.name && typeof data.energy === 'number') {
                        // Mise à jour de l'énergie d'un vaisseau
                        setGameState(prev => {
                            let currentState = prev;
                            if (!currentState) {
                                // Fallback
                                currentState = { vessels: [], scannedObjects: [], logs: [], mapWidth: 1000, mapHeight: 1000, tick: 0 };
                            }
                            if (!currentState.vessels.find(v => v.name === data.name)) {
                                currentState.vessels.push({ name: data.name, hp: 100, inBattle: false, stats: [0,0,0,0], energy: data.energy });
                            }
                            return {
                                ...currentState,
                                vessels: currentState.vessels.map(v => 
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
            
            // Tenter de reconnecter avec backoff exponentiel
            const { attemptCount, nextDelay } = reconnectStateRef.current;
            if (attemptCount < MAX_RECONNECT_ATTEMPTS) {
                reconnectTimeoutRef.current = setTimeout(() => connect(), nextDelay);
                reconnectStateRef.current.attemptCount++;
                reconnectStateRef.current.nextDelay = Math.min(
                    reconnectStateRef.current.nextDelay * 2,
                    MAX_BACKOFF_DELAY
                );
            }
        }
    }, []);

    const sendCommand = useCallback((command: unknown) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(command));
            
            // --- Effet visuel optimiste du mouvement ---
            const cmd = command as any;
            if (cmd?.data?.type === 'move' && cmd?.name && Array.isArray(cmd.data.direction)) {
                const dx = cmd.data.direction[0] || 0;
                const dy = cmd.data.direction[1] || 0;
                const dz = cmd.data.direction[2] || 0;
                
                setGameState(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        vessels: prev.vessels.map(v => 
                            v.name === cmd.name 
                                ? { ...v, lastAction: { type: 'move', dx, dy, dz, timestamp: Date.now() } }
                                : v
                        ),
                        scannedObjects: prev.scannedObjects.map(o => 
                            o.scannedBy === cmd.name
                                ? { 
                                    ...o, 
                                    position: [o.position[0] - dx, o.position[1] - dy] as [number, number],
                                    position3D: [o.position3D[0] - dx, o.position3D[1] - dy, o.position3D[2] - dz] as [number, number, number]
                                  }
                                : o
                        )
                    };
                });
            }

        } else {
            console.warn('Cannot send command: WebSocket is not open.');
        }
    }, []);

    const addLocalEffect = useCallback((vesselName: string, type: string, dx: number, dy: number, dz: number = 0) => {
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
                position3D: [dx, dy, 0] as [number, number, number],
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
            // Nettoyer tous les timers
            if (reconnectTimeoutRef.current) {
                clearTimeout(reconnectTimeoutRef.current);
            }
            if (heartbeatIntervalRef.current) {
                clearInterval(heartbeatIntervalRef.current);
            }
            if (timeoutIntervalRef.current) {
                clearInterval(timeoutIntervalRef.current);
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
