import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Info,
  KeyRound,
  Loader2,
  Mic,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  buildDefaultAbsenteeNotes,
  buildDefaultAssessmentPurpose,
  computeDefaultLevelScores,
  CURRICULUM_EXAMPLES,
  CURRICULUM_SUBJECTS,
  DAEGU_ASSESSMENT_PRINCIPLES,
  DAEGU_COMPETENCIES,
  DEFAULT_AI_USAGE_POLICY,
  DOMAIN_LABELS,
  FORMAT_LABELS,
  getGeneralRubricPreset,
  type CurriculumExampleTemplate,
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
  buildAssessmentMarkdown,
  buildOfficialEvalPlanHtmlDocument,
  fetchAvailableGeminiModels,
  GEMINI_API_KEY_STORAGE,
  GEMINI_MODEL_STORAGE,
  GEMINI_MODELS,
  generateAssessmentPlanWithGemini,
  loadSavedGeminiModel,
  testGeminiConnection,
  type GeminiModelOption,
} from '../utils/geminiApi';
import { buildOfficialEvalPlanHwpxBlob } from '../utils/hwpxExporter';

export const SAVED_PLANS_STORAGE = 'vocabmaster_assessment_plans_v1';
export const PUBLISHED_ASSESSMENT_STORAGE = 'vocabmaster_published_assessment_v1';
export const ACTIVE_ASSESSMENT_STORAGE = 'vocabmaster_active_assessment_v1';

const WHERETO_ITEMS: { code: string; title: string }[] = [
  { code: 'W', title: 'W · 학습 목표와 평가 기준 안내 (Where & What)' },
  { code: 'H', title: 'H · 흥미 유발 및 동기 부여 (Hook & Hold)' },
  { code: 'E', title: 'E · 핵심 개념 탐구·경험·연습 (Equip & Experience)' },
  { code: 'R', title: 'R · 성찰·재고·초안 수정 (Rethink & Revise)' },
  { code: 'E2', title: 'E2 · 자기평가 및 동료 피드백 (Evaluate)' },
  { code: 'T', title: 'T · 학생 맞춤형 개별화 지원 (Tailor)' },
  { code: 'O', title: 'O · 학습 흐름의 체계적 조직 (Organize)' },
];

interface AdminAssessmentViewProps {
  decks: VocabDeck[];
  settings: AppSettings;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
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
  const fromCurrent = (fmt: AssessmentFormat, rank: string, defaultPeriod: string): PerformanceTaskSection => ({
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
}) => {
  // Gemini API Key & Model state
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
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExportingHwpx, setIsExportingHwpx] = useState(false);

  // Auxiliary panels
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [savedPlans, setSavedPlans] = useState<AssessmentDesignPlan[]>(() => loadSavedPlans());

  // Main plan state
  const [plan, setPlan] = useState<AssessmentDesignPlan>(() =>
    createInitialPlan(settings.orgName)
  );
  const [activeTaskTab, setActiveTaskTab] = useState<AssessmentFormat>('written');
  const [topicInput, setTopicInput] = useState('');
  const [extraNotes, setExtraNotes] = useState('');
  const [showAllDomainStandards, setShowAllDomainStandards] = useState(false);

  const normalizedPlan = useMemo(() => ensureDualTasks(plan), [plan]);
  const activeTask: PerformanceTaskSection =
    activeTaskTab === 'written' ? normalizedPlan.writtenTask! : normalizedPlan.oralTask!;

  // Keep active working plan synced for Internal Standardization tab & Student Guide (when published)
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
        ? 'Gemini API 키와 모델 설정이 이 브라우저에 저장되었습니다.'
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
          showToast(
            `기존 모델 대신 최신 모델(${fallbackModel})로 자동 전환하여 연동을 확인했습니다.`,
            'success'
          );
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
    setTopicInput(ex.plan.title);
    showToast(
      `[${ex.label}] 예시를 ${targetFormat === 'written' ? '논술형' : '구술형'} 섹션에 불러왔습니다.`,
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
    setPlan((prev) => {
      const list = prev[field];
      const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
      return { ...prev, [field]: next };
    });
  };

