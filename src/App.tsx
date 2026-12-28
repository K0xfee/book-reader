import { useState } from "react";
import { BookListPage } from "./features/book-list/BookListPage";
import { ReaderPage } from "./features/reader/ReaderPage";
import { getPosition } from "./storage/reading-position";

type View =
  | { name: "list" }
  | { name: "reader"; bookId: string; chapterIdx: number };

export function App() {
  const [view, setView] = useState<View>({ name: "list" });

  function handleSelect(id: string): void {
    const chapterIdx = getPosition(id)?.chapterIdx ?? 0;
    setView({ name: "reader", bookId: id, chapterIdx });
  }

  if (view.name === "reader") {
    return (
      <ReaderPage
        bookId={view.bookId}
        chapterIdx={view.chapterIdx}
        onBack={() => setView({ name: "list" })}
        onChapterChange={(chapterIdx) =>
          setView({ name: "reader", bookId: view.bookId, chapterIdx })
        }
      />
    );
  }

  return <BookListPage onSelect={handleSelect} />;
}
