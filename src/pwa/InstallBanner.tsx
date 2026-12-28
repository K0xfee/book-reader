import { useCallback, useEffect, useState } from "react";
import {
  canPromptInstall,
  dismissInstall,
  initInstallPrompt,
  isInstallDismissed,
  isIos,
  isStandalone,
  promptInstall,
  resolveBannerMode,
  subscribeInstall,
} from "./install";
import styles from "./install-banner.module.css";

export function InstallBanner() {
  const [dismissed, setDismissed] = useState(() => isInstallDismissed());
  const [canPrompt, setCanPrompt] = useState(() => canPromptInstall());
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const teardown = initInstallPrompt();
    const unsubscribe = subscribeInstall(() => {
      setCanPrompt(canPromptInstall());
    });
    const onInstalled = (): void => setInstalled(true);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      teardown();
      unsubscribe();
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleDismiss = useCallback((): void => {
    dismissInstall();
    setDismissed(true);
  }, []);

  const handleInstall = useCallback((): void => {
    void promptInstall();
  }, []);

  const mode = installed
    ? "hidden"
    : resolveBannerMode({
        standalone: isStandalone(),
        dismissed,
        canPrompt,
        ios: isIos(),
      });

  if (mode === "hidden") {
    return null;
  }

  return (
    <div className={styles.banner} role="region" aria-label="Install app">
      <p className={styles.text}>
        {mode === "install"
          ? "Install books for offline reading and a full-screen app."
          : "To install: tap the Share button, then “Add to Home Screen”."}
      </p>
      <div className={styles.actions}>
        {mode === "install" && (
          <button
            type="button"
            className={styles.install}
            onClick={handleInstall}
          >
            Install
          </button>
        )}
        <button
          type="button"
          className={styles.close}
          aria-label="Dismiss install banner"
          onClick={handleDismiss}
        >
          ×
        </button>
      </div>
    </div>
  );
}
