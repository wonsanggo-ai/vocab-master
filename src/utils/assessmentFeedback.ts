import { CURRICULUM_SUBJECTS } from '../data/curriculumData';
import type {
  AssessmentDesignPlan,
  AssessmentFormat,
  PerformanceTaskSection,
  RubricCriterion,
  StandardizationSession,
} from '../types';

export type DesignStepNumber = 1 | 2 | 3 | 4 | 5;

export interface FeedbackItem {
  id: string;
  step: DesignStepNumber;
  severity: 'pass' | 'tip' | 'warn';
  title: string;
  detail: string;
  curriculumRef?: string;
}

export interface StepDiagnosticSummary {
  step: DesignStepNumber;
  label: string;
  shortLabel: string;
  score: number;
  status: 'complete' | 'in_progress' | 'needs_attention';
  items: FeedbackItem[];
  nextActionHint: string;
}

export interface RubricCriterionCheck {
  criterionId: string;
  element: string;
  hasDescendingScores: boolean;
  hasFourLevelQualifiers: boolean;
  taughtInLessons: boolean;
  note: string;
}

export interface PlanDiagnosticReport {
  overallScore: number;
  gradeLabel: string;
  steps: Record<DesignStepNumber, StepDiagnosticSummary>;
  recommendedConceptsFromStandards: string[];
  recommendedCommandTerms: string[];
  missingWheretoCodes: string[];
  rubricChecks: RubricCriterionCheck[];
}

export interface TeacherBiasStat {
  teacherName: string;
  avgScore: number;
  deltaFromMean: number;
  tendencyLabel: '엄격 경향' | '관대 경향' | '평균 부합';
}

export interface SampleDisagreementInfo {
  sampleId: string;
  sampleLabel: string;
  spread: number;
  maxGapCriterion: string;
  maxCriterionSpread: number;
  hasConsensusNote: boolean;
}

export interface StandardizationDiagnosticReport {
  overallScore: number;
  specCompletionPct: number;
  bandNoteCount: number;
  coveredBands: Array<'veryHigh' | 'high' | 'medium' | 'low'>;
  missingBands: Array<'veryHigh' | 'high' | 'medium' | 'low'>;
  teacherBiasStats: TeacherBiasStat[];
  sampleDisagreements: SampleDisagreementInfo[];
  items: Array<{
    id: string;
    severity: 'pass' | 'tip' | 'warn';
    title: string;
    detail: string;
    curriculumRef?: string;
  }>;
}

function parsePercent(ratio: string | undefined): number {
  const m = String(ratio || '').match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 0;
}

function getActiveTask(plan: AssessmentDesignPlan, format: AssessmentFormat): PerformanceTaskSection {
  if (format === 'written' && plan.writtenTask) return plan.writtenTask;
  if (format === 'oral' && plan.oralTask) return plan.oralTask;
  return {
    enabled: true,
    format,
    domain: plan.domain,
    title: plan.title,
    unitName: plan.unitName,
    reflectionRatio: plan.reflectionRatio || '25%',
    assessmentPeriod: plan.assessmentPeriod || '',
    achievementCodes: plan.achievementCodes,
    coreIdeas2022: plan.coreIdeas2022,
    reconstructedCoreIdeas: plan.reconstructedCoreIdeas,
    essentialQuestions: plan.essentialQuestions,
    contentElements: plan.contentElements,
    taskDescription: plan.taskDescription,
    taskSteps: plan.taskSteps,
    aiUsagePolicy: plan.aiUsagePolicy || { allowed: '', prohibited: '' },
    rubric: plan.rubric,
  };
}

function deriveStatus(score: number, items: FeedbackItem[]): 'complete' | 'in_progress' | 'needs_attention' {
  const hasWarn = items.some((i) => i.severity === 'warn');
  if (score >= 82 && !hasWarn) return 'complete';
  if (score < 50) return 'needs_attention';
  return 'in_progress';
}

function checkCriterionQualifiers(r: RubricCriterion): boolean {
  const vh = r.veryHigh || '';
  const hi = r.high || '';
  const md = r.medium || '';
  const lo = r.low || '';
  const vhOk = /정확|충분|일관|능숙|다양|효과적/.test(vh);
  const hiOk = /대체로|비교적/.test(hi);
  const mdOk = /부분적|일부|어느 정도|기본/.test(md);
  const loOk = /제한적|미흡|어려움/.test(lo);
  return [vhOk, hiOk, mdOk, loOk].filter(Boolean).length >= 3;
}

function checkCriterionTaughtInLessons(element: string, lessonText: string): boolean {
  const lowerElem = element.toLowerCase();
  if (/내용|구성|조직/.test(lowerElem)) {
    return /구조|구성|개요|조직|세부|근거|주제문|도입|전개|oreo|raft|t\.a\.p|초고|초안/.test(lessonText);
  }
  if (/발음|억양/.test(lowerElem)) {
    return /발음|억양|강세|녹음|녹화|휴지|말하기|구술|발표/.test(lessonText);
  }
  if (/상호작용/.test(lowerElem)) {
    return /질문|질의|응답|상호작용|대화|토론|인터뷰|비언어|청중|동료/.test(lessonText);
  }
  if (/어휘|문법|언어\s*사용|언어\s*형식|표기/.test(lowerElem)) {
    return /어휘|단어|문법|구문|표현|교정|editing|문장부호|대소문자|표기|점검/.test(lessonText);
  }
  if (/맥락|개념적\s*이해|갈래|격식|어조/.test(lowerElem)) {
    return /맥락|목적|대상|청중|독자|갈래|유형|격식|어조|raft|t\.a\.p|grasps/.test(lessonText);
  }
  if (/전략/.test(lowerElem)) {
    return /전략|점검|수정|피드백|요약|추측|메모|우회/.test(lessonText);
  }
  return lessonText.trim().length > 30;
}

