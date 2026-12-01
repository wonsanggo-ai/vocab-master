import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Compass,
  HelpCircle,
  Mic,
  PenTool,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { CURRICULUM_SUBJECTS, DEFAULT_AI_USAGE_POLICY } from '../data/curriculumData';
import type {
  AppSettings,
  AssessmentDesignPlan,
  AssessmentFormat,
  PerformanceTaskSection,
  Student,
  VocabDeck,
} from '../types';
import { speakEnglish } from '../utils/helpers';
import { PUBLISHED_ASSESSMENT_STORAGE } from './AdminAssessmentView';

interface StudentAssessmentViewProps {
  student: Student;
  decks: VocabDeck[];
  settings: AppSettings;
  onOpenStudy: (deckId: string) => void;
}

function parsePercent(ratio: string | undefined): number {
  const m = String(ratio || '').match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 0;
}

function loadPublishedPlan(): AssessmentDesignPlan | null {
  try {
    const raw = localStorage.getItem(PUBLISHED_ASSESSMENT_STORAGE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AssessmentDesignPlan;
    if (parsed && parsed.publishedToStudents) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export const StudentAssessmentView: React.FC<StudentAssessmentViewProps> = ({
  student,
  decks,
  settings,
  onOpenStudy,
}) => {
  const [plan, setPlan] = useState<AssessmentDesignPlan | null>(() => loadPublishedPlan());
  const [selectedTab, setSelectedTab] = useState<AssessmentFormat>('written');

  const checkStorageKey = `vocabmaster_stu_check_${student.id}_${plan?.id || 'none'}`;
  const draftStorageKey = `vocabmaster_stu_draft_${student.id}_${plan?.id || 'none'}`;

  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(checkStorageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    setPlan(loadPublishedPlan());
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(checkStorageKey, JSON.stringify(checkedIds));
    } catch {
      // ignore
    }
  }, [checkStorageKey, checkedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(draftStorageKey, JSON.stringify(drafts));
    } catch {
      // ignore
    }
  }, [draftStorageKey, drafts]);

  const activeTasks = useMemo(() => {
    if (!plan) return [];
    const list: PerformanceTaskSection[] = [];
    if (plan.writtenTask?.enabled) list.push(plan.writtenTask);
    if (plan.oralTask?.enabled) list.push(plan.oralTask);
    if (list.length === 0) {
      list.push({
        enabled: true,
        format: plan.format,
        domain: plan.domain,
        title: plan.title,
        unitName: plan.unitName,
        reflectionRatio: plan.reflectionRatio || '50%',
        assessmentPeriod: plan.assessmentPeriod || '학기 중',
        achievementCodes: plan.achievementCodes,
        coreIdeas2022: plan.coreIdeas2022,
        reconstructedCoreIdeas: plan.reconstructedCoreIdeas,
        essentialQuestions: plan.essentialQuestions,
        contentElements: plan.contentElements,
        taskDescription: plan.taskDescription,
        taskSteps: plan.taskSteps,
        aiUsagePolicy: {
          allowed: plan.aiUsagePolicy?.allowed || DEFAULT_AI_USAGE_POLICY.allowed,
          prohibited: plan.aiUsagePolicy?.prohibited || DEFAULT_AI_USAGE_POLICY.prohibited,
        },
        rubric: plan.rubric,
      });
    }
    return list;
  }, [plan]);

  useEffect(() => {
    if (activeTasks.length > 0 && !activeTasks.some((t) => t.format === selectedTab)) {
      setSelectedTab(activeTasks[0].format);
    }
  }, [activeTasks, selectedTab]);

  if (!plan || activeTasks.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-8 sm:p-10 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-sky-50 text-[#005596] flex items-center justify-center mx-auto">
            <ClipboardList className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#1B365D]">
            아직 공개된 수행평가 안내가 없습니다
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            담당 선생님이 <strong>평가 설계 스튜디오</strong>에서 「학생에게 공개」를 켜면, 이번 학기
            수행평가의 <strong>영역·반영 비율·시기·핵심 질문·자기점검 체크리스트</strong>를 이곳에서
            한눈에 확인할 수 있습니다.
          </p>
        </div>
      </div>
    );
  }

  const subject = CURRICULUM_SUBJECTS[plan.subjectId];
  const currentTask = activeTasks.find((t) => t.format === selectedTab) || activeTasks[0];
  const totalRatio = activeTasks.reduce((s, t) => s + parsePercent(t.reflectionRatio), 0);
  const linkedDeck = plan.linkedDeckId
    ? decks.find((d) => d.id === plan.linkedDeckId) || decks[0]
    : decks[0];

  const taskCheckItems = currentTask.rubric.map((r) => ({
    id: `${currentTask.format}-${r.id}`,
    element: r.element,
    points: r.points,
    goalDesc: r.veryHigh,
  }));
  const checkedCount = taskCheckItems.filter((item) => checkedIds.includes(item.id)).length;
  const checkPct =
    taskCheckItems.length > 0 ? Math.round((checkedCount / taskCheckItems.length) * 100) : 0;

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const currentDraft = drafts[currentTask.format] || '';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Student-Friendly Banner */}
      <section className="bg-gradient-to-r from-[#0F2C59] via-[#1B365D] to-[#005596] rounded-2xl p-6 text-white shadow-md space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-sky-200">
              {plan.academicYearSemester || '2026학년도 1학기'} · {subject.name} 수행평가 안내
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {plan.schoolName} 영어과 수행평가 가이드
            </h1>
            <p className="text-sky-100 text-xs sm:text-sm">
              평가 기준과 준비 과정을 미리 확인하고, 자기점검 체크리스트와 연계 단어장으로 완벽하게 대비해 보세요.
            </p>
          </div>
          <div className="bg-white/15 backdrop-blur-xs rounded-2xl px-5 py-3 text-center shrink-0">
            <div className="text-[11px] text-sky-100 font-semibold">수행평가 총 반영 비율</div>
            <div className="text-2xl font-extrabold text-amber-300 mt-0.5">
              {totalRatio > 0 ? `${totalRatio}%` : plan.reflectionRatio || '50%'}
            </div>
          </div>
        </div>

        {plan.transferGoal && (
          <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-3 text-xs sm:text-sm text-sky-50 flex items-start gap-2.5">
            <Compass className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <span className="font-extrabold text-amber-200 mr-1.5">우리의 학습 목표:</span>
              {plan.transferGoal}
            </div>
          </div>
        )}
      </section>

      {/* Task Switcher Cards (논술형 / 구술형) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {activeTasks.map((t, idx) => {
          const active = t.format === currentTask.format;
          return (
            <button
              key={t.format}
              type="button"
              onClick={() => setSelectedTab(t.format)}
              className={`text-left rounded-2xl border-2 p-4 transition space-y-2 ${
                active
                  ? 'bg-white border-[#005596] shadow-sm'
                  : 'bg-white/80 border-[#DCE1E7] hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                    t.format === 'written'
                      ? 'bg-sky-100 text-[#005596]'
                      : 'bg-indigo-100 text-indigo-800'
                  }`}
                >
                  {t.format === 'written' ? (
                    <>
                      <PenTool className="w-3.5 h-3.5" /> 영역 {idx + 1} · 논술형 (서답형)
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" /> 영역 {idx + 1} · 구술형 (말하기)
                    </>
                  )}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                  반영 비율 {t.reflectionRatio || '25%'}
                </span>
              </div>
              <div className="text-base font-extrabold text-slate-900">{t.title}</div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#005596]" />
                  평가 시기: <strong className="text-slate-700">{t.assessmentPeriod || '학기 중'}</strong>
                </span>
                <span>단원: {t.unitName}</span>
              </div>
            </button>
          );
        })}
      </section>

      {/* Selected Task Simple Guide */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#1B365D]">{currentTask.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentTask.format === 'written' ? '논술형(서답형)' : '구술형'} · 반영 비율{' '}
              {currentTask.reflectionRatio || '25%'} · 예정 시기 {currentTask.assessmentPeriod || '학기 중'}
            </p>
          </div>
          {linkedDeck && (
            <button
              type="button"
              onClick={() => onOpenStudy(linkedDeck.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-bold transition"
            >
              <BookOpen className="w-4 h-4" />
              연계 단어장 암기하기 ({linkedDeck.name})
            </button>
          )}
        </div>

        {/* Essential Questions */}
        <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-4 space-y-2">
          <div className="text-xs font-extrabold text-[#1B365D] flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-[#005596]" /> 탐구 핵심 질문 (생각해 볼 거리)
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
            {currentTask.essentialQuestions.factual && (
              <li>
                <span className="font-bold text-[#005596] mr-1">[사실적]</span>
                {currentTask.essentialQuestions.factual}
              </li>
            )}
            {currentTask.essentialQuestions.conceptual && (
              <li>
                <span className="font-bold text-indigo-700 mr-1">[개념적]</span>
                {currentTask.essentialQuestions.conceptual}
              </li>
            )}
            {currentTask.essentialQuestions.debatable && (
              <li>
                <span className="font-bold text-amber-700 mr-1">[토론적]</span>
                {currentTask.essentialQuestions.debatable}
              </li>
            )}
          </ul>
        </div>

        {/* Task Guide & AI Rules */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
            <div className="text-xs font-extrabold text-[#1B365D]">무엇을 준비하나요? (과제 안내)</div>
            <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {currentTask.taskDescription}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
            <div className="text-xs font-extrabold text-[#1B365D]">AI 도구 활용 약속</div>
            <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 flex items-start gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <div>
                <strong>허용:</strong>{' '}
                {currentTask.aiUsagePolicy?.allowed || DEFAULT_AI_USAGE_POLICY.allowed}
              </div>
            </div>
            <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2.5 flex items-start gap-1.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div>
                <strong>금지:</strong>{' '}
                {currentTask.aiUsagePolicy?.prohibited || DEFAULT_AI_USAGE_POLICY.prohibited}
              </div>
            </div>
          </div>
        </div>

        {/* Student Self-Check Checklist */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-extrabold text-[#1B365D] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              나의 수행평가 자기점검 체크리스트 (채점 기준 핵심)
            </div>
            <span className="text-xs font-extrabold text-[#005596]">
              준비도 {checkedCount}/{taskCheckItems.length} ({checkPct}%)
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${checkPct}%` }}
            />
          </div>
          <div className="space-y-2">
            {taskCheckItems.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                    checked
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCheck(item.id)}
                    className="mt-1 rounded text-emerald-600"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                        {item.element}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-bold text-[#005596]">
                        배점 {item.points}점
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      목표 기준: {item.goalDesc}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Warm-up Draft & TTS Practice Box */}
        <div className="rounded-xl bg-amber-50/60 border border-amber-200/80 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-600" />
              {currentTask.format === 'written'
                ? '논술형 핵심 문장 연습장 (내 기기에 자동 저장)'
                : '구술형 발표 대본 연습장 & 원어민 발음 미리 듣기'}
            </div>
            <button
              type="button"
              onClick={() => {
                if (currentDraft.trim()) {
                  speakEnglish(currentDraft, settings.ttsAccent, settings.ttsRate);
                }
              }}
              disabled={!currentDraft.trim()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-bold disabled:opacity-40"
            >
              <Volume2 className="w-3.5 h-3.5" /> 내 문장 발음 듣기
            </button>
          </div>
          <textarea
            rows={3}
            value={currentDraft}
            onChange={(e) =>
              setDrafts((prev) => ({ ...prev, [currentTask.format]: e.target.value }))
            }
            placeholder={
              currentTask.format === 'written'
                ? '수행평가에 활용할 영어 핵심 문장이나 개요를 미리 연습해 보세요...'
                : '구술 발표할 영어 문장을 적어보고 [내 문장 발음 듣기]로 억양과 속도를 연습해 보세요...'
            }
            className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#005596]"
          />
        </div>
      </section>
    </div>
  );
};
