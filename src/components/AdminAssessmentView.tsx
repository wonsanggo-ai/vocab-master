import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FilePlus2,
  FileText,
  FolderOpen,
  HelpCircle,
  Info,
  KeyRound,
  Layers,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Mic,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { DIAGNOSTIC_WORKSHOP_PLAN_SAMPLES } from '../data/standardizationSamples';
import {
  downloadJsonFile,
  openNeisObservationGuideWindow,
  openStudentChecklistWindow,
} from '../utils/documentExports';
import {
  buildDefaultAbsenteeNotes,
  buildDefaultAssessmentPurpose,
  COMMUNICATIVE_FUNCTIONS_BYULPYO2,
  computeDefaultLevelScores,
  CONCEPT_INQUIRY_SCAFFOLDS,
  CORE_CONCEPT_DEFINITIONS,
  createBlankTaskSection,
  CURRICULUM_EXAMPLES,
  CURRICULUM_SUBJECTS,
  CURRICULUM_TOPICS_BYULPYO1,
  DAEGU_ASSESSMENT_PRINCIPLES,
  DAEGU_COMPETENCIES,
  DAEGU_LEARNER_PROFILES,
  DAEGU_TEACHER_PROFILES,
  DEFAULT_AI_USAGE_POLICY,
  DOMAIN_LABELS,
  FORMAT_LABELS,
  getGeneralRubricPreset,
  getRubricPresetsFor,
  LANGUAGE_STRATEGIES,
  LEARNING_SKILLS_5,
  RECOMMENDED_GRAMMAR_BYULPYO4,
  TASK_DESIGN_FRAMEWORKS,
  type CurriculumExampleTemplate,
  type RubricPresetOption,
} from '../data/curriculumData';
import type {
  AppSettings,
  AssessmentDesignPlan,
  AssessmentFormat,
  CurriculumSubjectId,
  LanguageDomain,
  PerformanceTaskSection,
  SchoolLevel,
  VocabDeck,
} from '../types';
import {
  evaluateAssessmentPlan,
  type DesignStepNumber,
} from '../utils/assessmentFeedback';
import {
  buildAssessmentMarkdown,
  buildOfficialEvalPlanHtmlDocument,
  fetchAvailableGeminiModels,
  GEMINI_API_KEY_STORAGE,
  GEMINI_MODEL_STORAGE,
  GEMINI_MODELS,
  generateAssessmentPlanWithGemini,
  loadSavedGeminiModel,
  requestAiAssessmentFeedback,
  testGeminiConnection,
  type AiAssessmentCoachingFeedback,
  type GeminiModelOption,
} from '../utils/geminiApi';
import { buildOfficialEvalPlanHwpxBlob } from '../utils/hwpxExporter';

export const SAVED_PLANS_STORAGE = 'vocabmaster_assessment_plans_v1';
export const PUBLISHED_ASSESSMENT_STORAGE = 'vocabmaster_published_assessment_v1';
export const ACTIVE_ASSESSMENT_STORAGE = 'vocabmaster_active_assessment_v1';

interface WheretoItemInfo {
  code: string;
  english: string;
  title: string;
  principle: string;
  guidingQuestion: string;
  englishClassExample: string;
}

const WHERETO_ITEMS: WheretoItemInfo[] = [
  {
    code: 'W',
    english: 'Where & Why',
    title: 'W · 학습 방향·목적 및 평가 기준 안내',
    principle:
      '학생들이 단원이 어디로 향하는지(Where), 왜 배우는지(Why), 어떤 수행과제와 기준(What)으로 평가받는지 명확히 이해하도록 돕고, 교사는 학생의 사전 지식과 흥미(Where coming from)를 파악합니다.',
    guidingQuestion:
      '학생들이 학습 목표·핵심 질문·수행평가 채점 기준을 사전에 명확히 알고 있으며, 교사는 학생의 출발점(선행 어휘·배경지식)을 확인했는가?',
    englishClassExample:
      '단원 시작 시 핵심 질문(EQ)과 4수준 채점 기준표 공유, 단원 핵심 어휘(VocabMaster) 사전 진단 및 학습 이유 토의.',
  },
  {
    code: 'H',
    english: 'Hook & Hold',
    title: 'H · 흥미 유발 및 지속적 몰입 유지',
    principle:
      '도입 단계에서 도발적 질문, 실제적 문제 상황, 흥미로운 텍스트·영상으로 학생의 호기심을 사로잡고(Hook), 단원 전체에 걸쳐 탐구 몰입을 지속시킵니다(Hold).',
    guidingQuestion:
      '실제 삶과 연결된 맥락이나 논쟁적 질문으로 모든 학생의 관심을 끌고, 수행과제 완료까지 몰입을 유지할 장치가 있는가?',
    englishClassExample:
      '실제 영어 기사·영상·문화 딜레마 사례로 단원 열기, 역할(GRASPS/RAFTs)이 살아있는 실제적 의사소통 미션 제시.',
  },
  {
    code: 'E',
    english: 'Equip & Experience',
    title: 'E · 핵심 개념 탐구 경험 및 수행 역량 장착',
    principle:
      '학생들이 핵심 아이디어를 스스로 탐구하고 의미를 구성하는 직접 경험(Experience)을 제공하며, 최종 수행과제를 성공적으로 완수하는 데 필요한 지식·기능·전략을 체계적으로 갖추도록 지원합니다(Equip).',
    guidingQuestion:
      '평가에서 요구하는 어휘·언어형식·글쓰기/말하기 전략을 수업 중 충분히 배우고 연습할 기회("가르친 것만 평가하기")를 제공했는가?',
    englishClassExample:
      '모델 텍스트(예시 답안) 구조 분석, 핵심 어휘·문형 연습, 문단 쓰기·말하기 스캐폴딩 활동 및 형성평가 실시.',
  },
  {
    code: 'R',
    english: 'Rethink, Revise & Reflect',
    title: 'R · 재고·수정 및 심층 성찰 기회 제공',
    principle:
      '단순 암기를 넘어 학생들이 초기 이해를 다시 생각하고(Rethink), 오개념을 점검하며, 피드백을 바탕으로 자신의 초안과 수행을 개선·수정(Revise)하고 성찰(Reflect)할 기회를 의도적으로 배치합니다.',
    guidingQuestion:
      '학생이 1차 초안이나 연습 발표에 대해 교사·동료 피드백을 받고, 자신의 생각과 영어 표현을 수정·보완할 시간이 확보되어 있는가?',
    englishClassExample:
      '1차 영어 에세이/대본 초안 작성 → 교사·동료 피드백 반영 → 어휘·논리·표현 수정(2차 본과제 완성).',
  },
  {
    code: 'E2',
    english: 'Evaluate (Self-Evaluation)',
    title: 'E2 · 자기평가 및 메타인지적 점검',
    principle:
      '학생 스스로 채점 기준표(루브릭)와 체크리스트를 활용해 자신의 학습 과정과 결과물을 객관적으로 평가(Self-Evaluate)하고, 다음 학습 목표를 설정하는 메타인지 역량을 기릅니다.',
    guidingQuestion:
      '학생이 루브릭이나 자기·동료 점검 체크리스트를 보며 자신의 강점과 보완점을 스스로 진단하고 성찰 일지를 작성하는가?',
    englishClassExample:
      '학생 자기·동료 체크리스트로 최종 제출 전 자가 점검, 구술 발표 녹음·피드백 후 자기 성찰문 작성.',
  },
  {
    code: 'T',
    english: 'Tailor (Differentiate)',
    title: 'T · 학습자 맞춤형 개별화 지원',
    principle:
      '성취기준의 엄격성(도달 목표)을 낮추지 않으면서도, 학생별 영어 준비도·학습 양식·흥미 차이에 맞게 자료, 선택권, 지원(스캐폴딩)을 유연하게 조정(Tailor)합니다.',
    guidingQuestion:
      '영어 표현에 어려움을 겪는 학생과 심화 탐구가 필요한 학생 모두를 위한 맞춤형 지원(문장 틀, 주제 선택, 어휘 지원 등)이 계획되어 있는가?',
    englishClassExample:
      '수준별 문장 틀(Sentence Starters)·단어 은행(Word Bank) 제공, 관심 주제 선택권 부여, 최소 성취수준 미도달 예방 개별 피드백.',
  },
  {
    code: 'O',
    english: 'Organize',
    title: 'O · 이해와 몰입을 극대화하는 학습 흐름 조직',
    principle:
      '단순한 교과서 진도 나열이 아니라, 구체적 경험에서 추상적 개념으로, 기초 연습에서 복합적 전이 수행으로 자연스럽게 이어지도록 차시 순서와 활동 형태(전체·모둠·개별)를 논리적으로 조직(Organize)합니다.',
    guidingQuestion:
      '차시별 흐름이 어휘·이해 입력 → 협력 탐구 → 초안·피드백 → 최종 수행평가로 유기적이고 논리적으로 연결되어 있는가?',
    englishClassExample:
      '1~2차시 도입·어휘/텍스트 분석 → 3~4차시 모둠 탐구·초안 작성 → 5차시 피드백·수정 → 6차시 최종 수행평가 및 성찰.',
  },
];

const RUBRIC_GLOSSARY = [
  {
    term: '세부사항 (Details)',
    desc: '중심 생각이나 주장을 명확하고 설득력 있게 전달하기 위해 사용하는 구체적이고 상세한 정보(사실, 예시, 설명, 통계, 인용문 등).',
  },
  {
    term: '전환 표현 · 응집 장치 (Transition Markers / Cohesion)',
    desc: '담화표지(First, However, For example, In short 등), 대체어, 반복, 생략 등을 활용해 문장·문단을 유기적으로 연결하는 장치.',
  },
  {
    term: '영어 표기법 (Conventions)',
    desc: '문단 형식(들여쓰기·정렬), 문장부호(마침표·쉼표·따옴표·하이픈 등), 띄어쓰기, 대소문자 사용 규칙.',
  },
  {
    term: '격식(Formality) · 어조(Tone)',
    desc: '격식은 목적·청중에 따른 formal / semi-formal / informal 수준, 어조는 화자·필자의 감정·태도·분위기(친근·공손·단호·진지 등).',
  },
  {
    term: '억양(Intonation) · 비언어적 단서',
    desc: '억양은 소리의 강약(stress)·높낮이(pitch)·장단(rhythm)·침묵(pause) 조절, 비언어 단서는 시선·표정·제스처·성량·속도·시각자료 활용.',
  },
];

interface AdminAssessmentViewProps {
  decks: VocabDeck[];
  settings: AppSettings;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onGoToStandardization?: () => void;
}

function loadSavedPlans(): AssessmentDesignPlan[] {
  try {
    const raw = localStorage.getItem(SAVED_PLANS_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as AssessmentDesignPlan[];
    }
  } catch {
    // ignore
  }
  return [];
}

function parseRatioNum(ratio: string | undefined): number {
  const m = String(ratio || '').match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 0;
}

function buildTaskSectionFromExample(
  ex: CurriculumExampleTemplate,
  ratio: string,
  period: string,
  rank: string
): PerformanceTaskSection {
  return {
    enabled: true,
    format: ex.plan.format,
    domain: ex.plan.domain,
    title: ex.plan.title,
    unitName: ex.plan.unitName,
    reflectionRatio: ratio,
    assessmentPeriod: period,
    tieBreakerRank: rank,
    achievementCodes: [...ex.plan.achievementCodes],
    coreIdeas2022: ex.plan.coreIdeas2022,
    reconstructedCoreIdeas: ex.plan.reconstructedCoreIdeas,
    essentialQuestions: { ...ex.plan.essentialQuestions },
    contentElements: { ...ex.plan.contentElements },
    taskDescription: ex.plan.taskDescription,
    taskSteps: ex.plan.taskSteps,
    aiUsagePolicy: { ...DEFAULT_AI_USAGE_POLICY },
    rubric: ex.plan.rubric.map((r) => ({
      ...r,
      levelScores: r.levelScores || computeDefaultLevelScores(r.points),
    })),
  };
}

function findExampleFor(schoolLevel: SchoolLevel, format: AssessmentFormat): CurriculumExampleTemplate {
  return (
    CURRICULUM_EXAMPLES.find((e) => e.schoolLevel === schoolLevel && e.plan.format === format) ||
    CURRICULUM_EXAMPLES.find((e) => e.plan.format === format) ||
    CURRICULUM_EXAMPLES[0]
  );
}

function ensureDualTasks(raw: AssessmentDesignPlan): AssessmentDesignPlan {
  if (raw.writtenTask && raw.oralTask) return raw;
  const writtenEx = findExampleFor(raw.schoolLevel, 'written');
  const oralEx = findExampleFor(raw.schoolLevel, 'oral');
  const fromCurrent = (
    fmt: AssessmentFormat,
    rank: string,
    defaultPeriod: string
  ): PerformanceTaskSection => ({
    enabled: true,
    format: fmt,
    domain: raw.domain,
    title: raw.title,
    unitName: raw.unitName,
    reflectionRatio: raw.reflectionRatio || '25%',
    assessmentPeriod: raw.assessmentPeriod || defaultPeriod,
    tieBreakerRank: rank,
    achievementCodes: [...raw.achievementCodes],
    coreIdeas2022: raw.coreIdeas2022,
    reconstructedCoreIdeas: raw.reconstructedCoreIdeas,
    essentialQuestions: { ...raw.essentialQuestions },
    contentElements: { ...raw.contentElements },
    taskDescription: raw.taskDescription,
    taskSteps: raw.taskSteps,
    aiUsagePolicy: {
      allowed: raw.aiUsagePolicy?.allowed || DEFAULT_AI_USAGE_POLICY.allowed,
      prohibited: raw.aiUsagePolicy?.prohibited || DEFAULT_AI_USAGE_POLICY.prohibited,
    },
    rubric: raw.rubric.map((r) => ({
      ...r,
      levelScores: r.levelScores || computeDefaultLevelScores(r.points),
    })),
  });

  return {
    ...raw,
    writtenTask:
      raw.writtenTask ||
      (raw.format === 'written'
        ? fromCurrent('written', '1순위', '5월 2주')
        : buildTaskSectionFromExample(writtenEx, '25%', '5월 2주', '1순위')),
    oralTask:
      raw.oralTask ||
      (raw.format === 'oral'
        ? fromCurrent('oral', '2순위', '6월 2주')
        : buildTaskSectionFromExample(oralEx, '25%', '6월 2주', '2순위')),
  };
}

