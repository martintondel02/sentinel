import { useState, useEffect } from 'react';
import styles from './TopBar.module.css';

function UTCClock() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const h = String(now.getUTCHours()).padStart(2, '0');
      const m = String(now.getUTCMinutes()).padStart(2, '0');
      const s = String(now.getUTCSeconds()).padStart(2, '0');
      setTime(`UTC ${h}:${m}:${s} Z`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span className={styles.clock} data-testid="utc-clock">{time}</span>;
}

function SourceDot({ active }) {
  return <span className={`${styles.dot} ${active ? styles.dotActive : styles.dotInactive}`} />;
}

export default function TopBar({ sources, onSettingsClick }) {
  const sourceList = Object.entries(sources || {});
  const activeCount = sourceList.filter(([, v]) => v).length;

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        <span className={styles.logo}>◈ SENTINEL</span>
        <span className={styles.subtitle}>GLOBAL AWARENESS SYSTEM</span>
      </div>
      <div className={styles.center}>
        {sourceList.length > 0 && (
          <span className={styles.sources}>
            {sourceList.map(([key, active]) => (
              <SourceDot key={key} active={active} />
            ))}
            <span className={styles.sourceCount}>{activeCount}/{sourceList.length} FEEDS</span>
          </span>
        )}
      </div>
      <div className={styles.right}>
        <UTCClock />
        <button
          className={styles.settingsBtn}
          data-testid="settings-btn"
          onClick={onSettingsClick}
          aria-label="Settings"
        >⚙</button>
      </div>
    </header>
  );
}
