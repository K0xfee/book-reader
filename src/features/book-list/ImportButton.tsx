import { type ChangeEvent } from "react";
import { loadPdf } from "../../pdf/loader";
import { extractChapters } from "../../pdf/outline";
import { addBook } from "../../storage/books-db";
import styles from "./book-list.module.css";

interface ImportButtonProps {
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  onImported: () => void | Promise<void>;
  onError: (message: string) => void;
}

async function importFile(file: File): Promise<void> {
  const data = await file.arrayBuffer();
  const doc = await loadPdf(data);
  const chapters = await extractChapters(doc);
  await addBook({
    id: crypto.randomUUID(),
    title: file.name.replace(/\.pdf$/i, ""),
    fileName: file.name,
    data,
    chapters,
    addedAt: Date.now(),
  });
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
        await importFile(file);
      } catch {
        failed.push(file.name);
      }
    }
    onBusyChange(false);
    if (failed.length > 0) {
      onError(`Không import được: ${failed.join(", ")} (không phải PDF hợp lệ hoặc hết dung lượng).`);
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
