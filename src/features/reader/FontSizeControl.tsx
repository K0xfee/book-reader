import { SCALE_MAX, SCALE_MIN, SCALE_STEP } from "../../storage/font-size";
import styles from "./reader.module.css";

interface FontSizeControlProps {
  scale: number;
  onChange: (scale: number) => void;
}

export function FontSizeControl({ scale, onChange }: FontSizeControlProps) {
  return (
    <div className={styles.fontControl}>
      <button
        type="button"
        aria-label="Decrease font size"
        disabled={scale <= SCALE_MIN}
        onClick={() => onChange(scale - SCALE_STEP)}
      >
        –
      </button>
      <span className={styles.scaleValue}>{scale.toFixed(2)}x</span>
      <button
        type="button"
        aria-label="Increase font size"
        disabled={scale >= SCALE_MAX}
        onClick={() => onChange(scale + SCALE_STEP)}
      >
        +
      </button>
    </div>
  );
}
