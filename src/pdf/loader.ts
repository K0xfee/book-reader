import {
  GlobalWorkerOptions,
  getDocument,
  type PDFDocumentProxy,
} from "pdfjs-dist";

GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).href;

export async function loadPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  // slice(0) so pdf.js transfers a copy and leaves the caller's buffer intact
  // for IndexedDB persistence.
  const task = getDocument({ data: data.slice(0) });
  return task.promise;
}
