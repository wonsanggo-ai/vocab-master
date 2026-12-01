import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Copy,
  Download,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Scale,
  Trash2,
  Users,
} from 'lucide-react';
import { computeDefaultLevelScores, CURRICULUM_SUBJECTS } from '../data/curriculumData';
import type {
  AssessmentDesignPlan,
  AssessmentFormat,
  CalibrationSample,
  PerformanceTaskSection,
  StandardizationSession,
  TaskSpecificRubricRow,
} from '../types';
import { downloadCsvFile } from '../utils/helpers';
import { ACTIVE_ASSESSMENT_STORAGE, SAVED_PLANS_STORAGE } from './AdminAssessmentView';

const STANDARDIZATION_STORAGE = 'vocabmaster_standardization_sessions_v1';

interface AdminStandardizationViewProps {
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

const BAND_META: {
  id: 'veryHigh' | 'high' | 'medium' | 'low';
  label: string;
  badgeCls: string;
}[] = [
  { id: 'veryHigh', label: '매우 높음', badgeCls: 'bg-emerald-100 text-emerald-800' },
  { id: 'high', label: '높음', badgeCls: 'bg-sky-100 text-sky-800' },
  { id: 'medium', label: '보통', badgeCls: 'bg-amber-100 text-amber-800' },
  { id: 'low', label: '낮음', badgeCls: 'bg-rose-100 text-rose-800' },
];

function loadAvailablePlans(): AssessmentDesignPlan[] {
  const list: AssessmentDesignPlan[] = [];
  try {
    const activeRaw = localStorage.getItem(ACTIVE_ASSESSMENT_STORAGE);
    if (activeRaw) {
      const p = JSON.parse(activeRaw) as AssessmentDesignPlan;
      if (p && p.id) list.push(p);
    }
    const savedRaw = localStorage.getItem(SAVED_PLANS_STORAGE);
    if (savedRaw) {
      const arr = JSON.parse(savedRaw) as AssessmentDesignPlan[];
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (item && item.id && !list.some((x) => x.id === item.id)) {
            list.push(item);
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return list;
}

function loadSessions(): Record<string, StandardizationSession> {
  try {
    const raw = localStorage.getItem(STANDARDIZATION_STORAGE);
    if (raw) return JSON.parse(raw) as Record<string, StandardizationSession>;
  } catch {
    // ignore
  }
  return {};
}

function getTaskFromPlan(
  plan: AssessmentDesignPlan,
  format: AssessmentFormat
): PerformanceTaskSection {
  if (format === 'written' && plan.writtenTask) return plan.writtenTask;
  if (format === 'oral' && plan.oralTask) return plan.oralTask;
  return {
    enabled: true,
    format: plan.format,
    domain: plan.domain,
    title: plan.title,
    unitName: plan.unitName,
    reflectionRatio: plan.reflectionRatio || '25%',
    assessmentPeriod: plan.assessmentPeriod || '학기 중',
    achievementCodes: plan.achievementCodes,
    coreIdeas2022: plan.coreIdeas2022,
    reconstructedCoreIdeas: plan.reconstructedCoreIdeas,
    essentialQuestions: plan.essentialQuestions,
    contentElements: plan.contentElements,
    taskDescription: plan.taskDescription,
    taskSteps: plan.taskSteps,
    aiUsagePolicy: { allowed: '', prohibited: '' },
    rubric: plan.rubric,
  };
}

function createDefaultSession(
  plan: AssessmentDesignPlan,
  format: AssessmentFormat
): StandardizationSession {
  const task = getTaskFromPlan(plan, format);
  const teachers = ['교사 A', '교사 B', '교사 C'];
  const taskSpecificRubric: TaskSpecificRubricRow[] = task.rubric.map((r) => ({
    criterionId: r.id,
    element: r.element,
    points: r.points,
    veryHighSpec: `[과제특수] ${r.veryHigh}`,
    highSpec: `[과제특수] ${r.high}`,
    mediumSpec: `[과제특수] ${r.medium}`,
    lowSpec: `[과제특수] ${r.low}`,
    bandNotes: '',
  }));

  const defaultScoresFor = (levelIdx: number) => {
    const map: Record<string, number> = {};
    for (const r of task.rubric) {
      const scores =
        r.levelScores && r.levelScores.length === 4
          ? r.levelScores
          : computeDefaultLevelScores(r.points);
      map[r.id] = scores[levelIdx] ?? scores[0];
    }
    return map;
  };

  const samples: CalibrationSample[] = [
    {
      id: `smp-${Date.now()}-1`,
      label: '표본 답안 1 (상위 예시)',
      excerpt: '주제에 맞는 핵심 어휘와 논리적 근거가 구체적으로 제시됨. 사소한 철자 오류 1건.',
      assignedBand: 'veryHigh',
      scoresByTeacher: {
        '교사 A': defaultScoresFor(0),
        '교사 B': defaultScoresFor(0),
        '교사 C': defaultScoresFor(1),
      },
      consensusNote: '의사소통을 저해하지 않는 단순 오타 1~2건은 매우 높음 밴드 유지로 합의.',
    },
    {
      id: `smp-${Date.now()}-2`,
      label: '표본 답안 2 (중상 경계)',
      excerpt: '핵심 주장은 명확하나 근거 예시가 1개로 다소 부족하고 연결어 사용이 단조로움.',
      assignedBand: 'high',
      scoresByTeacher: {
        '교사 A': defaultScoresFor(1),
        '교사 B': defaultScoresFor(2),
        '교사 C': defaultScoresFor(1),
      },
      consensusNote: '근거가 1개 이상 구체적이면 높음, 단순 나열에 그치면 보통으로 구분.',
    },
  ];

  return {
    id: `${plan.id}__${format}`,
    updatedAt: new Date().toISOString(),
    planId: plan.id,
    planTitle: plan.title,
    taskFormat: format,
    taskTitle: task.title,
    teachers,
    taskSpecificRubric,
    samples,
    generalAgreementNote:
      '1. 채점 전 표본 답안 2~3편을 공동 가채점하여 평가 요소별 경계 기준을 합의한다.\n2. 교사 간 총점 편차가 5점 초과인 표본은 재협의 후 과제특수 채점 기준표에 반영한다.',
  };
}

export const AdminStandardizationView: React.FC<AdminStandardizationViewProps> = ({ showToast }) => {
  const [plans, setPlans] = useState<AssessmentDesignPlan[]>(() => loadAvailablePlans());
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => plans[0]?.id || '');
  const [selectedFormat, setSelectedFormat] = useState<AssessmentFormat>('written');
  const [sessionsMap, setSessionsMap] = useState<Record<string, StandardizationSession>>(() =>
    loadSessions()
  );
  const [newTeacherName, setNewTeacherName] = useState('');

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || plans[0] || null,
    [plans, selectedPlanId]
  );

  const sessionKey = selectedPlan ? `${selectedPlan.id}__${selectedFormat}` : '';

  const session: StandardizationSession | null = useMemo(() => {
    if (!selectedPlan) return null;
    if (sessionsMap[sessionKey]) return sessionsMap[sessionKey];
    return createDefaultSession(selectedPlan, selectedFormat);
  }, [selectedPlan, selectedFormat, sessionKey, sessionsMap]);

  const currentTask = useMemo(
    () => (selectedPlan ? getTaskFromPlan(selectedPlan, selectedFormat) : null),
    [selectedPlan, selectedFormat]
  );

  const saveSession = (next: StandardizationSession, toastMsg?: string) => {
    const updated = { ...next, updatedAt: new Date().toISOString() };
    const nextMap = { ...sessionsMap, [updated.id]: updated };
    setSessionsMap(nextMap);
    try {
      localStorage.setItem(STANDARDIZATION_STORAGE, JSON.stringify(nextMap));
    } catch {
      // ignore
    }
    if (toastMsg) showToast(toastMsg, 'success');
  };

  const handleRefreshPlans = () => {
    const latest = loadAvailablePlans();
    setPlans(latest);
    if (latest.length > 0 && !latest.some((p) => p.id === selectedPlanId)) {
      setSelectedPlanId(latest[0].id);
    }
    showToast('평가 설계 스튜디오의 최신 채점 기준표를 불러왔습니다.', 'info');
  };

  const handleSyncFromGeneralRubric = () => {
    if (!selectedPlan || !session || !currentTask) return;
    const synced: TaskSpecificRubricRow[] = currentTask.rubric.map((r) => {
      const existing = session.taskSpecificRubric.find((x) => x.criterionId === r.id);
      return {
        criterionId: r.id,
        element: r.element,
        points: r.points,
        veryHighSpec: existing?.veryHighSpec || `[과제특수] ${r.veryHigh}`,
        highSpec: existing?.highSpec || `[과제특수] ${r.high}`,
        mediumSpec: existing?.mediumSpec || `[과제특수] ${r.medium}`,
        lowSpec: existing?.lowSpec || `[과제특수] ${r.low}`,
        bandNotes: existing?.bandNotes || '',
      };
    });
    saveSession(
      { ...session, taskTitle: currentTask.title, taskSpecificRubric: synced },
      '일반적 채점 기준표의 평가 요소를 과제특수 기준표에 동기화했습니다.'
    );
  };

  const handleAddTeacher = () => {
    if (!session) return;
    const name = newTeacherName.trim() || `교사 ${String.fromCharCode(65 + session.teachers.length)}`;
    if (session.teachers.includes(name)) {
      showToast('이미 등록된 교사명입니다.', 'warning');
      return;
    }
    saveSession({ ...session, teachers: [...session.teachers, name] });
    setNewTeacherName('');
  };

  const handleAddSample = () => {
    if (!session) return;
    const nextIdx = session.samples.length + 1;
    const blankScores: Record<string, Record<string, number>> = {};
    for (const tName of session.teachers) {
      blankScores[tName] = {};
      for (const row of session.taskSpecificRubric) {
        blankScores[tName][row.criterionId] = Math.round(row.points * 0.75);
      }
    }
    const nextSample: CalibrationSample = {
      id: `smp-${Date.now()}`,
      label: `표본 답안 ${nextIdx}`,
      excerpt: '',
      assignedBand: 'high',
      scoresByTeacher: blankScores,
      consensusNote: '',
    };
    saveSession({ ...session, samples: [...session.samples, nextSample] });
  };

  const handleApplySampleNoteToRubric = (sample: CalibrationSample) => {
    if (!session || !sample.consensusNote.trim()) {
      showToast('먼저 해당 표본의 밴드 특성 메모를 입력해 주세요.', 'warning');
      return;
    }
    const bandLabel = BAND_META.find((b) => b.id === sample.assignedBand)?.label || sample.assignedBand;
    const lineToAppend = `[${bandLabel} · ${sample.label}] ${sample.consensusNote.trim()}`;
    const nextRubric = session.taskSpecificRubric.map((row, idx) =>
      idx === 0
        ? {
            ...row,
            bandNotes: row.bandNotes
              ? `${row.bandNotes}\n${lineToAppend}`
              : lineToAppend,
          }
        : row
    );
    saveSession(
      { ...session, taskSpecificRubric: nextRubric },
      `"${sample.label}"의 ${bandLabel} 밴드 특성 메모를 과제특수 기준표에 반영했습니다.`
    );
  };

  const buildStandardizationMarkdown = () => {
    if (!session || !selectedPlan) return '';
    const subj = CURRICULUM_SUBJECTS[selectedPlan.subjectId];
    const lines = [
      `# 내부 표준화 및 과제특수 채점 기준표 — ${session.taskTitle}`,
      `- **과목 / 유형**: ${subj.schoolLabel} ${subj.name} / ${session.taskFormat === 'written' ? '논술형(서답형)' : '구술형'}`,
      `- **참여 교사**: ${session.teachers.join(', ')}`,
      '',
      '## 1. 세부 채점 기준표 (과제특수 채점 기준표)',
      '| 평가 요소 (배점) | 매우 높음 | 높음 | 보통 | 낮음 | 밴드 경계 특성 메모 |',
      '|---|---|---|---|---|---|',
      ...session.taskSpecificRubric.map(
        (r) =>
          `| ${r.element} (${r.points}점) | ${r.veryHighSpec.replace(/\n/g, ' ')} | ${r.highSpec.replace(/\n/g, ' ')} | ${r.mediumSpec.replace(/\n/g, ' ')} | ${r.lowSpec.replace(/\n/g, ' ')} | ${r.bandNotes.replace(/\n/g, ' / ')} |`
      ),
      '',
      '## 2. 표본 답안 가채점 및 표준화 합의 기록',
      ...session.samples.map((s) => {
        const totals = session.teachers.map((t) =>
          session.taskSpecificRubric.reduce(
            (sum, r) => sum + (Number(s.scoresByTeacher[t]?.[r.criterionId]) || 0),
            0
          )
        );
        const spread = totals.length > 0 ? Math.max(...totals) - Math.min(...totals) : 0;
        const bandLabel = BAND_META.find((b) => b.id === s.assignedBand)?.label || s.assignedBand;
        return `- **${s.label}** (합의 밴드: ${bandLabel} / 교사별 총점: ${session.teachers
          .map((t, i) => `${t} ${totals[i]}점`)
          .join(', ')} / 편차 ${spread}점)\n  - 답안 특징: ${s.excerpt}\n  - 밴드 특성 메모: ${s.consensusNote}`;
      }),
      '',
      '## 3. 교과협의회 내부 표준화 합의 사항',
      session.generalAgreementNote,
    ];
    return lines.join('\n');
  };

  const handleExportCsv = () => {
    if (!session) return;
    const header = [
      '평가요소',
      '배점',
      '과제특수_매우높음',
      '과제특수_높음',
      '과제특수_보통',
      '과제특수_낮음',
      '밴드경계특성메모',
    ];
    const rows = session.taskSpecificRubric.map((r) => [
      r.element,
      r.points,
      r.veryHighSpec,
      r.highSpec,
      r.mediumSpec,
      r.lowSpec,
      r.bandNotes,
    ]);
    downloadCsvFile(
      `내부표준화_과제특수채점기준표_${session.taskTitle.replace(/[\\/:*?"<>|]/g, '_')}.csv`,
      [header, ...rows]
    );
    showToast('과제특수 채점 기준표 CSV 파일이 다운로드되었습니다.', 'success');
  };

  if (!selectedPlan || !session || !currentTask) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white rounded-2xl border border-[#DCE1E7] p-8 text-center space-y-3">
          <Scale className="w-8 h-8 text-[#005596] mx-auto" />
          <h1 className="text-lg font-extrabold text-[#1B365D]">
            먼저 [평가 설계] 탭에서 수행평가 계획을 열어 주세요
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            평가 설계 스튜디오에서 수행평가 설계서를 작성하면 해당 채점 기준표를 바탕으로 내부 표준화를 진행할 수 있습니다.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header Banner */}
      <section className="no-print bg-gradient-to-r from-[#0F2C59] via-[#1B365D] to-[#005596] text-white rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold text-sky-100">
              <Scale className="w-3.5 h-3.5" />
              INTERNAL STANDARDIZATION · 과제특수 채점 기준표
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              수행평가 내부 표준화 스튜디오
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/90 max-w-2xl">
              일반적 채점 기준표를 바탕으로 <strong>세부 채점 기준표(과제특수 채점 기준표)</strong>를 작성하고,
              여러 교사가 표본 답안을 공동 가채점하며 <strong>밴드별 특성 메모와 채점 합의</strong>를 기록합니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshPlans}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" /> 설계서 불러오기
            </button>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(buildStandardizationMarkdown());
                showToast('내부 표준화 회의록(마크다운)이 복사되었습니다.', 'success');
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold"
            >
              <Copy className="w-3.5 h-3.5" /> 회의록 복사
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold"
            >
              <Download className="w-3.5 h-3.5" /> 기준표 CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white text-[#1B365D] hover:bg-sky-50 text-xs font-extrabold"
            >
              <Printer className="w-3.5 h-3.5" /> 인쇄/PDF
            </button>
          </div>
        </div>

        {/* Plan & Format Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/15">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-sky-200 mb-1">대상 평가 설계서</label>
            <select
              value={selectedPlan.id}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white text-slate-900 text-xs sm:text-sm font-bold"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  [{CURRICULUM_SUBJECTS[p.subjectId].name}] {p.writtenTask?.title || p.title} (
                  {p.academicYearSemester || '2026학년도 1학기'})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-sky-200 mb-1">표준화 대상 영역</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['written', 'oral'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setSelectedFormat(fmt)}
                  className={`py-2 px-2 rounded-xl text-xs font-extrabold transition ${
                    selectedFormat === fmt
                      ? 'bg-amber-400 text-slate-950 shadow-xs'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {fmt === 'written' ? '가. 논술형' : '나. 구술형'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Task-Specific Rubric Editor */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1B365D]">
              1. 세부 채점 기준표 (과제특수 채점 기준표) — {currentTask.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              일반적 채점 기준표에 해당 과제의 구체적인 어휘 수·근거 개수·발화 조건·감점 기준을 명문화합니다.
            </p>
          </div>
          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={handleSyncFromGeneralRubric}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" /> 일반적 기준 요소 동기화
            </button>
            <button
              type="button"
              onClick={() => saveSession(session, '과제특수 채점 기준표가 저장되었습니다.')}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-bold"
            >
              <Save className="w-3.5 h-3.5" /> 저장
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-xs border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-slate-100 text-[#1B365D] font-extrabold">
                <th className="p-2.5 border-b border-r border-slate-200 w-36 text-left">
                  평가 요소 (배점)
                </th>
                <th className="p-2.5 border-b border-r border-slate-200 text-left">
                  매우 높음 (과제특수)
                </th>
                <th className="p-2.5 border-b border-r border-slate-200 text-left">
                  높음 (과제특수)
                </th>
                <th className="p-2.5 border-b border-r border-slate-200 text-left">
                  보통 (과제특수)
                </th>
                <th className="p-2.5 border-b border-r border-slate-200 text-left">
                  낮음 (과제특수)
                </th>
                <th className="p-2.5 border-b border-slate-200 w-48 text-left bg-amber-50/70">
                  밴드 경계 특성 메모
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {session.taskSpecificRubric.map((row, idx) => {
                const general = currentTask.rubric.find((r) => r.id === row.criterionId);
                return (
                  <tr key={row.criterionId} className="align-top">
                    <td className="p-2.5 border-r border-slate-200 bg-slate-50/70">
                      <div className="font-extrabold text-[#1B365D]">{row.element}</div>
                      <div className="text-[11px] font-bold text-[#005596] mt-0.5">
                        {row.points}점
                      </div>
                    </td>
                    {(
                      [
                        ['veryHighSpec', general?.veryHigh],
                        ['highSpec', general?.high],
                        ['mediumSpec', general?.medium],
                        ['lowSpec', general?.low],
                      ] as const
                    ).map(([fieldKey, generalHint]) => (
                      <td key={fieldKey} className="p-2 border-r border-slate-200 space-y-1">
                        {generalHint && (
                          <div className="text-[10px] text-slate-400 line-clamp-2" title={generalHint}>
                            일반기준: {generalHint}
                          </div>
                        )}
                        <textarea
                          rows={4}
                          value={row[fieldKey]}
                          onChange={(e) => {
                            const val = e.target.value;
                            saveSession({
                              ...session,
                              taskSpecificRubric: session.taskSpecificRubric.map((item, i) =>
                                i === idx ? { ...item, [fieldKey]: val } : item
                              ),
                            });
                          }}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs leading-relaxed resize-y"
                        />
                      </td>
                    ))}
                    <td className="p-2 bg-amber-50/30">
                      <textarea
                        rows={5}
                        value={row.bandNotes}
                        onChange={(e) => {
                          const val = e.target.value;
                          saveSession({
                            ...session,
                            taskSpecificRubric: session.taskSpecificRubric.map((item, i) =>
                              i === idx ? { ...item, bandNotes: val } : item
                            ),
                          });
                        }}
                        placeholder="예: 문법 오류 3개 이하는 높음 유지, 예시 미제시 시 보통 하향 등"
                        className="w-full px-2 py-1.5 rounded-lg border border-amber-200 bg-white text-xs leading-relaxed resize-y"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: Multi-Teacher Sample Script Calibration */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1B365D] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#005596]" />
              2. 표본 답안 공동 가채점 &amp; 밴드 특성 표준화
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              교사들이 표본 답안을 먼저 채점해 점수 편차를 확인하고, 합의된 밴드 특성을 메모해 채점 기준을 통일합니다.
            </p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newTeacherName}
                onChange={(e) => setNewTeacherName(e.target.value)}
                placeholder="참여 교사명 추가..."
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs w-36"
              />
              <button
                type="button"
                onClick={handleAddTeacher}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                + 교사
              </button>
            </div>
            <button
              type="button"
              onClick={handleAddSample}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#005596] hover:bg-[#1B365D] text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" /> 표본 답안 추가
            </button>
          </div>
        </div>

        {/* Participating Teachers Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-500 mr-1">참여 교사 ({session.teachers.length}명):</span>
          {session.teachers.map((tName) => (
            <span
              key={tName}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-xs font-bold text-[#1B365D]"
            >
              {tName}
              {session.teachers.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    saveSession({
                      ...session,
                      teachers: session.teachers.filter((x) => x !== tName),
                    })
                  }
                  className="no-print text-slate-400 hover:text-rose-600"
                  aria-label="교사 제거"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>

        {/* Sample Cards */}
        <div className="space-y-4">
          {session.samples.map((sample, sIdx) => {
            const teacherTotals = session.teachers.map((tName) =>
              session.taskSpecificRubric.reduce(
                (sum, r) => sum + (Number(sample.scoresByTeacher[tName]?.[r.criterionId]) || 0),
                0
              )
            );
            const avgTotal =
              teacherTotals.length > 0
                ? Math.round((teacherTotals.reduce((a, b) => a + b, 0) / teacherTotals.length) * 10) /
                  10
                : 0;
            const spread =
              teacherTotals.length > 1
                ? Math.max(...teacherTotals) - Math.min(...teacherTotals)
                : 0;
            const needsDiscussion = spread > 5;

            return (
              <div
                key={sample.id}
                className={`rounded-2xl border-2 p-4 space-y-3.5 ${
                  needsDiscussion ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200 bg-slate-50/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                    <input
                      type="text"
                      value={sample.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        saveSession({
                          ...session,
                          samples: session.samples.map((s, i) =>
                            i === sIdx ? { ...s, label: val } : s
                          ),
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-sm font-extrabold text-[#1B365D] w-56"
                    />
                    <select
                      value={sample.assignedBand}
                      onChange={(e) => {
                        const val = e.target.value as CalibrationSample['assignedBand'];
                        saveSession({
                          ...session,
                          samples: session.samples.map((s, i) =>
                            i === sIdx ? { ...s, assignedBand: val } : s
                          ),
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    >
                      {BAND_META.map((b) => (
                        <option key={b.id} value={b.id}>
                          합의 밴드: {b.label}
                        </option>
                      ))}
                    </select>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-extrabold text-[#1B365D]">
                      평균 {avgTotal}점
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold ${
                        needsDiscussion
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {needsDiscussion ? (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5" /> 편차 {spread}점 · 협의 필요
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" /> 편차 {spread}점 · 합의 안정
                        </>
                      )}
                    </span>
                  </div>
                  {session.samples.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        saveSession({
                          ...session,
                          samples: session.samples.filter((_, i) => i !== sIdx),
                        })
                      }
                      className="no-print p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                      aria-label="표본 삭제"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Excerpt */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    표본 답안 발췌 / 학생 수행 특징 요약
                  </label>
                  <textarea
                    rows={2}
                    value={sample.excerpt}
                    onChange={(e) => {
                      const val = e.target.value;
                      saveSession({
                        ...session,
                        samples: session.samples.map((s, i) =>
                          i === sIdx ? { ...s, excerpt: val } : s
                        ),
                      });
                    }}
                    placeholder="예: 핵심 어휘 6개 정확히 활용했으나 결론 문단이 1문장으로 짧음..."
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>

                {/* Multi-teacher scoring matrix */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold">
                        <th className="py-2 px-3 text-left border-b border-r border-slate-200">
                          평가 교사
                        </th>
                        {session.taskSpecificRubric.map((r) => (
                          <th
                            key={r.criterionId}
                            className="py-2 px-2 text-center border-b border-r border-slate-200"
                          >
                            {r.element} ({r.points})
                          </th>
                        ))}
                        <th className="py-2 px-3 text-center border-b border-slate-200">총점</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {session.teachers.map((tName, tIdx) => (
                        <tr key={tName}>
                          <td className="py-1.5 px-3 font-bold text-[#1B365D] border-r border-slate-200">
                            {tName}
                          </td>
                          {session.taskSpecificRubric.map((r) => {
                            const val = sample.scoresByTeacher[tName]?.[r.criterionId] ?? 0;
                            return (
                              <td
                                key={r.criterionId}
                                className="py-1.5 px-2 text-center border-r border-slate-200"
                              >
                                <input
                                  type="number"
                                  min={0}
                                  max={r.points}
                                  value={val}
                                  onChange={(e) => {
                                    const num = Math.min(r.points, Math.max(0, Number(e.target.value) || 0));
                                    saveSession({
                                      ...session,
                                      samples: session.samples.map((s, i) => {
                                        if (i !== sIdx) return s;
                                        return {
                                          ...s,
                                          scoresByTeacher: {
                                            ...s.scoresByTeacher,
                                            [tName]: {
                                              ...(s.scoresByTeacher[tName] || {}),
                                              [r.criterionId]: num,
                                            },
                                          },
                                        };
                                      }),
                                    });
                                  }}
                                  className="w-16 px-1.5 py-1 rounded-lg border border-slate-300 text-center font-bold text-slate-800"
                                />
                              </td>
                            );
                          })}
                          <td className="py-1.5 px-3 text-center font-extrabold text-[#005596]">
                            {teacherTotals[tIdx]}점
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Band Characteristic Note + Push to Rubric */}
                <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
                  <div className="flex-1">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      해당 밴드 특성 메모 및 채점 합의 근거
                    </label>
                    <input
                      type="text"
                      value={sample.consensusNote}
                      onChange={(e) => {
                        const val = e.target.value;
                        saveSession({
                          ...session,
                          samples: session.samples.map((s, i) =>
                            i === sIdx ? { ...s, consensusNote: val } : s
                          ),
                        });
                      }}
                      placeholder="예: 이 밴드 답안은 근거가 2개 이상이고 문법 오류가 의미 전달을 방해하지 않음"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApplySampleNoteToRubric(sample)}
                    className="no-print inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0"
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" /> 기준표 메모에 반영
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 3: General Agreement Log */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-2.5">
        <h2 className="text-sm font-extrabold text-[#1B365D]">
          3. 교과협의회 내부 표준화 총괄 합의 사항
        </h2>
        <textarea
          rows={4}
          value={session.generalAgreementNote}
          onChange={(e) => saveSession({ ...session, generalAgreementNote: e.target.value })}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
        />
      </section>
    </div>
  );
};
