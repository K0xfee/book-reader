import { type ChangeEvent } from "react";
import { uploadBook } from "../../api/books";
import styles from "./book-list.module.css";

interface ImportButtonProps {
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  onImported: () => void | Promise<void>;
  onError: (message: string) => void;
}

export function ImportButton({
  disabled,
  onBusyChange,
  onImported,
  onError,
}: ImportButtonProps) {
  async function handleChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) {
      return;
    }
    onBusyChange(true);
    const failed: string[] = [];
    for (const file of files) {
      try {
        await uploadBook(file);
      } catch {
        failed.push(file.name);
      }
    }
    onBusyChange(false);
    if (failed.length > 0) {
      onError(`Upload thất bại: ${failed.join(", ")}`);
    }
    await onImported();
  }

  return (
    <label className={styles.importButton} aria-disabled={disabled}>
      Import PDF
      <input
        className={styles.hiddenInput}
        type="file"
        accept="application/pdf"
        multiple
        disabled={disabled}
        onChange={(event) => void handleChange(event)}
      />
    </label>
  );
}
