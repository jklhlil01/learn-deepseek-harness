export interface ChapterData {
  id: string;
  num: number;
  dir: string;
  title: string;
  pillar: string;
  accent: string;
  tagline: string;
  newLinesLabel: string;
  officialPackages: string[];
  officialDocs: string[];
  labAnchor: 'plugin-box' | 'chat-tree' | 'stepper';
  totalLines: number;
  newCodeLines: number;
  fullCode: string;
  newCode: string;
  readme: string;
}

export interface ChaptersPayload {
  generatedAt: string;
  chapters: ChapterData[];
}
