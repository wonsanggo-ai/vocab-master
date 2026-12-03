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

export interface TeacherAccount {
  id: string;
  password: string;
  name: string;
  team?: string;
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
  liveTeachersSheetUrl?: string; // 구글 시트 '교사명렬' 탭 CSV URL
  standardizationGasUrl?: string; // 학교별 사본 시트 Apps Script 웹 앱 URL (내부 표준화 드라이브/시트 동기화)
}

export type Session =
  | { role: 'student'; studentId: string }
  | { role: 'admin'; adminLevel: 'teacher' | 'superadmin'; teacherId?: string; teacherName?: string }
  | null;

export type StudentTab = 'decks' | 'study' | 'quiz' | 'assessment' | 'ranking';
export type AdminTab = 'dashboard' | 'resources' | 'students' | 'assessment' | 'standardization' | 'stats';

export type SchoolLevel = 'middle' | 'high';
export type CurriculumSubjectId = 'middle_english' | 'high_common1' | 'high_common2';
export type LanguageDomain = 'reception' | 'production' | 'integrated';
export type AssessmentFormat = 'written' | 'oral';

export interface AchievementStandard {
  code: string;
  domain: 'reception' | 'production';
  text: string;
  concepts: string[];
  category: '지식·이해' | '과정·기능' | '가치·태도';
}

export interface RubricCriterion {
  id: string;
  element: string;
  points: number;
  levelScores?: [number, number, number, number];
  veryHigh: string;
  high: string;
  medium: string;
  low: string;
}

export interface LessonPlanRow {
  id: string;
  session: string;
  methods: string;
  focus: string;
  wheretoTags?: string[]; // W, H, E, R, E2, T, O
}

export interface TaskSpecificRubricRow {
  criterionId: string;
  element: string;
  points: number;
  veryHighSpec: string;
  highSpec: string;
  mediumSpec: string;
  lowSpec: string;
  bandNotes: string; // 경계 특성·채점 합의 메모
}

export interface SampleAttachment {
  kind: 'image' | 'pdf';
  fileName: string;
  mimeType: string;
  driveFileId?: string;
  driveWebUrl?: string;
  localDataUrl?: string;
  anonymized?: boolean;
  uploadedAt?: string;
}

export interface CalibrationSample {
  id: string;
  label: string; // 예: 표본 A (익명)
  excerpt: string; // 학생 답안/발화 요약 또는 특징
  assignedBand: 'veryHigh' | 'high' | 'medium' | 'low';
  scoresByTeacher: Record<string, Record<string, number>>; // teacherName -> criterionId -> score
  consensusNote: string; // 해당 밴드 특성 및 협의 근거 메모
  attachment?: SampleAttachment;
}

export interface StandardizationSession {
  id: string;
  updatedAt: string;
  planId: string;
  planTitle: string;
  taskFormat: AssessmentFormat;
  taskTitle: string;
  teachers: string[];
  taskSpecificRubric: TaskSpecificRubricRow[];
  samples: CalibrationSample[];
  generalAgreementNote: string;
}

export interface PerformanceTaskSection {
  enabled: boolean;
  format: AssessmentFormat;
  domain: LanguageDomain;
  title: string;
  unitName: string;
  reflectionRatio: string;
  assessmentPeriod: string;
  tieBreakerRank?: string;
  achievementCodes: string[];
  coreIdeas2022: string;
  reconstructedCoreIdeas: string;
  essentialQuestions: {
    factual: string;
    conceptual: string;
    debatable: string;
  };
  contentElements: {
    knowledge: string;
    process: string;
    attitude: string;
  };
  taskDescription: string;
  taskSteps: string;
  aiUsagePolicy: {
    allowed: string;
    prohibited: string;
  };
  rubric: RubricCriterion[];
}

export interface AssessmentDesignPlan {
  id: string;
  updatedAt: string;
  schoolLevel: SchoolLevel;
  subjectId: CurriculumSubjectId;
  schoolName: string;
  grade: string;
  academicYearSemester?: string;
  credits?: string;
  achievementScale?: string;
  targetClasses?: string;
  teacherName?: string;
  reflectionRatio?: string;
  assessmentPeriod?: string;
  assessmentPurposeAndPolicy?: string;
  aiUsagePolicy?: {
    allowed: string;
    prohibited: string;
  };
  absenteeAndNotes?: string;
  domain: LanguageDomain;
  format: AssessmentFormat;
  title: string;
  unitName: string;
  competencies: string[];
  coreConcepts: string[];
  commandTerms: string[];
  achievementCodes: string[];
  coreIdeas2022: string;
  reconstructedCoreIdeas: string;
  essentialQuestions: {
    factual: string;
    conceptual: string;
    debatable: string;
  };
  contentElements: {
    knowledge: string;
    process: string;
    attitude: string;
  };
  taskDescription: string;
  taskSteps: string;
  rubric: RubricCriterion[];
  lessonPlans: LessonPlanRow[];
  linkedDeckId?: string;
  transferGoal?: string; // UbD Stage 1 전이 목표
  publishedToStudents?: boolean; // 학생에게 간단 평가 안내 공개 여부
  writtenTask?: PerformanceTaskSection;
  oralTask?: PerformanceTaskSection;
}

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
