import {
  buildDefaultAbsenteeNotes,
  buildDefaultAssessmentPurpose,
  computeDefaultLevelScores,
  CURRICULUM_SUBJECTS,
  DEFAULT_AI_USAGE_POLICY,
  DOMAIN_LABELS,
  FORMAT_LABELS,
} from '../data/curriculumData';
import type {
  AssessmentDesignPlan,
  AssessmentFormat,
  CurriculumSubjectId,
  LanguageDomain,
  LessonPlanRow,
  PerformanceTaskSection,
  RubricCriterion,
  SchoolLevel,
  StandardizationSession,
} from '../types';
import type {
  DesignStepNumber,
  PlanDiagnosticReport,
  StandardizationDiagnosticReport,
} from './assessmentFeedback';

export const GEMINI_API_KEY_STORAGE = 'vocabmaster_gemini_api_key_v1';
export const GEMINI_MODEL_STORAGE = 'vocabmaster_gemini_model_v2';

export interface GeminiModelOption {
  id: string;
  label: string;
}

export const GEMINI_MODELS: GeminiModelOption[] = [
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (추천 · 최신 고성능 고속)' },
  { id: 'gemini-4-argon', label: 'Gemini 4 Argon (최신 플래그십 · 심층 평가 설계)' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (최신 고속 · 문서/설계 특화)' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (최신 경량 고속)' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (초고속 · 경제형)' },
];

const DEPRECATED_MODEL_IDS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
]);

