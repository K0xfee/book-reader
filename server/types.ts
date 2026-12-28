export interface Chapter {
  title: string;
  startPage: number;
  endPage: number;
  level?: number;
}

export interface TextRun {
  text: string;
  bold?: boolean;
}

export type ChapterBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; runs: TextRun[] }
  | { type: "list"; items: TextRun[][] };

export interface BookMeta {
  id: string;
  title: string;
  fileName: string;
  chapters: Chapter[];
  addedAt: string;
}

export interface BookListItem {
  id: string;
  title: string;
  fileName: string;
  chapterCount: number;
  addedAt: string;
}
