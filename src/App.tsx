import { useCallback, useEffect, useState } from "react";
import { BookListPage } from "./features/book-list/BookListPage";
import { ReaderPage } from "./features/reader/ReaderPage";
import { getPosition } from "./storage/reading-position";
import { getCurrentView, setCurrentView } from "./storage/current-view";
import { parseHashToView, viewToHash, type View } from "./routing/hash-route";
import { InstallBanner } from "./pwa/InstallBanner";

function hasRouteHash(): boolean {
  return window.location.hash.replace(/^#\/?/, "").length > 0;
}

function initialView(): View {
  if (hasRouteHash()) {
    return parseHashToView(window.location.hash);
  }
  return getCurrentView() ?? { name: "list" };
}

export function App() {
  const [view, setView] = useState<View>(initialView);

  useEffect(() => {
    const desired = viewToHash(initialView());
    if (window.location.hash !== desired) {
      const url = `${window.location.pathname}${window.location.search}${desired}`;
      window.history.replaceState(null, "", url);
    }
  }, []);

  useEffect(() => {
    setCurrentView(view);
  }, [view]);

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