export function loadSavedGeminiModel(): string {
  try {
    const saved = localStorage.getItem(GEMINI_MODEL_STORAGE);
    if (saved && !DEPRECATED_MODEL_IDS.has(saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return GEMINI_MODELS[0].id;
}

const NON_TEXT_MODEL_PATTERNS = [
  'embedding',
  'imagen',
  'veo',
  'lyria',
  'tts',
  'aqa',
  'audio',
  'live',
  'nano-banana',
  'robotics',
  'deep-research',
  'decision',
];

function modelRankScore(id: string): number {
  const lower = id.toLowerCase();
  if (lower.startsWith('gemini-4-argon')) return 100;
  if (lower.startsWith('gemini-4-neon')) return 95;
  if (lower.startsWith('gemini-4-hydrogen')) return 90;
  if (lower.startsWith('gemini-4-carbon')) return 88;
  if (lower.startsWith('gemini-4')) return 85;
  if (lower.startsWith('gemini-3.8-flash')) return 98;
  if (lower.startsWith('gemini-3.8')) return 82;
  if (lower.startsWith('gemini-3.6')) return 75;
  if (lower.startsWith('gemini-3.5')) return 72;
  if (lower.startsWith('gemini-3')) return 70;
  if (lower.startsWith('gemini-2.5-pro')) return 60;
  if (lower.startsWith('gemini-2.5-flash')) return 58;
  if (lower.startsWith('gemini-2.5')) return 55;
  if (lower.startsWith('gemini-2')) return 40;
  return 20;
}

export async function fetchAvailableGeminiModels(
  apiKey: string
): Promise<{ ok: boolean; models: GeminiModelOption[]; message: string }> {
  const key = apiKey.trim();
  if (!key) {
    return { ok: false, models: GEMINI_MODELS, message: 'API 키를 먼저 입력해 주세요.' };
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(
    key
  )}`;

  try {
    const res = await fetch(url);
    const data = (await res.json().catch(() => null)) as {
      models?: Array<{
        name?: string;
        displayName?: string;
        supportedGenerationMethods?: string[];
      }>;
      error?: { message?: string };
    } | null;

    if (!res.ok) {
      return {
        ok: false,
        models: GEMINI_MODELS,
        message: extractErrorMessage(data, res.status),
      };
    }

    const rawList = Array.isArray(data?.models) ? data.models : [];
    const filtered: GeminiModelOption[] = rawList
      .filter((m) => {
        const methods = m.supportedGenerationMethods || [];
        if (!methods.includes('generateContent')) return false;
        const id = (m.name || '').replace(/^models\//, '').toLowerCase();
        if (!id.startsWith('gemini-')) return false;
        if (NON_TEXT_MODEL_PATTERNS.some((p) => id.includes(p))) return false;
        return true;
      })
      .map((m) => {
        const id = (m.name || '').replace(/^models\//, '');
        const display = m.displayName?.trim();
        return {
          id,
          label: display && display !== id ? `${display} (${id})` : id,
        };
      })
      .sort((a, b) => modelRankScore(b.id) - modelRankScore(a.id) || b.id.localeCompare(a.id));

    if (filtered.length === 0) {
      return {
        ok: false,
        models: GEMINI_MODELS,
        message: '사용 가능한 텍스트 생성 Gemini 모델을 찾지 못했습니다.',
      };
    }

    return {
      ok: true,
      models: filtered,
      message: `내 API 키에서 사용 가능한 최신 Gemini 모델 ${filtered.length}개를 불러왔습니다.`,
    };
  } catch (err) {
    return {
      ok: false,
      models: GEMINI_MODELS,
      message:
        err instanceof Error
          ? `모델 목록 조회 오류: ${err.message}`
          : '모델 목록 조회 중 네트워크 오류가 발생했습니다.',
    };
  }
}

export interface GenerateAssessmentRequest {
  apiKey: string;
  model: string;
  schoolLevel: SchoolLevel;
  subjectId: CurriculumSubjectId;
  schoolName: string;
  grade: string;
  domain: LanguageDomain;
  format: AssessmentFormat;
  topic: string;
  unitName: string;
  competencies: string[];
  coreConcepts: string[];
  commandTerms: string[];
  achievementCodes: string[];
  linkedDeckWords?: string[];
  extraNotes?: string;
}

interface RawGeminiAssessmentJson {
  title?: string;
  unitName?: string;
  assessmentPurposeAndPolicy?: string;
  coreIdeas2022?: string;
  reconstructedCoreIdeas?: string;
  essentialQuestions?: {
    factual?: string;
    conceptual?: string;
    debatable?: string;
  };
  contentElements?: {
    knowledge?: string;
    process?: string;
    attitude?: string;
  };
  taskDescription?: string;
  taskSteps?: string;
  aiUsagePolicy?: {
    allowed?: string;
    prohibited?: string;
  };
  rubric?: Array<{
    element?: string;
    points?: number;
    levelScores?: number[];
    veryHigh?: string;
    high?: string;
    medium?: string;
    low?: string;
  }>;
  lessonPlans?: Array<{
    session?: string;
    methods?: string;
    focus?: string;
  }>;
}

export type CoachingPatchTarget =
  | 'transferGoal'
  | 'coreIdeas2022'
  | 'reconstructedCoreIdeas'
  | 'essentialQuestions.factual'
  | 'essentialQuestions.conceptual'
  | 'essentialQuestions.debatable'
  | 'contentElements.knowledge'
  | 'contentElements.process'
  | 'contentElements.attitude'
  | 'taskDescription'
  | 'taskSteps'
  | 'aiUsagePolicy.allowed'
  | 'aiUsagePolicy.prohibited'
  | 'assessmentPurposeAndPolicy'
  | 'absenteeAndNotes'
  | 'rubric'
  | 'lessonPlans';

export interface AiCoachingPatch {
  targetField: CoachingPatchTarget;
  targetLabel: string;
  proposedText?: string;
  proposedRubric?: Array<{
    element: string;
    points: number;
    levelScores?: number[];
    veryHigh: string;
    high: string;
    medium: string;
    low: string;
  }>;
  proposedLessonPlans?: Array<{
    session: string;
    methods: string;
    focus: string;
  }>;
}

export interface AiAssessmentCoachingFeedback {
  generatedAt: string;
  focusLabel: string;
  overallComment: string;
  strengths: string[];
  alignmentIssues: Array<{
    step: number;
    title: string;
    curriculumBasis: string;
    suggestion: string;
    exampleHint?: string;
    patch?: AiCoachingPatch;
  }>;
  reflectiveQuestions: string[];
  standardizationAdvice: string[];
}

export interface AiStandardizationCoachingFeedback {
  generatedAt: string;
  summary: string;
  boundarySuggestions: Array<{
    element: string;
    issue: string;
    suggestedBoundaryRule: string;
  }>;
  raterCalibrationNotes: string[];
  discussionQuestions: string[];
}

function extractErrorMessage(data: unknown, status: number): string {
  if (data && typeof data === 'object' && 'error' in data) {
    const errObj = (data as { error?: { message?: string } }).error;
    if (errObj?.message) {
      return `Gemini API 오류 (${status}): ${errObj.message}`;
    }
  }
  return `Gemini API 요청에 실패했습니다. (HTTP ${status})`;
}

export async function testGeminiConnection(
  apiKey: string,
  model: string
): Promise<{ ok: boolean; message: string }> {
  const key = apiKey.trim();
  if (!key) return { ok: false, message: 'API 키를 입력해 주세요.' };

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(key)}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Reply with OK only.' }] }],
        generationConfig: { maxOutputTokens: 16, temperature: 0 },
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, message: extractErrorMessage(data, res.status) };
    }
    return { ok: true, message: `${model} 모델 연동이 정상 확인되었습니다.` };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `네트워크 오류: ${err.message}`
          : '네트워크 연결을 확인해 주세요.',
    };
  }
}

export async function generateAssessmentPlanWithGemini(
  req: GenerateAssessmentRequest
): Promise<Omit<AssessmentDesignPlan, 'id' | 'updatedAt'>> {
  const key = req.apiKey.trim();
  if (!key) {
    throw new Error('Gemini API 키가 설정되지 않았습니다. 상단의 API 연동 설정에서 키를 입력해 주세요.');
  }

  const subject = CURRICULUM_SUBJECTS[req.subjectId];
  const selectedStandards = subject.standards.filter((s) =>
    req.achievementCodes.includes(s.code)
  );
  const standardsBlock =
    selectedStandards.length > 0
      ? selectedStandards.map((s) => `${s.code} ${s.text}`).join('\n')
      : subject.standards
          .slice(0, 4)
          .map((s) => `${s.code} ${s.text}`)
          .join('\n');

  const formatGuide =
    req.format === 'written'
      ? `서답형(서논술형) 평가입니다. 대구미래역량교육과정 영어과 쓰기/서논술형 일반적 채점 기준(내용 및 구성, 언어 사용[어휘·문법·표기법], 의사소통 맥락/개념적 이해 또는 어휘·언어형식·구성·전략)을 반영하고, 4수준 수행 서술어('정확하게', '대체로', '부분적으로', '제한적으로')가 자연스럽게 드러나도록 작성하세요. GRASPS 또는 RAFTs/T.A.P. 기반의 실제적 맥락 과제와 단계별 절차를 제시하세요.`
      : `구술형 평가입니다. 대구미래역량교육과정 영어과 말하기 일반적 채점 기준(내용 및 구성, 언어 사용[어휘·문법·발음·억양], 상호작용 능력[청중/교사 질문 응답, 비언어적 단서])을 반영하고, 4수준 수행 서술어('정확하게', '대체로', '부분적으로', '제한적으로')를 사용하여 개인/모둠 구술 발표 및 교사·동료 질의응답 과제를 구체적으로 설계하세요.`;

  const vocabSection =
    req.linkedDeckWords && req.linkedDeckWords.length > 0
      ? `\n- 연계 단어장 핵심 어휘(과제 및 수업 계획에 자연스럽게 녹여낼 것): ${req.linkedDeckWords
          .slice(0, 25)
          .join(', ')}`
      : '';

  const prompt = `당신은 대구광역시교육청 「대구미래역량교육과정(고시 제2026-3호/제2026-4호)」 및 2022 개정 영어과 교육과정 평가 설계 전문가입니다.
아래 조건을 바탕으로 학교 현장에서 즉시 활용할 수 있는 고품질의 영어과 수행평가(교수·학습 및 평가 운영 계획) 설계서를 한국어로 작성하세요. (영어 문항 지시문이나 핵심 표현 예시는 영어를 병기할 수 있습니다.)

[설계 조건]
- 학교급 및 과목: ${subject.schoolLabel} ${subject.name} (${subject.noticeRef})
- 학교명 / 대상 학년: ${req.schoolName || '대구미래학교'} / ${req.grade || subject.defaultGrade}
- 어휘 수준 지침: ${subject.vocabGuideline}
- 평가 영역(이해/표현 기능): ${DOMAIN_LABELS[req.domain].label} (${DOMAIN_LABELS[req.domain].sub})
- 평가 유형: ${FORMAT_LABELS[req.format].label}
- 평가 주제 / 아이디어: ${req.topic || '학생의 실제 삶과 연계된 의사소통 과제'}
- 단원명: ${req.unitName || '(주제에 어울리는 영어 단원명 제안)'}
- 핵심 목표 역량(대구미래역량): ${req.competencies.join(', ') || '공감 소통 역량, 창의융합적 사고 역량'}
- 핵심 개념: ${req.coreConcepts.join(', ') || '의사소통, 맥락, 구조, 전략'}
- 수행 지시어: ${req.commandTerms.join(', ') || '분석하다, 조직하다, 제시하다, 활용하다'}
- 연계 성취기준:
${standardsBlock}${vocabSection}
- 교사 추가 요청사항: ${req.extraNotes?.trim() || '없음'}

[평가 유형별 필수 반영 사항]
${formatGuide}
- 대구미래역량교육과정의 평가 원리(학습을 위한 평가, 과정 중심 평가, 성취기준에 근거한 평가, 일관된 평가 준거)와 수업-평가 일체화를 반영하세요.
- 채점 기준표(rubric)는 3~4개의 평가 요소로 구성하며, 각 요소의 배점(points) 합계가 정확히 100점이 되도록 하세요.
- 차시별 교수·학습-평가 연계 계획(lessonPlans)은 4~6개 단계로 구성하며, 각 단계에 형성평가, 피드백 전략, 학생 맞춤형 개별화 전략을 포함하세요.

반드시 아래 JSON 스키마만 순수 JSON으로 출력하세요(마크다운 코드블록 없이):
{
  "title": "수행평가명",
  "unitName": "단원명(영문 또는 한영 병기)",
  "assessmentPurposeAndPolicy": "가. ...\\n나. ...\\n다. ...\\n라. ...\\n마. ... 형태의 평가 목적·방향·방침 (5~7개 항목)",
  "coreIdeas2022": "2022 개정 영어과 핵심 아이디어 (1~3줄)",
  "reconstructedCoreIdeas": "핵심 개념을 반영해 재구성된 핵심 아이디어 (1~3줄)",
  "essentialQuestions": {
    "factual": "사실적 질문",
    "conceptual": "개념적 질문",
    "debatable": "토론적(논쟁적) 질문"
  },
  "contentElements": {
    "knowledge": "[언어] 및 [맥락] 지식·이해 요소",
    "process": "과정·기능 요소",
    "attitude": "가치·태도 요소"
  },
  "taskDescription": "실제적 맥락(GRASPS/RAFTs 등)이 담긴 평가 문항 및 수행과제 개요",
  "taskSteps": "1. 분석: ...\\n2. 형성평가: ...\\n3. 제작/연습: ...\\n4. 최종 평가: ... 형태의 단계별 수행 절차",
  "aiUsagePolicy": {
    "allowed": "허용되는 AI 도구 활용 범위 (예: 유의어 사전 활용, 문법·구두점 교정 등)",
    "prohibited": "금지되는 AI 도구 활용 범위 (예: AI 전체 본문 자동 생성, 아이디어 무단 복제 등)"
  },
  "rubric": [
    {
      "element": "평가 요소명",
      "points": 40,
      "levelScores": [40, 30, 20, 10],
      "veryHigh": "매우 높음 수준 설명",
      "high": "높음 수준 설명",
      "medium": "보통 수준 설명",
      "low": "낮음 수준 설명"
    }
  ],
  "lessonPlans": [
    {
      "session": "1~2차시",
      "methods": "탐구학습, 모둠 협력학습 등",
      "focus": "수업·평가 연계 주안점, 형성평가, 피드백 전략, 개별화 전략"
    }
  ]
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    req.model
  )}:generateContent?key=${encodeURIComponent(key)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json',
      },
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(extractErrorMessage(data, res.status));
  }

  const rawText: string =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || '')
      .join('') || '';

  if (!rawText.trim()) {
    throw new Error('Gemini API가 빈 응답을 반환했습니다. 잠시 후 다시 시도해 주세요.');
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: RawGeminiAssessmentJson;
  try {
    parsed = JSON.parse(cleaned) as RawGeminiAssessmentJson;
  } catch {
    throw new Error('AI 응답을 구조화된 평가 설계서로 변환하지 못했습니다. 다시 생성해 주세요.');
  }

  const rubric: RubricCriterion[] = Array.isArray(parsed.rubric) && parsed.rubric.length > 0
    ? parsed.rubric.map((r, i) => {
        const pts = Number(r.points) || 25;
        const rawScores = Array.isArray(r.levelScores) && r.levelScores.length === 4
          ? (r.levelScores.map((n) => Number(n) || 0) as [number, number, number, number])
          : computeDefaultLevelScores(pts);
        return {
          id: `ai-rub-${Date.now()}-${i}`,
          element: String(r.element || `평가 요소 ${i + 1}`),
          points: pts,
          levelScores: rawScores,
          veryHigh: String(r.veryHigh || ''),
          high: String(r.high || ''),
          medium: String(r.medium || ''),
          low: String(r.low || ''),
        };
      })
    : [];

  const lessonPlans: LessonPlanRow[] =
    Array.isArray(parsed.lessonPlans) && parsed.lessonPlans.length > 0
      ? parsed.lessonPlans.map((l, i) => ({
          id: `ai-lp-${Date.now()}-${i}`,
          session: String(l.session || `${i + 1}차시`),
          methods: String(l.methods || ''),
          focus: String(l.focus || ''),
        }))
      : [];

  const finalTitle = parsed.title || req.topic || '영어과 수행평가 설계';

  return {
    schoolLevel: req.schoolLevel,
    subjectId: req.subjectId,
    schoolName: req.schoolName || '대구미래학교',
    grade: req.grade || subject.defaultGrade,
    assessmentPurposeAndPolicy:
      parsed.assessmentPurposeAndPolicy || buildDefaultAssessmentPurpose(subject.name),
    aiUsagePolicy: {
      allowed: parsed.aiUsagePolicy?.allowed || DEFAULT_AI_USAGE_POLICY.allowed,
      prohibited: parsed.aiUsagePolicy?.prohibited || DEFAULT_AI_USAGE_POLICY.prohibited,
    },
    absenteeAndNotes: buildDefaultAbsenteeNotes(finalTitle),
    domain: req.domain,
    format: req.format,
    title: finalTitle,
    unitName: parsed.unitName || req.unitName || 'Unit Plan',
    competencies: req.competencies,
    coreConcepts: req.coreConcepts,
    commandTerms: req.commandTerms,
    achievementCodes: req.achievementCodes,
    coreIdeas2022: parsed.coreIdeas2022 || '',
    reconstructedCoreIdeas: parsed.reconstructedCoreIdeas || '',
    essentialQuestions: {
      factual: parsed.essentialQuestions?.factual || '',
      conceptual: parsed.essentialQuestions?.conceptual || '',
      debatable: parsed.essentialQuestions?.debatable || '',
    },
    contentElements: {
      knowledge: parsed.contentElements?.knowledge || '',
      process: parsed.contentElements?.process || '',
      attitude: parsed.contentElements?.attitude || '',
    },
    taskDescription: parsed.taskDescription || '',
    taskSteps: parsed.taskSteps || '',
    rubric,
    lessonPlans,
  };
}

export async function requestAiAssessmentFeedback(params: {
  apiKey: string;
  model: string;
  plan: AssessmentDesignPlan;
  activeFormat: AssessmentFormat;
  focusStep?: 'all' | DesignStepNumber;
  diagnostic?: PlanDiagnosticReport;
}): Promise<AiAssessmentCoachingFeedback> {
  const key = params.apiKey.trim();
  if (!key) {
    throw new Error('Gemini API 키가 설정되지 않았습니다. 상단 [AI 코칭 API 설정]에서 키를 입력해 주세요.');
  }

  const subject = CURRICULUM_SUBJECTS[params.plan.subjectId];
  const task: PerformanceTaskSection =
    params.activeFormat === 'written' && params.plan.writtenTask
      ? params.plan.writtenTask
      : params.activeFormat === 'oral' && params.plan.oralTask
      ? params.plan.oralTask
      : {
          enabled: true,
          format: params.activeFormat,
          domain: params.plan.domain,
          title: params.plan.title,
          unitName: params.plan.unitName,
          reflectionRatio: params.plan.reflectionRatio || '25%',
          assessmentPeriod: params.plan.assessmentPeriod || '',
          achievementCodes: params.plan.achievementCodes,
          coreIdeas2022: params.plan.coreIdeas2022,
          reconstructedCoreIdeas: params.plan.reconstructedCoreIdeas,
          essentialQuestions: params.plan.essentialQuestions,
          contentElements: params.plan.contentElements,
          taskDescription: params.plan.taskDescription,
          taskSteps: params.plan.taskSteps,
          aiUsagePolicy: params.plan.aiUsagePolicy || DEFAULT_AI_USAGE_POLICY,
          rubric: params.plan.rubric,
        };

  const matchedStandards = subject.standards.filter((s) =>
    task.achievementCodes.includes(s.code)
  );

  const stepFocusMap: Record<string, string> = {
    all: '전체 1~5단계 종합 정합성 코칭',
    '1': '1단계(성취기준·대구미래역량·핵심개념·수행지시어 선정 정합성)',
    '2': '2단계(핵심 아이디어 재구성 일반화 진술 · 사실적/개념적/토론적 3층위 질문 · 전이 목표)',
    '3': '3단계(내용 요소 3범주[언어+맥락] · 실제적 수행과제[GRASPS/RAFTs/T.A.P.] · 과정중심 단계 · AI 윤리)',
    '4': '4단계(4수준 채점 기준표의 배점 위계 · 대구 교육과정 표준 서술어 · 과제특수 기준 연계 가능성)',
    '5': '5단계(수업-평가 일체화 차시 계획 · 형성평가/피드백/개별화/성찰 · 가르친 것만 평가하기 원칙)',
  };
  const focusKey = String(params.focusStep || 'all');
  const focusLabel = stepFocusMap[focusKey] || stepFocusMap.all;

  const rubricSummary = task.rubric
    .map((r) => {
      const sc = r.levelScores || computeDefaultLevelScores(r.points);
      return `- [${r.element} (${r.points}점 | 급간 ${sc.join('/')})]\n  · 매우높음: ${r.veryHigh}\n  · 높음: ${r.high}\n  · 보통: ${r.medium}\n  · 낮음: ${r.low}`;
    })
    .join('\n');

  const lessonsSummary = params.plan.lessonPlans
    .map(
      (lp) =>
        `- ${lp.session} [${lp.methods}] (WHERETO: ${(lp.wheretoTags || []).join(',') || '미지정'}): ${lp.focus}`
    )
    .join('\n');

  const ruleDiagSummary = params.diagnostic
    ? `\n[내장 교육과정 정합성 진단 요약: 총점 ${params.diagnostic.overallScore}점]\n` +
      Object.values(params.diagnostic.steps)
        .flatMap((st) =>
          st.items
            .filter((it) => it.severity !== 'pass')
            .map((it) => `- (${st.step}단계/${it.severity}) ${it.title}: ${it.detail}`)
        )
        .join('\n')
    : '';

  const prompt = `당신은 대구광역시교육청 「대구미래역량교육과정 영어과(중학교 고시 제2026-3호 【별책 8】, 고등학교 공통영어1·2 고시 제2026-4호 【별책 7】, 2026.3.1 시행)」 수석교사 컨설턴트입니다.

중요 원칙:
1. 이 플랫폼에서 평가 설계의 주체는 **교사(교육과정의 설계자·실행자)**입니다. 계획서를 통째로 대신 작성하지 말고, 선생님이 직접 설계한 내용을 존중하며 **구체적인 정합성 피드백, 보완 조언, 성찰 질문, 동학년 내부 표준화 팁**만 제공하세요.
2. 반드시 대구미래역량교육과정 영어과 기준에 근거해 코칭하세요:
   - 비전 "미래를 배운다 함께 성장한다", 4대 대구미래역량(공감 소통, 창의융합적 사고, 자기관리, 공동체)
   - 핵심 개념: 중학교 7개(의사소통, 의미, 맥락, 유형, 구조, 전략, 문화) / 고등학교 공통영어 10개(+ 대상, 목적, 연결)
   - 가치·태도 성취기준 단독 지필평가 지양 및 타 성취기준과의 통합 수행·성찰 평가 원칙(중학교 p.29)
   - 재구성된 핵심 아이디어: 2개 이상의 핵심 개념 관계를 시공간 초월 일반화 문장으로 진술(부록 1)
   - 핵심 질문 3층위: 사실적(지식·구조 확인) → 개념적(원리·관계 탐구) → 토론적/논쟁적(가치·관점 판단)
   - 실제적 수행과제: GRASPS / RAFTs / T.A.P.+OREO 등 예상 독자·청중(Audience), 목적(Purpose), 갈래(Form)가 살아있는 직접 수행과제(단순 본문 암기 지양, 구술형은 교사·동료 질의응답 상호작용 권장)
   - 4수준 채점 기준표: 매우 높음(정확하게/충분하고/일관되게) → 높음(대체로) → 보통(부분적으로/일부) → 낮음(예시를 참고하여 제한적으로)의 질적 위계 및 어휘 수준 지침(${subject.vocabGuideline})
   - 수업-평가 일체화: "배울 기회를 주지 않은 내용과 기능은 평가하지 않는다"(고 p.36 / 중 p.44), 형성평가·개별/동료 피드백·학생 맞춤형 개별화(문장 틀, 주제 선택권)·자기성찰 반영

[코칭 초점]: ${focusLabel}

[교사가 직접 작성한 평가 설계안]
- 학교급/과목: ${subject.schoolLabel} ${subject.name} (${subject.noticeRef})
- 평가 영역/유형: ${DOMAIN_LABELS[task.domain].label} / ${FORMAT_LABELS[params.activeFormat].label} (반영비율 ${task.reflectionRatio})
- 수행평가명 / 대단원: ${task.title || '(미입력)'} / ${task.unitName || '(미입력)'}
- 대구미래역량: ${params.plan.competencies.join(', ') || '(미선택)'}
- 핵심 개념: ${params.plan.coreConcepts.join(', ') || '(미선택)'}
- 수행 지시어: ${params.plan.commandTerms.join(', ') || '(미선택)'}
- 선택 성취기준:
${matchedStandards.map((s) => `  ${s.code} (${s.category}) ${s.text}`).join('\n') || '  (미선택)'}
- 전이 목표(Transfer Goal): ${params.plan.transferGoal || '(미입력)'}
- 2022 핵심 아이디어: ${task.coreIdeas2022 || '(미입력)'}
- 재구성된 핵심 아이디어: ${task.reconstructedCoreIdeas || '(미입력)'}
- 핵심 질문:
  · [사실적] ${task.essentialQuestions.factual || '(미입력)'}
  · [개념적] ${task.essentialQuestions.conceptual || '(미입력)'}
  · [토론적] ${task.essentialQuestions.debatable || '(미입력)'}
- 학습 내용 요소:
  · [지식·이해] ${task.contentElements.knowledge || '(미입력)'}
  · [과정·기능] ${task.contentElements.process || '(미입력)'}
  · [가치·태도] ${task.contentElements.attitude || '(미입력)'}
- 수행과제 개요: ${task.taskDescription || '(미입력)'}
- 수행 절차/단계: ${task.taskSteps || '(미입력)'}
- AI 활용 기준: 허용(${task.aiUsagePolicy?.allowed || ''}) / 금지(${task.aiUsagePolicy?.prohibited || ''})
- 4수준 채점 기준표:
${rubricSummary || '  (미작성)'}
- 차시별 교수·학습-평가 연계 계획:
${lessonsSummary || '  (미작성)'}${ruleDiagSummary}

아래 JSON 스키마만 순수 JSON으로 출력하세요(마크다운 코드블록 없이):
{
  "overallComment": "교사의 설계 의도를 존중하는 종합 총평 (2~3문장)",
  "strengths": [
    "현재 설계에서 대구미래역량교육과정 원리에 잘 부합하는 강점 2~3가지"
  ],
  "alignmentIssues": [
    {
      "step": 2,
      "title": "보완이 필요한 핵심 포인트 제목",
      "curriculumBasis": "근거 교육과정 원리 (예: 고등학교 공통영어 부록 1 핵심 아이디어 재구성 / Ⅳ-3 일관된 평가 준거 등)",
      "suggestion": "교사가 어떻게 다듬으면 좋을지 구체적인 코칭 조언",
      "exampleHint": "교사가 참고할 수 있는 짧은 문장/표현 예시 힌트 (선택)",
      "patch": {
        "targetField": "다음 중 가장 정확한 1개 선택: transferGoal | coreIdeas2022 | reconstructedCoreIdeas | essentialQuestions.factual | essentialQuestions.conceptual | essentialQuestions.debatable | contentElements.knowledge | contentElements.process | contentElements.attitude | taskDescription | taskSteps | aiUsagePolicy.allowed | aiUsagePolicy.prohibited | assessmentPurposeAndPolicy | absenteeAndNotes | rubric | lessonPlans",
        "targetLabel": "반영될 항목의 한글명 (예: 재구성된 핵심 아이디어, 토론적 질문, 수행과제 개요, 4수준 채점 기준표 등)",
        "proposedText": "targetField가 텍스트 필드일 때 교사가 [반영하기]를 누르면 해당 칸에 바로 적용할 수 있는 완성된 개선 문안",
        "proposedRubric": "targetField가 rubric일 때만 포함 (배점 합계 100점, element/points/levelScores/veryHigh/high/medium/low 배열)",
        "proposedLessonPlans": "targetField가 lessonPlans일 때만 포함 (session/methods/focus 배열)"
      }
    }
  ],
  "reflectiveQuestions": [
    "교사가 스스로 설계를 점검해 볼 수 있는 성찰 질문 2~3개"
  ],
  "standardizationAdvice": [
    "이 채점 기준표로 동학년 교사들이 [내부 표준화(과제특수 채점 기준표 합의 및 공동 가채점)]를 진행할 때 미리 합의해야 할 경계 기준 팁 2~3개"
  ]
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent?key=${encodeURIComponent(key)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.45,
        responseMimeType: 'application/json',
      },
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(extractErrorMessage(data, res.status));
  }

  const rawText: string =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || '')
      .join('') || '';

  if (!rawText.trim()) {
    throw new Error('Gemini API가 빈 응답을 반환했습니다. 잠시 후 다시 시도해 주세요.');
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: Partial<AiAssessmentCoachingFeedback>;
  try {
    parsed = JSON.parse(cleaned) as Partial<AiAssessmentCoachingFeedback>;
  } catch {
    throw new Error('AI 코칭 응답을 해석하지 못했습니다. 다시 요청해 주세요.');
  }

  return {
    generatedAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
    focusLabel,
    overallComment:
      parsed.overallComment || '작성하신 평가 설계안을 바탕으로 교육과정 정합성 코칭을 완료했습니다.',
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
    alignmentIssues: Array.isArray(parsed.alignmentIssues)
      ? parsed.alignmentIssues.map((item) => {
          const validTargets: CoachingPatchTarget[] = [
            'transferGoal',
            'coreIdeas2022',
            'reconstructedCoreIdeas',
            'essentialQuestions.factual',
            'essentialQuestions.conceptual',
            'essentialQuestions.debatable',
            'contentElements.knowledge',
            'contentElements.process',
            'contentElements.attitude',
            'taskDescription',
            'taskSteps',
            'aiUsagePolicy.allowed',
            'aiUsagePolicy.prohibited',
            'assessmentPurposeAndPolicy',
            'absenteeAndNotes',
            'rubric',
            'lessonPlans',
          ];
          const rawPatch = item?.patch;
          let patch: AiCoachingPatch | undefined;
          if (rawPatch && validTargets.includes(rawPatch.targetField)) {
            const proposedText =
              typeof rawPatch.proposedText === 'string' && rawPatch.proposedText.trim()
                ? rawPatch.proposedText.trim()
                : undefined;
            const proposedRubric =
              rawPatch.targetField === 'rubric' &&
              Array.isArray(rawPatch.proposedRubric) &&
              rawPatch.proposedRubric.length > 0
                ? rawPatch.proposedRubric.map((r, i) => ({
                    element: String(r?.element || `평가 요소 ${i + 1}`),
                    points: Number(r?.points) || 25,
                    levelScores:
                      Array.isArray(r?.levelScores) && r.levelScores.length === 4
                        ? r.levelScores.map((n) => Number(n) || 0)
                        : undefined,
                    veryHigh: String(r?.veryHigh || ''),
                    high: String(r?.high || ''),
                    medium: String(r?.medium || ''),
                    low: String(r?.low || ''),
                  }))
                : undefined;
            const proposedLessonPlans =
              rawPatch.targetField === 'lessonPlans' &&
              Array.isArray(rawPatch.proposedLessonPlans) &&
              rawPatch.proposedLessonPlans.length > 0
                ? rawPatch.proposedLessonPlans.map((l, i) => ({
                    session: String(l?.session || `${i + 1}차시`),
                    methods: String(l?.methods || ''),
                    focus: String(l?.focus || ''),
                  }))
                : undefined;

            if (proposedText || proposedRubric || proposedLessonPlans) {
              patch = {
                targetField: rawPatch.targetField,
                targetLabel: String(rawPatch.targetLabel || rawPatch.targetField),
                ...(proposedText ? { proposedText } : {}),
                ...(proposedRubric ? { proposedRubric } : {}),
                ...(proposedLessonPlans ? { proposedLessonPlans } : {}),
              };
            }
          }
          return {
            step: Number(item?.step) || 1,
            title: String(item?.title || '보완 제안'),
            curriculumBasis: String(item?.curriculumBasis || '대구미래역량교육과정 영어과'),
            suggestion: String(item?.suggestion || ''),
            exampleHint: item?.exampleHint ? String(item.exampleHint) : undefined,
            ...(patch ? { patch } : {}),
          };
        })
      : [],
    reflectiveQuestions: Array.isArray(parsed.reflectiveQuestions)
      ? parsed.reflectiveQuestions.map(String)
      : [],
    standardizationAdvice: Array.isArray(parsed.standardizationAdvice)
      ? parsed.standardizationAdvice.map(String)
      : [],
  };
}

export async function requestAiStandardizationFeedback(params: {
  apiKey: string;
  model: string;
  plan: AssessmentDesignPlan;
  session: StandardizationSession;
  diagnostic: StandardizationDiagnosticReport;
}): Promise<AiStandardizationCoachingFeedback> {
  const key = params.apiKey.trim();
  if (!key) {
    throw new Error('Gemini API 키가 설정되지 않았습니다. [평가 설계] 탭 상단 또는 아래 API 키 입력란에서 키를 설정해 주세요.');
  }

  const subject = CURRICULUM_SUBJECTS[params.plan.subjectId];
  const rubricText = params.session.taskSpecificRubric
    .map(
      (r) =>
        `- [${r.element} (${r.points}점)]\n  · 매우높음: ${r.veryHighSpec}\n  · 높음: ${r.highSpec}\n  · 보통: ${r.mediumSpec}\n  · 낮음: ${r.lowSpec}\n  · 현재 밴드 경계 메모: ${r.bandNotes || '(없음)'}`
    )
    .join('\n');

  const sampleText = params.session.samples
    .map((s) => {
      const scorePairs = params.session.teachers
        .map((t) => {
          const tot = params.session.taskSpecificRubric.reduce(
            (acc, r) => acc + (Number(s.scoresByTeacher[t]?.[r.criterionId]) || 0),
            0
          );
          const detail = params.session.taskSpecificRubric
            .map((r) => `${r.element}:${s.scoresByTeacher[t]?.[r.criterionId] ?? 0}`)
            .join(', ');
          return `${t}=${tot}점(${detail})`;
        })
        .join(' / ');
      return `- ${s.label} [합의밴드: ${s.assignedBand}]\n  · 답안/발화 특징: ${s.excerpt || '(미입력)'}\n  · 교사별 채점: ${scorePairs}\n  · 합의 메모: ${s.consensusNote || '(미입력)'}`;
    })
    .join('\n');

  const biasText = params.diagnostic.teacherBiasStats
    .map((b) => `${b.teacherName}: 평균 ${b.avgScore}점 (전체평균 대비 ${b.deltaFromMean >= 0 ? '+' : ''}${b.deltaFromMean}점, ${b.tendencyLabel})`)
    .join(', ');

  const prompt = `당신은 대구미래역량교육과정 영어과(Ⅳ-3. 일관된 평가 준거를 적용한 평가 · 채점 신뢰도 및 내부 표준화) 전문 컨설턴트입니다.
동학년 영어 교사들이 수행평가 본채점에 앞서 진행 중인 **[내부 표준화(과제특수 채점 기준표 명문화 및 표본 답안 공동 가채점)]** 데이터를 분석하고, 채점자 간 신뢰도를 높이기 위한 구체적인 코칭 피드백을 제공하세요. (기준표를 임의로 덮어쓰지 않고 협의회용 조언만 제공합니다.)

[대상 과제 정보]
- 과목 / 유형: ${subject.schoolLabel} ${subject.name} / ${FORMAT_LABELS[params.session.taskFormat].label}
- 수행과제명: ${params.session.taskTitle}
- 참여 교사(${params.session.teachers.length}명): ${params.session.teachers.join(', ')}
- 교사별 채점 경향 요약: ${biasText}

[현재 과제특수 채점 기준표]
${rubricText}

[표본 답안 공동 가채점 및 합의 현황]
${sampleText}

[총괄 합의 메모]
${params.session.generalAgreementNote || '(없음)'}

아래 JSON 스키마만 순수 JSON으로 출력하세요(마크다운 코드블록 없이):
{
  "summary": "현재 내부 표준화 준비도 및 교사 간 채점 일치도에 대한 핵심 진단 요약 (2~3문장)",
  "boundarySuggestions": [
    {
      "element": "평가 요소명",
      "issue": "현재 기준 진술에서 채점자 간 해석 차이가 발생할 수 있는 모호한 지점",
      "suggestedBoundaryRule": "밴드 경계 특성 메모에 추가하면 좋은 구체적 판정 규칙 예시 (예: 목표 어휘/구문 수, 의사소통 방해 오류 기준, 후속 질문 응답 수준 등)"
    }
  ],
  "raterCalibrationNotes": [
    "교사별 엄격/관대 경향 또는 편차 큰 표본에 대한 채점 눈맞춤(Calibration) 조언 2~3개"
  ],
  "discussionQuestions": [
    "동학년 교과협의회에서 바로 안건으로 다룰 수 있는 표준화 토의 질문 2~3개"
  ]
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent?key=${encodeURIComponent(key)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json',
      },
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(extractErrorMessage(data, res.status));
  }

  const rawText: string =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || '')
      .join('') || '';

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed: Partial<AiStandardizationCoachingFeedback>;
  try {
    parsed = JSON.parse(cleaned) as Partial<AiStandardizationCoachingFeedback>;
  } catch {
    throw new Error('AI 표준화 코칭 응답을 해석하지 못했습니다. 다시 시도해 주세요.');
  }

  return {
    generatedAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
    summary: parsed.summary || '과제특수 채점 기준표 및 공동 가채점 편차 분석이 완료되었습니다.',
    boundarySuggestions: Array.isArray(parsed.boundarySuggestions)
      ? parsed.boundarySuggestions.map((b) => ({
          element: String(b?.element || '평가 요소'),
          issue: String(b?.issue || ''),
          suggestedBoundaryRule: String(b?.suggestedBoundaryRule || ''),
        }))
      : [],
    raterCalibrationNotes: Array.isArray(parsed.raterCalibrationNotes)
      ? parsed.raterCalibrationNotes.map(String)
      : [],
    discussionQuestions: Array.isArray(parsed.discussionQuestions)
      ? parsed.discussionQuestions.map(String)
      : [],
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

function renderLinesAsParagraphs(text: string): string {
  return text
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const indent = line.startsWith('  ') ? ' style="padding-left: 14px;"' : '';
      return `<p class="body-line"${indent}>${escapeHtml(line.trim())}</p>`;
    })
    .join('\n');
}