export function evaluateAssessmentPlan(
  plan: AssessmentDesignPlan,
  activeFormat: AssessmentFormat
): PlanDiagnosticReport {
  const subject = CURRICULUM_SUBJECTS[plan.subjectId];
  const task = getActiveTask(plan, activeFormat);
  const matchedStandards = subject.standards.filter((s) => task.achievementCodes.includes(s.code));

  // Auto-derive recommended concepts & command terms from selected standards + format
  const conceptSet = new Set<string>();
  matchedStandards.forEach((s) => s.concepts.forEach((c) => conceptSet.add(c)));
  const recommendedConceptsFromStandards = Array.from(conceptSet);

  const recommendedCommandTerms =
    activeFormat === 'oral'
      ? plan.schoolLevel === 'high'
        ? ['묘사하다', '설명하다', '전달하다', '상호작용하다']
        : ['제시하다', '묘사하다', '설명하다', '조직하다', '활용하다']
      : plan.schoolLevel === 'high'
      ? ['조직하다', '주장하다', '설명하다', '요약하다', '활용하다']
      : ['조직하다', '제시하다', '설명하다', '주장하다', '활용하다'];

  // =========================================================
  // STEP 1: 기본 정보 · 성취기준 · 역량 · 핵심개념 · 수행지시어
  // =========================================================
  const step1Items: FeedbackItem[] = [];
  let step1Score = 0;

  if (task.title.trim().length >= 3 && task.unitName.trim().length >= 2) {
    step1Score += 20;
    step1Items.push({
      id: 's1-meta-ok',
      step: 1,
      severity: 'pass',
      title: '수행평가 영역명 및 단원명 설정 완료',
      detail: `"${task.title}" (${task.unitName}) 과제의 기본 정체성이 명확합니다.`,
    });
  } else {
    step1Items.push({
      id: 's1-meta-missing',
      step: 1,
      severity: 'warn',
      title: '수행평가 영역명과 관련 대단원을 입력해 주세요',
      detail: '예: "청소년 의견 에세이 작성하기" / 단원명 "Make Your Voice Heard"처럼 수행 산출물이 드러나는 제목을 권장합니다.',
    });
  }

  if (matchedStandards.length === 0) {
    step1Items.push({
      id: 's1-std-none',
      step: 1,
      severity: 'warn',
      title: '연계 성취기준이 선택되지 않았습니다',
      detail: `${subject.name} 성취기준 중 이 과제에서 학생이 도달할 성취기준을 2~5개 선택해 주세요.`,
      curriculumRef: '대구미래역량교육과정 Ⅳ-3. 성취기준에 근거한 평가',
    });
  } else if (matchedStandards.length > 6) {
    step1Score += 20;
    step1Items.push({
      id: 's1-std-too-many',
      step: 1,
      severity: 'tip',
      title: `성취기준이 다소 많습니다 (${matchedStandards.length}개 선택됨)`,
      detail: '단일 수행평가 영역에 성취기준이 너무 많으면 채점 기준표의 초점이 흐려질 수 있습니다. 핵심 성취기준 2~5개로 압축하는 것을 권장합니다.',
      curriculumRef: '대구미래역량교육과정 Ⅱ-4. 내용 체계 및 성취기준',
    });
  } else {
    step1Score += 30;
    step1Items.push({
      id: 's1-std-ok',
      step: 1,
      severity: 'pass',
      title: `성취기준 ${matchedStandards.length}개 적정 선정`,
      detail: `선택 성취기준(${matchedStandards.map((s) => s.code).join(', ')})이 평가 준거로 명확히 설정되었습니다.`,
      curriculumRef: '대구미래역량교육과정 Ⅱ-4. 성취기준',
    });
  }

  // Check value/attitude standard standalone rule (중학교 p.29)
  const hasAttitudeOnly =
    matchedStandards.length > 0 && matchedStandards.every((s) => s.category === '가치·태도');
  const hasProductionStd = matchedStandards.some((s) => s.domain === 'production');
  if (hasAttitudeOnly) {
    step1Items.push({
      id: 's1-attitude-only',
      step: 1,
      severity: 'warn',
      title: '가치·태도 성취기준은 다른 성취기준과 연계하여 평가해야 합니다',
      detail:
        '교육과정 지침상 가치·태도 성취기준은 단독 평가보다 핵심 개념을 다루는 지식·이해 또는 과정·기능 성취기준과 통합하여 수행·자기·동료평가로 운영합니다.',
      curriculumRef: '중학교 영어과 Ⅱ-4 (p.29) 성취기준 적용 지침',
    });
  } else if (matchedStandards.length > 0 && !hasProductionStd) {
    step1Items.push({
      id: 's1-prod-check',
      step: 1,
      severity: 'tip',
      title: '이해(듣기·읽기) 중심 과제인지 확인해 보세요',
      detail: `현재 이해 영역 성취기준만 선택되어 있습니다. ${
        activeFormat === 'written' ? '서술·논술 산출물' : '구술 발표·상호작용'
      } 비중이 크다면 표현 영역 성취기준도 함께 연계해 보세요.`,
      curriculumRef: '대구미래역량교육과정 Ⅰ-2. 이해와 표현의 통합',
    });
  } else if (matchedStandards.length > 0) {
    step1Score += 10;
  }

  // Core Concepts & Competencies alignment
  const missingLinkedConcepts = recommendedConceptsFromStandards.filter(
    (c) => !plan.coreConcepts.includes(c)
  );
  if (plan.competencies.length >= 1 && plan.coreConcepts.length >= 2) {
    step1Score += 20;
    if (missingLinkedConcepts.length > 0) {
      step1Items.push({
        id: 's1-concept-link',
        step: 1,
        severity: 'tip',
        title: '선택한 성취기준과 직결되는 핵심 개념 추천',
        detail: `선택하신 성취기준에는 [${missingLinkedConcepts.join(', ')}] 개념이 포함되어 있습니다. 단원 초점에 맞다면 핵심 개념에 함께 추가해 보세요.`,
        curriculumRef: '대구미래역량교육과정 Ⅱ-1. 핵심 개념',
      });
    } else {
      step1Items.push({
        id: 's1-concept-ok',
        step: 1,
        severity: 'pass',
        title: '대구미래역량 및 성취기준 연계 핵심 개념 일치',
        detail: `목표 역량(${plan.competencies.join(', ')})과 핵심 개념(${plan.coreConcepts.join(', ')})이 유기적으로 연결되어 있습니다.`,
      });
    }
  } else {
    step1Items.push({
      id: 's1-concept-missing',
      step: 1,
      severity: 'warn',
      title: '대구미래역량(1개 이상)과 영어과 핵심 개념(2개 이상)을 선택해 주세요',
      detail: '개념 기반 교육과정에서는 2개 이상의 핵심 개념 간 관계를 탐구하여 일반화된 핵심 아이디어에 도달하도록 설계합니다.',
      curriculumRef: '대구미래역량교육과정 Ⅳ-1. 개념적 이해 중심 교수 접근',
    });
  }

  // Command terms check
  const matchedCmdCount = plan.commandTerms.filter((t) => recommendedCommandTerms.includes(t)).length;
  if (plan.commandTerms.length >= 2 && matchedCmdCount >= 1) {
    step1Score += 20;
    if (
      activeFormat === 'oral' &&
      plan.schoolLevel === 'high' &&
      !plan.commandTerms.includes('상호작용하다')
    ) {
      step1Items.push({
        id: 's1-oral-interact-tip',
        step: 1,
        severity: 'tip',
        title: '구술형 평가에 [상호작용하다(interact)] 수행 지시어 검토 권장',
        detail: '공통영어 구술형 평가에서는 일방적 발표를 넘어 청중·교사의 질문에 반응하며 의미를 조정하는 상호작용 역량을 강조합니다.',
        curriculumRef: '고등학교 공통영어1·2 Ⅱ-5 수행 지시어 (p.25) & 부록 5 (p.106)',
      });
    } else {
      step1Items.push({
        id: 's1-cmd-ok',
        step: 1,
        severity: 'pass',
        title: '평가 유형에 부합하는 수행 지시어 선정',
        detail: `선택된 수행 지시어(${plan.commandTerms.join(', ')})가 학생이 수행할 인지적·표현적 동사를 명확히 안내합니다.`,
        curriculumRef: '대구미래역량교육과정 수행 지시어 (중 p.30 / 고 p.25)',
      });
    }
  } else {
    step1Items.push({
      id: 's1-cmd-missing',
      step: 1,
      severity: 'warn',
      title: '수행 지시어를 2개 이상 선택해 주세요',
      detail: `${
        activeFormat === 'oral' ? '구술형' : '서답형'
      } 평가에는 [${recommendedCommandTerms.join(', ')}] 등의 수행 지시어가 적합합니다.`,
      curriculumRef: '대구미래역량교육과정 수행 지시어',
    });
  }

  // =========================================================
  // STEP 2: 핵심 아이디어 · 재구성된 핵심 아이디어 · 3층위 핵심 질문 · 전이 목표
  // =========================================================
  const step2Items: FeedbackItem[] = [];
  let step2Score = 0;

  if (task.coreIdeas2022.trim().length >= 15) {
    step2Score += 20;
  } else {
    step2Items.push({
      id: 's2-core2022',
      step: 2,
      severity: 'warn',
      title: '2022 개정 영어과 핵심 아이디어를 입력해 주세요',
      detail: '우측/상단의 [교육과정 부록 1 스캐폴딩 카드]를 참고하여 이해 또는 표현 영역의 핵심 아이디어를 선택·작성해 보세요.',
      curriculumRef: '대구미래역량교육과정 Ⅱ-2. 핵심 아이디어',
    });
  }

  const reconText = task.reconstructedCoreIdeas.trim();
  const usedConceptsInRecon = plan.coreConcepts.filter((c) => reconText.includes(c));
  if (reconText.length >= 15) {
    step2Score += 25;
    if (usedConceptsInRecon.length >= 2) {
      step2Score += 10;
      step2Items.push({
        id: 's2-recon-ok',
        step: 2,
        severity: 'pass',
        title: `핵심 개념 간 관계가 드러나는 개념 일반화 진술 우수`,
        detail: `재구성된 핵심 아이디어에 선택한 핵심 개념(${usedConceptsInRecon.join(', ')})이 자연스럽게 결합되어 있습니다.`,
        curriculumRef: '대구미래역량교육과정 부록 1. 재구성된 핵심 아이디어',
      });
    } else {
      step2Items.push({
        id: 's2-recon-concept-tip',
        step: 2,
        severity: 'tip',
        title: '재구성된 핵심 아이디어에 선택한 핵심 개념어를 직접 녹여 보세요',
        detail: `1단계에서 선택한 핵심 개념(${
          plan.coreConcepts.slice(0, 4).join(', ') || '목적, 대상, 맥락, 구조'
        }) 중 2개 이상을 연결하여 "~을 고려하여 ~하면 의미를 효과적으로 전달할 수 있다" 형태의 일반화 문장으로 진술하면 수업과 평가의 초점이 더욱 선명해집니다.`,
        curriculumRef: '대구미래역량교육과정 Ⅳ-1. 개념의 일반화 (고 p.29 / 중 p.34)',
      });
    }
  } else {
    step2Items.push({
      id: 's2-recon-missing',
      step: 2,
      severity: 'warn',
      title: '재구성된 핵심 아이디어(개념 일반화 문장)를 작성해 주세요',
      detail: '단순 단원 주제가 아니라 시공간을 넘어 전이 가능한 원리 문장(예: "목적과 대상, 맥락을 고려하여 구조를 조직하면 설득력 있게 소통할 수 있다")으로 작성합니다.',
      curriculumRef: '대구미래역량교육과정 Ⅱ-2. 핵심 아이디어 재구성',
    });
  }

  const eq = task.essentialQuestions;
  const fOk = eq.factual.trim().length >= 8;
  const cOk = eq.conceptual.trim().length >= 8;
  const dOk = eq.debatable.trim().length >= 8;
  const eqCount = [fOk, cOk, dOk].filter(Boolean).length;

  if (eqCount === 3) {
    step2Score += 30;
    const allHaveQuestionMark =
      eq.factual.includes('?') && eq.conceptual.includes('?') && eq.debatable.includes('?');
    if (!allHaveQuestionMark) {
      step2Items.push({
        id: 's2-eq-qmark',
        step: 2,
        severity: 'tip',
        title: '핵심 질문은 학생의 탐구를 여는 의문문(?) 형태로 다듬어 보세요',
        detail: '평서문 형태보다 "~은 어떤 영향을 주는가?", "~은 항상 필요한가?"와 같은 질문 형태가 학생 주도적 탐구를 효과적으로 자극합니다.',
        curriculumRef: '대구미래역량교육과정 Ⅱ-2. 핵심 질문 (고 p.19 / 중 p.24)',
      });
    } else {
      step2Items.push({
        id: 's2-eq-ok',
        step: 2,
        severity: 'pass',
        title: '사실적 · 개념적 · 토론적 3층위 핵심 질문 설계 완료',
        detail: '지식 확인(사실적)에서 개념 관계 탐구(개념적), 가치·관점 성찰(토론적)로 이어지는 사고의 사다리가 잘 갖춰졌습니다.',
        curriculumRef: '대구미래역량교육과정 부록 1. 핵심 질문 예시',
      });
    }
  } else {
    step2Score += eqCount * 8;
    const missingLabels = [
      !fOk ? '사실적 질문' : '',
      !cOk ? '개념적 질문' : '',
      !dOk ? '토론적(논쟁적) 질문' : '',
    ].filter(Boolean);
    step2Items.push({
      id: 's2-eq-missing',
      step: 2,
      severity: 'warn',
      title: `핵심 질문 미작성 항목: ${missingLabels.join(', ')}`,
      detail: '대구미래역량교육과정에서는 사실적·개념적·토론적(논쟁적) 세 층위의 질문으로 깊이 있는 탐구 수업을 이끌도록 안내합니다.',
      curriculumRef: '대구미래역량교육과정 Ⅱ-2. 핵심 질문',
    });
  }

  if ((plan.transferGoal || '').trim().length >= 15) {
    step2Score += 15;
  } else {
    step2Items.push({
      id: 's2-transfer-tip',
      step: 2,
      severity: 'tip',
      title: '전이 목표(Transfer Goal)를 구체화해 보세요',
      detail: '이 단원 학습 후 학생이 교실 밖 실제 삶의 새로운 상황에서 스스로 영어를 어떻게 활용할 수 있는지 한 문장으로 명시하면 과제의 방향이 뚜렷해집니다.',
    });
  }

  // =========================================================
  // STEP 3: 학습 내용 요소(3범주) · 실제적 수행과제 · 과정중심 단계 · AI 윤리
  // =========================================================
  const step3Items: FeedbackItem[] = [];
  let step3Score = 0;

  const ce = task.contentElements;
  const kOk = ce.knowledge.trim().length >= 10;
  const pOk = ce.process.trim().length >= 10;
  const aOk = ce.attitude.trim().length >= 8;

  if (kOk && pOk && aOk) {
    step3Score += 30;
    const hasBothLangAndContext =
      /언어|문법|어휘|표현|갈래|담화/.test(ce.knowledge) &&
      /맥락|소재|문화|상황|일상|사회|진로|환경/.test(ce.knowledge);
    if (hasBothLangAndContext) {
      step3Items.push({
        id: 's3-ce-ok',
        step: 3,
        severity: 'pass',
        title: '지식·이해(언어+맥락) · 과정·기능 · 가치·태도 3범주 정합 우수',
        detail: '대구미래역량교육과정 내용 체계의 세 범주가 균형 있게 반영되었습니다.',
        curriculumRef: '대구미래역량교육과정 Ⅱ-4. 내용 요소 (고 p.21 / 중 p.26)',
      });
    } else {
      step3Items.push({
        id: 's3-ce-context-tip',
        step: 3,
        severity: 'tip',
        title: '[지식·이해]에 [언어] 요소와 [맥락(별표 1 소재)] 요소를 함께 명시해 보세요',
        detail: '교육과정 내용 체계표에서는 지식·이해를 [언어](갈래·의사소통기능·문법·어휘)와 [맥락](별표 1 소재·문화·상황)으로 구분하여 제시합니다.',
        curriculumRef: '대구미래역량교육과정 Ⅱ-4. 내용 체계표 & [별표 1] 소재',
      });
    }
  } else {
    step3Score += [kOk, pOk, aOk].filter(Boolean).length * 8;
    step3Items.push({
      id: 's3-ce-missing',
      step: 3,
      severity: 'warn',
      title: '학습 내용 요소 3범주(지식·이해 / 과정·기능 / 가치·태도)를 모두 채워 주세요',
      detail: '성취기준은 두 범주 이상의 내용 요소를 정합하여 진술되므로, 세 범주의 학습 요소를 고르게 설계해야 수업과 평가가 연결됩니다.',
      curriculumRef: '대구미래역량교육과정 Ⅱ-4. 내용 요소',
    });
  }

  const desc = task.taskDescription.trim();
  const stepsText = task.taskSteps.trim();
  if (desc.length >= 25) {
    step3Score += 25;
    const hasAudienceOrContext =
      /독자|청중|대상|맥락|상황|외국인|교류|친구|신문|캠페인|지역|학교|소속|역할|audience|role|grasps|raft|t\.a\.p/i.test(
        desc
      );
    const hasGenre =
      /에세이|저널|일기|편지|이메일|기사|보고서|안내문|연설|발표|인터뷰|토론|역할극|스토리|포스터|슬라이드|갈래|text type/i.test(
        desc
      );
    const hasRoteRisk = /단순\s*암기|외워서\s*쓰기|그대로\s*암송|본문\s*외우기/.test(desc);

    if (hasRoteRisk) {
      step3Items.push({
        id: 's3-rote-warn',
        step: 3,
        severity: 'warn',
        title: '단순 암기 재생형 과제는 지양해야 합니다',
        detail: '교육과정 평가 원리에서는 단편적 지식이나 본문 단순 암기를 조장하는 평가를 지양하고, 배운 내용을 새로운 맥락에 적용하는 직접 수행평가를 권장합니다.',
        curriculumRef: '고등학교 공통영어1·2 Ⅳ-3 평가 원리 (p.36)',
      });
    } else if (hasAudienceOrContext && hasGenre) {
      step3Score += 10;
      step3Items.push({
        id: 's3-authentic-ok',
        step: 3,
        severity: 'pass',
        title: '실제적 삶의 맥락(대상·상황·갈래)이 살아있는 직접 수행과제',
        detail: '예상 독자/청중과 텍스트 갈래가 구체적으로 제시되어 학생의 실질적인 의사소통 수행 능력을 타당하게 평가할 수 있습니다.',
        curriculumRef: '대구미래역량교육과정 Ⅱ-3. 삶의 맥락에 기반한 교수·학습',
      });
    } else {
      step3Items.push({
        id: 's3-authentic-tip',
        step: 3,
        severity: 'tip',
        title: '수행과제에 예상 독자/청중(Audience)과 텍스트 갈래(Format)를 더 구체화해 보세요',
        detail: 'GRASPS 또는 RAFTs 모형 버튼을 활용해 "누구에게(대상), 어떤 상황·목적에서, 어떤 갈래의 글/말로 전달하는지"를 명시하면 채점 기준표의 [맥락/개념적 이해] 요소와 직결됩니다.',
        curriculumRef: '대구미래역량교육과정 부록 5·6 (T.A.P. / RAFTs / GRASPS)',
      });
    }

    if (
      activeFormat === 'oral' &&
      !/질문|질의|응답|상호작용|대화|토론|인터뷰|반응/.test(`${desc} ${stepsText}`)
    ) {
      step3Items.push({
        id: 's3-oral-qa-tip',
        step: 3,
        severity: 'tip',
        title: '구술형 과제에 교사·동료 후속 질의응답(상호작용) 절차 추가 권장',
        detail: '말하기 일반적 채점 기준표의 [상호작용 능력]을 평가하고 원고 단순 암송을 방지하기 위해 "발표 후 교사/청중 질문 1~2개에 답하기"를 포함하는 것이 매우 효과적입니다.',
        curriculumRef: '고등학교 공통영어1·2 부록 5 말하기 예시 문항 (p.106)',
      });
    }
  } else {
    step3Items.push({
      id: 's3-desc-missing',
      step: 3,
      severity: 'warn',
      title: '수행과제 및 평가 문항 개요를 구체적으로 작성해 주세요',
      detail: '학생에게 제시할 실제적 과제 상황, 주제, 요구 산출물(분량/발표 시간 등)을 작성해 주세요.',
    });
  }

  if (stepsText.length >= 25) {
    step3Score += 20;
    const hasProcessFeedback = /초안|초고|개요|연습|형성평가|피드백|수정|점검|성찰/.test(stepsText);
    if (hasProcessFeedback) {
      step3Score += 5;
      step3Items.push({
        id: 's3-steps-ok',
        step: 3,
        severity: 'pass',
        title: '계획 → 형성평가·피드백 → 수정·완성의 과정중심 수행 절차 반영',
        detail: '결과물 일회성 평가가 아니라 수업 중 초안/연습 점검과 피드백 반영 과정이 잘 드러납니다.',
        curriculumRef: '대구미래역량교육과정 Ⅳ-3. 과정중심 평가 (고 p.35 / 중 p.43)',
      });
    } else {
      step3Items.push({
        id: 's3-steps-process-tip',
        step: 3,
        severity: 'tip',
        title: '수행 단계에 초안/개요 형성평가 및 피드백·수정 단계를 명시해 보세요',
        detail: '예: "1) 과제·맥락 분석 → 2) 개요/초안 작성(형성평가) → 3) 동료·교사 피드백 반영 수정 → 4) 최종 수행평가 및 자기성찰" 흐름을 권장합니다.',
        curriculumRef: '대구미래역량교육과정 Ⅳ-3. 과정중심 평가',
      });
    }
  } else {
    step3Items.push({
      id: 's3-steps-missing',
      step: 3,
      severity: 'warn',
      title: '단계별 수행과제 흐름(절차)을 작성해 주세요',
      detail: '수업 중 준비·연습·피드백부터 최종 평가 실시까지의 단계별 흐름을 3~4단계로 적어 주세요.',
    });
  }

  if (task.aiUsagePolicy?.allowed?.trim() && task.aiUsagePolicy?.prohibited?.trim()) {
    step3Score += 10;
  } else {
    step3Items.push({
      id: 's3-ai-policy',
      step: 3,
      severity: 'tip',
      title: 'AI 도구 허용 범위와 금지 범위(정보·학업 윤리)를 명확히 구분해 주세요',
      detail: '공식 평가 운영 계획서의 필수 점검 항목이며, 학생들의 표절 예방과 올바른 디지털·정보 윤리 실천 지도에 직결됩니다.',
      curriculumRef: '대구미래역량교육과정 용어 해설 — 정보 윤리 (고 p.23, 103)',
    });
  }

  // =========================================================
  // STEP 4: 4수준 채점 기준표 (루브릭)
  // =========================================================
  const step4Items: FeedbackItem[] = [];
  let step4Score = 0;

  const totalPoints = task.rubric.reduce((s, r) => s + (Number(r.points) || 0), 0);
  const allLessonsText = plan.lessonPlans
    .map((l) => `${l.methods} ${l.focus}`)
    .join(' ')
    .toLowerCase();

  const rubricChecks: RubricCriterionCheck[] = task.rubric.map((r) => {
    const sc = r.levelScores || [r.points, 0, 0, 0];
    const hasDescendingScores =
      sc.length === 4 && sc[0] === r.points && sc[0] > sc[1] && sc[1] > sc[2] && sc[2] > sc[3] && sc[3] >= 0;
    const hasFourLevelQualifiers = checkCriterionQualifiers(r);
    const taughtInLessons = checkCriterionTaughtInLessons(r.element, allLessonsText);
    const notes: string[] = [];
    if (!hasDescendingScores) notes.push('수준별 배점 내림차순 확인 필요');
    if (!hasFourLevelQualifiers) notes.push('4수준 위계 부사어(정확하게·대체로·부분적으로·제한적으로) 보완 권장');
    if (!taughtInLessons) notes.push('5단계 차시 계획에 관련 지도 활동 명시 권장');
    return {
      criterionId: r.id,
      element: r.element,
      hasDescendingScores,
      hasFourLevelQualifiers,
      taughtInLessons,
      note: notes.length > 0 ? notes.join(' · ') : '배점 위계·4수준 진술·수업 연계 양호',
    };
  });

  if (totalPoints === 100) {
    step4Score += 30;
    step4Items.push({
      id: 's4-pts-100',
      step: 4,
      severity: 'pass',
      title: '평가 요소별 배점 합계 100점 일치',
      detail: `총 ${task.rubric.length}개 평가 요소(${task.rubric.map((r) => `${r.element} ${r.points}점`).join(' + ')})로 100점 만점이 정확히 구성되었습니다.`,
    });
  } else {
    step4Items.push({
      id: 's4-pts-mismatch',
      step: 4,
      severity: 'warn',
      title: `현재 채점 기준표 총 배점이 ${totalPoints}점입니다 (100점 맞춤 필요)`,
      detail: '공식 평가 운영 계획서 영역 만점(100점) 기준에 맞도록 평가 요소별 배점 합계를 100점으로 조정해 주세요.',
    });
  }

  if (task.rubric.length >= 3 && task.rubric.length <= 4) {
    step4Score += 20;
  } else {
    step4Score += 10;
    step4Items.push({
      id: 's4-count-tip',
      step: 4,
      severity: 'tip',
      title: `평가 요소 개수 점검 (현재 ${task.rubric.length}개)`,
      detail: '대구미래역량교육과정 영어과 일반적 채점 기준표는 3~4개 핵심 평가 요소 구성을 권장합니다.',
      curriculumRef: '대구미래역량교육과정 Ⅲ. 교수·학습 평가 및 부록 일반적 채점 기준표',
    });
  }

  const allDescOk = rubricChecks.every((c) => c.hasDescendingScores);
  const emptyCells = task.rubric.some(
    (r) => !r.veryHigh.trim() || !r.high.trim() || !r.medium.trim() || !r.low.trim()
  );
  if (!emptyCells && allDescOk) {
    step4Score += 25;
  } else {
    if (emptyCells) {
      step4Items.push({
        id: 's4-empty-cells',
        step: 4,
        severity: 'warn',
        title: '비어 있는 수행 수준 설명 칸이 있습니다',
        detail: '매우 높음 · 높음 · 보통 · 낮음 4수준의 수행 특성을 모두 구체적으로 진술해 주세요.',
      });
    }
    if (!allDescOk) {
      step4Items.push({
        id: 's4-score-order',
        step: 4,
        severity: 'warn',
        title: '수준별 급간 점수의 위계(매우 높음 > 높음 > 보통 > 낮음)를 확인해 주세요',
        detail: '최고 수준 점수는 해당 평가 요소의 배점과 같아야 하며, 수준이 내려갈수록 점수가 일관되게 낮아져야 합니다.',
      });
    }
  }

  const qualifierPassCount = rubricChecks.filter((c) => c.hasFourLevelQualifiers).length;
  if (qualifierPassCount === task.rubric.length && task.rubric.length > 0) {
    step4Score += 25;
    step4Items.push({
      id: 's4-qualifiers-ok',
      step: 4,
      severity: 'pass',
      title: '대구미래역량교육과정 4수준 수행 서술어 위계 일관성 우수',
      detail: '정확하게/충분하고(매우 높음) → 대체로(높음) → 부분적으로/일부(보통) → 제한적으로(낮음)의 질적 차이가 명확합니다.',
      curriculumRef: '대구미래역량교육과정 Ⅲ. 수행 수준 구분 원칙 (중 p.19, 31 / 고 p.27~28)',
    });
  } else {
    step4Score += 12;
    step4Items.push({
      id: 's4-qualifiers-tip',
      step: 4,
      severity: 'tip',
      title: '4수준 간 질적 수행 차이를 나타내는 표준 서술어를 점검해 보세요',
      detail: '단순 개수 차이만이 아니라 [정확하게/일관되게] → [대체로] → [부분적으로/일부] → [예시를 참고하여 제한적으로]와 같이 수행의 질적 위계가 드러나면 공동 채점 신뢰도가 높아집니다.',
      curriculumRef: '대구미래역량교육과정 부록 일반적 채점 기준표',
    });
  }

  // =========================================================
  // STEP 5: 수업·평가 일체화 차시 계획 & 문서 완결성
  // =========================================================
  const step5Items: FeedbackItem[] = [];
  let step5Score = 0;

  if (plan.lessonPlans.length >= 3) {
    step5Score += 25;
  } else {
    step5Items.push({
      id: 's5-lp-count',
      step: 5,
      severity: 'warn',
      title: '차시별 교수·학습-평가 연계 계획을 3단계 이상 구성해 주세요',
      detail: '도입(과제·채점기준 안내) → 탐구·연습 및 형성평가·피드백 → 총괄 수행평가 및 자기성찰 흐름이 드러나야 합니다.',
      curriculumRef: '대구미래역량교육과정 부록 교수·학습 및 평가 운영 계획 예시',
    });
  }

  const untaughtCriteria = rubricChecks.filter((c) => !c.taughtInLessons);
  if (untaughtCriteria.length === 0 && task.rubric.length > 0 && plan.lessonPlans.length >= 3) {
    step5Score += 25;
    step5Items.push({
      id: 's5-taught-ok',
      step: 5,
      severity: 'pass',
      title: '“가르친 것을 평가하고, 평가할 것을 가르친다” (수업-평가 일체화 충족)',
      detail: '채점 기준표의 모든 평가 요소가 수업 차시 계획 안에서 지도·연습되도록 연결되어 있습니다.',
      curriculumRef: '대구미래역량교육과정 Ⅰ-5 평가의 실제 & Ⅳ-3 일관된 평가 준거 (고 p.15, 36)',
    });
  } else if (untaughtCriteria.length > 0) {
    step5Score += 10;
    step5Items.push({
      id: 's5-untaught-warn',
      step: 5,
      severity: 'warn',
      title: `수업 차시에서 지도 내용이 잘 드러나지 않는 평가 요소: ${untaughtCriteria
        .map((u) => u.element)
        .join(', ')}`,
      detail: '“배울 기회를 주지 않은 내용과 기능은 평가하지 않는다”는 원칙에 따라, 해당 평가 요소를 연습하고 피드백받는 활동을 차시 주안점에 명시해 주세요.',
      curriculumRef: '고등학교 공통영어1·2 Ⅳ-3 (p.36) / 중학교 영어과 Ⅳ-3 (p.44)',
    });
  }

  const hasFormative = /형성평가|초안|초고|점검|개요/.test(allLessonsText);
  const hasFeedback = /피드백|동료|상호\s*점검|개별\s*지도/.test(allLessonsText);
  const hasTailor = /개별화|맞춤형|선택권|문장\s*틀|수준별|보충|frame/.test(allLessonsText);
  const hasReflection = /자기평가|성찰|돌아보|일지/.test(allLessonsText);

  const alignmentPillars = [hasFormative, hasFeedback, hasTailor, hasReflection].filter(Boolean).length;
  step5Score += alignmentPillars * 8;

  if (alignmentPillars === 4) {
    step5Items.push({
      id: 's5-pillars-ok',
      step: 5,
      severity: 'pass',
      title: '형성평가 · 피드백 · 맞춤형 개별화 · 자기성찰 4대 연계 요소 완비',
      detail: '학습을 위한 평가와 학생 맞춤형 지원 전략이 차시 흐름 속에 충실히 녹아 있습니다.',
      curriculumRef: '대구미래역량교육과정 Ⅳ-1. 수업과 평가의 연계 (고 p.31~32 / 중 p.36~38)',
    });
  } else {
    const missingPillars = [
      !hasFormative ? '형성평가' : '',
      !hasFeedback ? '피드백 전략(개별/동료)' : '',
      !hasTailor ? '학생 맞춤형 개별화 전략(문장 틀·주제 선택권 등)' : '',
      !hasReflection ? '자기평가·성찰 활동' : '',
    ].filter(Boolean);
    step5Items.push({
      id: 's5-pillars-tip',
      step: 5,
      severity: 'tip',
      title: `차시 주안점에 보강하면 좋은 요소: ${missingPillars.join(', ')}`,
      detail: '교육과정 부록 설계 예시처럼 차시별로 [형성평가], [피드백 전략], [학생 맞춤형 개별화 전략], [단원 성찰]을 명시하면 완성도가 크게 높아집니다.',
      curriculumRef: '고등학교 공통영어1·2 부록 6 (p.113~114) & 중학교 부록 3 (p.125~128)',
    });
  }

  const allWheretoCodes = ['W', 'H', 'E', 'R', 'E2', 'T', 'O'];
  const usedWhereto = new Set<string>();
  plan.lessonPlans.forEach((lp) => (lp.wheretoTags || []).forEach((t) => usedWhereto.add(t)));
  const missingWheretoCodes = allWheretoCodes.filter((c) => !usedWhereto.has(c));

  const totalRatio =
    (plan.writtenTask?.enabled ? parsePercent(plan.writtenTask.reflectionRatio) : 0) +
    (plan.oralTask?.enabled ? parsePercent(plan.oralTask.reflectionRatio) : 0);

  if (
    (plan.assessmentPurposeAndPolicy || '').trim().length >= 30 &&
    (plan.absenteeAndNotes || '').trim().length >= 30 &&
    totalRatio > 0 &&
    totalRatio <= 100
  ) {
    step5Score += 18;
    step5Items.push({
      id: 's5-policy-ok',
      step: 5,
      severity: 'pass',
      title: `공식 평가 계획 방침·결시자 기준 및 수행 반영 비율(총 ${totalRatio}%) 확인 완료`,
      detail: 'HWPX·HTML 공식 평가 운영 계획서로 즉시 출력하고 [내부 표준화]로 넘어갈 준비가 되었습니다.',
    });
  } else {
    step5Items.push({
      id: 's5-policy-warn',
      step: 5,
      severity: 'warn',
      title: '평가 목적·방침, 결시자 처리 기준 및 반영 비율을 확인해 주세요',
      detail: '공식 평가 계획서 1번(목적·방침)과 5번(결시자·전편입생·학업윤리 기준), 수행평가 반영 비율 합계를 점검해 주세요.',
    });
  }

  step1Score = Math.min(100, step1Score);
  step2Score = Math.min(100, step2Score);
  step3Score = Math.min(100, step3Score);
  step4Score = Math.min(100, step4Score);
  step5Score = Math.min(100, step5Score);

  const steps: Record<DesignStepNumber, StepDiagnosticSummary> = {
    1: {
      step: 1,
      label: '1단계 · 과목·성취기준·역량 설정',
      shortLabel: '성취기준·역량',
      score: step1Score,
      status: deriveStatus(step1Score, step1Items),
      items: step1Items,
      nextActionHint: '선택한 성취기준과 핵심 개념을 바탕으로 2단계에서 개념 일반화 문장과 핵심 질문을 설계합니다.',
    },
    2: {
      step: 2,
      label: '2단계 · 핵심 아이디어·질문 설계',
      shortLabel: '핵심아이디어·질문',
      score: step2Score,
      status: deriveStatus(step2Score, step2Items),
      items: step2Items,
      nextActionHint: '설정한 핵심 질문에 답하는 실제적 수행과제와 내용 요소를 3단계에서 구체화합니다.',
    },
    3: {
      step: 3,
      label: '3단계 · 내용 요소·수행과제 설계',
      shortLabel: '내용요소·수행과제',
      score: step3Score,
      status: deriveStatus(step3Score, step3Items),
      items: step3Items,
      nextActionHint: '수행과제의 성공 기준을 4단계에서 4수준 채점 기준표(루브릭)로 명문화합니다.',
    },
    4: {
      step: 4,
      label: '4단계 · 4수준 채점 기준표 설계',
      shortLabel: '4수준 채점기준표',
      score: step4Score,
      status: deriveStatus(step4Score, step4Items),
      items: step4Items,
      nextActionHint: '채점 기준의 모든 평가 요소를 충분히 배우고 연습하도록 5단계 차시 계획을 구성합니다.',
    },
    5: {
      step: 5,
      label: '5단계 · 수업·평가 연계 & 점검',
      shortLabel: '차시연계·최종점검',
      score: step5Score,
      status: deriveStatus(step5Score, step5Items),
      items: step5Items,
      nextActionHint: '설계를 저장한 뒤 [내부 표준화] 탭으로 이동해 동학년 선생님들과 과제특수 채점 기준표를 합의해 보세요.',
    },
  };

  const overallScore = Math.round(
    (step1Score + step2Score + step3Score + step4Score + step5Score) / 5
  );

  const gradeLabel =
    overallScore >= 88
      ? '매우 우수 · 교육과정-수업-평가 일체화 충실'
      : overallScore >= 70
      ? '양호 · 단계별 세부 코칭 사항 점검 권장'
      : '설계 진행 중 · 단계별 가이드를 따라 완성해 보세요';

  return {
    overallScore,
    gradeLabel,
    steps,
    recommendedConceptsFromStandards,
    recommendedCommandTerms,
    missingWheretoCodes,
    rubricChecks,
  };
}

