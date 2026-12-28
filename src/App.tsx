import { useCallback, useEffect, useState } from "react";
import { BookListPage } from "./features/book-list/BookListPage";
import { ReaderPage } from "./features/reader/ReaderPage";
import { getPosition } from "./storage/reading-position";
import { parseHashToView, viewToHash, type View } from "./routing/hash-route";
import { InstallBanner } from "./pwa/InstallBanner";

export function App() {
  const [view, setView] = useState<View>(() =>
    parseHashToView(window.location.hash),
  );

  useEffect(() => {
    const sync = (): void => setView(parseHashToView(window.location.hash));
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  const navigate = useCallback((next: View, replace: boolean): void => {
    const url = `${window.location.pathname}${window.location.search}${viewToHash(next)}`;
    if (replace) {
      window.history.replaceState(null, "", url);
    } else {
      window.history.pushState(null, "", url);
    }
    setView(next);
  }, []);

  const handleSelect = useCallback(
    (id: string): void => {
      const chapterIdx = getPosition(id)?.chapterIdx ?? 0;
      navigate({ name: "reader", bookId: id, chapterIdx }, false);
    },
    [navigate],
  );

  const handleBack = useCallback((): void => {
    navigate({ name: "list" }, false);
  }, [navigate]);

  if (view.name === "reader") {
    return (
      <>
        <ReaderPage
          key={view.bookId}
          bookId={view.bookId}
          chapterIdx={view.chapterIdx}
          onBack={handleBack}
          onChapterChange={(chapterIdx) =>
            navigate({ name: "reader", bookId: view.bookId, chapterIdx }, true)
          }
        />
        <InstallBanner />
      </>
    );
  }

  return (
    <>
      <BookListPage onSelect={handleSelect} />
      <InstallBanner />
    </>
  );
}