function parsePercentNumber(ratio: string | undefined): number {
  const m = String(ratio || '').match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 0;
}

function getActiveTasksFromPlan(plan: AssessmentDesignPlan): PerformanceTaskSection[] {
  const list: PerformanceTaskSection[] = [];
  if (plan.writtenTask?.enabled) list.push(plan.writtenTask);
  if (plan.oralTask?.enabled) list.push(plan.oralTask);
  if (list.length > 0) return list;
  return [
    {
      enabled: true,
      format: plan.format,
      domain: plan.domain,
      title: plan.title,
      unitName: plan.unitName,
      reflectionRatio: plan.reflectionRatio?.trim() || '50%',
      assessmentPeriod: plan.assessmentPeriod?.trim() || '학기 중(수업 연계)',
      tieBreakerRank: '1순위',
      achievementCodes: plan.achievementCodes,
      coreIdeas2022: plan.coreIdeas2022,
      reconstructedCoreIdeas: plan.reconstructedCoreIdeas,
      essentialQuestions: plan.essentialQuestions,
      contentElements: plan.contentElements,
      taskDescription: plan.taskDescription,
      taskSteps: plan.taskSteps,
      aiUsagePolicy: {
        allowed: plan.aiUsagePolicy?.allowed?.trim() || DEFAULT_AI_USAGE_POLICY.allowed,
        prohibited: plan.aiUsagePolicy?.prohibited?.trim() || DEFAULT_AI_USAGE_POLICY.prohibited,
      },
      rubric: plan.rubric,
    },
  ];
}

