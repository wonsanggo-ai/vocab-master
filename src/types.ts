export type QuizType = 'mc' | 'spelling' | 'dictation' | 'cloze';

export interface VocabWord {
  id: string;
  unit: string;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
  exampleEn: string;
  exampleKo: string;
  synonyms?: string;
}

export interface VocabDeck {
  id: string;
  name: string;
  level: string; // e.g. '중등', '고등·수능', '토익·비즈니스', '일상회화', '기타'
  badgeName: string;
  sourceType: string;
  words: VocabWord[];
}

export interface QuizAttempt {
  id: string;
  deckId: string;
  deckName: string;
  quizType: QuizType;
  score: number;
  taScore: number;
  avgSec: number;
  total: number;
  correct: number;
  date: string;
}

export interface Badge {
  deckId: string;
  deckName: string;
  badgeName: string;
  score: number;
  tier: 'silver' | 'gold';
  date: string;
}

export interface Student {
  id: string;
  name: string;
  group: string; // 학년/레벨 그룹 (예: '1학년', '2학년', '3학년', '일반반')
  classNum: string; // 반 (예: '1반', '2반')
  password: string;
  memorized: string[];
  wrongWordIds: string[];
  badges: Badge[];
  quizHistory: QuizAttempt[];
}

export interface AppSettings {
  orgName: string;
  orgLogo: string; // Data URL (uploaded image) or external image URL
  passThreshold: number;
  adminId: string; // 교사 계정 아이디
  adminPw: string; // 교사 계정 비밀번호
  superAdminId: string; // 관리자 계정 아이디
  superAdminPw: string; // 관리자 계정 비밀번호
  ttsAccent: 'en-US' | 'en-GB';
  ttsRate: number;
  liveWordsSheetUrl: string;
  liveStudentsSheetUrl: string;
}

export type Session =
  | { role: 'student'; studentId: string }
  | { role: 'admin'; adminLevel: 'teacher' | 'superadmin' }
  | null;

export type StudentTab = 'decks' | 'study' | 'quiz' | 'ranking';
export type AdminTab = 'dashboard' | 'resources' | 'students' | 'stats';

export interface ParsedWordRow {
  deckName: string;
  level: string;
  unit: string;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
  exampleEn: string;
  exampleKo: string;
  badgeName: string;
  schoolName?: string;
  schoolLogoUrl?: string;
}

export interface ParsedStudentRow {
  id: string;
  name: string;
  group: string;
  classNum: string;
  password: string;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}