function createInitialPlan(orgName: string): AssessmentDesignPlan {
  try {
    const activeRaw = localStorage.getItem(ACTIVE_ASSESSMENT_STORAGE);
    if (activeRaw) {
      const parsed = JSON.parse(activeRaw) as AssessmentDesignPlan;
      if (parsed && parsed.subjectId && CURRICULUM_SUBJECTS[parsed.subjectId]) {
        return ensureDualTasks(parsed);
      }
    }
  } catch {
    // ignore
  }
  const writtenEx = findExampleFor('middle', 'written');
  const oralEx = findExampleFor('middle', 'oral');
  const subj = CURRICULUM_SUBJECTS[writtenEx.plan.subjectId];
  const writtenTask = buildTaskSectionFromExample(writtenEx, '25%', '5월 2주', '1순위');
  const oralTask = buildTaskSectionFromExample(oralEx, '25%', '6월 2주', '2순위');

  return {
    ...writtenEx.plan,
    id: `plan-${Date.now()}`,
    updatedAt: new Date().toISOString(),
    schoolName: orgName || writtenEx.plan.schoolName,
    academicYearSemester: '2026학년도 1학기',
    credits: writtenEx.plan.schoolLevel === 'high' ? '3' : '3~4',
    achievementScale: '5단계',
    targetClasses: `${writtenEx.plan.grade} 전체`,
    teacherName: '',
    reflectionRatio: '50%',
    assessmentPeriod: '5월 2주 / 6월 2주',
    assessmentPurposeAndPolicy: buildDefaultAssessmentPurpose(subj.name),
    aiUsagePolicy: { ...DEFAULT_AI_USAGE_POLICY },
    absenteeAndNotes: buildDefaultAbsenteeNotes(`${writtenTask.title}, ${oralTask.title}`),
    essentialQuestions: { ...writtenTask.essentialQuestions },
    contentElements: { ...writtenTask.contentElements },
    rubric: writtenTask.rubric.map((r) => ({ ...r })),
    lessonPlans: writtenEx.plan.lessonPlans.map((l) => ({ ...l })),
    writtenTask,
    oralTask,
  };
}

