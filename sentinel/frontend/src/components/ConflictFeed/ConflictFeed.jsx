import styles from './ConflictFeed.module.css';

const SUBTYPE_ICONS = {
  airstrike: '\u2708', battle: '\u2694', explosion: '\uD83D\uDCA5',
  protest: '\u270A', incident: '\u25CF', thermal: '\uD83D\uDD25'
};

const SUBTYPE_COLORS = {
  airstrike: 'var(--accent-conflict)',
  battle: 'var(--accent-conflict)',
  explosion: 'var(--accent-firms)',
  thermal: 'var(--accent-firms)',
  protest: '#f59e0b',
  incident: 'var(--text-secondary)'
};

function EventRow({ event }) {
  const icon = SUBTYPE_ICONS[event.subtype] || '\u25CF';
  const color = SUBTYPE_COLORS[event.subtype] || 'var(--text-secondary)';
  return (
    <div className={styles.eventRow}>
      <span className={styles.eventIcon} style={{ color }}>{icon}</span>
      <div className={styles.eventBody}>
        <div className={styles.eventCountry}>{event.country}</div>
        <div className={styles.eventDesc}>{event.description?.slice(0, 80)}</div>
        <div className={styles.eventMeta}>
          {event.date} · {event.source?.toUpperCase()}
          {event.fatalities > 0 && <span className={styles.fatal}> · {event.fatalities} KIA</span>}
        </div>
      </div>
    </div>
  );
}

function NewsTicker({ news }) {
  if (!news?.length) return null;
  return (
    <div className={styles.ticker}>
      <span className={styles.tickerLabel}>LIVE</span>
      <div className={styles.tickerTrack}>
        <div className={styles.tickerContent}>
          {[...news, ...news].map((n, i) => (
            <a key={i} href={n.url} target="_blank" rel="noopener noreferrer" className={styles.tickerItem}>
              [{n.source?.toUpperCase()}] {n.title}
              <span className={styles.tickerSep}> ◈ </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ConflictFeed({ events, news }) {
  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>CONFLICT FEED</div>
      <div className={styles.events}>
        {(events || []).slice(0, 50).map(e => (
          <EventRow key={e.id} event={e} />
        ))}
        {(!events || events.length === 0) && (
          <div className={styles.empty}>SCANNING...</div>
        )}
      </div>
      <NewsTicker news={news} />
    </div>
  );
}
