export interface Chapter {
  title: string;
  startPage: number;
  endPage: number;
}

export interface Book {
  id: string;
  title: string;
  fileName: string;
  data: ArrayBuffer;
  chapters: Chapter[];
  addedAt: number;
}

export type BookMeta = Omit<Book, "data">;

export interface ReadingPosition {
  chapterIdx: number;
  pageIdx: number;
  scrollRatio: number;
  updatedAt: number;
}
