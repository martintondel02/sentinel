import { useState, useEffect, useCallback } from 'react';
import { useWebSocket } from './useWebSocket.js';

export function useAssets() {
  const [aircraft, setAircraft] = useState([]);
  const [vessels, setVessels] = useState([]);
  const [carriers, setCarriers] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [firms, setFirms] = useState([]);
  const [news, setNews] = useState([]);
  const [sources, setSources] = useState({});

  // Fetch static/slow data on mount
  useEffect(() => {
    fetch('/api/carriers').then(r => r.json()).then(d => setCarriers(d.carriers || [])).catch(() => {});
    fetch('/api/conflicts').then(r => r.json()).then(d => {
      const all = d.events || [];
      setConflicts(all.filter(e => e.type === 'conflict'));
      setFirms(all.filter(e => e.type === 'firms'));
    }).catch(() => {});
    fetch('/api/news').then(r => r.json()).then(d => setNews(d.articles || [])).catch(() => {});
    fetch('/api/config/status').then(r => r.json()).then(setSources).catch(() => {});

    // Refresh conflicts and news periodically
    const conflictInterval = setInterval(() => {
      fetch('/api/conflicts').then(r => r.json()).then(d => {
        const all = d.events || [];
        setConflicts(all.filter(e => e.type === 'conflict'));
        setFirms(all.filter(e => e.type === 'firms'));
      }).catch(() => {});
    }, 30 * 60 * 1000); // 30 min

    const newsInterval = setInterval(() => {
      fetch('/api/news').then(r => r.json()).then(d => setNews(d.articles || [])).catch(() => {});
    }, 5 * 60 * 1000); // 5 min

    return () => {
      clearInterval(conflictInterval);
      clearInterval(newsInterval);
    };
  }, []);

  // WebSocket for live aircraft + vessel updates
  const handleWsMessage = useCallback((msg) => {
    if (msg.type === 'update') {
      if (msg.aircraft) setAircraft(msg.aircraft);
      if (msg.vessels) setVessels(msg.vessels);
    }
  }, []);

  const wsUrl = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws`;
  useWebSocket(wsUrl, handleWsMessage);

  return { aircraft, vessels, carriers, conflicts, firms, news, sources };
}
