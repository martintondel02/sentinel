import './styles/theme.css';
import styles from './styles/App.module.css';

export default function App() {
  return (
    <div className={styles.app}>
      <div className={styles.topbar}>
        <span className={styles.logo}>◈ SENTINEL</span>
        <span className={styles.title}>GLOBAL AWARENESS SYSTEM</span>
        <span className={styles.clock}>UTC --:--:-- Z</span>
      </div>
      <div className={styles.body}>
        <aside className={styles.leftPanel}>ASSETS</aside>
        <main className={styles.globe}>GLOBE</main>
        <aside className={styles.rightPanel}>CONFLICT FEED</aside>
      </div>
    </div>
  );
}
