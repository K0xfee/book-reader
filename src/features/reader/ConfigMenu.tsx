import type { ReadingTheme } from "../../storage/reading-theme";
import { FontSizeControl } from "./FontSizeControl";
import styles from "./reader.module.css";

interface ConfigMenuProps {
  offsetTop: number;
  fontSize: number;
  onFontSizeChange: (fontSize: number) => void;
  theme: ReadingTheme;
  onThemeChange: (theme: ReadingTheme) => void;
}

const THEME_OPTIONS: ReadonlyArray<{ value: ReadingTheme; label: string }> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "yellow", label: "Yellow" },
];

export function ConfigMenu({
  offsetTop,
  fontSize,
  onFontSizeChange,
  theme,
  onThemeChange,
}: ConfigMenuProps) {
  return (
    <div className={styles.configMenu} style={{ top: offsetTop }}>
      <div className={styles.configRow}>
        <span className={styles.configLabel}>Cỡ chữ</span>
        <FontSizeControl fontSize={fontSize} onChange={onFontSizeChange} />
      </div>
      <div className={styles.configRow}>
        <span className={styles.configLabel}>Chế độ đọc</span>
        <div className={styles.themePicker} role="group" aria-label="Chế độ đọc">
          {THEME_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={
                option.value === theme
                  ? `${styles.themeOption} ${styles.themeOptionActive}`
                  : styles.themeOption
              }
              aria-pressed={option.value === theme}
              onClick={() => onThemeChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
