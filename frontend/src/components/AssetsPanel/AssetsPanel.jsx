import styles from './AssetsPanel.module.css';

function AssetRow({ asset, onSelect }) {
  const label = asset.callsign || asset.name || asset.id;
  return (
    <div className={styles.assetRow} onClick={() => onSelect(asset)}>
      <span className={`${styles.dot} ${styles[asset.type]}`} />
      <span className={styles.assetLabel}>{label}</span>
      {asset.alt > 0 && <span className={styles.assetMeta}>{Math.round(asset.alt / 1000)}k ft</span>}
      {asset.theater && <span className={styles.assetMeta}>{asset.theater}</span>}
    </div>
  );
}

function Section({ title, color, children, defaultOpen = false }) {
  return (
    <details className={styles.section} open={defaultOpen}>
      <summary className={styles.sectionHeader}>
        <span className={styles.sectionDot} style={{ background: color }} />
        <span>{title}</span>
      </summary>
      <div className={styles.sectionBody}>{children}</div>
    </details>
  );
}

function SelectedCard({ asset }) {
  if (!asset) return null;
  const rows = [
    ['ID', asset.id],
    ['TYPE', asset.type?.toUpperCase()],
    ['LAT/LON', `${asset.lat?.toFixed(2)}\u00B0 / ${asset.lon?.toFixed(2)}\u00B0`],
    asset.alt && ['ALT', `${asset.alt.toLocaleString()} ft`],
    asset.speed && ['SPEED', `${Math.round(asset.speed)} kt`],
    asset.heading && ['HDG', `${Math.round(asset.heading)}\u00B0`],
    asset.theater && ['THEATER', asset.theater],
    asset.country && ['COUNTRY', asset.country],
  ].filter(Boolean);

  return (
    <div className={styles.selectedCard}>
      <div className={styles.selectedTitle}>{asset.callsign || asset.name || asset.id}</div>
      {rows.map(([label, value]) => (
        <div key={label} className={styles.selectedRow}>
          <span className={styles.selectedLabel}>{label}</span>
          <span className={styles.selectedValue}>{value}</span>
        </div>
      ))}
    </div>
  );
}

export default function AssetsPanel({ aircraft, vessels, carriers, selected, onSelect }) {
  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>ASSETS</div>

      {selected && <SelectedCard asset={selected} />}

      <Section title={`${(carriers || []).length} CARRIER GROUPS`} color="var(--accent-cyan)" defaultOpen>
        {(carriers || []).map(c => <AssetRow key={c.id} asset={c} onSelect={onSelect} />)}
      </Section>

      <Section title={`${(vessels || []).length} VESSELS`} color="var(--accent-naval)">
        {(vessels || []).slice(0, 50).map(v => <AssetRow key={v.id} asset={v} onSelect={onSelect} />)}
      </Section>

      <Section title={`${(aircraft || []).length} AIRCRAFT`} color="var(--accent-aircraft)">
        {(aircraft || []).slice(0, 100).map(a => <AssetRow key={a.id} asset={a} onSelect={onSelect} />)}
      </Section>
    </div>
  );
}