export const AdminAssessmentView: React.FC<AdminAssessmentViewProps> = ({
  decks,
  settings,
  showToast,
  onGoToStandardization,
}) => {
  // Gemini API Key & Model state (AI 평가계획 자동 생성 + AI 수석교사 코칭 피드백)
  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(GEMINI_API_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });
  const [geminiModel, setGeminiModel] = useState<string>(() => loadSavedGeminiModel());
  const [availableModels, setAvailableModels] = useState<GeminiModelOption[]>(GEMINI_MODELS);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [customModelMode, setCustomModelMode] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiPanelOpen, setApiPanelOpen] = useState(false);
  const [isTestingApi, setIsTestingApi] = useState(false);
  const [isExportingHwpx, setIsExportingHwpx] = useState(false);

  // AI Assessment Plan Generator state
  const [isGenerating, setIsGenerating] = useState(false);
  const [showAiGenerator, setShowAiGenerator] = useState(false);
  const [topicInput, setTopicInput] = useState('');
  const [extraNotes, setExtraNotes] = useState('');

  // Coaching feedback state
  const [isLoadingAiFeedback, setIsLoadingAiFeedback] = useState(false);
  const [aiCoaching, setAiCoaching] = useState<AiAssessmentCoachingFeedback | null>(null);
  const [selectedCoachingIdx, setSelectedCoachingIdx] = useState<number | null>(null);
  const [coachingDecisions, setCoachingDecisions] = useState<
    Record<number, 'pending' | 'applied' | 'dismissed'>
  >({});

  // Guided step-by-step workspace state
  const [currentStep, setCurrentStep] = useState<DesignStepNumber>(1);
  const planJsonInputRef = useRef<HTMLInputElement | null>(null);
  const [viewMode, setViewMode] = useState<'step' | 'all'>('step');
  const [focusedConcept, setFocusedConcept] = useState<string>('의사소통');
  const [showExamplesPanel, setShowExamplesPanel] = useState(false);
  const [showScaffoldPanel, setShowScaffoldPanel] = useState(true);
  const [toolkitTab, setToolkitTab] = useState<'topics' | 'functions' | 'grammar' | 'strategies'>('topics');
  const [showToolkit, setShowToolkit] = useState(false);
  const [showRubricGlossary, setShowRubricGlossary] = useState(false);
  const [showWheretoGuide, setShowWheretoGuide] = useState(false);
  const [activeWheretoCode, setActiveWheretoCode] = useState<string | 'ALL'>('ALL');

  // Auxiliary panels
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [savedPlans, setSavedPlans] = useState<AssessmentDesignPlan[]>(() => loadSavedPlans());

  // Main plan state
  const [plan, setPlan] = useState<AssessmentDesignPlan>(() =>
    createInitialPlan(settings.orgName)
  );
  const [activeTaskTab, setActiveTaskTab] = useState<AssessmentFormat>('written');
  const [showAllDomainStandards, setShowAllDomainStandards] = useState(false);

  const normalizedPlan = useMemo(() => ensureDualTasks(plan), [plan]);
  const activeTask: PerformanceTaskSection =
    activeTaskTab === 'written' ? normalizedPlan.writtenTask! : normalizedPlan.oralTask!;

  // Real-time built-in curriculum alignment diagnostic (zero API key needed)
  const diagnostic = useMemo(
    () => evaluateAssessmentPlan(normalizedPlan, activeTaskTab),
    [normalizedPlan, activeTaskTab]
  );

  // Sync working plan for Internal Standardization & Student Guide
  React.useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_ASSESSMENT_STORAGE, JSON.stringify(normalizedPlan));
      if (normalizedPlan.publishedToStudents) {
        localStorage.setItem(PUBLISHED_ASSESSMENT_STORAGE, JSON.stringify(normalizedPlan));
      }
    } catch {
      // ignore
    }
  }, [normalizedPlan]);

  const updateActiveTask = (updater: (prevTask: PerformanceTaskSection) => PerformanceTaskSection) => {
    setPlan((prev) => {
      const ensured = ensureDualTasks(prev);
      const key = activeTaskTab === 'written' ? 'writtenTask' : 'oralTask';
      const nextTask = updater(ensured[key]!);
      const nextWritten = activeTaskTab === 'written' ? nextTask : ensured.writtenTask!;
      const nextOral = activeTaskTab === 'oral' ? nextTask : ensured.oralTask!;
      const sumRatio =
        (nextWritten.enabled ? parseRatioNum(nextWritten.reflectionRatio) : 0) +
        (nextOral.enabled ? parseRatioNum(nextOral.reflectionRatio) : 0);
      return {
        ...ensured,
        [key]: nextTask,
        format: activeTaskTab,
        domain: nextTask.domain,
        title: nextTask.title,
        unitName: nextTask.unitName,
        achievementCodes: nextTask.achievementCodes,
        reflectionRatio: sumRatio > 0 ? `${sumRatio}%` : ensured.reflectionRatio,
        rubric: nextTask.rubric,
      };
    });
  };

  const totalPerformanceRatio = useMemo(() => {
    const w = normalizedPlan.writtenTask?.enabled
      ? parseRatioNum(normalizedPlan.writtenTask.reflectionRatio)
      : 0;
    const o = normalizedPlan.oralTask?.enabled
      ? parseRatioNum(normalizedPlan.oralTask.reflectionRatio)
      : 0;
    return w + o;
  }, [normalizedPlan.writtenTask, normalizedPlan.oralTask]);

  const subject = CURRICULUM_SUBJECTS[plan.subjectId];

  const matchingExamples = useMemo(
    () => CURRICULUM_EXAMPLES.filter((ex) => ex.schoolLevel === plan.schoolLevel),
    [plan.schoolLevel]
  );

  const matchingScaffolds = useMemo(
    () => CONCEPT_INQUIRY_SCAFFOLDS.filter((sc) => sc.schoolLevel === plan.schoolLevel),
    [plan.schoolLevel]
  );

  const rubricPresets = useMemo(
    () => getRubricPresetsFor(plan.schoolLevel),
    [plan.schoolLevel]
  );

  const visibleStandards = useMemo(() => {
    if (showAllDomainStandards || activeTask.domain === 'integrated') {
      return subject.standards;
    }
    return subject.standards.filter((s) => s.domain === activeTask.domain);
  }, [subject, activeTask.domain, showAllDomainStandards]);

  const totalRubricPoints = useMemo(
    () => activeTask.rubric.reduce((sum, r) => sum + (Number(r.points) || 0), 0),
    [activeTask.rubric]
  );

  const persistPlans = (next: AssessmentDesignPlan[]) => {
    setSavedPlans(next);
    try {
      localStorage.setItem(SAVED_PLANS_STORAGE, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleTogglePublishToStudents = () => {
    const nextPub = !normalizedPlan.publishedToStudents;
    const nextPlan: AssessmentDesignPlan = {
      ...normalizedPlan,
      publishedToStudents: nextPub,
      updatedAt: new Date().toISOString(),
    };
    setPlan(nextPlan);
    try {
      if (nextPub) {
        localStorage.setItem(PUBLISHED_ASSESSMENT_STORAGE, JSON.stringify(nextPlan));
      } else {
        localStorage.removeItem(PUBLISHED_ASSESSMENT_STORAGE);
      }
    } catch {
      // ignore
    }
    showToast(
      nextPub
        ? '학생 모드의 [수행평가 안내] 탭에 간단 요약본이 공개되었습니다!'
        : '학생 공개가 해제되었습니다.',
      nextPub ? 'success' : 'info'
    );
  };

  const handleStartBlankDesign = () => {
    if (
      !window.confirm(
        `현재 편집 중인 [${activeTaskTab === 'written' ? '가. 논술형' : '나. 구술형'}] 영역을 백지에서 새로 설계하시겠습니까? (일반적 채점 기준표 뼈대는 유지되며 언제든 수정할 수 있습니다)`
      )
    ) {
      return;
    }
    const blankSec = createBlankTaskSection(
      activeTaskTab,
      plan.schoolLevel,
      activeTask.reflectionRatio || '25%',
      activeTask.assessmentPeriod || (activeTaskTab === 'written' ? '5월 2주' : '6월 2주'),
      activeTask.tieBreakerRank || (activeTaskTab === 'written' ? '1순위' : '2순위')
    );
    setPlan((prev) => {
      const ensured = ensureDualTasks(prev);
      const key = activeTaskTab === 'written' ? 'writtenTask' : 'oralTask';
      return {
        ...ensured,
        id: `plan-${Date.now()}`,
        updatedAt: new Date().toISOString(),
        title: '',
        unitName: '',
        achievementCodes: [],
        transferGoal: '',
        [key]: blankSec,
        rubric: blankSec.rubric,
        lessonPlans: [
          {
            id: `lp-blank-1-${Date.now()}`,
            session: '1~2차시',
            methods: '탐구 학습, 과제 안내',
            focus: '[단원·평가 기준 안내] 핵심 개념과 수행과제 조건(RAFTs/GRASPS) 및 4수준 채점 기준표 공유',
            wheretoTags: ['W', 'H'],
          },
          {
            id: `lp-blank-2-${Date.now()}`,
            session: '3~4차시',
            methods: '형성평가, 모둠 협력 학습',
            focus: '[형성평가] 초안·개요 작성 및 [피드백 전략] 교사·동료 피드백 / [개별화 전략] 문장 틀·수준별 자료 제공',
            wheretoTags: ['E', 'T', 'O'],
          },
          {
            id: `lp-blank-3-${Date.now()}`,
            session: '5~6차시',
            methods: '수행평가, 자기성찰',
            focus: '[총괄 수행평가] 실시 및 채점 기준 기반 개별 피드백, [자기평가·성찰] 학습 과정 돌아보기',
            wheretoTags: ['R', 'E2'],
          },
        ],
      };
    });
    setAiCoaching(null);
    setCurrentStep(1);
    setViewMode('step');
    showToast('백지 설계를 시작합니다. 1단계부터 차근차근 직접 설계해 보세요!', 'info');
  };

  const handleSaveApiKey = () => {
    try {
      if (apiKey.trim()) {
        localStorage.setItem(GEMINI_API_KEY_STORAGE, apiKey.trim());
      } else {
        localStorage.removeItem(GEMINI_API_KEY_STORAGE);
      }
      localStorage.setItem(GEMINI_MODEL_STORAGE, geminiModel);
    } catch {
      // ignore
    }
    showToast(
      apiKey.trim()
        ? 'AI 코칭용 Gemini API 키와 모델 설정이 저장되었습니다.'
        : '저장된 Gemini API 키가 삭제되었습니다.',
      'success'
    );
  };

  const handleRefreshModels = async () => {
    setIsLoadingModels(true);
    const res = await fetchAvailableGeminiModels(apiKey);
    setIsLoadingModels(false);
    if (res.ok) {
      setAvailableModels(res.models);
      setCustomModelMode(false);
      if (!res.models.some((m) => m.id === geminiModel)) {
        const nextModel = res.models[0].id;
        setGeminiModel(nextModel);
        try {
          localStorage.setItem(GEMINI_MODEL_STORAGE, nextModel);
        } catch {
          // ignore
        }
      }
      showToast(res.message, 'success');
    } else {
      showToast(res.message, 'error');
    }
  };

  const handleTestApi = async () => {
    setIsTestingApi(true);
    const res = await testGeminiConnection(apiKey, geminiModel);
    if (!res.ok && res.message.includes('404')) {
      const live = await fetchAvailableGeminiModels(apiKey);
      if (live.ok && live.models.length > 0) {
        setAvailableModels(live.models);
        const fallbackModel = live.models[0].id;
        setGeminiModel(fallbackModel);
        const retry = await testGeminiConnection(apiKey, fallbackModel);
        setIsTestingApi(false);
        if (retry.ok) {
          try {
            localStorage.setItem(GEMINI_API_KEY_STORAGE, apiKey.trim());
            localStorage.setItem(GEMINI_MODEL_STORAGE, fallbackModel);
          } catch {
            // ignore
          }
          showToast(`최신 모델(${fallbackModel})로 자동 전환하여 연동을 확인했습니다.`, 'success');
          return;
        }
      }
    }
    setIsTestingApi(false);
    showToast(res.message, res.ok ? 'success' : 'error');
    if (res.ok) {
      try {
        localStorage.setItem(GEMINI_API_KEY_STORAGE, apiKey.trim());
        localStorage.setItem(GEMINI_MODEL_STORAGE, geminiModel);
      } catch {
        // ignore
      }
    }
  };

  const handleRequestAiCoaching = async (focus: 'all' | DesignStepNumber) => {
    if (!apiKey.trim()) {
      setApiPanelOpen(true);
      showToast('AI 수석교사 심층 코칭을 받으려면 먼저 Gemini API 키를 입력해 주세요.', 'warning');
      return;
    }
    setIsLoadingAiFeedback(true);
    try {
      const result = await requestAiAssessmentFeedback({
        apiKey,
        model: geminiModel,
        plan: normalizedPlan,
        activeFormat: activeTaskTab,
        focusStep: focus,
        diagnostic,
      });
      setAiCoaching(result);
      setSelectedCoachingIdx(null);
      setCoachingDecisions({});
      showToast('대구미래역량교육과정 기반 심층 코칭 피드백이 도착했습니다. 각 항목을 클릭해 반영 여부를 선택할 수 있습니다.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'AI 코칭 피드백 요청 중 오류가 발생했습니다.',
        'error'
      );
    } finally {
      setIsLoadingAiFeedback(false);
    }
  };

  const handleApplyCoachingIssue = (idx: number) => {
    if (!aiCoaching) return;
    const iss = aiCoaching.alignmentIssues[idx];
    if (!iss) return;
    const patch = iss.patch;
    const targetStep = (Math.min(5, Math.max(1, iss.step || 1)) as DesignStepNumber);

    if (!patch) {
      setCurrentStep(targetStep);
      setCoachingDecisions((prev) => ({ ...prev, [idx]: 'applied' }));
      setSelectedCoachingIdx(null);
      showToast(`Step ${targetStep} 영역으로 이동했습니다. 코칭 내용을 참고해 직접 수정해 보세요.`, 'info');
      return;
    }

    const txt = patch.proposedText?.trim() || '';

    switch (patch.targetField) {
      case 'transferGoal':
        if (txt) setPlan((prev) => ({ ...prev, transferGoal: txt, updatedAt: new Date().toISOString() }));
        break;
      case 'assessmentPurposeAndPolicy':
        if (txt) setPlan((prev) => ({ ...prev, assessmentPurposeAndPolicy: txt, updatedAt: new Date().toISOString() }));
        break;
      case 'absenteeAndNotes':
        if (txt) setPlan((prev) => ({ ...prev, absenteeAndNotes: txt, updatedAt: new Date().toISOString() }));
        break;
      case 'coreIdeas2022':
        if (txt) updateActiveTask((t) => ({ ...t, coreIdeas2022: txt }));
        break;
      case 'reconstructedCoreIdeas':
        if (txt) updateActiveTask((t) => ({ ...t, reconstructedCoreIdeas: txt }));
        break;
      case 'essentialQuestions.factual':
        if (txt) updateActiveTask((t) => ({ ...t, essentialQuestions: { ...t.essentialQuestions, factual: txt } }));
        break;
      case 'essentialQuestions.conceptual':
        if (txt) updateActiveTask((t) => ({ ...t, essentialQuestions: { ...t.essentialQuestions, conceptual: txt } }));
        break;
      case 'essentialQuestions.debatable':
        if (txt) updateActiveTask((t) => ({ ...t, essentialQuestions: { ...t.essentialQuestions, debatable: txt } }));
        break;
      case 'contentElements.knowledge':
        if (txt) updateActiveTask((t) => ({ ...t, contentElements: { ...t.contentElements, knowledge: txt } }));
        break;
      case 'contentElements.process':
        if (txt) updateActiveTask((t) => ({ ...t, contentElements: { ...t.contentElements, process: txt } }));
        break;
      case 'contentElements.attitude':
        if (txt) updateActiveTask((t) => ({ ...t, contentElements: { ...t.contentElements, attitude: txt } }));
        break;
      case 'taskDescription':
        if (txt) updateActiveTask((t) => ({ ...t, taskDescription: txt }));
        break;
      case 'taskSteps':
        if (txt) updateActiveTask((t) => ({ ...t, taskSteps: txt }));
        break;
      case 'aiUsagePolicy.allowed':
        if (txt)
          updateActiveTask((t) => ({
            ...t,
            aiUsagePolicy: {
              allowed: txt,
              prohibited: t.aiUsagePolicy?.prohibited || DEFAULT_AI_USAGE_POLICY.prohibited,
            },
          }));
        break;
      case 'aiUsagePolicy.prohibited':
        if (txt)
          updateActiveTask((t) => ({
            ...t,
            aiUsagePolicy: {
              allowed: t.aiUsagePolicy?.allowed || DEFAULT_AI_USAGE_POLICY.allowed,
              prohibited: txt,
            },
          }));
        break;
      case 'rubric':
        if (patch.proposedRubric && patch.proposedRubric.length > 0) {
          const nextRubric = patch.proposedRubric.map((r, rIdx) => {
            const pts = Number(r.points) || 25;
            const scores =
              r.levelScores && r.levelScores.length === 4
                ? (r.levelScores.map((n) => Number(n) || 0) as [number, number, number, number])
                : computeDefaultLevelScores(pts);
            return {
              id: `coach-rub-${Date.now()}-${rIdx}`,
              element: r.element,
              points: pts,
              levelScores: scores,
              veryHigh: r.veryHigh,
              high: r.high,
              medium: r.medium,
              low: r.low,
            };
          });
          updateActiveTask((t) => ({ ...t, rubric: nextRubric }));
        }
        break;
      case 'lessonPlans':
        if (patch.proposedLessonPlans && patch.proposedLessonPlans.length > 0) {
          setPlan((prev) => ({
            ...prev,
            updatedAt: new Date().toISOString(),
            lessonPlans: patch.proposedLessonPlans!.map((lp, lIdx) => ({
              id: `coach-lp-${Date.now()}-${lIdx}`,
              session: lp.session,
              methods: lp.methods,
              focus: lp.focus,
            })),
          }));
        }
        break;
    }

    setCurrentStep(targetStep);
    setCoachingDecisions((prev) => ({ ...prev, [idx]: 'applied' }));
    setSelectedCoachingIdx(null);
    showToast(`[${patch.targetLabel}] 항목에 AI 수석교사 코칭을 반영했습니다! (Step ${targetStep})`, 'success');
  };

  const handleDismissCoachingIssue = (idx: number) => {
    setCoachingDecisions((prev) => ({ ...prev, [idx]: 'dismissed' }));
    setSelectedCoachingIdx(null);
    showToast('해당 코칭 항목을 반영하지 않고 유지합니다.', 'info');
  };

  const handleSchoolLevelChange = (nextLevel: SchoolLevel) => {
    const nextSubjectId: CurriculumSubjectId =
      nextLevel === 'middle' ? 'middle_english' : 'high_common1';
    const nextSubject = CURRICULUM_SUBJECTS[nextSubjectId];
    const writtenEx = findExampleFor(nextLevel, 'written');
    const oralEx = findExampleFor(nextLevel, 'oral');
    const nextWritten = buildTaskSectionFromExample(writtenEx, '25%', '5월 2주', '1순위');
    const nextOral = buildTaskSectionFromExample(oralEx, '25%', '6월 2주', '2순위');

    setPlan((prev) => ({
      ...prev,
      schoolLevel: nextLevel,
      subjectId: nextSubjectId,
      grade: nextSubject.defaultGrade,
      credits: nextLevel === 'high' ? '3' : '3~4',
      targetClasses: `${nextSubject.defaultGrade} 전체`,
      achievementCodes: nextWritten.achievementCodes,
      coreConcepts: nextSubject.coreConcepts.slice(0, 4),
      commandTerms: nextSubject.commandTerms.slice(0, 3).map((c) => c.term),
      rubric: nextWritten.rubric,
      writtenTask: nextWritten,
      oralTask: nextOral,
    }));
    setAiCoaching(null);
  };

  const handleSubjectChange = (nextSubjectId: CurriculumSubjectId) => {
    const nextSubject = CURRICULUM_SUBJECTS[nextSubjectId];
    const defaultCodes = nextSubject.standards
      .filter((s) => activeTask.domain === 'integrated' || s.domain === activeTask.domain)
      .slice(0, 3)
      .map((s) => s.code);

    setPlan((prev) => {
      const ensured = ensureDualTasks(prev);
      const key = activeTaskTab === 'written' ? 'writtenTask' : 'oralTask';
      return {
        ...ensured,
        schoolLevel: nextSubject.schoolLevel,
        subjectId: nextSubjectId,
        grade: nextSubject.defaultGrade,
        achievementCodes: defaultCodes,
        [key]: { ...ensured[key]!, achievementCodes: defaultCodes },
      };
    });
  };

  const handleFormatChange = (nextFormat: AssessmentFormat) => {
    setActiveTaskTab(nextFormat);
    setPlan((prev) => ({
      ...ensureDualTasks(prev),
      format: nextFormat,
    }));
  };

  const handleLoadExample = (ex: CurriculumExampleTemplate) => {
    const subj = CURRICULUM_SUBJECTS[ex.plan.subjectId];
    const targetFormat = ex.plan.format;
    setActiveTaskTab(targetFormat);
    setPlan((prev) => {
      const ensured = ensureDualTasks(prev);
      const existingSection = targetFormat === 'written' ? ensured.writtenTask! : ensured.oralTask!;
      const loadedSection = buildTaskSectionFromExample(
        ex,
        existingSection.reflectionRatio || '25%',
        existingSection.assessmentPeriod || (targetFormat === 'written' ? '5월 2주' : '6월 2주'),
        existingSection.tieBreakerRank || (targetFormat === 'written' ? '1순위' : '2순위')
      );
      loadedSection.rubric = loadedSection.rubric.map((r) => ({
        ...r,
        id: `${r.id}-${Date.now()}`,
      }));
      return {
        ...ensured,
        schoolLevel: ex.plan.schoolLevel,
        subjectId: ex.plan.subjectId,
        schoolName: settings.orgName || ex.plan.schoolName,
        grade: ex.plan.grade,
        format: targetFormat,
        domain: ex.plan.domain,
        title: ex.plan.title,
        unitName: ex.plan.unitName,
        achievementCodes: [...ex.plan.achievementCodes],
        competencies: [...ex.plan.competencies],
        coreConcepts: [...ex.plan.coreConcepts],
        commandTerms: [...ex.plan.commandTerms],
        assessmentPurposeAndPolicy:
          prev.assessmentPurposeAndPolicy || buildDefaultAssessmentPurpose(subj.name),
        lessonPlans: ex.plan.lessonPlans.map((l) => ({ ...l, id: `${l.id}-${Date.now()}` })),
        ...(targetFormat === 'written'
          ? { writtenTask: loadedSection }
          : { oralTask: loadedSection }),
      };
    });
    setAiCoaching(null);
    setShowExamplesPanel(false);
    showToast(
      `[${ex.label}] 공식 예시를 ${targetFormat === 'written' ? '논술형' : '구술형'} 섹션에 불러왔습니다. 학교 실정에 맞게 수정해 보세요.`,
      'success'
    );
  };

  const toggleItem = (
    field: 'competencies' | 'coreConcepts' | 'commandTerms' | 'achievementCodes',
    value: string
  ) => {
    if (field === 'achievementCodes') {
      updateActiveTask((t) => {
        const next = t.achievementCodes.includes(value)
          ? t.achievementCodes.filter((v) => v !== value)
          : [...t.achievementCodes, value];
        return { ...t, achievementCodes: next };
      });
      return;
    }
    if (field === 'coreConcepts') {
      setFocusedConcept(value);
    }
    setPlan((prev) => {
      const list = prev[field];
      const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
      return { ...prev, [field]: next };
    });
  };

  const appendToContentElement = (
    key: 'knowledge' | 'process' | 'attitude',
    snippet: string
  ) => {
    updateActiveTask((t) => {
      const cur = t.contentElements[key].trim();
      if (cur.includes(snippet)) return t;
      const nextVal = cur ? `${cur}\n• ${snippet}` : `• ${snippet}`;
      return {
        ...t,
        contentElements: { ...t.contentElements, [key]: nextVal },
      };
    });
    showToast(`학습 내용 요소에 추가되었습니다.`, 'info');
  };

  const handleApplyRubricPreset = (preset: RubricPresetOption) => {
    updateActiveTask((t) => ({
      ...t,
      rubric: preset.criteria.map((r, i) => ({
        ...r,
        id: `${r.id}-${Date.now()}-${i}`,
      })),
    }));
    showToast(`[${preset.label}] 채점 기준표를 적용했습니다.`, 'success');
  };

  const handleSavePlan = () => {
    const nextPlan: AssessmentDesignPlan = {
      ...normalizedPlan,
      updatedAt: new Date().toISOString(),
    };
    const exists = savedPlans.some((p) => p.id === nextPlan.id);
    const nextList = exists
      ? savedPlans.map((p) => (p.id === nextPlan.id ? nextPlan : p))
      : [nextPlan, ...savedPlans];
    persistPlans(nextList);
    setPlan(nextPlan);
    showToast(`"${nextPlan.title || '평가 설계서'}"가 보관함에 저장되었습니다.`, 'success');
  };

  const handleSaveAsNewPlan = () => {
    const nextPlan: AssessmentDesignPlan = {
      ...normalizedPlan,
      id: `plan-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    persistPlans([nextPlan, ...savedPlans]);
    setPlan(nextPlan);
    showToast(`"${nextPlan.title || '평가 설계서'}" 새 사본으로 저장되었습니다.`, 'success');
  };

  const handleDeleteSavedPlan = (id: string) => {
    if (!window.confirm('저장된 평가 설계서를 삭제하시겠습니까?')) return;
    persistPlans(savedPlans.filter((p) => p.id !== id));
    showToast('보관함에서 삭제되었습니다.', 'info');
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildAssessmentMarkdown(normalizedPlan));
      showToast('평가 설계서(마크다운)가 클립보드에 복사되었습니다.', 'success');
    } catch {
      showToast('클립보드 복사에 실패했습니다.', 'error');
    }
  };

  const handleDownloadHwpx = async () => {
    setIsExportingHwpx(true);
    try {
      const blob = await buildOfficialEvalPlanHwpxBlob(normalizedPlan);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeTitle = (
        normalizedPlan.writtenTask?.title ||
        plan.title ||
        '평가운영계획'
      ).replace(/[\\/:*?"<>|]/g, '_');
      const safeSem = (plan.academicYearSemester || '2026학년도_1학기').replace(/\s+/g, '_');
      a.download = `[${subject.name}]_${safeSem}_평가운영계획_${safeTitle}.hwpx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(
        '공식 서식 HWPX(.hwpx) 파일을 다운로드했습니다. 논술형·구술형 영역과 반영 비율이 모두 포함되었습니다.',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'HWPX 파일 생성 중 오류가 발생했습니다.',
        'error'
      );
    } finally {
      setIsExportingHwpx(false);
    }
  };

  const handleDownloadHtml = () => {
    const html = buildOfficialEvalPlanHtmlDocument(normalizedPlan);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeTitle = (
      normalizedPlan.writtenTask?.title ||
      plan.title ||
      '평가운영계획'
    ).replace(/[\\/:*?"<>|]/g, '_');
    a.download = `${safeTitle}_${subject.name}_평가계획서.html`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(
      '공식 평가 운영 계획 서식(.html)을 다운로드했습니다. 브라우저 인쇄(PDF) 또는 한글(HWP)에서 바로 열 수 있습니다.',
      'success'
    );
  };

  const handlePrintOfficialForm = () => {
    const html = buildOfficialEvalPlanHtmlDocument(normalizedPlan);
    const win = window.open('', '_blank', 'width=960,height=1000');
    if (!win) {
      handleDownloadHtml();
      showToast('팝업이 차단되어 서식 파일(.html)로 다운로드했습니다.', 'warning');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const handleGenerateWithAi = async () => {
    if (!apiKey.trim()) {
      setApiPanelOpen(true);
      showToast('먼저 본인의 Gemini API 키를 입력해 주세요.', 'warning');
      return;
    }
    if (activeTask.achievementCodes.length === 0) {
      showToast('최소 1개 이상의 성취기준을 선택해 주세요. (1단계 성취기준 선택)', 'warning');
      return;
    }

    setIsGenerating(true);
    try {
      const linkedDeck = plan.linkedDeckId
        ? decks.find((d) => d.id === plan.linkedDeckId)
        : undefined;
      const linkedDeckWords = linkedDeck
        ? linkedDeck.words.slice(0, 25).map((w) => `${w.word}(${w.meaning})`)
        : undefined;

      const generated = await generateAssessmentPlanWithGemini({
        apiKey,
        model: geminiModel,
        schoolLevel: plan.schoolLevel,
        subjectId: plan.subjectId,
        schoolName: plan.schoolName,
        grade: plan.grade,
        domain: activeTask.domain,
        format: activeTaskTab,
        topic: topicInput.trim() || activeTask.title,
        unitName: activeTask.unitName,
        competencies: plan.competencies,
        coreConcepts: plan.coreConcepts,
        commandTerms: plan.commandTerms,
        achievementCodes: activeTask.achievementCodes,
        linkedDeckWords,
        extraNotes,
      });

      const genRubric =
        generated.rubric.length > 0
          ? generated.rubric
          : getGeneralRubricPreset(activeTaskTab, plan.schoolLevel);

      setPlan((prev) => {
        const ensured = ensureDualTasks(prev);
        const key = activeTaskTab === 'written' ? 'writtenTask' : 'oralTask';
        const prevSec = ensured[key]!;
        const updatedSec: PerformanceTaskSection = {
          ...prevSec,
          enabled: true,
          format: activeTaskTab,
          domain: activeTask.domain,
          title: generated.title,
          unitName: generated.unitName,
          achievementCodes: [...activeTask.achievementCodes],
          coreIdeas2022: generated.coreIdeas2022,
          reconstructedCoreIdeas: generated.reconstructedCoreIdeas,
          essentialQuestions: { ...generated.essentialQuestions },
          contentElements: { ...generated.contentElements },
          taskDescription: generated.taskDescription,
          taskSteps: generated.taskSteps,
          aiUsagePolicy: {
            allowed: generated.aiUsagePolicy?.allowed || DEFAULT_AI_USAGE_POLICY.allowed,
            prohibited: generated.aiUsagePolicy?.prohibited || DEFAULT_AI_USAGE_POLICY.prohibited,
          },
          rubric: genRubric,
        };
        return {
          ...ensured,
          updatedAt: new Date().toISOString(),
          assessmentPurposeAndPolicy:
            generated.assessmentPurposeAndPolicy || ensured.assessmentPurposeAndPolicy,
          lessonPlans:
            generated.lessonPlans.length > 0 ? generated.lessonPlans : ensured.lessonPlans,
          title: updatedSec.title,
          unitName: updatedSec.unitName,
          rubric: genRubric,
          [key]: updatedSec,
        };
      });
      setAiCoaching(null);
      showToast(
        `Gemini AI가 [${activeTaskTab === 'written' ? '논술형(서답형)' : '구술형'}] 평가계획 초안을 생성했습니다! 아래 단계별 설계와 실시간 정합성 진단을 확인해 보세요.`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'AI 평가 설계 생성 중 오류가 발생했습니다.',
        'error'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddRubricRow = () => {
    updateActiveTask((t) => ({
      ...t,
      rubric: [
        ...t.rubric,
        {
          id: `rub-${Date.now()}`,
          element: '새 평가 요소',
          points: 20,
          levelScores: computeDefaultLevelScores(20),
          veryHigh: '과제 수행을 위해 해당 요소를 정확하게 활용한다.',
          high: '과제 수행을 위해 해당 요소를 대체로 정확하게 활용한다.',
          medium: '과제 수행을 위해 해당 요소를 부분적으로 활용한다.',
          low: '예시를 참고하여 해당 요소를 제한적으로 활용한다.',
        },
      ],
    }));
  };

  const handleAddLessonRow = () => {
    setPlan((prev) => ({
      ...prev,
      lessonPlans: [
        ...prev.lessonPlans,
        {
          id: `lp-${Date.now()}`,
          session: `${prev.lessonPlans.length + 1}차시`,
          methods: '탐구학습, 형성평가',
          focus: '[핵심 질문] / [학습 내용] / [형성평가 및 피드백 전략] / [개별화 전략]',
          wheretoTags: ['E'],
        },
      ],
    }));
  };

  const currentStepDiag = diagnostic.steps[currentStep];
  const shouldShowStep = (stepNum: DesignStepNumber) =>
    viewMode === 'all' || currentStep === stepNum;

  const focusedConceptInfo = CORE_CONCEPT_DEFINITIONS[focusedConcept];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {/* Top Hero Banner — Teacher-Led Assessment Design & Feedback Identity */}
      <section className="no-print bg-gradient-to-r from-[#0F2C59] via-[#1B365D] to-[#005596] text-white rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold text-sky-100">
              <ClipboardCheck className="w-3.5 h-3.5" />
              대구미래역량교육과정 (2026.3.1 시행 · 고시 제2026-3호/제2026-4호) 영어과
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              영어과 수업·평가 설계 · AI 자동 생성 · 피드백 스튜디오
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/90 max-w-2xl leading-relaxed">
              성취기준·핵심개념에서 4수준 채점 기준표와 차시 연계까지{' '}
              <strong>5단계(Step-by-Step)로 직접 설계</strong>하거나{' '}
              <strong>Gemini AI로 평가계획 초안을 자동 생성</strong>한 뒤, 실시간 교육과정 정합성 진단과
              맞춤형 코칭 피드백을 받아 동학년 내부 표준화로 이어가세요.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAiGenerator((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition shadow-xs ${
                showAiGenerator
                  ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                  : 'bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-950 hover:from-amber-200 hover:to-yellow-300'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              AI 평가계획 생성
            </button>
            <button
              type="button"
              onClick={handleStartBlankDesign}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/25 transition"
            >
              <FilePlus2 className="w-4 h-4" />
              백지에서 새로 설계
            </button>
            <button
              type="button"
              onClick={() => setShowSavedDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/25 transition"
            >
              <FolderOpen className="w-4 h-4" />
              보관함 ({savedPlans.length})
            </button>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/20 transition"
            >
              <Info className="w-4 h-4" />
              교육과정 원리
            </button>
            <button
              type="button"
              onClick={() => setApiPanelOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                apiKey.trim()
                  ? 'bg-emerald-500/20 border-emerald-300/60 text-emerald-50 hover:bg-emerald-500/30'
                  : 'bg-white/10 border-white/25 text-sky-100 hover:bg-white/20'
              }`}
              title="Gemini API 연동: AI 평가계획 자동 생성 및 AI 수석교사 심층 코칭 피드백에 사용됩니다."
            >
              <KeyRound className="w-3.5 h-3.5" />
              {apiKey.trim() ? 'Gemini AI 연동됨' : 'Gemini AI API 설정'}
            </button>
            {onGoToStandardization && (
              <button
                type="button"
                onClick={onGoToStandardization}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-white text-[#1B365D] hover:bg-sky-50 transition"
              >
                <Scale className="w-4 h-4 text-[#005596]" />
                내부 표준화 →
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Optional Gemini API Settings Panel (Coaching Feedback Only) */}
      {apiPanelOpen && (
        <section className="no-print bg-white rounded-2xl border-2 border-[#005596]/30 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#005596]" />
              <h2 className="text-base font-extrabold text-[#1B365D]">
                Gemini AI 연동 설정 (평가계획 자동 생성 · 수석교사 코칭 피드백)
              </h2>
            </div>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-[#005596] hover:underline"
            >
              Google AI Studio에서 API 키 발급받기 ↗
            </a>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>기본 교육과정 정합성 진단 피드백은 API 키 없이도 실시간 100% 작동합니다.</strong>{' '}
            Gemini API 키를 연결하면 <strong>AI 평가계획 초안 자동 생성</strong>과{' '}
            <strong>AI 수석교사 심층 코칭 및 표준화 경계 규칙 조언</strong>을 모두 활용할 수 있습니다.
            (API 키는 현재 브라우저에만 저장됩니다.)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <label className="block text-xs font-bold text-slate-700 mb-1">Gemini API Key</label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full pr-10 px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#005596]/30"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="API 키 표시 전환"
                >
                  {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="md:col-span-4">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">Gemini 모델</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLoadingModels || !apiKey.trim()}
                    onClick={handleRefreshModels}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#005596] hover:underline disabled:opacity-40"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoadingModels ? 'animate-spin' : ''}`} />
                    최신 모델 조회
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomModelMode((v) => !v)}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                  >
                    {customModelMode ? '목록 선택' : '직접 입력'}
                  </button>
                </div>
              </div>
              {customModelMode ? (
                <input
                  type="text"
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  placeholder="예: gemini-3.8-flash"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono bg-white"
                />
              ) : (
                <select
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {!availableModels.some((m) => m.id === geminiModel) && geminiModel && (
                    <option value={geminiModel}>{geminiModel}</option>
                  )}
                  {availableModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="md:col-span-3 flex items-end gap-2">
              <button
                type="button"
                disabled={isTestingApi}
                onClick={handleTestApi}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#005596] text-[#005596] hover:bg-sky-50 text-xs font-bold disabled:opacity-50"
              >
                {isTestingApi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                연결 테스트
              </button>
              <button
                type="button"
                onClick={handleSaveApiKey}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1B365D] text-white hover:bg-[#142947] text-xs font-bold"
              >
                <Save className="w-3.5 h-3.5" />
                저장
              </button>
            </div>
          </div>
        </section>
      )}

      {/* AI Assessment Plan Generator Panel */}
      {showAiGenerator && (
        <section className="no-print bg-gradient-to-br from-sky-50 via-white to-indigo-50 rounded-2xl border-2 border-[#005596]/35 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#1B365D] to-[#005596] text-amber-300 flex items-center justify-center shadow-xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[#1B365D]">
                  Gemini AI 평가계획 자동 생성
                </h2>
                <p className="text-[11px] text-slate-600">
                  현재 선택된 <strong>{subject.schoolLabel} {subject.name}</strong> · 성취기준{' '}
                  <strong>{activeTask.achievementCodes.length}개</strong> · 핵심개념{' '}
                  <strong>{plan.coreConcepts.length}개</strong>를 바탕으로{' '}
                  <strong>{activeTaskTab === 'written' ? '논술형(서답형)' : '구술형'}</strong> 평가계획 초안을 자동 생성합니다.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setActiveTaskTab('written')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  activeTaskTab === 'written'
                    ? 'bg-[#1B365D] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                논술형(서답형)
              </button>
              <button
                type="button"
                onClick={() => setActiveTaskTab('oral')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  activeTaskTab === 'oral'
                    ? 'bg-[#005596] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                구술형
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                평가 주제 / 과제 아이디어
              </label>
              <input
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="예: 기후변화 실천 캠페인 영어 에세이 / 대구 명소 소개 발표"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                VocabMaster 단어장 연계 (선택)
              </label>
              <select
                value={plan.linkedDeckId || ''}
                onChange={(e) =>
                  setPlan((prev) => ({ ...prev, linkedDeckId: e.target.value || undefined }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              >
                <option value="">연계 안 함</option>
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.words.length}단어)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                AI 추가 요청사항 (선택)
              </label>
              <input
                type="text"
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                placeholder="예: 중1 수준, GRASPS 포함, 6차시 분량으로 설계"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  updateActiveTask((t) => ({
                    ...t,
                    rubric: getGeneralRubricPreset(activeTaskTab, plan.schoolLevel),
                  }));
                  showToast(
                    `${subject.schoolLabel} ${FORMAT_LABELS[activeTaskTab].label} 일반적 채점 기준표를 적용했습니다.`,
                    'info'
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                PDF 일반적 채점 기준표 적용
              </button>
              <span className="text-[11px] text-slate-500">
                생성 후 아래 1~5단계 설계서에 자동 반영되며, 즉시 대구형 정합성 진단·AI 코칭으로 보완할 수 있습니다.
              </span>
            </div>

            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerateWithAi}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#1B365D] to-[#005596] hover:opacity-95 text-white text-xs sm:text-sm font-extrabold shadow-sm disabled:opacity-60 transition"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Gemini AI가 {activeTaskTab === 'written' ? '논술형' : '구술형'} 평가계획 작성 중...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  Gemini AI로 [{activeTaskTab === 'written' ? '논술형' : '구술형'}] 자동 생성
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Daegu Curriculum Vision, Teacher/Learner Profiles & Principles Guide */}
      {showGuide && (
        <section className="no-print bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <h2 className="text-base font-extrabold text-[#1B365D]">
              대구미래역량교육과정 총론 · 교사상 · 영어과 4대 평가 원리
            </h2>
            <span className="text-xs font-bold text-[#005596]">
              비전: 미래를 배운다 함께 성장한다
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {DAEGU_TEACHER_PROFILES.map((tp) => (
              <div key={tp.title} className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-3 space-y-1">
                <div className="text-xs font-extrabold text-[#1B365D]">교사상 · {tp.title}</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{tp.desc}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {DAEGU_LEARNER_PROFILES.map((lp) => (
              <div key={lp.title} className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-3 space-y-1">
                <div className="text-xs font-extrabold text-emerald-900">학습자상 · {lp.title}</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{lp.desc}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {DAEGU_ASSESSMENT_PRINCIPLES.map((p) => (
              <div key={p.title} className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
                <div className="text-xs font-extrabold text-[#005596]">{p.title}</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Saved Plans Drawer */}
      {showSavedDrawer && (
        <section className="no-print bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-4">
          <input
            ref={planJsonInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                const parsed = JSON.parse(await file.text()) as AssessmentDesignPlan;
                if (!parsed || !parsed.subjectId || !CURRICULUM_SUBJECTS[parsed.subjectId]) {
                  showToast('올바른 평가 설계서 JSON 파일이 아닙니다.', 'error');
                  return;
                }
                setPlan(ensureDualTasks({ ...parsed, updatedAt: new Date().toISOString() }));
                setShowSavedDrawer(false);
                setAiCoaching(null);
                showToast(`"${parsed.title || file.name}" 평가 설계서를 불러왔습니다.`, 'success');
              } catch {
                showToast('JSON 파일을 읽는 중 오류가 발생했습니다.', 'error');
              }
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#1B365D]">
              내 평가 설계 보관함 · 동학년 JSON 공유 · 진단 체험
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const safe = (normalizedPlan.title || '평가설계서').replace(/[\\/:*?"<>|]/g, '_');
                  downloadJsonFile(`평가설계서_${safe}.json`, normalizedPlan);
                  showToast('현재 평가 설계서를 JSON 파일로 내보냈습니다.', 'success');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                <FileJson className="w-3.5 h-3.5 text-indigo-600" /> 현재 설계서 JSON 내보내기
              </button>
              <button
                type="button"
                onClick={() => planJsonInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-bold"
              >
                <Upload className="w-3.5 h-3.5" /> JSON 설계서 불러오기
              </button>
            </div>
          </div>

          {/* Before/After Diagnostic Workshop Sample */}
          <div className="rounded-xl bg-rose-50/60 border border-rose-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {DIAGNOSTIC_WORKSHOP_PLAN_SAMPLES.map((ws) => (
              <React.Fragment key={ws.id}>
                <div className="space-y-1">
                  <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${ws.badgeCls}`}>
                    {ws.tag}
                  </span>
                  <div className="text-xs font-extrabold text-rose-950">{ws.title}</div>
                  <p className="text-[11px] text-rose-900/80 leading-relaxed">{ws.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const loaded: AssessmentDesignPlan = ensureDualTasks({
                      ...ws.plan,
                      id: `plan-workshop-${Date.now()}`,
                      updatedAt: new Date().toISOString(),
                    });
                    setPlan(loaded);
                    setActiveTaskTab(ws.plan.format);
                    setCurrentStep(1);
                    setShowSavedDrawer(false);
                    setAiCoaching(null);
                    showToast('진단 체험용(Before) 설계안을 열었습니다. 우측 실시간 진단 피드백을 확인해 보세요!', 'info');
                  }}
                  className="shrink-0 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold"
                >
                  진단 체험 열기
                </button>
              </React.Fragment>
            ))}
          </div>
          {savedPlans.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              저장된 평가 설계서가 아직 없습니다. 아래에서 설계를 진행한 뒤 &ldquo;저장&rdquo;을 눌러 보세요.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {savedPlans.map((sp) => {
                const sub = CURRICULUM_SUBJECTS[sp.subjectId];
                return (
                  <div
                    key={sp.id}
                    className="rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between gap-2 hover:border-[#005596]/50 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-sky-50 text-[#005596] text-[11px] font-bold">
                          {sub.schoolLabel} · {sub.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                          {sp.format === 'written' ? '서답형(서논술형)' : '구술형'}
                        </span>
                      </div>
                      <div className="text-sm font-extrabold text-slate-800">
                        {sp.title || '(제목 없음)'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {sp.unitName} · {new Date(sp.updatedAt).toLocaleString('ko-KR')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPlan(ensureDualTasks(sp));
                          setShowSavedDrawer(false);
                          setAiCoaching(null);
                          showToast(`"${sp.title}" 설계서를 불러왔습니다.`, 'success');
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#1B365D] text-white text-xs font-bold hover:bg-[#142947]"
                      >
                        불러오기
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSavedPlan(sp.id)}
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                        aria-label="삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Dual Section Switcher + Mode Toggle + Export Toolbar */}
      <section className="no-print bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              {(['written', 'oral'] as const).map((fmt) => {
                const sec =
                  fmt === 'written' ? normalizedPlan.writtenTask! : normalizedPlan.oralTask!;
                const active = activeTaskTab === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleFormatChange(fmt)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                      active
                        ? 'bg-[#1B365D] text-white shadow-xs'
                        : 'text-slate-600 hover:text-[#1B365D]'
                    }`}
                  >
                    {fmt === 'written' ? <PenTool className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {fmt === 'written' ? '가. 논술형(서답형)' : '나. 구술형'}
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] ${
                        active ? 'bg-white/20 text-sky-100' : 'bg-white text-slate-500'
                      }`}
                    >
                      {sec.reflectionRatio || '25%'}
                    </span>
                  </button>
                );
              })}
            </div>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={activeTask.enabled}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setPlan((prev) => {
                    const ensured = ensureDualTasks(prev);
                    const key = activeTaskTab === 'written' ? 'writtenTask' : 'oralTask';
                    const otherKey = activeTaskTab === 'written' ? 'oralTask' : 'writtenTask';
                    if (!checked && !ensured[otherKey]?.enabled) {
                      showToast('최소 1개 이상의 수행평가 영역은 포함되어야 합니다.', 'warning');
                      return ensured;
                    }
                    return { ...ensured, [key]: { ...ensured[key]!, enabled: checked } };
                  });
                }}
                className="rounded text-[#005596]"
              />
              HWPX 포함
            </label>

            <span className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[11px] font-extrabold text-[#1B365D]">
              수행평가 총 반영 비율: {totalPerformanceRatio}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 mr-1">
              <button
                type="button"
                onClick={() => setViewMode('step')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition ${
                  viewMode === 'step' ? 'bg-[#005596] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Step-by-Step 워크숍
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition ${
                  viewMode === 'all' ? 'bg-[#005596] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                전체 한눈에 보기
              </button>
            </div>

            <button
              type="button"
              onClick={handleTogglePublishToStudents}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                normalizedPlan.publishedToStudents
                  ? 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600'
                  : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {normalizedPlan.publishedToStudents ? '학생 공개 중 ✓' : '학생 공개'}
            </button>
            <button
              type="button"
              onClick={handleSavePlan}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1B365D] text-white hover:bg-[#142947] text-xs font-bold"
            >
              <Save className="w-3.5 h-3.5" /> 저장
            </button>
            <button
              type="button"
              onClick={handleSaveAsNewPlan}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              사본
            </button>
            <button
              type="button"
              disabled={isExportingHwpx}
              onClick={handleDownloadHwpx}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold disabled:opacity-60"
            >
              {isExportingHwpx ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              HWPX
            </button>
            <button
              type="button"
              onClick={handlePrintOfficialForm}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#005596] text-white hover:bg-[#00447a] text-xs font-bold"
            >
              <Printer className="w-3.5 h-3.5" /> 인쇄/PDF
            </button>
          </div>
        </div>

        {/* 5-Step Guided Progress Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100">
          {([1, 2, 3, 4, 5] as DesignStepNumber[]).map((stepNum) => {
            const st = diagnostic.steps[stepNum];
            const isActive = viewMode === 'step' && currentStep === stepNum;
            const statusColor =
              st.status === 'complete'
                ? 'text-emerald-600'
                : st.status === 'needs_attention'
                ? 'text-rose-500'
                : 'text-amber-500';
            return (
              <button
                key={stepNum}
                type="button"
                onClick={() => {
                  setCurrentStep(stepNum);
                  setViewMode('step');
                }}
                className={`text-left p-2.5 rounded-xl border-2 transition ${
                  isActive
                    ? 'bg-sky-50/90 border-[#005596] shadow-xs'
                    : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] font-extrabold ${
                      isActive ? 'text-[#005596]' : 'text-slate-500'
                    }`}
                  >
                    STEP {stepNum}
                  </span>
                  <span className={`text-[11px] font-extrabold ${statusColor}`}>
                    {st.score}점
                  </span>
                </div>
                <div className="text-xs font-extrabold text-[#1B365D] mt-0.5 truncate">
                  {st.shortLabel}
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 mt-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      st.status === 'complete'
                        ? 'bg-emerald-500'
                        : st.status === 'needs_attention'
                        ? 'bg-rose-400'
                        : 'bg-amber-400'
                    }`}
                    style={{ width: `${st.score}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 2-Column Workspace: Left = Step-by-Step Designer, Right = Live Feedback & Coaching Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: 5-Step Teacher Design Canvas */}
        <div className="lg:col-span-8 space-y-5 assessment-print-area">
          {/* ============================================================== */}
          {/* STEP 1: 기본 정보 · 성취기준 · 대구미래역량 · 핵심개념 · 수행지시어 */}
          {/* ============================================================== */}
          {shouldShowStep(1) && (
            <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-extrabold text-[#005596] uppercase tracking-wider">
                    STEP 1 OF 5 · BACKWARD DESIGN FOUNDATION
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#1B365D]">
                    1단계 · 과목·성취기준·대구미래역량·핵심개념 설정
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {subject.noticeRef} · {subject.vocabGuideline}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExamplesPanel((v) => !v)}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-[#005596]"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  {showExamplesPanel ? '공식 예시 닫기' : 'PDF 공식 예시 참고'}
                </button>
              </div>

              {/* Optional Collapsible PDF Official Examples Reference */}
              {showExamplesPanel && (
                <div className="no-print rounded-xl bg-sky-50/70 border border-sky-200 p-4 space-y-2.5">
                  <div className="text-xs font-extrabold text-[#1B365D]">
                    교육과정 PDF 공식 설계 예시 참고 ({subject.schoolLabel}) — 클릭 시 수정 가능한 초안으로 불러옵니다
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {matchingExamples.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleLoadExample(ex)}
                        className="text-left bg-white hover:bg-sky-50 border border-sky-200 hover:border-[#005596] rounded-xl p-3 transition"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#1B365D]">{ex.label}</span>
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 text-[#005596] text-[10px] font-bold shrink-0">
                            {ex.badge}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-800 mt-1">
                          {ex.plan.title} ({ex.plan.unitName})
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">{ex.sourceNote}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* School Level, Subject, Domain */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-slate-700">학교급</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['middle', 'high'] as SchoolLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => handleSchoolLevelChange(lvl)}
                        className={`py-2 px-2 rounded-xl text-xs font-extrabold border transition ${
                          plan.schoolLevel === lvl
                            ? 'bg-[#1B365D] text-white border-[#1B365D]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {lvl === 'middle' ? '중학교' : '고등학교'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-slate-700">과목</label>
                  <select
                    value={plan.subjectId}
                    onChange={(e) => handleSubjectChange(e.target.value as CurriculumSubjectId)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    {plan.schoolLevel === 'middle' ? (
                      <option value="middle_english">중학교 영어 (1~3학년)</option>
                    ) : (
                      <>
                        <option value="high_common1">고등학교 공통영어1</option>
                        <option value="high_common2">고등학교 공통영어2</option>
                      </>
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-extrabold text-slate-700">이해 / 표현 기능 영역</label>
                  <select
                    value={activeTask.domain}
                    onChange={(e) =>
                      updateActiveTask((t) => ({ ...t, domain: e.target.value as LanguageDomain }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    {(Object.keys(DOMAIN_LABELS) as LanguageDomain[]).map((dom) => (
                      <option key={dom} value={dom}>
                        {DOMAIN_LABELS[dom].label} — {DOMAIN_LABELS[dom].sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Active Task Identity & Plan Meta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50/70 rounded-xl p-3.5 border border-slate-200">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    [{activeTaskTab === 'written' ? '가. 논술형' : '나. 구술형'}] 수행평가 영역명 *
                  </label>
                  <input
                    type="text"
                    value={activeTask.title}
                    onChange={(e) => updateActiveTask((t) => ({ ...t, title: e.target.value }))}
                    placeholder="예: 청소년 사회 이슈 의견 에세이 작성하기"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-extrabold text-[#1B365D]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">관련 대단원 *</label>
                  <input
                    type="text"
                    value={activeTask.unitName}
                    onChange={(e) => updateActiveTask((t) => ({ ...t, unitName: e.target.value }))}
                    placeholder="예: Make Your Voice Heard"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">반영 비율</label>
                    <input
                      type="text"
                      value={activeTask.reflectionRatio ?? '25%'}
                      onChange={(e) =>
                        updateActiveTask((t) => ({ ...t, reflectionRatio: e.target.value }))
                      }
                      className="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">평가 시기</label>
                    <input
                      type="text"
                      value={activeTask.assessmentPeriod ?? '5월 2주'}
                      onChange={(e) =>
                        updateActiveTask((t) => ({ ...t, assessmentPeriod: e.target.value }))
                      }
                      className="w-full px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-center"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">학년도 / 학기</label>
                  <input
                    type="text"
                    value={plan.academicYearSemester ?? '2026학년도 1학기'}
                    onChange={(e) =>
                      setPlan((prev) => ({ ...prev, academicYearSemester: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">학교명 / 학년</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={plan.schoolName}
                      onChange={(e) => setPlan((prev) => ({ ...prev, schoolName: e.target.value }))}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={plan.grade}
                      onChange={(e) => setPlan((prev) => ({ ...prev, grade: e.target.value }))}
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-center"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">기준학급 / 시수</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={plan.targetClasses ?? `${plan.grade} 전체`}
                      onChange={(e) => setPlan((prev) => ({ ...prev, targetClasses: e.target.value }))}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={plan.credits ?? (plan.schoolLevel === 'high' ? '3' : '3~4')}
                      onChange={(e) => setPlan((prev) => ({ ...prev, credits: e.target.value }))}
                      className="w-14 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-center"
                      title="학점(시수)"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">지도교사 / 동점자 순위</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={plan.teacherName ?? ''}
                      onChange={(e) => setPlan((prev) => ({ ...prev, teacherName: e.target.value }))}
                      placeholder="지도교사"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={activeTask.tieBreakerRank ?? (activeTaskTab === 'written' ? '1순위' : '2순위')}
                      onChange={(e) =>
                        updateActiveTask((t) => ({ ...t, tieBreakerRank: e.target.value }))
                      }
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-center"
                    />
                  </div>
                </div>
              </div>

              {/* Achievement Standards Selector */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-slate-700">
                    성취기준 선택 ({activeTask.achievementCodes.length}개 선택됨 · 2~5개 권장)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAllDomainStandards((v) => !v)}
                    className="text-[11px] font-bold text-[#005596] hover:underline"
                  >
                    {showAllDomainStandards ? '선택 영역만 보기' : '이해·표현 전체 성취기준 보기'}
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
                  {visibleStandards.map((st) => {
                    const checked = activeTask.achievementCodes.includes(st.code);
                    return (
                      <label
                        key={st.code}
                        className={`flex items-start gap-2.5 px-3.5 py-2.5 cursor-pointer transition text-xs ${
                          checked ? 'bg-sky-50/90' : 'hover:bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem('achievementCodes', st.code)}
                          className="mt-0.5 rounded border-slate-300 text-[#005596]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-extrabold text-[#1B365D]">{st.code}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                st.domain === 'reception'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-indigo-100 text-indigo-800'
                              }`}
                            >
                              {st.domain === 'reception' ? '이해' : '표현'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                st.category === '가치·태도'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-slate-200/70 text-slate-600'
                              }`}
                            >
                              {st.category}
                            </span>
                            {st.concepts.map((c) => (
                              <span
                                key={c}
                                className="px-1.5 py-0.5 rounded bg-sky-50 text-[#005596] text-[10px] font-semibold"
                              >
                                #{c}
                              </span>
                            ))}
                          </div>
                          <p className="text-slate-700 mt-0.5">{st.text}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Competencies, Core Concepts (with Interactive Definition Card), Command Terms */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-slate-700">
                    대구미래역량 (복수 선택)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {DAEGU_COMPETENCIES.map((c) => {
                      const active = plan.competencies.includes(c.name);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleItem('competencies', c.name)}
                          className={`text-left p-2.5 rounded-xl border transition ${
                            active
                              ? 'bg-[#1B365D] text-white border-[#1B365D]'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold">{c.name}</span>
                            <span
                              className={`text-[10px] ${
                                active ? 'text-sky-200' : 'text-slate-400'
                              }`}
                            >
                              {c.mapped2022}
                            </span>
                          </div>
                          <p
                            className={`text-[11px] mt-0.5 line-clamp-1 ${
                              active ? 'text-sky-100/90' : 'text-slate-500'
                            }`}
                          >
                            {c.englishImplementation}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Core Concepts with Definitions */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-slate-700">
                      영어과 핵심 개념 ({subject.schoolLabel} {subject.coreConcepts.length}대 개념 · 2개 이상 선택)
                    </label>
                    {diagnostic.recommendedConceptsFromStandards.length > 0 && (
                      <span className="text-[11px] font-bold text-[#005596]">
                        성취기준 추천: {diagnostic.recommendedConceptsFromStandards.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {subject.coreConcepts.map((concept) => {
                      const active = plan.coreConcepts.includes(concept);
                      const recommended = diagnostic.recommendedConceptsFromStandards.includes(concept);
                      return (
                        <button
                          key={concept}
                          type="button"
                          onMouseEnter={() => setFocusedConcept(concept)}
                          onClick={() => toggleItem('coreConcepts', concept)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                            active
                              ? 'bg-[#005596] text-white border-[#005596]'
                              : recommended
                              ? 'bg-sky-50 text-[#005596] border-sky-300 hover:bg-sky-100'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {concept}
                          {recommended && !active && ' ★'}
                        </button>
                      );
                    })}
                  </div>
                  {focusedConceptInfo && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-[#1B365D]">
                          {focusedConceptInfo.name} ({focusedConceptInfo.en})
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-100 text-[#005596] text-[10px] font-bold">
                          {focusedConceptInfo.group}
                        </span>
                      </div>
                      <p className="text-slate-600 leading-relaxed">{focusedConceptInfo.definition}</p>
                      <p className="text-[#005596] font-semibold">
                        평가 설계 팁: {focusedConceptInfo.assessmentTip}
                      </p>
                    </div>
                  )}
                </div>

                {/* Command Terms */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-slate-700">
                      수행 지시어 (학생의 인지·수행 동사 · 2개 이상 선택)
                    </label>
                    <span className="text-[11px] font-bold text-emerald-700">
                      {activeTaskTab === 'oral' ? '구술형' : '논술형'} 추천:{' '}
                      {diagnostic.recommendedCommandTerms.join(', ')}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {subject.commandTerms.map((ct) => {
                      const active = plan.commandTerms.includes(ct.term);
                      return (
                        <button
                          key={ct.term}
                          type="button"
                          title={`${ct.term} (${ct.en}): ${ct.definition}`}
                          onClick={() => toggleItem('commandTerms', ct.term)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {ct.term} <span className="opacity-75 text-[10px]">({ct.en})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* STEP 2: 전이 목표 · 핵심 아이디어 재구성 · 3층위 핵심 질문       */}
          {/* ============================================================== */}
          {shouldShowStep(2) && (
            <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-extrabold text-[#005596] uppercase tracking-wider">
                    STEP 2 OF 5 · CONCEPTUAL UNDERSTANDING & INQUIRY
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#1B365D]">
                    2단계 · 핵심 아이디어 재구성 · 3층위 핵심 질문 · 전이 목표
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    1단계에서 선택한 핵심 개념({plan.coreConcepts.join(', ') || '미선택'})을 연결하여 일반화 문장과 탐구 질문을 직접 작성합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowScaffoldPanel((v) => !v)}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-[#005596]"
                >
                  <Compass className="w-3.5 h-3.5" />
                  {showScaffoldPanel ? '부록 1 레퍼런스 접기' : '부록 1 레퍼런스 보기'}
                </button>
              </div>

              {/* Collapsible Appendix 1 Official Scaffolds */}
              {showScaffoldPanel && (
                <div className="no-print rounded-xl bg-sky-50/70 border border-sky-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#1B365D]">
                      대구미래역량교육과정 부록 1 · 재구성된 핵심 아이디어 &amp; 3층위 질문 레퍼런스 ({subject.schoolLabel})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      참고용으로 적용한 뒤 우리 학급 단원에 맞게 다듬어 보세요
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                    {matchingScaffolds.map((sc) => (
                      <div
                        key={sc.id}
                        className="rounded-xl bg-white border border-sky-200/80 p-3 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[10px] font-bold">
                            {sc.domain === 'reception' ? '이해' : '표현'} · {sc.coreConcepts.join(' + ')}
                          </span>
                          <span className="text-[10px] text-slate-400">{sc.sourceRef}</span>
                        </div>
                        <div className="font-extrabold text-[#1B365D] leading-snug">
                          &ldquo;{sc.reconstructedCoreIdea}&rdquo;
                        </div>
                        <div className="text-[11px] text-slate-600 space-y-0.5">
                          <div>• [사실적] {sc.essentialQuestions.factual}</div>
                          <div>• [개념적] {sc.essentialQuestions.conceptual}</div>
                          <div>• [토론적] {sc.essentialQuestions.debatable}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            updateActiveTask((t) => ({
                              ...t,
                              coreIdeas2022: sc.coreIdea2022,
                              reconstructedCoreIdeas: sc.reconstructedCoreIdea,
                              essentialQuestions: { ...sc.essentialQuestions },
                            }));
                            setPlan((prev) => ({
                              ...prev,
                              coreConcepts: Array.from(
                                new Set([...prev.coreConcepts, ...sc.coreConcepts])
                              ),
                            }));
                            showToast(
                              `부록 1 스캐폴드를 2단계 초안으로 불러왔습니다. 단원 맥락에 맞게 다듬어 주세요.`,
                              'info'
                            );
                          }}
                          className="w-full mt-1 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#005596] font-bold text-[11px] border border-sky-200 transition"
                        >
                          이 구조 참고 적용하기
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* UbD Transfer Goal */}
              <div className="rounded-xl bg-indigo-50/60 border border-indigo-200/80 p-4 space-y-1.5">
                <label className="block text-xs font-extrabold text-[#1B365D]">
                  전이 목표 (Transfer Goal — 학생들이 교실 밖 실제 삶에서 스스로 해낼 수 있는 것)
                </label>
                <textarea
                  rows={2}
                  value={plan.transferGoal ?? ''}
                  onChange={(e) => setPlan((prev) => ({ ...prev, transferGoal: e.target.value }))}
                  placeholder="예: 학생들은 자신의 삶과 지역·세계 문제를 비판적으로 탐색하여 예상 독자·청중에 맞게 영어로 설득력 있게 쓰고 말하며 소통할 수 있다."
                  className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-white text-xs leading-relaxed"
                />
              </div>

              {/* 2022 Core Ideas & Reconstructed Core Ideas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-slate-700">
                    2022 개정 영어과 핵심 아이디어
                  </label>
                  <textarea
                    rows={4}
                    value={activeTask.coreIdeas2022}
                    onChange={(e) =>
                      updateActiveTask((t) => ({ ...t, coreIdeas2022: e.target.value }))
                    }
                    placeholder="[표현] 목적과 맥락에 맞게 자신의 생각이나 감정을 표현하거나 전달하는 활동은..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <label className="text-xs font-extrabold text-slate-700">
                      재구성된 핵심 아이디어 (개념 일반화 문장) *
                    </label>
                  </div>
                  <textarea
                    rows={4}
                    value={activeTask.reconstructedCoreIdeas}
                    onChange={(e) =>
                      updateActiveTask((t) => ({ ...t, reconstructedCoreIdeas: e.target.value }))
                    }
                    placeholder="예: 효과적인 의사소통은 목적, 대상, 맥락을 고려하여 구조를 조직할 때 이루어진다."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed"
                  />
                  {plan.coreConcepts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-bold text-slate-500">핵심 개념 반영 확인:</span>
                      {plan.coreConcepts.map((c) => {
                        const included = activeTask.reconstructedCoreIdeas.includes(c);
                        return (
                          <span
                            key={c}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              included
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {included ? '✓ ' : ''}
                            {c}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* 3-Tier Essential Questions */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-[#1B365D]">
                    3층위 핵심 질문 (사실적 → 개념적 → 토론적/논쟁적 사고의 사다리)
                  </div>
                  <span className="text-[11px] text-slate-500">의문문(?) 형태로 작성해 보세요</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-extrabold text-sky-800 mb-1">
                      [사실적 질문] 개념·구조·요소 확인
                    </label>
                    <textarea
                      rows={3}
                      value={activeTask.essentialQuestions.factual}
                      onChange={(e) =>
                        updateActiveTask((t) => ({
                          ...t,
                          essentialQuestions: { ...t.essentialQuestions, factual: e.target.value },
                        }))
                      }
                      placeholder="예: 이 글의 갈래는 어떤 구조와 구성요소를 지니는가?"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs leading-relaxed"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold text-indigo-800 mb-1">
                      [개념적 질문] 개념 간 관계 탐구
                    </label>
                    <textarea
                      rows={3}
                      value={activeTask.essentialQuestions.conceptual}
                      onChange={(e) =>
                        updateActiveTask((t) => ({
                          ...t,
                          essentialQuestions: {
                            ...t.essentialQuestions,
                            conceptual: e.target.value,
                          },
                        }))
                      }
                      placeholder="예: 목적과 대상은 어휘·어조·표현 전략 선택에 어떤 영향을 주는가?"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs leading-relaxed"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold text-amber-800 mb-1">
                      [토론적 / 논쟁적 질문] 가치·관점 성찰
                    </label>
                    <textarea
                      rows={3}
                      value={activeTask.essentialQuestions.debatable}
                      onChange={(e) =>
                        updateActiveTask((t) => ({
                          ...t,
                          essentialQuestions: {
                            ...t.essentialQuestions,
                            debatable: e.target.value,
                          },
                        }))
                      }
                      placeholder="예: 어법은 반드시 정확해야만 효과적인 의사소통이 가능한가?"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* STEP 3: 학습 내용 요소 · 실제적 수행과제 · 과정중심 단계 · AI 윤리 */}
          {/* ============================================================== */}
          {shouldShowStep(3) && (
            <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-extrabold text-[#005596] uppercase tracking-wider">
                    STEP 3 OF 5 · CONTENT ELEMENTS & AUTHENTIC TASK
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#1B365D]">
                    3단계 · 학습 내용 요소(3범주) · 실제적 수행과제 · 과정중심 절차
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    [별표 1] 소재 · [별표 2] 의사소통 기능 · [별표 4] 권장 언어 형식과 GRASPS/RAFTs 틀을 활용해 직접 설계합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowToolkit((v) => !v)}
                  className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-[#005596]"
                >
                  <Layers className="w-3.5 h-3.5" />
                  {showToolkit ? '별표·전략 도우미 닫기' : '별표 1·2·4 & 전략 도우미'}
                </button>
              </div>

              {/* Curriculum Appendix Byulpyo Toolkit Drawer */}
              {showToolkit && (
                <div className="no-print rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['topics', '[별표 1] 9대 소재'],
                        ['functions', '[별표 2] 의사소통 기능'],
                        ['grammar', `[별표 4] ${subject.schoolLabel} 권장 언어 형식`],
                        ['strategies', '전·중·후 전략 & 5대 학습 기능'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setToolkitTab(id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                          toolkitTab === id
                            ? 'bg-[#1B365D] text-white border-[#1B365D]'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {toolkitTab === 'topics' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {CURRICULUM_TOPICS_BYULPYO1.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            appendToContentElement('knowledge', `[맥락·${t.category}] ${t.items}`)
                          }
                          className="text-left p-2.5 rounded-lg bg-white border border-slate-200 hover:border-[#005596] text-xs transition"
                        >
                          <div className="font-extrabold text-[#1B365D]">+ {t.category}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{t.items}</div>
                        </button>
                      ))}
                    </div>
                  )}

                  {toolkitTab === 'functions' && (
                    <div className="space-y-2">
                      {COMMUNICATIVE_FUNCTIONS_BYULPYO2.map((grp) => (
                        <div key={grp.area} className="space-y-1">
                          <div className="text-[11px] font-extrabold text-slate-600">{grp.area}</div>
                          <div className="flex flex-wrap gap-1.5">
                            {grp.items.map((fn) => (
                              <button
                                key={fn}
                                type="button"
                                onClick={() =>
                                  appendToContentElement('knowledge', `[언어·의사소통기능] ${fn}`)
                                }
                                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#005596] text-[11px] font-semibold text-slate-700"
                              >
                                + {fn}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {toolkitTab === 'grammar' && (
                    <div className="flex flex-wrap gap-1.5">
                      {RECOMMENDED_GRAMMAR_BYULPYO4[plan.schoolLevel].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => appendToContentElement('knowledge', `[언어·권장문법] ${g}`)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#005596] text-[11px] font-semibold text-slate-700"
                        >
                          + {g}
                        </button>
                      ))}
                    </div>
                  )}

                  {toolkitTab === 'strategies' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(
                          [
                            ['말하기 전략', LANGUAGE_STRATEGIES.speaking],
                            ['쓰기 전략', LANGUAGE_STRATEGIES.writing],
                            ['듣기 전략', LANGUAGE_STRATEGIES.listening],
                            ['읽기 전략', LANGUAGE_STRATEGIES.reading],
                            ['초인지·어휘 전략', LANGUAGE_STRATEGIES.metacognitive],
                          ] as const
                        ).map(([title, body]) => (
                          <button
                            key={title}
                            type="button"
                            onClick={() => appendToContentElement('process', `${title}: ${body}`)}
                            className="text-left p-2.5 rounded-lg bg-white border border-slate-200 hover:border-[#005596] text-xs"
                          >
                            <div className="font-extrabold text-[#005596]">+ {title}</div>
                            <div className="text-[11px] text-slate-600 mt-0.5">{body}</div>
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200">
                        {LEARNING_SKILLS_5.map((sk) => (
                          <button
                            key={sk.name}
                            type="button"
                            onClick={() =>
                              appendToContentElement('process', `[${sk.name}] ${sk.desc}`)
                            }
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-[11px] font-bold text-indigo-900"
                          >
                            + {sk.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Content Elements (3 Categories) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    지식·이해 ([언어] + [맥락]) *
                  </label>
                  <textarea
                    rows={4}
                    value={activeTask.contentElements.knowledge}
                    onChange={(e) =>
                      updateActiveTask((t) => ({
                        ...t,
                        contentElements: { ...t.contentElements, knowledge: e.target.value },
                      }))
                    }
                    placeholder="[언어] 갈래, 의사소통기능, 권장 문법·어휘\n[맥락] 별표 1 소재, 문화·상황 맥락"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    과정·기능 (사고·표현 전략) *
                  </label>
                  <textarea
                    rows={4}
                    value={activeTask.contentElements.process}
                    onChange={(e) =>
                      updateActiveTask((t) => ({
                        ...t,
                        contentElements: { ...t.contentElements, process: e.target.value },
                      }))
                    }
                    placeholder="예: RAFTs 맥락 분석, OREO 논리 조직, 어휘·표현 점검 및 고쳐쓰기"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    가치·태도 (소통·정보 윤리) *
                  </label>
                  <textarea
                    rows={4}
                    value={activeTask.contentElements.attitude}
                    onChange={(e) =>
                      updateActiveTask((t) => ({
                        ...t,
                        contentElements: { ...t.contentElements, attitude: e.target.value },
                      }))
                    }
                    placeholder="예: 다양한 관점을 존중하는 태도, 출처 표기 등 정보·학업 윤리 실천 의식"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed"
                  />
                </div>
              </div>

              {/* Linked Vocab Deck + [별표 3] Guideline */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-[#1B365D]">
                    연계 어휘 단어장 (학생 사전 학습 · [별표 3] 어휘 수준 연계)
                  </div>
                  <div className="text-[11px] text-slate-500">{subject.vocabGuideline}</div>
                </div>
                <select
                  value={plan.linkedDeckId || ''}
                  onChange={(e) =>
                    setPlan((prev) => ({ ...prev, linkedDeckId: e.target.value || undefined }))
                  }
                  className="sm:w-64 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                >
                  <option value="">연계 단어장 없음</option>
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.words.length}단어)
                    </option>
                  ))}
                </select>
              </div>

              {/* Authentic Task Description + Framework Inserters */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-slate-700">
                    수행과제 및 평가 문항 (실제적 삶의 맥락 · 독자/청중·목적·갈래 명시) *
                  </label>
                  <div className="no-print flex flex-wrap items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-400">설계 틀 삽입:</span>
                    {TASK_DESIGN_FRAMEWORKS.map((fw) => (
                      <button
                        key={fw.id}
                        type="button"
                        title={fw.summary}
                        onClick={() =>
                          updateActiveTask((t) => ({
                            ...t,
                            taskDescription: t.taskDescription.trim()
                              ? `${t.taskDescription.trim()}\n\n${fw.template}`
                              : fw.template,
                          }))
                        }
                        className="px-2 py-0.5 rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[11px] font-bold text-[#005596]"
                      >
                        + {fw.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={activeTask.taskDescription}
                  onChange={(e) =>
                    updateActiveTask((t) => ({ ...t, taskDescription: e.target.value }))
                  }
                  placeholder="학생에게 제시할 실제적 맥락(예상 독자/청중, 역할, 목적, 텍스트 갈래, 분량 또는 발표 시간 및 질의응답 조건)을 구체적으로 작성해 주세요."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed font-medium"
                />
              </div>

              {/* Process-based Task Steps */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-slate-700">
                    과정중심 수행 절차 / 단계 (계획 → 형성평가·피드백 → 수정 → 최종 수행) *
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveTask((t) => ({
                        ...t,
                        taskSteps:
                          activeTaskTab === 'oral'
                            ? '1) 과제·청중·목적 분석 및 모델 발표(억양·비언어 단서) 탐색\n2) 도입-전개-마무리 발표 개요서 작성 (형성평가 및 교사 피드백)\n3) 모의 발표 녹음 및 동료 체크리스트 피드백 반영 수정\n4) 개인 구술 발표 및 교사/청중 후속 질의응답(상호작용) 총괄평가 및 자기성찰'
                            : '1) 수행과제 분석 및 핵심 개념(RAFTs/T.A.P. 상황·목적·대상·갈래) 이해\n2) 멘토 텍스트 분석 후 개요 및 초안 작성 (형성평가)\n3) 동료 상호점검 및 교사 개별 피드백 반영 수정(Revising & Editing)\n4) 최종 논술형 수행평가 실시 및 채점 기준 기반 자기성찰',
                      }))
                    }
                    className="no-print px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700"
                  >
                    + 4단계 표준 흐름 삽입
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={activeTask.taskSteps}
                  onChange={(e) => updateActiveTask((t) => ({ ...t, taskSteps: e.target.value }))}
                  placeholder="1) 과제·맥락 분석 → 2) 초안/개요 작성(형성평가) → 3) 피드백 반영 수정 → 4) 최종 수행평가 및 성찰"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs leading-relaxed"
                />
              </div>

              {/* AI Usage Policy */}
              <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-4 space-y-2.5">
                <div className="text-xs font-extrabold text-[#1B365D]">
                  AI 도구 활용 및 정보·학업 윤리 기준 (공식 평가 계획서 필수 항목)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                      허용 범위
                    </label>
                    <textarea
                      rows={2}
                      value={activeTask.aiUsagePolicy?.allowed ?? DEFAULT_AI_USAGE_POLICY.allowed}
                      onChange={(e) =>
                        updateActiveTask((t) => ({
                          ...t,
                          aiUsagePolicy: {
                            allowed: e.target.value,
                            prohibited:
                              t.aiUsagePolicy?.prohibited ?? DEFAULT_AI_USAGE_POLICY.prohibited,
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-rose-700 mb-1">
                      금지 범위
                    </label>
                    <textarea
                      rows={2}
                      value={
                        activeTask.aiUsagePolicy?.prohibited ?? DEFAULT_AI_USAGE_POLICY.prohibited
                      }
                      onChange={(e) =>
                        updateActiveTask((t) => ({
                          ...t,
                          aiUsagePolicy: {
                            allowed: t.aiUsagePolicy?.allowed ?? DEFAULT_AI_USAGE_POLICY.allowed,
                            prohibited: e.target.value,
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* STEP 4: 4수준 채점 기준표 설계 (일반적 채점 기준표)              */}
          {/* ============================================================== */}
          {shouldShowStep(4) && (
            <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-extrabold text-[#005596] uppercase tracking-wider">
                    STEP 4 OF 5 · 4-LEVEL PERFORMANCE RUBRIC
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#1B365D]">
                    4단계 · 4수준 채점 기준표 (정확하게 · 대체로 · 부분적으로 · 제한적으로)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    교육과정 일반적 채점 기준표를 바탕으로 과제에 맞게 배점과 수행 수준 진술을 다듬습니다.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                      totalRubricPoints === 100
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    총 배점: {totalRubricPoints}점 {totalRubricPoints !== 100 && '(100점 필요)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowRubricGlossary((v) => !v)}
                    className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-[#005596]"
                  >
                    <HelpCircle className="w-3.5 h-3.5" /> 용어 해설
                  </button>
                  <button
                    type="button"
                    onClick={handleAddRubricRow}
                    className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                  >
                    <Plus className="w-3.5 h-3.5" /> 요소 추가
                  </button>
                </div>
              </div>

              {/* Official Rubric Preset Selector */}
              <div className="no-print rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                <div className="text-xs font-extrabold text-[#1B365D]">
                  대구미래역량교육과정 공식 일반적 채점 기준표 뼈대 선택 (선택 후 자유롭게 수정)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {rubricPresets.map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => handleApplyRubricPreset(pr)}
                      className="text-left p-2.5 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 hover:border-[#005596] transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#1B365D]">{pr.label}</span>
                        <span className="text-[10px] font-bold text-[#005596] shrink-0">적용</span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{pr.description}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{pr.sourceRef}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Rubric Terminology Glossary */}
              {showRubricGlossary && (
                <div className="no-print rounded-xl bg-amber-50/60 border border-amber-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {RUBRIC_GLOSSARY.map((g) => (
                    <div key={g.term} className="space-y-0.5">
                      <div className="font-extrabold text-amber-950">{g.term}</div>
                      <div className="text-[11px] text-slate-700 leading-relaxed">{g.desc}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* 4-Level Rubric Editable Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs border-collapse min-w-[740px]">
                  <thead>
                    <tr className="bg-slate-100 text-[#1B365D] font-extrabold">
                      <th className="p-2.5 border-b border-r border-slate-200 w-40 text-left">
                        평가 요소 / 배점
                      </th>
                      <th className="p-2.5 border-b border-r border-slate-200 text-left">
                        매우 높음 (정확하게)
                      </th>
                      <th className="p-2.5 border-b border-r border-slate-200 text-left">
                        높음 (대체로)
                      </th>
                      <th className="p-2.5 border-b border-r border-slate-200 text-left">
                        보통 (부분적으로)
                      </th>
                      <th className="p-2.5 border-b border-slate-200 text-left">
                        낮음 (제한적으로)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeTask.rubric.map((row, idx) => {
                      const check = diagnostic.rubricChecks.find((c) => c.criterionId === row.id);
                      return (
                        <tr key={row.id} className="align-top">
                          <td className="p-2 border-r border-slate-200 bg-slate-50/60 space-y-1.5">
                            <input
                              type="text"
                              value={row.element}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateActiveTask((t) => ({
                                  ...t,
                                  rubric: t.rubric.map((r, i) =>
                                    i === idx ? { ...r, element: val } : r
                                  ),
                                }));
                              }}
                              className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-slate-800"
                            />
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={row.points}
                                  onChange={(e) => {
                                    const val = Number(e.target.value) || 0;
                                    updateActiveTask((t) => ({
                                      ...t,
                                      rubric: t.rubric.map((r, i) =>
                                        i === idx
                                          ? {
                                              ...r,
                                              points: val,
                                              levelScores: computeDefaultLevelScores(val),
                                            }
                                          : r
                                      ),
                                    }));
                                  }}
                                  className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-center"
                                />
                                <span className="text-slate-500 font-semibold">점</span>
                              </div>
                              {activeTask.rubric.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateActiveTask((t) => ({
                                      ...t,
                                      rubric: t.rubric.filter((_, i) => i !== idx),
                                    }))
                                  }
                                  className="no-print p-1 text-rose-500 hover:bg-rose-50 rounded"
                                  aria-label="평가 요소 삭제"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            {check && (
                              <div className="space-y-0.5 pt-1 border-t border-slate-200/80 text-[10px]">
                                <div
                                  className={
                                    check.hasDescendingScores
                                      ? 'text-emerald-700 font-semibold'
                                      : 'text-rose-600 font-bold'
                                  }
                                >
                                  {check.hasDescendingScores ? '✓ 배점 위계 일치' : '⚠ 급간 내림차순 확인'}
                                </div>
                                <div
                                  className={
                                    check.hasFourLevelQualifiers
                                      ? 'text-emerald-700 font-semibold'
                                      : 'text-amber-700 font-semibold'
                                  }
                                >
                                  {check.hasFourLevelQualifiers ? '✓ 4수준 서술어 양호' : '• 4수준 위계 보완 권장'}
                                </div>
                                <div
                                  className={
                                    check.taughtInLessons
                                      ? 'text-emerald-700 font-semibold'
                                      : 'text-amber-700 font-semibold'
                                  }
                                >
                                  {check.taughtInLessons ? '✓ 5단계 차시 지도 연계' : '• 차시 지도 활동 보강'}
                                </div>
                              </div>
                            )}
                          </td>
                          {(['veryHigh', 'high', 'medium', 'low'] as const).map(
                            (levelKey, colIdx) => {
                              const scores =
                                row.levelScores && row.levelScores.length === 4
                                  ? row.levelScores
                                  : computeDefaultLevelScores(row.points);
                              return (
                                <td
                                  key={levelKey}
                                  className={`p-2 ${colIdx < 3 ? 'border-r border-slate-200' : ''}`}
                                >
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <span className="text-[10px] font-bold text-slate-400">급간</span>
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={scores[colIdx]}
                                        onChange={(e) => {
                                          const nextVal = Number(e.target.value) || 0;
                                          updateActiveTask((t) => ({
                                            ...t,
                                            rubric: t.rubric.map((r, i) => {
                                              if (i !== idx) return r;
                                              const base =
                                                r.levelScores && r.levelScores.length === 4
                                                  ? ([...r.levelScores] as [
                                                      number,
                                                      number,
                                                      number,
                                                      number,
                                                    ])
                                                  : computeDefaultLevelScores(r.points);
                                              base[colIdx] = nextVal;
                                              return { ...r, levelScores: base };
                                            }),
                                          }));
                                        }}
                                        className="w-12 px-1 py-0.5 rounded border border-slate-200 bg-slate-50 text-[11px] font-extrabold text-[#1B365D] text-center"
                                      />
                                      <span className="text-[10px] text-slate-500">점</span>
                                    </div>
                                  </div>
                                  <textarea
                                    rows={4}
                                    value={row[levelKey]}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      updateActiveTask((t) => ({
                                        ...t,
                                        rubric: t.rubric.map((r, i) =>
                                          i === idx ? { ...r, [levelKey]: val } : r
                                        ),
                                      }));
                                    }}
                                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs leading-relaxed resize-y"
                                  />
                                </td>
                              );
                            }
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* STEP 5: 차시별 수업·평가 연계 계획 · 방침 · 최종 점검 & 표준화    */}
          {/* ============================================================== */}
          {shouldShowStep(5) && (
            <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[11px] font-extrabold text-[#005596] uppercase tracking-wider">
                    STEP 5 OF 5 · LESSON ALIGNMENT &amp; FINALIZATION
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#1B365D]">
                    5단계 · 수업-평가 일체화 차시 계획 · 방침 및 최종 점검
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    “배울 기회를 주지 않은 내용과 기능은 평가하지 않는다” — 4단계 평가 요소가 수업 중 충분히 지도·피드백되도록 구성합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddLessonRow}
                  className="no-print inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                >
                  <Plus className="w-3.5 h-3.5" /> 차시 추가
                </button>
              </div>

              {/* WHERETO Coverage Strip (Interactive with Wiggins & McTighe Guide) */}
              <div className="no-print space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-extrabold text-slate-600">WHERETO 반영 현황:</span>
                  {WHERETO_ITEMS.map((w) => {
                    const missing = diagnostic.missingWheretoCodes.includes(w.code);
                    const isFocused = showWheretoGuide && activeWheretoCode === w.code;
                    return (
                      <button
                        key={w.code}
                        type="button"
                        title={`${w.title} — 클릭하여 원리 설명 보기`}
                        onClick={() => {
                          if (showWheretoGuide && activeWheretoCode === w.code) {
                            setShowWheretoGuide(false);
                          } else {
                            setActiveWheretoCode(w.code);
                            setShowWheretoGuide(true);
                          }
                        }}
                        className={`px-2 py-0.5 rounded-full font-extrabold transition cursor-pointer ${
                          isFocused
                            ? 'bg-[#1B365D] text-white ring-2 ring-[#005596]/30'
                            : missing
                            ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                            : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                        }`}
                      >
                        {w.code} {missing ? '(미배치)' : '✓'}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      if (showWheretoGuide && activeWheretoCode === 'ALL') {
                        setShowWheretoGuide(false);
                      } else {
                        setActiveWheretoCode('ALL');
                        setShowWheretoGuide(true);
                      }
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold border transition ${
                      showWheretoGuide
                        ? 'bg-[#005596] text-white border-[#005596]'
                        : 'bg-sky-50 text-[#005596] border-sky-200 hover:bg-sky-100'
                    }`}
                  >
                    <HelpCircle className="w-3 h-3" />
                    {showWheretoGuide ? 'WHERETO 설명 닫기' : 'WHERETO 원리 보기'}
                  </button>
                </div>

                {showWheretoGuide && (
                  <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-sky-200/80 pb-2.5">
                      <div className="space-y-0.5">
                        <div className="font-extrabold text-[#1B365D] flex items-center gap-1.5">
                          <BookOpen className="w-4 h-4 text-[#005596]" />
                          위긴스 &amp; 맥타이(Wiggins &amp; McTighe) UbD 3단계 · WHERETO 학습 설계 원리
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          <em>Understanding by Design (2nd Ed.)</em> 3단계(학습 경험과 수업 계획)의 설계 점검 체크리스트입니다.
                          반드시 알파벳 순서대로 진행할 필요는 없으며, 단원 전체가 <strong>이해와 전이</strong>로 이어지도록 각 요소를 균형 있게 배치합니다.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {activeWheretoCode !== 'ALL' && (
                          <button
                            type="button"
                            onClick={() => setActiveWheretoCode('ALL')}
                            className="px-2.5 py-1 rounded-lg bg-white border border-sky-300 text-[#005596] hover:bg-sky-100 text-[11px] font-bold"
                          >
                            전체 7요소 보기
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowWheretoGuide(false)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 text-[11px] font-bold"
                        >
                          닫기
                        </button>
                      </div>
                    </div>

                    <div
                      className={`grid gap-2.5 ${
                        activeWheretoCode === 'ALL' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      {(activeWheretoCode === 'ALL'
                        ? WHERETO_ITEMS
                        : WHERETO_ITEMS.filter((item) => item.code === activeWheretoCode)
                      ).map((item) => {
                        const isMissing = diagnostic.missingWheretoCodes.includes(item.code);
                        return (
                          <div
                            key={item.code}
                            className="rounded-xl bg-white border border-sky-200/90 p-3 space-y-1.5 shadow-2xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-extrabold text-[#1B365D] flex items-center gap-1.5">
                                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[#1B365D] text-white text-[11px] font-extrabold">
                                  {item.code}
                                </span>
                                <span>{item.title.replace(`${item.code} · `, '')}</span>
                                <span className="text-[10px] font-semibold text-[#005596]">
                                  ({item.english})
                                </span>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                                  isMissing
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {isMissing ? '미배치' : '반영됨 ✓'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-700 leading-relaxed">{item.principle}</p>
                            <div className="text-[11px] bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-200/80 text-slate-700">
                              <strong className="text-[#1B365D]">설계 점검 질문:</strong> {item.guidingQuestion}
                            </div>
                            <div className="text-[11px] bg-emerald-50/60 rounded-lg px-2.5 py-1.5 border border-emerald-200/70 text-emerald-950">
                              <strong>영어과 수업·평가 적용:</strong> {item.englishClassExample}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Lesson Plan Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs border-collapse min-w-[640px]">
                  <thead>
                    <tr className="bg-slate-100 text-[#1B365D] font-extrabold">
                      <th className="p-2.5 border-b border-r border-slate-200 w-24 text-center">차시</th>
                      <th className="p-2.5 border-b border-r border-slate-200 w-40 text-left">
                        평가 유형 및 수업 방법
                      </th>
                      <th className="p-2.5 border-b border-slate-200 text-left">
                        수업·평가 연계 주안점 (형성평가 · 피드백 · 개별화 · 자기성찰)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {plan.lessonPlans.map((lp, idx) => (
                      <tr key={lp.id} className="align-top">
                        <td className="p-2 border-r border-slate-200 bg-slate-50/60 space-y-1.5">
                          <input
                            type="text"
                            value={lp.session}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPlan((prev) => ({
                                ...prev,
                                lessonPlans: prev.lessonPlans.map((item, i) =>
                                  i === idx ? { ...item, session: val } : item
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-center"
                          />
                          {plan.lessonPlans.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPlan((prev) => ({
                                  ...prev,
                                  lessonPlans: prev.lessonPlans.filter((_, i) => i !== idx),
                                }))
                              }
                              className="no-print w-full inline-flex items-center justify-center gap-1 py-1 text-[11px] text-rose-500 hover:bg-rose-50 rounded"
                            >
                              <Trash2 className="w-3 h-3" /> 삭제
                            </button>
                          )}
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <textarea
                            rows={3}
                            value={lp.methods}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPlan((prev) => ({
                                ...prev,
                                lessonPlans: prev.lessonPlans.map((item, i) =>
                                  i === idx ? { ...item, methods: val } : item
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs"
                          />
                        </td>
                        <td className="p-2 space-y-1.5">
                          <textarea
                            rows={3}
                            value={lp.focus}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPlan((prev) => ({
                                ...prev,
                                lessonPlans: prev.lessonPlans.map((item, i) =>
                                  i === idx ? { ...item, focus: val } : item
                                ),
                              }));
                            }}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs leading-relaxed"
                          />
                          <div className="no-print flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[10px] font-bold text-slate-400">WHERETO:</span>
                              {WHERETO_ITEMS.map((wItem) => {
                                const selected = (lp.wheretoTags || []).includes(wItem.code);
                                return (
                                  <button
                                    key={wItem.code}
                                    type="button"
                                    title={wItem.title}
                                    onClick={() =>
                                      setPlan((prev) => ({
                                        ...prev,
                                        lessonPlans: prev.lessonPlans.map((item, i) => {
                                          if (i !== idx) return item;
                                          const cur = item.wheretoTags || [];
                                          const next = cur.includes(wItem.code)
                                            ? cur.filter((c) => c !== wItem.code)
                                            : [...cur, wItem.code];
                                          return { ...item, wheretoTags: next };
                                        }),
                                      }))
                                    }
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border transition ${
                                      selected
                                        ? 'bg-[#005596] text-white border-[#005596]'
                                        : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    {wItem.code}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {(['[형성평가] ', '[피드백 전략] ', '[개별화 전략] ', '[자기성찰] '] as const).map(
                                (tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() =>
                                      setPlan((prev) => ({
                                        ...prev,
                                        lessonPlans: prev.lessonPlans.map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                focus: item.focus.includes(tag.trim())
                                                  ? item.focus
                                                  : `${item.focus.trim()} / ${tag}`,
                                              }
                                            : item
                                        ),
                                      }))
                                    }
                                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-sky-100 text-[10px] font-bold text-slate-600"
                                  >
                                    +{tag.replace(/[[\]\s]/g, '')}
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Official Plan Purpose/Policy & Absentee Notes */}
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#1B365D]">
                    공식 평가 운영 계획서 1번(목적·방침) 및 5번(결시자·유의사항)
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setPlan((prev) => ({
                        ...prev,
                        assessmentPurposeAndPolicy: buildDefaultAssessmentPurpose(subject.name),
                        absenteeAndNotes: buildDefaultAbsenteeNotes(prev.title || '수행평가'),
                      }));
                      showToast('표준 평가 방침과 결시자·유의 사항 문구로 초기화했습니다.', 'info');
                    }}
                    className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> 표준 문구 적용
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      1. 평가 목적 및 평가 방향, 평가 방침
                    </label>
                    <textarea
                      rows={6}
                      value={
                        plan.assessmentPurposeAndPolicy ??
                        buildDefaultAssessmentPurpose(subject.name)
                      }
                      onChange={(e) =>
                        setPlan((prev) => ({
                          ...prev,
                          assessmentPurposeAndPolicy: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      5. 유의 사항 (결시자·전편입생·장애학생·학업윤리)
                    </label>
                    <textarea
                      rows={6}
                      value={plan.absenteeAndNotes ?? buildDefaultAbsenteeNotes(plan.title)}
                      onChange={(e) =>
                        setPlan((prev) => ({ ...prev, absenteeAndNotes: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
                    />
                  </div>
                </div>
              </div>

              {/* Next Step Bridge: Export & Go to Internal Standardization */}
              <div className="no-print rounded-2xl bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-200 p-4 sm:p-5 flex flex-col gap-3.5">
                <div className="space-y-1">
                  <div className="text-sm font-extrabold text-[#1B365D] flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-[#005596] shrink-0" />
                    <span>다음 단계 · 동학년 내부 표준화 (과제특수 채점 기준표 &amp; 공동 가채점)</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    설계서를 저장하고 HWPX로 출력한 뒤, [내부 표준화]에서 표본 답안을 공동 가채점하며 채점 신뢰도를 확보하세요.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ok = openStudentChecklistWindow(
                        normalizedPlan,
                        activeTask,
                        settings.orgName
                      );
                      if (!ok) {
                        showToast('팝업이 차단되었습니다. 브라우저 팝업 허용 후 다시 시도해 주세요.', 'warning');
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-extrabold"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" /> 학생 자기·동료 체크리스트
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ok = openNeisObservationGuideWindow(
                        normalizedPlan,
                        activeTask,
                        settings.orgName
                      );
                      if (!ok) {
                        showToast('팝업이 차단되었습니다. 브라우저 팝업 허용 후 다시 시도해 주세요.', 'warning');
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 hover:bg-indigo-100 text-xs font-extrabold"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> NEIS 세특 관찰 가이드
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700"
                  >
                    <Copy className="w-3.5 h-3.5" /> MD 복사
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadHtml}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-[#005596] text-[#005596] hover:bg-sky-50 text-xs font-bold"
                  >
                    <FileText className="w-3.5 h-3.5" /> HTML 서식
                  </button>
                  {onGoToStandardization && (
                    <button
                      type="button"
                      onClick={() => {
                        handleSavePlan();
                        onGoToStandardization();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-extrabold shadow-xs transition"
                    >
                      저장 후 내부 표준화 이동
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Step-by-Step Prev / Next Navigation Bar */}
          {viewMode === 'step' && (
            <div className="no-print flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={currentStep === 1}
                onClick={() => setCurrentStep((s) => Math.max(1, s - 1) as DesignStepNumber)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-extrabold text-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> 이전 단계
              </button>
              <span className="text-xs font-bold text-slate-500">
                {currentStepDiag.label}
              </span>
              {currentStep < 5 ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep((s) => Math.min(5, s + 1) as DesignStepNumber)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-extrabold shadow-xs"
                >
                  다음 단계 (Step {currentStep + 1}) <ChevronRight className="w-4 h-4" />
                </button>
              ) : onGoToStandardization ? (
                <button
                  type="button"
                  onClick={() => {
                    handleSavePlan();
                    onGoToStandardization();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs"
                >
                  내부 표준화 스튜디오로 →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSavePlan}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs"
                >
                  <Save className="w-4 h-4" /> 최종 저장
                </button>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (STICKY): Live Curriculum Alignment Diagnostic & Optional AI Coaching */}
        <aside className="no-print lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          {/* Card 1: Real-Time Curriculum Alignment Diagnostic */}
          <div className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-extrabold text-[#005596] uppercase tracking-wider">
                  REAL-TIME CURRICULUM FEEDBACK
                </div>
                <h3 className="text-sm font-extrabold text-[#1B365D] mt-0.5">
                  대구미래역량 교육과정 정합성 진단
                </h3>
              </div>
              <div
                className={`px-2.5 py-1 rounded-xl text-sm font-black ${
                  diagnostic.overallScore >= 85
                    ? 'bg-emerald-100 text-emerald-800'
                    : diagnostic.overallScore >= 65
                    ? 'bg-sky-100 text-[#005596]'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {diagnostic.overallScore}점
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    diagnostic.overallScore >= 85
                      ? 'bg-emerald-500'
                      : diagnostic.overallScore >= 65
                      ? 'bg-[#005596]'
                      : 'bg-amber-400'
                  }`}
                  style={{ width: `${diagnostic.overallScore}%` }}
                />
              </div>
              <p className="text-[11px] font-semibold text-slate-600">{diagnostic.gradeLabel}</p>
            </div>

            {/* Active Step Coaching Items */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#1B365D]">
                  {currentStepDiag.label} 피드백
                </span>
                <span className="text-[11px] font-bold text-slate-500">
                  {currentStepDiag.score} / 100
                </span>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {currentStepDiag.items.map((item) => {
                  const boxCls =
                    item.severity === 'pass'
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : item.severity === 'warn'
                      ? 'bg-rose-50/80 border-rose-200 text-rose-950'
                      : 'bg-amber-50/70 border-amber-200 text-amber-950';
                  return (
                    <div key={item.id} className={`rounded-xl border p-3 space-y-1 text-xs ${boxCls}`}>
                      <div className="flex items-start gap-1.5 font-extrabold">
                        {item.severity === 'pass' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        ) : item.severity === 'warn' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                        ) : (
                          <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        )}
                        <span className="leading-snug">{item.title}</span>
                      </div>
                      <p className="text-[11px] leading-relaxed opacity-90 pl-5">{item.detail}</p>
                      {item.curriculumRef && (
                        <div className="text-[10px] font-semibold opacity-75 pl-5">
                          근거: {item.curriculumRef}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-600 leading-relaxed">
                <strong className="text-[#1B365D]">다음 단계 연결:</strong> {currentStepDiag.nextActionHint}
              </div>
            </div>
          </div>

          {/* Card 2: Optional Read-Only AI Master Teacher Coaching */}
          <div className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <MessageSquareText className="w-4 h-4 text-[#005596]" />
                <h3 className="text-sm font-extrabold text-[#1B365D]">
                  AI 수석교사 심층 코칭 (선택)
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-bold text-[#005596]">
                선택 반영 지원
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              작성하신 설계안을 대구미래역량교육과정 기준으로 검토합니다. 각 보완 코칭 항목을{' '}
              <strong>클릭해 미리본 뒤 [반영하기] 또는 [반영 안 하기]</strong>를 직접 선택할 수 있습니다.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isLoadingAiFeedback}
                onClick={() => handleRequestAiCoaching(currentStep)}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#005596] text-xs font-extrabold disabled:opacity-50"
              >
                {isLoadingAiFeedback ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {currentStep}단계 코칭
              </button>
              <button
                type="button"
                disabled={isLoadingAiFeedback}
                onClick={() => handleRequestAiCoaching('all')}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-extrabold disabled:opacity-50"
              >
                {isLoadingAiFeedback ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                )}
                전체 종합 코칭
              </button>
            </div>

            {aiCoaching && (
              <div className="space-y-3 pt-3 border-t border-slate-100 text-xs max-h-[420px] overflow-y-auto pr-1">
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold">
                  <span>{aiCoaching.focusLabel}</span>
                  <span>{aiCoaching.generatedAt}</span>
                </div>
                <p className="p-3 rounded-xl bg-sky-50/70 border border-sky-200 text-slate-800 leading-relaxed font-medium">
                  {aiCoaching.overallComment}
                </p>

                {aiCoaching.strengths.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-extrabold text-emerald-800">✓ 설계 강점</div>
                    <ul className="space-y-1 text-[11px] text-slate-700 list-disc list-inside">
                      {aiCoaching.strengths.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiCoaching.alignmentIssues.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-extrabold text-amber-900">
                        ★ 교육과정 정합성 보완 코칭 (항목 클릭 시 반영 선택)
                      </div>
                    </div>
                    {aiCoaching.alignmentIssues.map((iss, i) => {
                      const decision = coachingDecisions[i] || 'pending';
                      const isExpanded = selectedCoachingIdx === i;
                      return (
                        <div
                          key={i}
                          onClick={() => setSelectedCoachingIdx(isExpanded ? null : i)}
                          className={`rounded-xl border p-2.5 space-y-1.5 cursor-pointer transition ${
                            decision === 'applied'
                              ? 'bg-emerald-50/70 border-emerald-300'
                              : decision === 'dismissed'
                              ? 'bg-slate-50 border-slate-200 opacity-65 hover:opacity-90'
                              : isExpanded
                              ? 'bg-amber-50 border-[#005596] ring-1 ring-[#005596]/30'
                              : 'bg-amber-50/60 border-amber-200 hover:border-amber-400'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 font-extrabold text-[#1B365D] flex-wrap">
                              <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px]">
                                Step {iss.step}
                              </span>
                              <span>{iss.title}</span>
                            </div>
                            <span
                              className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                decision === 'applied'
                                  ? 'bg-emerald-600 text-white'
                                  : decision === 'dismissed'
                                  ? 'bg-slate-300 text-slate-700'
                                  : 'bg-white border border-amber-300 text-amber-900'
                              }`}
                            >
                              {decision === 'applied'
                                ? '✓ 반영됨'
                                : decision === 'dismissed'
                                ? '반영 안 함'
                                : isExpanded
                                ? '선택 중'
                                : '클릭해 반영'}
                            </span>
                          </div>
                          <div className="text-[10px] font-semibold text-amber-900">
                            근거: {iss.curriculumBasis}
                          </div>
                          <p className="text-[11px] text-slate-700 leading-relaxed">{iss.suggestion}</p>
                          {iss.exampleHint && (
                            <div className="text-[11px] bg-white/80 rounded-lg p-2 border border-amber-200/70 text-slate-600">
                              <strong>참고 표현 힌트:</strong> {iss.exampleHint}
                            </div>
                          )}

                          {isExpanded && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="mt-2 pt-2 border-t border-amber-200/80 space-y-2"
                            >
                              {iss.patch ? (
                                <div className="rounded-lg bg-white border border-sky-200 p-2 space-y-1">
                                  <div className="text-[10px] font-extrabold text-[#005596]">
                                    자동 반영 대상: {iss.patch.targetLabel} (Step {iss.step})
                                  </div>
                                  {iss.patch.proposedText && (
                                    <p className="text-[11px] text-slate-800 whitespace-pre-wrap leading-relaxed">
                                      {iss.patch.proposedText}
                                    </p>
                                  )}
                                  {iss.patch.proposedRubric && (
                                    <div className="text-[11px] text-slate-700">
                                      채점 기준표 {iss.patch.proposedRubric.length}개 요소(총{' '}
                                      {iss.patch.proposedRubric.reduce((s, r) => s + r.points, 0)}점) 개선안으로 교체됩니다.
                                    </div>
                                  )}
                                  {iss.patch.proposedLessonPlans && (
                                    <div className="text-[11px] text-slate-700">
                                      차시별 수업-평가 계획 {iss.patch.proposedLessonPlans.length}단계 개선안으로 교체됩니다.
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="text-[10px] text-slate-500">
                                  [반영하기]를 누르면 해당 Step {iss.step} 입력 영역으로 바로 이동합니다.
                                </div>
                              )}
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDismissCoachingIssue(i)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-600"
                                >
                                  반영 안 하기
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApplyCoachingIssue(i)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#005596] hover:bg-[#1B365D] text-white text-[11px] font-extrabold shadow-xs"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  반영하기
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {aiCoaching.reflectiveQuestions.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-extrabold text-indigo-800">
                      ? 교사 자기 성찰 질문
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-700 list-disc list-inside">
                      {aiCoaching.reflectiveQuestions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiCoaching.standardizationAdvice.length > 0 && (
                  <div className="space-y-1 rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                    <div className="text-[11px] font-extrabold text-[#1B365D]">
                      ⚖ 동학년 내부 표준화 사전 합의 팁
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-700 list-disc list-inside">
                      {aiCoaching.standardizationAdvice.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};