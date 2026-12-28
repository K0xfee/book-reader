export interface Chapter {
  title: string;
  startPage: number;
  endPage: number;
}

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