export function evaluateStandardizationSession(
  session: StandardizationSession
): StandardizationDiagnosticReport {
  const items: StandardizationDiagnosticReport['items'] = [];

  // 1. Check task-specific rubric elaboration (did teacher customize `[과제특수]` placeholders and add bandNotes?)
  const totalCells = Math.max(1, session.taskSpecificRubric.length * 4);
  let elaboratedCells = 0;
  let bandNoteCount = 0;

  for (const row of session.taskSpecificRubric) {
    const specs = [row.veryHighSpec, row.highSpec, row.mediumSpec, row.lowSpec];
    for (const sp of specs) {
      const trimmed = sp.trim();
      if (trimmed.length >= 15 && !trimmed.startsWith('[과제특수]')) {
        elaboratedCells++;
      }
    }
    if (row.bandNotes.trim().length >= 5) {
      bandNoteCount++;
    }
  }

  const specCompletionPct = Math.round((elaboratedCells / totalCells) * 100);

  if (specCompletionPct >= 80 && bandNoteCount >= Math.ceil(session.taskSpecificRubric.length / 2)) {
    items.push({
      id: 'std-spec-ok',
      severity: 'pass',
      title: `과제특수 채점 기준 구체화 우수 (${specCompletionPct}%)`,
      detail: '일반적 채점 기준이 이 과제의 구체적 수행 조건과 밴드 경계 메모로 잘 명문화되었습니다.',
      curriculumRef: '대구미래역량교육과정 Ⅳ-3. 일관된 평가 준거를 적용한 평가',
    });
  } else {
    items.push({
      id: 'std-spec-warn',
      severity: specCompletionPct < 40 ? 'warn' : 'tip',
      title: `과제특수 채점 기준 구체화율 ${specCompletionPct}% · 경계 메모 ${bandNoteCount}/${session.taskSpecificRubric.length}개`,
      detail:
        '기본 `[과제특수]` 문구를 이 과제의 실제 조건(필수 포함 내용 수, 목표 언어 형식 개수, 오류 허용 기준, 발화 시간 등)으로 바꾸고 우측 [밴드 경계 특성 메모]에 감점·인정 합의를 기록해 주세요.',
      curriculumRef: '대구미래역량교육과정 Ⅳ-3. 채점자 간 협의 및 신뢰도 확보 (고 p.36 / 중 p.44)',
    });
  }

  // 2. Band anchor sample coverage
  const allBands: Array<'veryHigh' | 'high' | 'medium' | 'low'> = [
    'veryHigh',
    'high',
    'medium',
    'low',
  ];
  const coveredBands = allBands.filter((b) => session.samples.some((s) => s.assignedBand === b));
  const missingBands = allBands.filter((b) => !coveredBands.includes(b));

  if (session.samples.length >= 3 && coveredBands.length >= 3) {
    items.push({
      id: 'std-anchor-ok',
      severity: 'pass',
      title: `표본 답안 ${session.samples.length}편으로 다양한 수준 밴드 확보`,
      detail: '수준별 대표(앵커) 표본과 경계 표본을 함께 가채점하여 채점 기준의 일관성을 높이고 있습니다.',
    });
  } else {
    const bandKo: Record<string, string> = {
      veryHigh: '매우 높음',
      high: '높음',
      medium: '보통',
      low: '낮음',
    };
    items.push({
      id: 'std-anchor-tip',
      severity: 'tip',
      title: `미확보 수준 밴드 표본 추가 권장 (${missingBands.map((b) => bandKo[b]).join(', ')})`,
      detail: '채점 전 최소 3~4편(특히 높음↔보통, 보통↔낮음 경계 답안)을 공동 가채점해 기준선(Anchor)을 합의하면 본채점 분쟁을 크게 줄일 수 있습니다.',
      curriculumRef: '대구미래역량교육과정 Ⅳ-3. 예시 답안 공유 및 공동 채점',
    });
  }

  // 3. Inter-rater spread & criterion disagreement
  const sampleDisagreements: SampleDisagreementInfo[] = session.samples.map((smp) => {
    const totals = session.teachers.map((t) =>
      session.taskSpecificRubric.reduce(
        (sum, r) => sum + (Number(smp.scoresByTeacher[t]?.[r.criterionId]) || 0),
        0
      )
    );
    const spread = totals.length > 1 ? Math.max(...totals) - Math.min(...totals) : 0;

    let maxGapCriterion = session.taskSpecificRubric[0]?.element || '-';
    let maxCriterionSpread = 0;
    for (const r of session.taskSpecificRubric) {
      const cScores = session.teachers.map((t) => Number(smp.scoresByTeacher[t]?.[r.criterionId]) || 0);
      const cSpread = cScores.length > 1 ? Math.max(...cScores) - Math.min(...cScores) : 0;
      if (cSpread > maxCriterionSpread) {
        maxCriterionSpread = cSpread;
        maxGapCriterion = r.element;
      }
    }

    return {
      sampleId: smp.id,
      sampleLabel: smp.label,
      spread,
      maxGapCriterion,
      maxCriterionSpread,
      hasConsensusNote: smp.consensusNote.trim().length >= 8,
    };
  });

  const highSpreadSamples = sampleDisagreements.filter((d) => d.spread > 5);
  if (session.teachers.length < 2) {
    items.push({
      id: 'std-single-teacher',
      severity: 'tip',
      title: '동학년 또는 동교과 참여 교사를 2명 이상 등록해 보세요',
      detail: '1인 담당 과목이더라도 동교과 동료 교사와 교차 가채점을 진행하면 채점 기준의 객관성과 공정성을 입증할 수 있습니다.',
    });
  } else if (highSpreadSamples.length > 0) {
    items.push({
      id: 'std-spread-warn',
      severity: 'warn',
      title: `교사 간 총점 편차가 5점을 초과한 표본이 ${highSpreadSamples.length}건 있습니다`,
      detail: highSpreadSamples
        .map(
          (h) =>
            `"${h.sampleLabel}" (총점 편차 ${h.spread}점 · 최대 이견 요소: [${h.maxGapCriterion}] ${h.maxCriterionSpread}점 차)`
        )
        .join(' / ') + ' → 재협의 후 밴드 경계 메모에 반영해 주세요.',
      curriculumRef: '대구미래역량교육과정 Ⅳ-3. 채점 신뢰도 및 공정성 확보',
    });
  } else {
    items.push({
      id: 'std-spread-ok',
      severity: 'pass',
      title: '모든 표본 답안의 교사 간 채점 편차 안정권(5점 이내)',
      detail: '참여 교사 간 평가 준거 해석이 일관되게 유지되고 있습니다.',
    });
  }

  // 4. Rater severity / leniency bias stats
  const teacherAvgs = session.teachers.map((tName) => {
    if (session.samples.length === 0) return { teacherName: tName, avgScore: 0 };
    const sumAcrossSamples = session.samples.reduce((acc, smp) => {
      const total = session.taskSpecificRubric.reduce(
        (s, r) => s + (Number(smp.scoresByTeacher[tName]?.[r.criterionId]) || 0),
        0
      );
      return acc + total;
    }, 0);
    return {
      teacherName: tName,
      avgScore: Math.round((sumAcrossSamples / session.samples.length) * 10) / 10,
    };
  });

  const groupMean =
    teacherAvgs.length > 0
      ? teacherAvgs.reduce((a, b) => a + b.avgScore, 0) / teacherAvgs.length
      : 0;

  const teacherBiasStats: TeacherBiasStat[] = teacherAvgs.map((t) => {
    const delta = Math.round((t.avgScore - groupMean) * 10) / 10;
    const tendencyLabel: TeacherBiasStat['tendencyLabel'] =
      delta <= -3 ? '엄격 경향' : delta >= 3 ? '관대 경향' : '평균 부합';
    return {
      teacherName: t.teacherName,
      avgScore: t.avgScore,
      deltaFromMean: delta,
      tendencyLabel,
    };
  });

  const scoreFromSpec = Math.round(specCompletionPct * 0.4);
  const scoreFromBands = Math.round((coveredBands.length / 4) * 25);
  const scoreFromSpread =
    highSpreadSamples.length === 0
      ? 25
      : Math.max(5, 25 - highSpreadSamples.length * 10);
  const scoreFromAgreement = session.generalAgreementNote.trim().length >= 20 ? 10 : 3;
  const overallScore = Math.min(
    100,
    scoreFromSpec + scoreFromBands + scoreFromSpread + scoreFromAgreement
  );

  return {
    overallScore,
    specCompletionPct,
    bandNoteCount,
    coveredBands,
    missingBands,
    teacherBiasStats,
    sampleDisagreements,
    items,
  };
}