  const handleGenerateWithAi = async () => {
    if (!apiKey.trim()) {
      setApiPanelOpen(true);
      showToast('먼저 본인의 Gemini API 키를 입력해 주세요.', 'warning');
      return;
    }
    if (activeTask.achievementCodes.length === 0) {
      showToast('최소 1개 이상의 성취기준을 선택해 주세요.', 'warning');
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
      showToast(
        `Gemini AI가 ${activeTaskTab === 'written' ? '논술형(서답형)' : '구술형'} 섹션 설계서를 생성했습니다!`,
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

  const handleSavePlan = () => {
    const nextPlan: AssessmentDesignPlan = {
      ...plan,
      updatedAt: new Date().toISOString(),
    };
    const exists = savedPlans.some((p) => p.id === nextPlan.id);
    const nextList = exists
      ? savedPlans.map((p) => (p.id === nextPlan.id ? nextPlan : p))
      : [nextPlan, ...savedPlans];
    persistPlans(nextList);
    setPlan(nextPlan);
    showToast(`"${nextPlan.title}" 설계서가 보관함에 저장되었습니다.`, 'success');
  };

  const handleSaveAsNewPlan = () => {
    const nextPlan: AssessmentDesignPlan = {
      ...plan,
      id: `plan-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    persistPlans([nextPlan, ...savedPlans]);
    setPlan(nextPlan);
    showToast(`"${nextPlan.title}" 새 사본으로 저장되었습니다.`, 'success');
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
      const safeTitle = (normalizedPlan.writtenTask?.title || plan.title || '평가운영계획').replace(/[\\/:*?"<>|]/g, '_');
      const safeSem = (plan.academicYearSemester || '2026학년도_1학기').replace(/\s+/g, '_');
      a.download = `[${subject.name}]_${safeSem}_평가운영계획_${safeTitle}.hwpx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('공식 서식 HWPX(.hwpx) 파일을 다운로드했습니다. 논술형·구술형 영역과 반영 비율이 모두 포함되었습니다.', 'success');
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
    const safeTitle = (normalizedPlan.writtenTask?.title || plan.title || '평가운영계획').replace(/[\\/:*?"<>|]/g, '_');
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
          low: '과제 수행을 위해 해당 요소를 제한적으로 활용한다.',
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
        },
      ],
    }));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Banner */}
      <section className="no-print bg-gradient-to-r from-[#1B365D] to-[#005596] text-white rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold text-sky-100">
              <ClipboardCheck className="w-3.5 h-3.5" />
              대구미래역량교육과정 (2026.3.1 시행) 영어과
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              AI 영어과 수행평가 설계 스튜디오
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/90 max-w-2xl">
              이해·표현 기능과 과목별 성취기준을 바탕으로 <strong>서답형(서논술형)</strong> 또는{' '}
              <strong>구술형</strong> 평가를 설계하고, 교육과정 PDF 공식 예시를 불러오거나 본인의 Gemini API로
              맞춤형 평가 계획서와 4수준 채점 기준표를 자동 생성할 수 있습니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setApiPanelOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                apiKey.trim()
                  ? 'bg-emerald-500/20 border-emerald-300/60 text-emerald-50 hover:bg-emerald-500/30'
                  : 'bg-amber-400/20 border-amber-200/70 text-amber-50 hover:bg-amber-400/30'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              {apiKey.trim() ? 'Gemini API 연동됨' : 'Gemini API 키 설정'}
            </button>
            <button
              type="button"
              onClick={() => setShowSavedDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/25 transition"
            >
              <FolderOpen className="w-4 h-4" />
              보관함 ({savedPlans.length})
            </button>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/20 transition"
            >
              <Info className="w-4 h-4" />
              총론·평가 원리
            </button>
          </div>
        </div>
      </section>

      {/* Gemini API Key Settings Panel */}
      {apiPanelOpen && (
        <section className="no-print bg-white rounded-2xl border-2 border-[#005596]/30 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#005596]" />
              <h2 className="text-base font-extrabold text-[#1B365D]">
                개인 Gemini API 키 연동 설정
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
            입력하신 API 키는 외부 서버로 전송되지 않고 <strong>현재 브라우저(localStorage)에만 저장</strong>되며,
            평가 설계 생성 시 브라우저에서 Google Gemini API로 직접 호출됩니다. 공용 PC에서는 사용 후 키를 삭제해 주세요.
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
                    title="내 API 키로 현재 사용 가능한 최신 모델 목록 불러오기"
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
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono bg-white focus:outline-none focus:ring-2 focus:ring-[#005596]/30"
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

      {/* Daegu Curriculum Vision & Principles Guide */}
      {showGuide && (
        <section className="no-print bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#1B365D]">
              대구미래역량교육과정 총론 · 영어과 평가 핵심 원리
            </h2>
            <span className="text-xs text-slate-500">비전: 미래를 배운다 함께 성장한다</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {DAEGU_ASSESSMENT_PRINCIPLES.map((p) => (
              <div key={p.title} className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
                <div className="text-xs font-extrabold text-[#005596]">{p.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {DAEGU_COMPETENCIES.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#1B365D]">{c.name}</span>
                  <span className="text-[11px] text-slate-500">{c.mapped2022}</span>
                </div>
                <p className="text-slate-600">{c.description}</p>
                <p className="text-[#005596] font-medium">영어과 구현: {c.englishImplementation}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Saved Plans Drawer */}
      {showSavedDrawer && (
        <section className="no-print bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-3">
          <h2 className="text-base font-extrabold text-[#1B365D]">내 평가 설계 보관함</h2>
          {savedPlans.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              저장된 평가 설계서가 아직 없습니다. 아래에서 설계를 완료한 뒤 &ldquo;보관함에 저장&rdquo;을 눌러 보세요.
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
                      <div className="text-sm font-extrabold text-slate-800">{sp.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {sp.unitName} · {new Date(sp.updatedAt).toLocaleString('ko-KR')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPlan(sp);
                          setShowSavedDrawer(false);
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

      {/* STEP 1: Curriculum & Assessment Configuration */}
      <section className="no-print bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1B365D]">
              1단계 · 학교급·과목·기능·평가 유형 및 성취기준 선택
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {subject.noticeRef} · {subject.vocabGuideline}
            </p>
          </div>
        </div>

        {/* School Level, Subject, Domain, Format */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* School Level */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">학교급</label>
            <div className="grid grid-cols-2 gap-2">
              {(['middle', 'high'] as SchoolLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleSchoolLevelChange(lvl)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition ${
                    plan.schoolLevel === lvl
                      ? 'bg-[#1B365D] text-white border-[#1B365D] shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {lvl === 'middle' ? '중학교' : '고등학교'}
                </button>
              ))}
            </div>
          </div>

          {/* Subject */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">과목</label>
            <select
              value={plan.subjectId}
              onChange={(e) => handleSubjectChange(e.target.value as CurriculumSubjectId)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white text-slate-800"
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

          {/* Language Domain */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">이해 / 표현 기능</label>
            <select
              value={activeTask.domain}
              onChange={(e) =>
                updateActiveTask((t) => ({ ...t, domain: e.target.value as LanguageDomain }))
              }
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-white text-slate-800"
            >
              {(Object.keys(DOMAIN_LABELS) as LanguageDomain[]).map((dom) => (
                <option key={dom} value={dom}>
                  {DOMAIN_LABELS[dom].label} — {DOMAIN_LABELS[dom].sub}
                </option>
              ))}
            </select>
          </div>

          {/* Assessment Format */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">편집 · AI 생성 대상 섹션</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleFormatChange('written')}
                className={`inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl text-xs font-extrabold border transition ${
                  activeTaskTab === 'written'
                    ? 'bg-[#005596] text-white border-[#005596] shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                논술형(서답)
              </button>
              <button
                type="button"
                onClick={() => handleFormatChange('oral')}
                className={`inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl text-xs font-extrabold border transition ${
                  activeTaskTab === 'oral'
                    ? 'bg-[#005596] text-white border-[#005596] shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                구술형
              </button>
            </div>
          </div>
        </div>

        {/* Official PDF Examples Quick Loader */}
        <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1B365D]">
              <BookOpen className="w-4 h-4 text-[#005596]" />
              <span>
                교육과정 PDF 공식 설계 예시 불러오기 ({subject.schoolLabel} 맞춤형 우선 표시)
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              예시를 불러온 뒤 항목을 자유롭게 수정하거나 AI로 새 주제에 맞게 재구성할 수 있습니다.
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {matchingExamples.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => handleLoadExample(ex)}
                className="text-left bg-white hover:bg-sky-50 border border-sky-200/90 hover:border-[#005596] rounded-xl p-3 transition group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#1B365D] group-hover:text-[#005596]">
                    {ex.label}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-sky-100 text-[#005596] text-[10px] font-bold shrink-0">
                    {ex.badge}
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-800 mt-1">
                  예시 과제: {ex.plan.title} ({ex.plan.unitName})
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 truncate">{ex.sourceNote}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Achievement Standards Selector */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-extrabold text-slate-700">
              [{activeTaskTab === 'written' ? '논술형' : '구술형'}] 과목별 성취기준 선택 ({activeTask.achievementCodes.length}개 선택됨)
            </label>
            <button
              type="button"
              onClick={() => setShowAllDomainStandards((v) => !v)}
              className="text-[11px] font-bold text-[#005596] hover:underline"
            >
              {showAllDomainStandards ? '선택 영역 성취기준만 보기' : '이해·표현 전체 성취기준 보기'}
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
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 text-[10px] font-semibold">
                        {st.category}
                      </span>
                      {st.concepts.map((c) => (
                        <span
                          key={c}
                          className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-medium"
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

        {/* Competencies, Core Concepts, Command Terms */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">대구미래역량 (복수 선택)</label>
            <div className="flex flex-wrap gap-1.5">
              {DAEGU_COMPETENCIES.map((c) => {
                const active = plan.competencies.includes(c.name);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleItem('competencies', c.name)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                      active
                        ? 'bg-[#1B365D] text-white border-[#1B365D]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">영어과 핵심 개념</label>
            <div className="flex flex-wrap gap-1.5">
              {subject.coreConcepts.map((concept) => {
                const active = plan.coreConcepts.includes(concept);
                return (
                  <button
                    key={concept}
                    type="button"
                    onClick={() => toggleItem('coreConcepts', concept)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      active
                        ? 'bg-[#005596] text-white border-[#005596]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {concept}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">수행 지시어</label>
            <div className="flex flex-wrap gap-1.5">
              {subject.commandTerms.map((ct) => {
                const active = plan.commandTerms.includes(ct.term);
                return (
                  <button
                    key={ct.term}
                    type="button"
                    title={ct.definition}
                    onClick={() => toggleItem('commandTerms', ct.term)}
                    className={`px-2 py-1 rounded-lg text-xs font-semibold border transition ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {ct.term}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* AI Generation Prompt Inputs */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              PDF 일반적 채점 기준표 적용
            </button>

            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerateWithAi}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#1B365D] to-[#005596] hover:opacity-95 text-white text-xs sm:text-sm font-extrabold shadow-sm disabled:opacity-60 transition"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Gemini AI가 {activeTaskTab === 'written' ? '논술형' : '구술형'} 설계서를 작성 중...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  Gemini AI로 [{activeTaskTab === 'written' ? '논술형' : '구술형'}] 자동 생성
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* STEP 2: Editable Assessment Design Plan Document */}
      <section className="assessment-print-area bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-7 space-y-6">
        {/* Document Header + Export Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b-2 border-[#1B365D] pb-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <FileText className="w-5 h-5 text-[#005596] no-print" />
              <h2 className="text-lg sm:text-xl font-extrabold text-[#1B365D]">
                2단계 · 교수·학습 및 평가 운영 계획 설계서
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-sky-100 text-[#005596] text-xs font-bold">
                {subject.schoolLabel} {subject.name}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                {FORMAT_LABELS[plan.format].label}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 no-print">
              아래 모든 항목은 직접 클릭하여 학교 실정에 맞게 자유롭게 수정할 수 있습니다.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePublishToStudents}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                normalizedPlan.publishedToStudents
                  ? 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600'
                  : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
              }`}
              title="학생 화면의 [수행평가 안내] 탭에 핵심 요약(영역·비율·시기·핵심질문·AI기준·자기점검)만 공개합니다"
            >
              <Eye className="w-3.5 h-3.5" />
              {normalizedPlan.publishedToStudents ? '학생 공개 중 ✓' : '학생에게 공개'}
            </button>
            <button
              type="button"
              onClick={handleSavePlan}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B365D] text-white hover:bg-[#142947] text-xs font-bold"
            >
              <Save className="w-3.5 h-3.5" />
              저장
            </button>
            <button
              type="button"
              onClick={handleSaveAsNewPlan}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              사본 저장
            </button>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              <Copy className="w-3.5 h-3.5" />
              복사
            </button>
            <button
              type="button"
              disabled={isExportingHwpx}
              onClick={handleDownloadHwpx}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold disabled:opacity-60"
            >
              {isExportingHwpx ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              HWPX 다운로드
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#005596] text-[#005596] bg-sky-50 hover:bg-sky-100 text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              HTML 서식
            </button>
            <button
              type="button"
              onClick={handlePrintOfficialForm}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#005596] text-white hover:bg-[#00447a] text-xs font-bold"
            >
              <Printer className="w-3.5 h-3.5" />
              공식 서식 인쇄/PDF
            </button>
          </div>
        </div>

        {/* Basic Meta Grid (HWPX 기본 정보 & 평가 개요 연동) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">학년도 / 학기</label>
            <input
              type="text"
              value={plan.academicYearSemester ?? '2026학년도 1학기'}
              onChange={(e) =>
                setPlan((prev) => ({ ...prev, academicYearSemester: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">학교명</label>
            <input
              type="text"
              value={plan.schoolName}
              onChange={(e) => setPlan((prev) => ({ ...prev, schoolName: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">학년</label>
            <input
              type="text"
              value={plan.grade}
              onChange={(e) => setPlan((prev) => ({ ...prev, grade: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">학점(시수)</label>
            <input
              type="text"
              value={plan.credits ?? (plan.schoolLevel === 'high' ? '3' : '3~4')}
              onChange={(e) => setPlan((prev) => ({ ...prev, credits: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">성취도</label>
            <input
              type="text"
              value={plan.achievementScale ?? '5단계'}
              onChange={(e) => setPlan((prev) => ({ ...prev, achievementScale: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">지도교사</label>
            <input
              type="text"
              value={plan.teacherName ?? ''}
              onChange={(e) => setPlan((prev) => ({ ...prev, teacherName: e.target.value }))}
              placeholder="예: 고원상"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
            />
          </div>
        </div>

        {/* Dual Section Switcher: 논술형(서답형) & 구술형 + 수행평가 총 반영 비율 */}
        <div className="rounded-2xl bg-slate-50 border border-[#DCE1E7] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-extrabold text-[#1B365D]">
              수행평가 영역별 섹션 설계 (HWPX 평가 개요 2열 · 세부 계획 가/나 자동 연동)
            </div>
            <span className="px-3 py-1 rounded-full bg-[#1B365D] text-white text-xs font-extrabold">
              수행평가 총 반영 비율: {totalPerformanceRatio}%
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(['written', 'oral'] as const).map((fmt) => {
              const sec =
                fmt === 'written' ? normalizedPlan.writtenTask! : normalizedPlan.oralTask!;
              const isSelected = activeTaskTab === fmt;
              const secPoints = sec.rubric.reduce((s, r) => s + (Number(r.points) || 0), 0);
              return (
                <div
                  key={fmt}
                  onClick={() => handleFormatChange(fmt)}
                  className={`cursor-pointer rounded-xl border-2 p-3.5 transition space-y-2 ${
                    isSelected
                      ? 'bg-white border-[#005596] shadow-xs'
                      : 'bg-white/70 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                          fmt === 'written'
                            ? 'bg-sky-100 text-[#005596]'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {fmt === 'written' ? (
                          <>
                            <PenTool className="w-3 h-3" /> 가. 논술형 (서답형·서논술형)
                          </>
                        ) : (
                          <>
                            <Mic className="w-3 h-3" /> 나. 구술형 (말하기·발표)
                          </>
                        )}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          편집 중
                        </span>
                      )}
                    </div>
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={sec.enabled}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setPlan((prev) => {
                            const ensured = ensureDualTasks(prev);
                            const key = fmt === 'written' ? 'writtenTask' : 'oralTask';
                            const otherKey = fmt === 'written' ? 'oralTask' : 'writtenTask';
                            if (!checked && !ensured[otherKey]?.enabled) {
                              showToast('최소 1개 이상의 수행평가 영역은 포함되어야 합니다.', 'warning');
                              return ensured;
                            }
                            return {
                              ...ensured,
                              [key]: { ...ensured[key]!, enabled: checked },
                            };
                          });
                        }}
                        className="rounded text-[#005596]"
                      />
                      HWPX 포함
                    </label>
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 truncate">
                    {sec.title || '(영역명 입력)'}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[#1B365D]">
                      반영 비율 {sec.reflectionRatio || '25%'}
                    </span>
                    <span>만점 {secPoints}점</span>
                    <span>·</span>
                    <span>{sec.assessmentPeriod || '학기 중'}</span>
                    <span>·</span>
                    <span>성취기준 {sec.achievementCodes.length}개</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Active Section Meta Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              [{activeTaskTab === 'written' ? '논술형' : '구술형'}] 수행평가 영역명
            </label>
            <input
              type="text"
              value={activeTask.title}
              onChange={(e) => updateActiveTask((t) => ({ ...t, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-extrabold text-[#1B365D]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">관련 대단원</label>
            <input
              type="text"
              value={activeTask.unitName}
              onChange={(e) => updateActiveTask((t) => ({ ...t, unitName: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">
              기준학급(수업 요일)
            </label>
            <input
              type="text"
              value={plan.targetClasses ?? `${plan.grade} 전체`}
              onChange={(e) => setPlan((prev) => ({ ...prev, targetClasses: e.target.value }))}
              placeholder="예: 1학년 전체 / 온라인공동(월, 토)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">반영 비율</label>
              <input
                type="text"
                value={activeTask.reflectionRatio ?? '25%'}
                onChange={(e) =>
                  updateActiveTask((t) => ({ ...t, reflectionRatio: e.target.value }))
                }
                placeholder="25%"
                className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">평가 시기</label>
              <input
                type="text"
                value={activeTask.assessmentPeriod ?? '5월 2주'}
                onChange={(e) =>
                  updateActiveTask((t) => ({ ...t, assessmentPeriod: e.target.value }))
                }
                placeholder="5월 2주"
                className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 text-center"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">동점자 순위</label>
            <input
              type="text"
              value={activeTask.tieBreakerRank ?? (activeTaskTab === 'written' ? '1순위' : '2순위')}
              onChange={(e) => updateActiveTask((t) => ({ ...t, tieBreakerRank: e.target.value }))}
              placeholder="1순위"
              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 text-center"
            />
          </div>
        </div>

        {/* UbD Stage 1: Transfer Goal */}
        <div className="rounded-xl bg-indigo-50/60 border border-indigo-200/80 p-4 space-y-1.5">
          <label className="block text-xs font-extrabold text-[#1B365D]">
            UbD 1단계 · 전이 목표 (Transfer Goal — 학생들이 교실 밖 실제 삶에서 스스로 해낼 수 있는 것)
          </label>
          <textarea
            rows={2}
            value={
              plan.transferGoal ??
              '학생들은 실제 의사소통 맥락에서 목적과 청중을 고려하여 자신의 생각을 영어로 논리적으로 쓰고 말하며 타인과 공감·소통할 수 있다.'
            }
            onChange={(e) => setPlan((prev) => ({ ...prev, transferGoal: e.target.value }))}
            placeholder="예: 학생들은 자신의 삶과 사회 문제를 비판적으로 탐색하여 영어로 설득력 있게 주장하고 청중과 상호작용할 수 있다."
            className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-white text-xs leading-relaxed"
          />
        </div>

        {/* Section A: Learning Goals & Assessment Plan */}
        <div className="space-y-4">
          <h3 className="text-sm font-extrabold text-[#005596] border-l-4 border-[#005596] pl-2.5">
            {activeTaskTab === 'written' ? '가. 논술형(서답형)' : '나. 구술형'} 학습목표 및 수행평가 세부 계획
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                2022 개정 영어과 핵심 아이디어
              </label>
              <textarea
                rows={3}
                value={activeTask.coreIdeas2022}
                onChange={(e) => updateActiveTask((t) => ({ ...t, coreIdeas2022: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                재구성된 핵심 아이디어 (개념 일반화)
              </label>
              <textarea
                rows={3}
                value={activeTask.reconstructedCoreIdeas}
                onChange={(e) =>
                  updateActiveTask((t) => ({ ...t, reconstructedCoreIdeas: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
              />
            </div>
          </div>

          {/* Essential Questions */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-[#1B365D]">핵심 질문 (탐구의 출발점)</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  [사실적 질문]
                </label>
                <textarea
                  rows={2}
                  value={activeTask.essentialQuestions.factual}
                  onChange={(e) =>
                    updateActiveTask((t) => ({
                      ...t,
                      essentialQuestions: { ...t.essentialQuestions, factual: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  [개념적 질문]
                </label>
                <textarea
                  rows={2}
                  value={activeTask.essentialQuestions.conceptual}
                  onChange={(e) =>
                    updateActiveTask((t) => ({
                      ...t,
                      essentialQuestions: { ...t.essentialQuestions, conceptual: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  [토론적 / 논쟁적 질문]
                </label>
                <textarea
                  rows={2}
                  value={activeTask.essentialQuestions.debatable}
                  onChange={(e) =>
                    updateActiveTask((t) => ({
                      ...t,
                      essentialQuestions: { ...t.essentialQuestions, debatable: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>
          </div>

          {/* Content Elements */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                학습 내용 요소 — 지식·이해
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
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                학습 내용 요소 — 과정·기능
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
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                학습 내용 요소 — 가치·태도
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
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
              />
            </div>
          </div>

          {/* Performance Task */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                수행과제 및 평가 문항 (실제적 맥락 / GRASPS)
              </label>
              <textarea
                rows={4}
                value={activeTask.taskDescription}
                onChange={(e) => updateActiveTask((t) => ({ ...t, taskDescription: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                수행과제 흐름 / 단계
              </label>
              <textarea
                rows={4}
                value={activeTask.taskSteps}
                onChange={(e) => updateActiveTask((t) => ({ ...t, taskSteps: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
              />
            </div>
          </div>

          {/* AI Usage Policy */}
          <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-[#1B365D]">
              AI 활용 기준 (공식 평가 계획서 'AI 활용' 항목)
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
                        prohibited: t.aiUsagePolicy?.prohibited ?? DEFAULT_AI_USAGE_POLICY.prohibited,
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
                  value={activeTask.aiUsagePolicy?.prohibited ?? DEFAULT_AI_USAGE_POLICY.prohibited}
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
        </div>

        {/* Section B: 4-Level Rubric */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#005596] border-l-4 border-[#005596] pl-2.5">
              [{activeTaskTab === 'written' ? '논술형' : '구술형'}] 4수준 채점 기준표 (정확하게 · 대체로 · 부분적으로 · 제한적으로)
            </h3>
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                  totalRubricPoints === 100
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                총 배점: {totalRubricPoints}점 {totalRubricPoints !== 100 && '(100점 권장)'}
              </span>
              <button
                type="button"
                onClick={handleAddRubricRow}
                className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                <Plus className="w-3.5 h-3.5" />
                요소 추가
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs border-collapse min-w-[760px]">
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
                  <th className="p-2.5 border-b border-slate-200 text-left">낮음 (제한적으로)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeTask.rubric.map((row, idx) => (
                  <tr key={row.id} className="align-top">
                    <td className="p-2 border-r border-slate-200 bg-slate-50/60 space-y-1.5">
                      <input
                        type="text"
                        value={row.element}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateActiveTask((t) => ({
                            ...t,
                            rubric: t.rubric.map((r, i) => (i === idx ? { ...r, element: val } : r)),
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
                    </td>
                    {(['veryHigh', 'high', 'medium', 'low'] as const).map((levelKey, colIdx) => {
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
                            <span className="text-[10px] font-bold text-slate-400">배점</span>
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
                                          ? ([...r.levelScores] as [number, number, number, number])
                                          : computeDefaultLevelScores(r.points);
                                      base[colIdx] = nextVal;
                                      return { ...r, levelScores: base };
                                    }),
                                  }));
                                }}
                                className="w-12 px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-[11px] font-extrabold text-[#1B365D] text-center"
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
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section C: Lesson-Assessment Alignment Plan */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#005596] border-l-4 border-[#005596] pl-2.5">
              다. 차시별 교수·학습-평가 연계 계획 (수업·평가 일체화)
            </h3>
            <button
              type="button"
              onClick={handleAddLessonRow}
              className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
            >
              <Plus className="w-3.5 h-3.5" />
              차시 추가
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-slate-100 text-[#1B365D] font-extrabold">
                  <th className="p-2.5 border-b border-r border-slate-200 w-28 text-center">차시</th>
                  <th className="p-2.5 border-b border-r border-slate-200 w-48 text-left">
                    평가 유형 및 수업 방법
                  </th>
                  <th className="p-2.5 border-b border-slate-200 text-left">
                    수업·평가 연계 주안점 (형성평가 · 피드백 · 개별화 전략)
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
                          <Trash2 className="w-3 h-3" />
                          삭제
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
                    <td className="p-2">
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
                      <div className="no-print flex flex-wrap items-center gap-1 mt-1.5">
                        <span className="text-[10px] font-bold text-slate-400 mr-0.5">WHERETO:</span>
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section D: Official Plan Purpose/Policy & Absentee Notes (HWPX 1·5번 항목) */}
        <div className="space-y-3 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#005596] border-l-4 border-[#005596] pl-2.5">
              라. 평가 목적·방향·방침 및 유의 사항 (공식 평가 계획서 1·5번 항목)
            </h3>
            <button
              type="button"
              onClick={() => {
                setPlan((prev) => ({
                  ...prev,
                  assessmentPurposeAndPolicy: buildDefaultAssessmentPurpose(subject.name),
                  absenteeAndNotes: buildDefaultAbsenteeNotes(prev.title),
                }));
                showToast('표준 평가 방침과 결시자·유의 사항 문구로 초기화했습니다.', 'info');
              }}
              className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              표준 문구 적용
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                1. 평가 목적 및 평가 방향, 평가 방침
              </label>
              <textarea
                rows={7}
                value={
                  plan.assessmentPurposeAndPolicy ?? buildDefaultAssessmentPurpose(subject.name)
                }
                onChange={(e) =>
                  setPlan((prev) => ({ ...prev, assessmentPurposeAndPolicy: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                5. 유의 사항 (결시자·전편입생·장애학생·학업윤리 처리 기준)
              </label>
              <textarea
                rows={7}
                value={plan.absenteeAndNotes ?? buildDefaultAbsenteeNotes(plan.title)}
                onChange={(e) =>
                  setPlan((prev) => ({ ...prev, absenteeAndNotes: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
