import { useEffect, useRef, useCallback } from 'react';

export function parseWsMessage(data) {
  try { return JSON.parse(data); } catch { return null; }
}

export function useWebSocket(url, onMessage) {
  const wsRef = useRef(null);
  const reconnectRef = useRef(null);
  const delayRef = useRef(1000);

  const connect = useCallback(() => {
    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[ws] Connected');
        delayRef.current = 1000;
      };

      ws.onmessage = (e) => {
        const msg = parseWsMessage(e.data);
        if (msg) onMessage(msg);
      };

      ws.onclose = () => {
        console.log(`[ws] Closed — reconnecting in ${delayRef.current}ms`);
        reconnectRef.current = setTimeout(() => {
          delayRef.current = Math.min(delayRef.current * 2, 30000);
          connect();
        }, delayRef.current);
      };

      ws.onerror = () => {}; // onclose will fire
    } catch {
      // WebSocket not available
    }
  }, [url, onMessage]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);
}
