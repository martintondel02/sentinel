import { useEffect, useRef, useCallback } from 'react';
import styles from './Globe.module.css';

const MARKER_COLORS = {
  aircraft: '#ffd700',
  vessel: '#00ff88',
  carrier: '#00d4ff',
  conflict: '#ff4444',
  firms: '#ff6b35'
};

export default function Globe({ aircraft, vessels, carriers, conflicts, firms, onAssetClick }) {
  const mountRef = useRef(null);
  const globeRef = useRef(null);

  const initGlobe = useCallback(async () => {
    if (!mountRef.current || globeRef.current) return;
    const { default: GlobeGL } = await import('globe.gl');

    const globe = GlobeGL()(mountRef.current)
      .globeImageUrl(null)
      .backgroundColor('#13151a')
      .showGraticules(true)
      .atmosphereColor('#00d4ff')
      .atmosphereAltitude(0.12);

    // Dark globe surface
    globe.globeMaterial().color.set('#0d1b2a');

    // Auto-rotate slowly
    globe.controls().autoRotate = true;
    globe.controls().autoRotateSpeed = 0.3;

    globeRef.current = globe;

    // Handle resize
    const ro = new ResizeObserver(() => {
      if (mountRef.current) {
        globe.width(mountRef.current.clientWidth);
        globe.height(mountRef.current.clientHeight);
      }
    });
    ro.observe(mountRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => { initGlobe(); }, [initGlobe]);

  // Update points layer when data changes
  useEffect(() => {
    if (!globeRef.current) return;
    const allPoints = [
      ...(aircraft || []).map(a => ({ ...a, color: MARKER_COLORS.aircraft, size: 0.3 })),
      ...(vessels || []).map(v => ({ ...v, color: MARKER_COLORS.vessel, size: 0.4 })),
      ...(carriers || []).map(c => ({ ...c, color: MARKER_COLORS.carrier, size: 0.8 })),
    ];
    globeRef.current
      .pointsData(allPoints)
      .pointLat('lat').pointLng('lon')
      .pointColor('color').pointRadius('size')
      .pointAltitude(0.01)
      .pointLabel(d => `
        <div style="background:#1e2028ee;border:1px solid #00d4ff44;padding:6px 10px;border-radius:3px;font-family:'Space Mono',monospace;font-size:11px;color:#e0e8f0;">
          <div style="color:#00d4ff;font-weight:bold;margin-bottom:2px;">${d.callsign || d.name || d.id}</div>
          <div>${d.type?.toUpperCase()} ${d.theater ? '· ' + d.theater : ''}</div>
        </div>
      `)
      .onPointClick(d => onAssetClick && onAssetClick(d));
  }, [aircraft, vessels, carriers, onAssetClick]);

  // Conflict rings
  useEffect(() => {
    if (!globeRef.current) return;
    const rings = [
      ...(conflicts || []).map(c => ({
        lat: c.lat, lng: c.lon,
        maxR: 2, propagationSpeed: 1.5,
        repeatPeriod: 1200, color: () => MARKER_COLORS.conflict
      })),
      ...(firms || []).map(f => ({
        lat: f.lat, lng: f.lon,
        maxR: 1.5, propagationSpeed: 2,
        repeatPeriod: 800, color: () => MARKER_COLORS.firms
      }))
    ];
    globeRef.current
      .ringsData(rings)
      .ringLat('lat').ringLng('lng')
      .ringMaxRadius('maxR')
      .ringPropagationSpeed('propagationSpeed')
      .ringRepeatPeriod('repeatPeriod')
      .ringColor('color');
  }, [conflicts, firms]);

  // Aircraft arcs (flight trails)
  useEffect(() => {
    if (!globeRef.current) return;
    const arcs = (aircraft || [])
      .filter(a => a.heading && a.speed > 100)
      .map(a => {
        const dist = 0.5;
        const rad = (a.heading * Math.PI) / 180;
        return {
          startLat: a.lat, startLng: a.lon,
          endLat: a.lat + Math.cos(rad) * dist,
          endLng: a.lon + Math.sin(rad) * dist,
          color: ['#ffd70088', '#ffd70000']
        };
      });
    globeRef.current
      .arcsData(arcs)
      .arcStartLat('startLat').arcStartLng('startLng')
      .arcEndLat('endLat').arcEndLng('endLng')
      .arcColor('color')
      .arcDashLength(0.4)
      .arcDashGap(0.2)
      .arcDashAnimateTime(1500)
      .arcStroke(0.3);
  }, [aircraft]);

  return <div ref={mountRef} className={styles.globe} />;
}
