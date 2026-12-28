import { useState } from "react";
import styles from "./intro-guide.module.css";

interface IntroGuideProps {
  collapsible: boolean;
}

function GuideBody() {
  return (
    <div className={styles.body}>
      <p className={styles.lead}>
        A PDF reader that runs entirely in your browser. Your books are stored
        locally on this device (IndexedDB) — private, never uploaded to a
        server — and stay readable offline.
      </p>
      <ol className={styles.steps}>
        <li>Tap Import PDF to add one or more books.</li>
        <li>They appear in your library and are saved automatically.</li>
        <li>
          Open a book to read: chapter outline, adjustable text size, and your
          reading position is remembered.
        </li>
        <li>
          Install it as an app (see the install banner) to read offline more
          comfortably.
        </li>
      </ol>
      <p className={styles.note}>
        Large files (50–100&nbsp;MB) may take a moment to process on first
        import.
      </p>
    </div>
  );
}

export function IntroGuide({ collapsible }: IntroGuideProps) {
  const [open, setOpen] = useState(false);

  if (!collapsible) {
    return (
      <section className={styles.intro} aria-labelledby="intro-guide-heading">
        <h2 id="intro-guide-heading" className={styles.heading}>
          Welcome to your offline PDF reader
        </h2>
        <GuideBody />
      </section>
    );
  }

  return (
    <section className={styles.compact} aria-labelledby="intro-guide-heading">
      <h2 id="intro-guide-heading" className={styles.compactHeading}>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          How to use
        </button>
      </h2>
      {open && <GuideBody />}
    </section>
  );
}
