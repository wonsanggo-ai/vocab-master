import {
  CURRICULUM_SUBJECTS,
  DOMAIN_LABELS,
  FORMAT_LABELS,
} from '../data/curriculumData';
import type {
  AssessmentDesignPlan,
  AssessmentFormat,
  CurriculumSubjectId,
  LanguageDomain,
  LessonPlanRow,
  RubricCriterion,
  SchoolLevel,
} from '../types';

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
  rubric?: Array<{
    element?: string;
    points?: number;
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
  "taskSteps": "1) ...\n2) ...\n3) ...\n4) ... 형태의 단계별 수행 절차",
  "rubric": [
    {
      "element": "평가 요소명",
      "points": 40,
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
    ? parsed.rubric.map((r, i) => ({
        id: `ai-rub-${Date.now()}-${i}`,
        element: String(r.element || `평가 요소 ${i + 1}`),
        points: Number(r.points) || 25,
        veryHigh: String(r.veryHigh || ''),
        high: String(r.high || ''),
        medium: String(r.medium || ''),
        low: String(r.low || ''),
      }))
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

  return {
    schoolLevel: req.schoolLevel,
    subjectId: req.subjectId,
    schoolName: req.schoolName || '대구미래학교',
    grade: req.grade || subject.defaultGrade,
    domain: req.domain,
    format: req.format,
    title: parsed.title || req.topic || '영어과 수행평가 설계',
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

export function buildAssessmentHtmlDocument(plan: AssessmentDesignPlan): string {
  const subject = CURRICULUM_SUBJECTS[plan.subjectId];
  const matchedStandards = subject.standards.filter((s) =>
    plan.achievementCodes.includes(s.code)
  );
  const totalPoints = plan.rubric.reduce((sum, r) => sum + (Number(r.points) || 0), 0);

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(plan.title)} — 대구미래역량교육과정 평가 설계서</title>
<style>
  body { font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif; color: #1e293b; max-width: 960px; margin: 24px auto; padding: 0 20px; line-height: 1.55; font-size: 13px; }
  h1 { font-size: 20px; color: #1B365D; border-bottom: 2px solid #1B365D; padding-bottom: 8px; margin-bottom: 16px; }
  h2 { font-size: 15px; color: #005596; margin: 22px 0 8px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; vertical-align: top; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; color: #1B365D; }
  .meta-th { width: 15%; text-align: center; }
  .center { text-align: center; }
  .note { font-size: 11px; color: #64748b; margin-top: 24px; text-align: right; }
</style>
</head>
<body>
  <h1>교수·학습 및 평가 운영 계획 설계서 — ${escapeHtml(plan.title)}</h1>
  <table>
    <tr>
      <th class="meta-th">학교명</th><td>${escapeHtml(plan.schoolName)}</td>
      <th class="meta-th">학년</th><td>${escapeHtml(plan.grade)}</td>
      <th class="meta-th">과목</th><td>${escapeHtml(subject.name)}</td>
    </tr>
    <tr>
      <th class="meta-th">영역(기능)</th><td>${escapeHtml(DOMAIN_LABELS[plan.domain].label)}</td>
      <th class="meta-th">평가 유형</th><td>${escapeHtml(FORMAT_LABELS[plan.format].label)}</td>
      <th class="meta-th">단원명</th><td>${escapeHtml(plan.unitName)}</td>
    </tr>
    <tr>
      <th class="meta-th">핵심 목표 역량</th><td colspan="5">${escapeHtml(plan.competencies.join(', '))}</td>
    </tr>
  </table>

  <h2>1. 학습목표 및 평가 계획</h2>
  <table>
    <tr><th style="width:18%">2022 핵심 아이디어</th><td>${escapeHtml(plan.coreIdeas2022)}</td></tr>
    <tr><th>재구성된 핵심 아이디어</th><td>${escapeHtml(plan.reconstructedCoreIdeas)}</td></tr>
    <tr><th>핵심 개념 / 수행지시어</th><td><strong>핵심 개념:</strong> ${escapeHtml(plan.coreConcepts.join(', '))}<br/><strong>수행지시어:</strong> ${escapeHtml(plan.commandTerms.join(', '))}</td></tr>
    <tr><th>핵심 질문</th><td><strong>[사실적]</strong> ${escapeHtml(plan.essentialQuestions.factual)}<br/><strong>[개념적]</strong> ${escapeHtml(plan.essentialQuestions.conceptual)}<br/><strong>[토론적]</strong> ${escapeHtml(plan.essentialQuestions.debatable)}</td></tr>
    <tr><th>교육과정 성취기준</th><td>${matchedStandards.map((s) => `${escapeHtml(s.code)} ${escapeHtml(s.text)}`).join('<br/>')}</td></tr>
    <tr><th>학습 내용 요소</th><td><strong>[지식·이해]</strong> ${escapeHtml(plan.contentElements.knowledge)}<br/><strong>[과정·기능]</strong> ${escapeHtml(plan.contentElements.process)}<br/><strong>[가치·태도]</strong> ${escapeHtml(plan.contentElements.attitude)}</td></tr>
    <tr><th>수행과제 및 절차</th><td><strong>${escapeHtml(plan.taskDescription)}</strong><br/><br/>${escapeHtml(plan.taskSteps)}</td></tr>
  </table>

  <h2>2. 채점 기준표 (총 ${totalPoints}점)</h2>
  <table>
    <tr>
      <th style="width:16%">평가 요소 (배점)</th>
      <th style="width:21%">매우 높음 (정확하게)</th>
      <th style="width:21%">높음 (대체로)</th>
      <th style="width:21%">보통 (부분적으로)</th>
      <th style="width:21%">낮음 (제한적으로)</th>
    </tr>
    ${plan.rubric
      .map(
        (r) => `<tr>
      <td><strong>${escapeHtml(r.element)}</strong><br/>(${r.points}점)</td>
      <td>${escapeHtml(r.veryHigh)}</td>
      <td>${escapeHtml(r.high)}</td>
      <td>${escapeHtml(r.medium)}</td>
      <td>${escapeHtml(r.low)}</td>
    </tr>`
      )
      .join('')}
  </table>

  <h2>3. 차시별 교수·학습-평가 연계 계획</h2>
  <table>
    <tr>
      <th style="width:12%" class="center">차시</th>
      <th style="width:22%">평가 유형 및 수업 방법</th>
      <th>수업·평가 연계 주안점 (형성평가·피드백·개별화 전략)</th>
    </tr>
    ${plan.lessonPlans
      .map(
        (l) => `<tr>
      <td class="center"><strong>${escapeHtml(l.session)}</strong></td>
      <td>${escapeHtml(l.methods)}</td>
      <td>${escapeHtml(l.focus)}</td>
    </tr>`
      )
      .join('')}
  </table>

  <p class="note">근거 교육과정: ${escapeHtml(subject.noticeRef)} · VocabMaster 평가 설계 도구 생성</p>
</body>
</html>`;
}

export function buildAssessmentMarkdown(plan: AssessmentDesignPlan): string {
  const subject = CURRICULUM_SUBJECTS[plan.subjectId];
  const matchedStandards = subject.standards.filter((s) =>
    plan.achievementCodes.includes(s.code)
  );
  const totalPoints = plan.rubric.reduce((sum, r) => sum + (Number(r.points) || 0), 0);

  const lines = [
    `# ${plan.title}`,
    `- **학교 / 학년 / 과목**: ${plan.schoolName} / ${plan.grade} / ${subject.name}`,
    `- **영역(기능) / 평가 유형**: ${DOMAIN_LABELS[plan.domain].label} / ${FORMAT_LABELS[plan.format].label}`,
    `- **단원명**: ${plan.unitName}`,
    `- **핵심 목표 역량**: ${plan.competencies.join(', ')}`,
    `- **핵심 개념**: ${plan.coreConcepts.join(', ')} | **수행지시어**: ${plan.commandTerms.join(', ')}`,
    '',
    '## 1. 학습목표 및 평가 계획',
    `- **2022 핵심 아이디어**: ${plan.coreIdeas2022}`,
    `- **재구성된 핵심 아이디어**: ${plan.reconstructedCoreIdeas}`,
    `- **핵심 질문**:`,
    `  - [사실적] ${plan.essentialQuestions.factual}`,
    `  - [개념적] ${plan.essentialQuestions.conceptual}`,
    `  - [토론적] ${plan.essentialQuestions.debatable}`,
    `- **성취기준**:`,
    ...matchedStandards.map((s) => `  - ${s.code} ${s.text}`),
    `- **학습 내용 요소**:`,
    `  - [지식·이해] ${plan.contentElements.knowledge}`,
    `  - [과정·기능] ${plan.contentElements.process}`,
    `  - [가치·태도] ${plan.contentElements.attitude}`,
    `- **수행과제**: ${plan.taskDescription}`,
    `${plan.taskSteps}`,
    '',
    `## 2. 채점 기준표 (총 ${totalPoints}점)`,
    '| 평가 요소(배점) | 매우 높음 | 높음 | 보통 | 낮음 |',
    '|---|---|---|---|---|',
    ...plan.rubric.map(
      (r) =>
        `| ${r.element} (${r.points}점) | ${r.veryHigh.replace(/\n/g, ' ')} | ${r.high.replace(/\n/g, ' ')} | ${r.medium.replace(/\n/g, ' ')} | ${r.low.replace(/\n/g, ' ')} |`
    ),
    '',
    '## 3. 차시별 교수·학습-평가 연계 계획',
    '| 차시 | 평가 유형 및 수업 방법 | 수업·평가 연계 주안점 |',
    '|---|---|---|',
    ...plan.lessonPlans.map(
      (l) =>
        `| ${l.session} | ${l.methods.replace(/\n/g, ' ')} | ${l.focus.replace(/\n/g, ' ')} |`
    ),
  ];

  return lines.join('\n');
}
