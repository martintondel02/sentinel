import { useState } from 'react';
import './styles/theme.css';
import styles from './styles/App.module.css';
import TopBar from './components/TopBar/TopBar.jsx';
import Globe from './components/Globe/Globe.jsx';
import AssetsPanel from './components/AssetsPanel/AssetsPanel.jsx';
import ConflictFeed from './components/ConflictFeed/ConflictFeed.jsx';
import OnboardingWizard from './components/OnboardingWizard/OnboardingWizard.jsx';
import { useAssets } from './hooks/useAssets.js';

export default function App() {
  const [onboarded, setOnboarded] = useState(
    () => Boolean(localStorage.getItem('sentinel_onboarded'))
  );
  const [selected, setSelected] = useState(null);

  const { aircraft, vessels, carriers, conflicts, firms, news, sources } = useAssets();

  if (!onboarded) {
    return <OnboardingWizard onComplete={() => setOnboarded(true)} />;
  }

  return (
    <div className={styles.app}>
      <TopBar sources={sources} onSettingsClick={() => {
        localStorage.removeItem('sentinel_onboarded');
        setOnboarded(false);
      }} />
      <div className={styles.body}>
        <aside className={styles.leftPanel}>
          <AssetsPanel
            aircraft={aircraft} vessels={vessels} carriers={carriers}
            selected={selected} onSelect={setSelected}
          />
        </aside>
        <main className={styles.globe}>
          <Globe
            aircraft={aircraft} vessels={vessels} carriers={carriers}
            conflicts={conflicts} firms={firms}
            onAssetClick={setSelected}
          />
        </main>
        <aside className={styles.rightPanel}>
          <ConflictFeed events={conflicts} news={news} />
        </aside>
      </div>
    </div>
  );
}
