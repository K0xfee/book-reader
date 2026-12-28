export interface ReadingPosition {
  chapterIdx: number;
  scrollRatio: number;
  updatedAt: number;
}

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
