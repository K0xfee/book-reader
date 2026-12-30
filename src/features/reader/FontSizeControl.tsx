import {
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  FONT_SIZE_STEP,
} from "../../storage/font-size";
import styles from "./reader.module.css";

interface FontSizeControlProps {
  fontSize: number;
  onChange: (fontSize: number) => void;
}

export function FontSizeControl({ fontSize, onChange }: FontSizeControlProps) {
  return (
    <div className={styles.fontControl}>
      <button
        type="button"
        className={styles.fontStepButton}
        aria-label="Decrease font size"
        disabled={fontSize <= FONT_SIZE_MIN}
        onClick={() => onChange(fontSize - FONT_SIZE_STEP)}
      >
        –
      </button>
      <span className={styles.fontSizeValue}>{fontSize}px</span>
      <button
        type="button"
        className={styles.fontStepButton}
        aria-label="Increase font size"
        disabled={fontSize >= FONT_SIZE_MAX}
        onClick={() => onChange(fontSize + FONT_SIZE_STEP)}
      >
        +
      </button>
    </div>
  );
}
