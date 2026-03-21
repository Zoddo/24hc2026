import { useState, useEffect, useCallback, useRef } from 'react';
import { GameState, ConnectionStatus } from '../types/game.types';

const WS_URL = 'ws://localhost:4000';

export const useGameWebSocket = () => {
    const [status, setStatus] = useState<ConnectionStatus>('DISCONNECTED');
    const [gameState, setGameState] = useState<GameState | null>(null);
    const wsRef = useRef<WebSocket | null>(null);

    const connect = useCallback(() => {
        setStatus('CONNECTING');
        const ws = new WebSocket(WS_URL);

        ws.onopen = () => setStatus('CONNECTED');
        ws.onclose = () => setStatus('DISCONNECTED');
        ws.onerror = () => setStatus('ERROR');

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                
                // Adapter cette condition selon le payload réel de votre backend
                if (data.type === 'GAME_STATE') {
                    setGameState(data.payload);
                }
            } catch (err) {
                console.error('Failed to parse WS message:', err);
            }
        };

        wsRef.current = ws;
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
            if (wsRef.current) {
                wsRef.current.close();
            }
        };
    }, [connect]);

    return { status, gameState, sendCommand };
};