export function buildOfficialEvalPlanHtmlDocument(plan: AssessmentDesignPlan): string {
  const subject = CURRICULUM_SUBJECTS[plan.subjectId];
  const activeTasks = getActiveTasksFromPlan(plan);
  const totalRatioNum = activeTasks.reduce((s, t) => s + parsePercentNumber(t.reflectionRatio), 0);
  const totalReflectionRatio =
    totalRatioNum > 0 ? `${totalRatioNum}%` : plan.reflectionRatio?.trim() || '50%';
  const semester = plan.academicYearSemester?.trim() || '2026학년도 1학기';
  const credits = plan.credits?.trim() || (plan.schoolLevel === 'high' ? '3' : '3~4');
  const scale = plan.achievementScale?.trim() || '5단계';
  const targetClasses = plan.targetClasses?.trim() || `${plan.grade} 전체`;
  const teacherName = plan.teacherName?.trim() || '담당교사';
  const purposeText =
    plan.assessmentPurposeAndPolicy?.trim() || buildDefaultAssessmentPurpose(subject.name);
  const combinedTitle = activeTasks.map((t) => t.title).join(', ');
  const absenteeText =
    plan.absenteeAndNotes?.trim() || buildDefaultAbsenteeNotes(combinedTitle);

  const taskLabels = ['가', '나', '다'];
  const renderTaskDetailHtml = (task: PerformanceTaskSection, idx: number) => {
    const matchedStandards = subject.standards.filter((s) => task.achievementCodes.includes(s.code));
    const totalPoints = task.rubric.reduce((sum, r) => sum + (Number(r.points) || 0), 0);
    const rubricCount = Math.max(1, task.rubric.length);
    const aiAllowed = task.aiUsagePolicy?.allowed?.trim() || DEFAULT_AI_USAGE_POLICY.allowed;
    const aiProhibited = task.aiUsagePolicy?.prohibited?.trim() || DEFAULT_AI_USAGE_POLICY.prohibited;
    const coreIdeaCombined = [task.coreIdeas2022, task.reconstructedCoreIdeas]
      .map((v) => v.trim())
      .filter(Boolean)
      .join('\n');
    const questionsCombined = [
      task.essentialQuestions.factual ? `[사실적] ${task.essentialQuestions.factual}` : '',
      task.essentialQuestions.conceptual ? `[개념적] ${task.essentialQuestions.conceptual}` : '',
      task.essentialQuestions.debatable ? `[토론적] ${task.essentialQuestions.debatable}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const taskFlowCombined = [task.taskDescription, task.taskSteps]
      .map((v) => v.trim())
      .filter(Boolean)
      .join('\n');
    const methodLabel = task.format === 'written' ? '서답형(서논술형)' : '구술형';

    return `
    <h4 class="task-heading">${taskLabels[idx] || `${idx + 1}`}. ${escapeHtml(task.title)} (${escapeHtml(methodLabel)} · 반영비율 ${escapeHtml(task.reflectionRatio || '25%')})</h4>
    <table>
      <tr>
        <th style="width:20%">핵심 아이디어</th>
        <td colspan="3">${escapeHtml(coreIdeaCombined)}</td>
      </tr>
      <tr>
        <th>핵심질문</th>
        <td colspan="3">${escapeHtml(questionsCombined)}</td>
      </tr>
      <tr>
        <th>교육과정<br/>성취기준</th>
        <td colspan="3">${matchedStandards
          .map((s) => `${escapeHtml(s.code)} ${escapeHtml(s.text)}`)
          .join('<br/>')}</td>
      </tr>
      <tr>
        <th rowspan="2">학습 내용 요소<br/>(지식, 기능, 태도)</th>
        <th style="width:27%">지식‧이해</th>
        <th style="width:27%">과정‧기능</th>
        <th style="width:26%">가치‧태도</th>
      </tr>
      <tr>
        <td>${escapeHtml(task.contentElements.knowledge)}</td>
        <td>${escapeHtml(task.contentElements.process)}</td>
        <td>${escapeHtml(task.contentElements.attitude)}</td>
      </tr>
      <tr>
        <th>수행과제<br/>흐름/단계</th>
        <td colspan="3">${escapeHtml(taskFlowCombined)}</td>
      </tr>
      <tr>
        <th>AI 활용</th>
        <td colspan="3">
          <strong>허용:</strong> ${escapeHtml(aiAllowed)}<br/>
          <strong>금지:</strong> ${escapeHtml(aiProhibited)}
        </td>
      </tr>
    </table>
    <table>
      <tr>
        <th rowspan="2" style="width:20%">평가요소별 배점<br/>(총 ${totalPoints}점)</th>
        ${task.rubric
          .map((r) => `<th style="width:${Math.floor(80 / rubricCount)}%">${escapeHtml(r.element)}</th>`)
          .join('')}
      </tr>
      <tr>
        ${task.rubric.map((r) => `<td class="center"><strong>${r.points}점</strong></td>`).join('')}
      </tr>
    </table>
    <table class="rubric-tbl">
      <tr>
        <th style="width:20%">평가 요소<br/>(배점)</th>
        <th style="width:10%">점수</th>
        <th style="width:70%">채점 기준</th>
      </tr>
      ${task.rubric
        .map((r) => {
          const scores =
            r.levelScores && r.levelScores.length === 4
              ? r.levelScores
              : computeDefaultLevelScores(r.points);
          return `
      <tr>
        <td rowspan="4" class="elem-cell">${escapeHtml(r.element)}<br/>(${r.points})</td>
        <td class="score-cell">${scores[0]}</td>
        <td>${escapeHtml(r.veryHigh)}</td>
      </tr>
      <tr>
        <td class="score-cell">${scores[1]}</td>
        <td>${escapeHtml(r.high)}</td>
      </tr>
      <tr>
        <td class="score-cell">${scores[2]}</td>
        <td>${escapeHtml(r.medium)}</td>
      </tr>
      <tr>
        <td class="score-cell">${scores[3]}</td>
        <td>${escapeHtml(r.low)}</td>
      </tr>`;
        })
        .join('')}
    </table>`;
  };

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(semester)} (${escapeHtml(subject.name)})과 평가 운영 계획 — ${escapeHtml(plan.title)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm 14mm 14mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Malgun Gothic', '맑은 고딕', 'Apple SD Gothic Neo', sans-serif;
    color: #111827;
    background: #f8fafc;
    margin: 0;
    padding: 0;
    font-size: 10.5pt;
    line-height: 1.5;
  }
  .toolbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: #1B365D;
    color: #ffffff;
    padding: 10px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 13px;
  }
  .toolbar button {
    background: #ffffff;
    color: #1B365D;
    border: none;
    border-radius: 8px;
    padding: 7px 14px;
    font-weight: 700;
    cursor: pointer;
    font-size: 12.5px;
  }
  .toolbar button:hover { background: #e0f2fe; }
  .sheet {
    max-width: 210mm;
    margin: 18px auto 36px;
    background: #ffffff;
    padding: 16mm 14mm;
    box-shadow: 0 2px 14px rgba(15, 23, 42, 0.08);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 10px;
    table-layout: fixed;
    word-break: keep-all;
    overflow-wrap: break-word;
  }
  th, td {
    border: 1px solid #334155;
    padding: 5px 8px;
    vertical-align: middle;
    font-size: 9.5pt;
  }
  th {
    background: #eef2f7;
    font-weight: 700;
    text-align: center;
    color: #0f172a;
  }
  td { text-align: left; }
  td.center { text-align: center; }
  .doc-title-tbl td {
    border: 2px solid #1B365D;
    background: #f1f5f9;
    text-align: center;
    font-size: 14pt;
    font-weight: 800;
    padding: 10px 12px;
    color: #0f172a;
    letter-spacing: -0.3px;
  }
  .sec-bar-tbl { margin-top: 14px; margin-bottom: 10px; }
  .sec-bar-tbl .num-cell {
    width: 38px;
    background: #1B365D;
    color: #ffffff;
    font-weight: 800;
    font-size: 12pt;
    text-align: center;
    border: 1.5px solid #1B365D;
  }
  .sec-bar-tbl .title-cell {
    background: #e2e8f0;
    color: #0f172a;
    font-weight: 800;
    font-size: 11.5pt;
    padding: 6px 12px;
    border: 1.5px solid #1B365D;
  }
  h3.sub-heading {
    font-size: 10.5pt;
    font-weight: 800;
    margin: 14px 0 6px;
    color: #0f172a;
  }
  h4.task-heading {
    font-size: 10pt;
    font-weight: 700;
    margin: 10px 0 6px;
    color: #1B365D;
  }
  p.body-line {
    margin: 2px 0;
    font-size: 9.5pt;
    line-height: 1.55;
  }
  .rubric-tbl th { background: #eef2f7; }
  .rubric-tbl td.elem-cell {
    text-align: center;
    font-weight: 700;
    background: #f8fafc;
  }
  .rubric-tbl td.score-cell {
    text-align: center;
    font-weight: 700;
  }
  .foot-note {
    margin-top: 18px;
    font-size: 8.5pt;
    color: #64748b;
    text-align: right;
  }
  @media print {
    body { background: #ffffff; }
    .toolbar { display: none !important; }
    .sheet {
      margin: 0;
      padding: 0;
      max-width: none;
      box-shadow: none;
    }
    table { page-break-inside: auto; }
    tr { page-break-inside: avoid; page-break-after: auto; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <div><strong>공식 평가 운영 계획 서식 미리보기</strong> — 인쇄(PDF 저장) 또는 전체 선택(Ctrl+A → Ctrl+C) 후 한글(HWP)에 붙여넣을 수 있습니다.</div>
    <button type="button" onclick="window.print()">인쇄 / PDF 저장</button>
  </div>

  <div class="sheet">
    <!-- 문서 제목 -->
    <table class="doc-title-tbl">
      <tr>
        <td>${escapeHtml(semester)} (${escapeHtml(subject.name)})과 평가 운영 계획</td>
      </tr>
    </table>

    <!-- 기본 정보 표 -->
    <table>
      <tr>
        <th style="width:16%">학교명</th>
        <th style="width:10%">학년</th>
        <th style="width:10%">학점(시수)</th>
        <th style="width:12%">성취도</th>
        <th style="width:34%">기준학급(수업 요일)</th>
        <th style="width:18%">지도교사</th>
      </tr>
      <tr>
        <td class="center">${escapeHtml(plan.schoolName)}</td>
        <td class="center">${escapeHtml(plan.grade)}</td>
        <td class="center">${escapeHtml(credits)}</td>
        <td class="center">${escapeHtml(scale)}</td>
        <td class="center">${escapeHtml(targetClasses)}</td>
        <td class="center">${escapeHtml(teacherName)}</td>
      </tr>
    </table>

    <!-- 1. 평가 계획 섹션 헤더 -->
    <table class="sec-bar-tbl">
      <tr>
        <td class="num-cell">1</td>
        <td class="title-cell">평가 계획</td>
      </tr>
    </table>

    <!-- 1. 평가 목적 및 평가 방향, 평가 방침 -->
    <h3 class="sub-heading">1. 평가 목적 및 평가 방향, 평가 방침</h3>
    ${renderLinesAsParagraphs(purposeText)}

    <!-- 2. 평가 개요 -->
    <h3 class="sub-heading">2. 평가 개요</h3>
    <table>
      <tr>
        <th style="width:22%">평가 유형</th>
        <td class="center" colspan="${activeTasks.length}"><strong>수행평가 (총 반영비율 ${escapeHtml(totalReflectionRatio)})</strong></td>
      </tr>
      <tr>
        <th>횟수/영역</th>
        ${activeTasks.map((t) => `<td class="center"><strong>${escapeHtml(t.title)}</strong></td>`).join('')}
      </tr>
      <tr>
        <th>평가 방법</th>
        ${activeTasks
          .map(
            (t) =>
              `<td class="center">${escapeHtml(t.format === 'written' ? '서답형(서논술형)' : '구술형')} (${escapeHtml(DOMAIN_LABELS[t.domain].label)})</td>`
          )
          .join('')}
      </tr>
      <tr>
        <th>영역 만점</th>
        ${activeTasks
          .map((t) => `<td class="center">${t.rubric.reduce((s, r) => s + (Number(r.points) || 0), 0)}점</td>`)
          .join('')}
      </tr>
      <tr>
        <th>반영 비율</th>
        ${activeTasks.map((t) => `<td class="center"><strong>${escapeHtml(t.reflectionRatio || '25%')}</strong></td>`).join('')}
      </tr>
      <tr>
        <th>교육과정 성취기준</th>
        ${activeTasks.map((t) => `<td class="center">${escapeHtml(t.achievementCodes.join(', '))}</td>`).join('')}
      </tr>
      <tr>
        <th>관련 대단원</th>
        ${activeTasks.map((t) => `<td class="center">${escapeHtml(t.unitName)}</td>`).join('')}
      </tr>
      <tr>
        <th>평가 시기</th>
        ${activeTasks.map((t) => `<td class="center">${escapeHtml(t.assessmentPeriod || '학기 중')}</td>`).join('')}
      </tr>
      <tr>
        <th>동점자 처리기준 순위</th>
        ${activeTasks.map((t, i) => `<td class="center">${escapeHtml(t.tieBreakerRank || `${i + 1}순위`)}</td>`).join('')}
      </tr>
      <tr>
        <th>분할점수 처리 방법</th>
        <td class="center" colspan="${activeTasks.length}">성취수준별 추정분할점수 (또는 고정분할점수)</td>
      </tr>
    </table>

    <!-- 3. 기준 성취율과 성취도 -->
    <h3 class="sub-heading">3. 기준 성취율과 성취도</h3>
    <p class="body-line">가. ${escapeHtml(subject.name)} 과목 성취도는 학업성적관리규정에 따라 산출한다.</p>
    <p class="body-line">나. 정기시험 및 수행평가의 반영비율 환산 점수의 합계(성취율)에 따라 다음과 같이 평정한다.</p>
    <table style="margin-top:6px;">
      <tr>
        <th style="width:16%">성취율</th>
        <td class="center">90%이상</td>
        <td class="center">80%이상 ~ 90%미만</td>
        <td class="center">70%이상 ~ 80%미만</td>
        <td class="center">60%이상 ~ 70%미만</td>
        <td class="center">40%이상 ~ 60%미만</td>
      </tr>
      <tr>
        <th>성취도</th>
        <td class="center"><strong>A</strong></td>
        <td class="center"><strong>B</strong></td>
        <td class="center"><strong>C</strong></td>
        <td class="center"><strong>D</strong></td>
        <td class="center"><strong>E</strong></td>
      </tr>
    </table>
    <p class="body-line">다. 최소 성취수준 보장에 관한 사항은 다음에 따른다.</p>
    <p class="body-line" style="padding-left:14px;">1) 최소 성취수준의 기준 성취율은 40%로 설정한다.</p>
    <p class="body-line" style="padding-left:14px;">2) 세부 사항은 학업성적관리위원회의 심의를 거쳐 학교장이 최종 결정한다.</p>
    <p class="body-line" style="padding-left:14px;">3) 최소 성취수준 미도달 예방 및 보충지도는 별도 계획에 의해 실시한다.</p>

    <!-- 4. 수행평가 세부 계획 -->
    <h3 class="sub-heading">4. 수행평가 세부 계획</h3>
    ${activeTasks.map((t, idx) => renderTaskDetailHtml(t, idx)).join('\n')}

    <!-- 5. 유의 사항 -->
    <h3 class="sub-heading">5. 유의 사항(결시자와 학적변동자 처리 기준 포함)</h3>
    ${renderLinesAsParagraphs(absenteeText)}

    <p class="foot-note">근거 교육과정: ${escapeHtml(subject.noticeRef)} · VocabMaster 교사 평가 설계·표준화 스튜디오</p>
  </div>
</body>
</html>`;
}

export function buildAssessmentHtmlDocument(plan: AssessmentDesignPlan): string {
  return buildOfficialEvalPlanHtmlDocument(plan);
}

export function buildAssessmentMarkdown(plan: AssessmentDesignPlan): string {
  const subject = CURRICULUM_SUBJECTS[plan.subjectId];
  const activeTasks = getActiveTasksFromPlan(plan);
  const totalRatioNum = activeTasks.reduce((s, t) => s + parsePercentNumber(t.reflectionRatio), 0);
  const totalReflectionRatio =
    totalRatioNum > 0 ? `${totalRatioNum}%` : plan.reflectionRatio?.trim() || '50%';
  const semester = plan.academicYearSemester?.trim() || '2026학년도 1학기';

  const taskSections = activeTasks.flatMap((task, idx) => {
    const matchedStandards = subject.standards.filter((s) => task.achievementCodes.includes(s.code));
    const totalPoints = task.rubric.reduce((sum, r) => sum + (Number(r.points) || 0), 0);
    const aiAllowed = task.aiUsagePolicy?.allowed?.trim() || DEFAULT_AI_USAGE_POLICY.allowed;
    const aiProhibited = task.aiUsagePolicy?.prohibited?.trim() || DEFAULT_AI_USAGE_POLICY.prohibited;
    const label = idx === 0 ? '가' : '나';
    return [
      `## ${idx + 2}. [${label}] ${task.title} (${FORMAT_LABELS[task.format].label} · 반영비율 ${task.reflectionRatio || '25%'})`,
      `- **영역 / 대단원 / 시기**: ${DOMAIN_LABELS[task.domain].label} / ${task.unitName} / ${task.assessmentPeriod || '학기 중'}`,
      `- **핵심 아이디어**: ${task.coreIdeas2022} / ${task.reconstructedCoreIdeas}`,
      `- **핵심질문**:`,
      `  - [사실적] ${task.essentialQuestions.factual}`,
      `  - [개념적] ${task.essentialQuestions.conceptual}`,
      `  - [토론적] ${task.essentialQuestions.debatable}`,
      `- **교육과정 성취기준**:`,
      ...matchedStandards.map((s) => `  - ${s.code} ${s.text}`),
      `- **학습 내용 요소**:`,
      `  - [지식·이해] ${task.contentElements.knowledge}`,
      `  - [과정·기능] ${task.contentElements.process}`,
      `  - [가치·태도] ${task.contentElements.attitude}`,
      `- **수행과제 흐름/단계**: ${task.taskDescription}`,
      `${task.taskSteps}`,
      `- **AI 활용**: 허용(${aiAllowed}) / 금지(${aiProhibited})`,
      '',
      `### 채점 기준표 (총 ${totalPoints}점)`,
      '| 평가 요소 (배점) | 점수 | 채점 기준 |',
      '|---|---:|---|',
      ...task.rubric.flatMap((r) => {
        const scores =
          r.levelScores && r.levelScores.length === 4
            ? r.levelScores
            : computeDefaultLevelScores(r.points);
        return [
          `| ${r.element} (${r.points}) | ${scores[0]} | ${r.veryHigh.replace(/\n/g, ' ')} |`,
          `| ↑ | ${scores[1]} | ${r.high.replace(/\n/g, ' ')} |`,
          `| ↑ | ${scores[2]} | ${r.medium.replace(/\n/g, ' ')} |`,
          `| ↑ | ${scores[3]} | ${r.low.replace(/\n/g, ' ')} |`,
        ];
      }),
      '',
    ];
  });

  const lines = [
    `# ${semester} (${subject.name})과 평가 운영 계획`,
    `- **학교명 / 학년 / 학점(시수) / 성취도**: ${plan.schoolName} / ${plan.grade} / ${plan.credits || '3'} / ${plan.achievementScale || '5단계'}`,
    `- **기준학급 / 지도교사 / 수행평가 총 반영비율**: ${plan.targetClasses || `${plan.grade} 전체`} / ${plan.teacherName || '담당교사'} / ${totalReflectionRatio}`,
    '',
    '## 1. 평가 목적 및 평가 방향, 평가 방침',
    plan.assessmentPurposeAndPolicy?.trim() || buildDefaultAssessmentPurpose(subject.name),
    '',
    ...taskSections,
    '## 유의 사항(결시자와 학적변동자 처리 기준 포함)',
    plan.absenteeAndNotes?.trim() ||
      buildDefaultAbsenteeNotes(activeTasks.map((t) => t.title).join(', ')),
  ];

  return lines.join('\n');
}
