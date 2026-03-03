import { useState } from 'react';
import styles from './OnboardingWizard.module.css';

const STEPS = [
  {
    id: 'welcome', title: 'SYSTEM INITIALIZATION',
    subtitle: 'SENTINEL // GLOBAL AWARENESS SYSTEM',
    description: 'SENTINEL aggregates 34 free intelligence feeds to provide real-time awareness of naval assets, military aircraft, and global conflict zones.',
    features: ['Naval AIS tracking', 'Military ADS-B aircraft', 'Conflict events (ACLED + GDELT)', 'NASA thermal anomalies (FIRMS)', 'Live global news feed'],
    key: null
  },
  {
    id: 'aisstream', title: 'NAVAL TRACKING',
    subtitle: 'CONFIGURE // AISSTREAM.IO',
    description: 'AIS stream provides real-time vessel positions via WebSocket. Free registration required.',
    unlocks: 'Unlocks: Live naval vessel tracking on globe',
    registerUrl: 'https://aisstream.io',
    key: 'aisstream', placeholder: 'Paste aisstream.io API key...'
  },
  {
    id: 'acled', title: 'CONFLICT INTELLIGENCE',
    subtitle: 'CONFIGURE // ACLED',
    description: 'ACLED provides precise coordinates for conflict events worldwide. Free registration.',
    unlocks: 'Unlocks: Conflict event markers + fatality data',
    registerUrl: 'https://acleddata.com/register',
    key: 'acled', placeholder: 'Paste ACLED API key...',
    extraKey: 'acled_email', extraPlaceholder: 'ACLED registered email...'
  },
  {
    id: 'guardian', title: 'NEWS FEED',
    subtitle: 'CONFIGURE // THE GUARDIAN',
    description: 'The Guardian API provides quality conflict journalism. Free registration.',
    unlocks: 'Unlocks: Enhanced news ticker',
    registerUrl: 'https://bonobo.capi.guim.co.uk/register/developer',
    key: 'guardian', placeholder: 'Paste Guardian API key...'
  },
  {
    id: 'extras', title: 'OPTIONAL FEEDS',
    subtitle: 'CONFIGURE // EXTENDED INTELLIGENCE',
    description: 'These feeds enhance coverage but are not required. All free tier.',
    unlocks: 'Unlocks: Extended vessel, aircraft, and satellite data',
    key: 'aviationstack', placeholder: 'AviationStack API key...',
    extraKey: 'n2yo', extraPlaceholder: 'N2YO API key for satellites...'
  },
  {
    id: 'complete', title: 'INITIALIZATION COMPLETE',
    subtitle: 'SENTINEL // ONLINE',
    description: 'System ready. Features without API keys show as locked. Configure anytime via the settings button.',
    key: null
  }
];

export default function OnboardingWizard({ onComplete }) {
  const [step, setStep] = useState(0);
  const [keys, setKeys] = useState({});
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const current = STEPS[step];
  const progress = Math.round((step / (STEPS.length - 1)) * 100);

  function setKey(field, value) {
    setKeys(prev => ({ ...prev, [field]: value }));
    setTestResult(null);
  }

  async function testConnection() {
    if (!current.key || !keys[current.key]) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keys: { [current.key]: keys[current.key] } })
      });
      setTestResult(res.ok ? 'SAVED' : 'FAILED');
    } catch {
      setTestResult('FAILED');
    }
    setTesting(false);
  }

  async function next() {
    const stepKeys = {};
    if (current.key && keys[current.key]) stepKeys[current.key] = keys[current.key];
    if (current.extraKey && keys[current.extraKey]) stepKeys[current.extraKey] = keys[current.extraKey];

    if (Object.keys(stepKeys).length > 0) {
      await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keys: stepKeys })
      }).catch(() => {});
    }

    if (step >= STEPS.length - 1) {
      localStorage.setItem('sentinel_onboarded', '1');
      onComplete();
    } else {
      setStep(s => s + 1);
      setTestResult(null);
    }
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
        <div className={styles.stepCounter}>
          STEP {step + 1} OF {STEPS.length} — {current.subtitle}
        </div>
        <h1 className={styles.title}>{current.title}</h1>
        <p className={styles.description}>{current.description}</p>

        {current.features && (
          <ul className={styles.featureList}>
            {current.features.map(f => (
              <li key={f} className={styles.featureItem}>
                <span className={styles.featureDot}>◈</span> {f}
              </li>
            ))}
          </ul>
        )}

        {current.key && (
          <div className={styles.keySection}>
            {current.unlocks && <div className={styles.unlocks}>{current.unlocks}</div>}
            {current.registerUrl && (
              <a href={current.registerUrl} target="_blank" rel="noopener noreferrer" className={styles.registerLink}>
                Register free at {current.registerUrl}
              </a>
            )}
            <input
              className={styles.keyInput} type="password"
              placeholder={current.placeholder}
              value={keys[current.key] || ''}
              onChange={e => setKey(current.key, e.target.value)}
              autoComplete="off"
            />
            {current.extraKey && (
              <input
                className={styles.keyInput}
                type={current.extraKey.includes('email') ? 'email' : 'password'}
                placeholder={current.extraPlaceholder}
                value={keys[current.extraKey] || ''}
                onChange={e => setKey(current.extraKey, e.target.value)}
                autoComplete="off"
              />
            )}
            <div className={styles.testRow}>
              <button className={styles.testBtn} onClick={testConnection}
                disabled={testing || !keys[current.key]}>
                {testing ? 'TESTING...' : 'TEST CONNECTION'}
              </button>
              {testResult && (
                <span className={`${styles.testResult} ${testResult === 'SAVED' ? styles.success : styles.failure}`}>
                  {testResult}
                </span>
              )}
            </div>
          </div>
        )}

        <div className={styles.actions}>
          {current.key && step < STEPS.length - 1 && (
            <button className={styles.skipBtn} onClick={next}>SKIP FOR NOW</button>
          )}
          <button className={styles.nextBtn} onClick={next}>
            {step >= STEPS.length - 1 ? 'ENTER SENTINEL' : 'NEXT'}
          </button>
        </div>
      </div>
    </div>
  );
}
