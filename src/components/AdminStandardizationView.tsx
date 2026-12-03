import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudDownload,
  CloudUpload,
  Code2,
  Copy,
  Download,
  FileJson,
  FileText,
  Lightbulb,
  Link2,
  Loader2,
  MessageSquareText,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Scale,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { computeDefaultLevelScores, CURRICULUM_SUBJECTS } from '../data/curriculumData';
import {
  mapSampleBankToRubric,
  STANDARDIZATION_SAMPLE_BANKS,
  type StandardizationSampleBank,
} from '../data/standardizationSamples';
import type {
  AppSettings,
  AssessmentDesignPlan,
  AssessmentFormat,
  CalibrationSample,
  PerformanceTaskSection,
  StandardizationSession,
  TaskSpecificRubricRow,
} from '../types';
import { evaluateStandardizationSession } from '../utils/assessmentFeedback';
import {
  downloadJsonFile,
  mergeStandardizationSessions,
  openStandardizationMinutesWindow,
} from '../utils/documentExports';
import {
  GEMINI_API_KEY_STORAGE,
  loadSavedGeminiModel,
  requestAiStandardizationFeedback,
  type AiStandardizationCoachingFeedback,
} from '../utils/geminiApi';
import { downloadCsvFile } from '../utils/helpers';
import {
  loadSessionsFromDriveSheet,
  pingGasEndpoint,
  saveSessionToDriveSheet,
  STANDARDIZATION_APPS_SCRIPT_CODE,
  stripLocalDataUrls,
} from '../utils/standardizationDrive';
import { ACTIVE_ASSESSMENT_STORAGE, SAVED_PLANS_STORAGE } from './AdminAssessmentView';
import { SampleAttachmentPane } from './SampleAttachmentPane';

const STANDARDIZATION_STORAGE = 'vocabmaster_standardization_sessions_v1';

interface AdminStandardizationViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onGoToAssessment?: () => void;
  currentTeacherId?: string;
  currentTeacherName?: string;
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

const LEGACY_MOCK_TEACHERS = ['교사 A', '교사 B', '교사 C'];

function isLegacyMockTeachersOnly(teachers: string[]): boolean {
  return (
    teachers.length === LEGACY_MOCK_TEACHERS.length &&
    teachers.every((t, idx) => t === LEGACY_MOCK_TEACHERS[idx])
  );
}

function loadSessions(): Record<string, StandardizationSession> {
  try {
    const raw = localStorage.getItem(STANDARDIZATION_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, StandardizationSession>;
      const cleaned: Record<string, StandardizationSession> = {};
      for (const [k, sess] of Object.entries(parsed)) {
        if (sess && Array.isArray(sess.teachers) && isLegacyMockTeachersOnly(sess.teachers)) {
          cleaned[k] = {
            ...sess,
            teachers: [],
            samples: (sess.samples || []).map((s) => ({
              ...s,
              scoresByTeacher: {},
            })),
          };
        } else {
          cleaned[k] = sess;
        }
      }
      return cleaned;
    }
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
  const teachers: string[] = [];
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

  // Preload realistic handwritten written calibration bank by default for written tasks
  // (without pre-populated mock teachers — teachers join explicitly by entering their own name)
  const matchedBank =
    format === 'written'
      ? STANDARDIZATION_SAMPLE_BANKS.find(
          (b) => b.format === 'written' && b.schoolLevel === plan.schoolLevel
        ) || STANDARDIZATION_SAMPLE_BANKS.find((b) => b.format === 'written')
      : undefined;

  if (matchedBank) {
    const cleanSamples = mapSampleBankToRubric(matchedBank, task.rubric).map((s) => ({
      ...s,
      scoresByTeacher: {},
    }));
    return {
      id: `${plan.id}__${format}`,
      updatedAt: new Date().toISOString(),
      planId: plan.id,
      planTitle: plan.title,
      taskFormat: format,
      taskTitle: task.title,
      teachers,
      taskSpecificRubric,
      samples: cleanSamples,
      generalAgreementNote: matchedBank.generalAgreementNote,
    };
  }

  const samples: CalibrationSample[] = [
    {
      id: `smp-${Date.now()}-1`,
      label: '표본 답안 1 (상위 예시)',
      excerpt: '주제에 맞는 핵심 어휘와 논리적 근거가 구체적으로 제시됨. 사소한 철자 오류 1건.',
      assignedBand: 'veryHigh',
      scoresByTeacher: {},
      consensusNote: '의사소통을 저해하지 않는 단순 오타 1~2건은 매우 높음 밴드 유지로 합의.',
    },
    {
      id: `smp-${Date.now()}-2`,
      label: '표본 답안 2 (중상 경계)',
      excerpt: '핵심 주장은 명확하나 근거 예시가 1개로 다소 부족하고 연결어 사용이 단조로움.',
      assignedBand: 'high',
      scoresByTeacher: {},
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

export const AdminStandardizationView: React.FC<AdminStandardizationViewProps> = ({
  settings,
  onUpdateSettings,
  showToast,
  onGoToAssessment,
  currentTeacherId,
  currentTeacherName,
}) => {
  const [plans, setPlans] = useState<AssessmentDesignPlan[]>(() => loadAvailablePlans());
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => plans[0]?.id || '');
  const [selectedFormat, setSelectedFormat] = useState<AssessmentFormat>('written');
  const [sessionsMap, setSessionsMap] = useState<Record<string, StandardizationSession>>(() =>
    loadSessions()
  );
  const [newTeacherName, setNewTeacherName] = useState('');
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinNameInput, setJoinNameInput] = useState('');
  const [showScoringRubricRef, setShowScoringRubricRef] = useState(false);
  const [activeSampleIdx, setActiveSampleIdx] = useState(0);
  const [isLoadingAiStd, setIsLoadingAiStd] = useState(false);
  const [aiStdFeedback, setAiStdFeedback] = useState<AiStandardizationCoachingFeedback | null>(null);
  const [showSampleBankDrawer, setShowSampleBankDrawer] = useState(false);
  const jsonImportModeRef = useRef<'merge' | 'replace'>('merge');
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  // Google Drive / Apps Script sync UI state
  const [gasUrlInput, setGasUrlInput] = useState(settings.standardizationGasUrl || '');
  const [showDriveSetup, setShowDriveSetup] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [connectedInfo, setConnectedInfo] = useState<{
    spreadsheetName: string;
    folderName: string;
    folderUrl?: string;
  } | null>(null);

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

  // Automatically sync Step 4 rubric changes (elements, points, added/removed criteria) into the active standardization session
  useEffect(() => {
    if (!selectedPlan || !currentTask || !session) return;
    const step4Rubric = currentTask.rubric || [];
    if (step4Rubric.length === 0) return;

    const existingRows = session.taskSpecificRubric || [];
    const needsSync =
      existingRows.length !== step4Rubric.length ||
      step4Rubric.some((r, idx) => {
        const cur = existingRows[idx];
        return !cur || cur.criterionId !== r.id || cur.element !== r.element || cur.points !== r.points;
      });

    if (!needsSync) return;

    const syncedRubric: TaskSpecificRubricRow[] = step4Rubric.map((r) => {
      const prev =
        existingRows.find((x) => x.criterionId === r.id) ||
        existingRows.find((x) => x.element === r.element);
      return {
        criterionId: r.id,
        element: r.element,
        points: r.points,
        veryHighSpec: prev?.veryHighSpec || `[과제특수] ${r.veryHigh}`,
        highSpec: prev?.highSpec || `[과제특수] ${r.high}`,
        mediumSpec: prev?.mediumSpec || `[과제특수] ${r.medium}`,
        lowSpec: prev?.lowSpec || `[과제특수] ${r.low}`,
        bandNotes: prev?.bandNotes || '',
      };
    });

    const syncedSession: StandardizationSession = {
      ...session,
      taskTitle: currentTask.title,
      taskSpecificRubric: syncedRubric,
      updatedAt: new Date().toISOString(),
    };

    setSessionsMap((prevMap) => {
      const nextMap = { ...prevMap, [syncedSession.id]: syncedSession };
      try {
        localStorage.setItem(STANDARDIZATION_STORAGE, JSON.stringify(nextMap));
      } catch {
        // ignore
      }
      return nextMap;
    });
  }, [selectedPlan, currentTask, session]);

  const getStep4LevelsForRow = (row: TaskSpecificRubricRow) => {
    const matched =
      currentTask?.rubric.find((r) => r.id === row.criterionId) ||
      currentTask?.rubric.find((r) => r.element === row.element);
    const levelScores: [number, number, number, number] =
      matched?.levelScores && matched.levelScores.length === 4
        ? (matched.levelScores.map((n) => Number(n) || 0) as [number, number, number, number])
        : computeDefaultLevelScores(row.points);
    const descs: [string, string, string, string] = [
      row.veryHighSpec || matched?.veryHigh || '',
      row.highSpec || matched?.high || '',
      row.mediumSpec || matched?.medium || '',
      row.lowSpec || matched?.low || '',
    ];
    return { levelScores, descs };
  };

  const stdDiagnostic = useMemo(
    () => (session ? evaluateStandardizationSession(session) : null),
    [session]
  );

  const handleRequestAiStdFeedback = async () => {
    if (!selectedPlan || !session || !stdDiagnostic) return;
    let savedKey = '';
    try {
      savedKey = localStorage.getItem(GEMINI_API_KEY_STORAGE) || '';
    } catch {
      // ignore
    }
    if (!savedKey.trim()) {
      showToast(
        'AI 표준화 컨설팅을 이용하려면 [평가 설계] 탭 상단의 [AI 코칭 API (선택)]에서 Gemini API 키를 먼저 설정해 주세요.',
        'warning'
      );
      return;
    }
    setIsLoadingAiStd(true);
    try {
      const res = await requestAiStandardizationFeedback({
        apiKey: savedKey,
        model: loadSavedGeminiModel(),
        plan: selectedPlan,
        session,
        diagnostic: stdDiagnostic,
      });
      setAiStdFeedback(res);
      showToast('내부 표준화 경계 기준 및 채점 눈맞춤 컨설팅 피드백이 도착했습니다.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'AI 표준화 피드백 요청 중 오류가 발생했습니다.',
        'error'
      );
    } finally {
      setIsLoadingAiStd(false);
    }
  };

  const saveSession = (next: StandardizationSession, toastMsg?: string) => {
    const updated = { ...next, updatedAt: new Date().toISOString() };
    const nextMap = { ...sessionsMap, [updated.id]: updated };
    setSessionsMap(nextMap);
    try {
      localStorage.setItem(STANDARDIZATION_STORAGE, JSON.stringify(nextMap));
    } catch {
      // Fallback: strip localDataUrl for Drive-synced attachments if localStorage quota is tight
      try {
        const compactMap: Record<string, StandardizationSession> = {};
        for (const [k, v] of Object.entries(nextMap)) {
          compactMap[k] = stripLocalDataUrls(v);
        }
        localStorage.setItem(STANDARDIZATION_STORAGE, JSON.stringify(compactMap));
      } catch {
        // ignore
      }
    }
    if (toastMsg) showToast(toastMsg, 'success');
  };

  const activeGasUrl = (settings.standardizationGasUrl || '').trim();

  const handleSaveAndTestGasUrl = async () => {
    const trimmed = gasUrlInput.trim();
    onUpdateSettings({ ...settings, standardizationGasUrl: trimmed });
    if (!trimmed) {
      setConnectedInfo(null);
      showToast('드라이브 동기화 URL을 해제했습니다. (로컬 모드)', 'info');
      return;
    }
    setIsSyncingDrive(true);
    try {
      const res = await pingGasEndpoint(trimmed);
      if (res.ok && res.spreadsheetName) {
        setConnectedInfo({
          spreadsheetName: res.spreadsheetName,
          folderName: res.folderName || 'VocabMaster_내부표준화_표본',
          folderUrl: res.folderUrl,
        });
        showToast(
          `[${res.spreadsheetName}] 시트 및 드라이브 폴더(${res.folderName}) 연결을 확인했습니다!`,
          'success'
        );
      } else {
        setConnectedInfo(null);
        showToast(`연결 실패: ${res.error || '웹 앱 URL과 배포 권한을 확인해 주세요.'}`, 'error');
      }
    } finally {
      setIsSyncingDrive(false);
    }
  };

  const handlePushSessionToDrive = async () => {
    if (!session || !activeGasUrl) {
      setShowDriveSetup(true);
      showToast('먼저 학교 사본 시트의 Apps Script 웹 앱 URL을 연결해 주세요.', 'warning');
      return;
    }
    setIsSyncingDrive(true);
    try {
      const res = await saveSessionToDriveSheet(activeGasUrl, session.id, session);
      if (res.ok) {
        showToast('현재 내부 표준화 기준표·가채점 기록을 학교 시트에 저장했습니다.', 'success');
      } else {
        showToast(`시트 저장 실패: ${res.error || '오류'}`, 'error');
      }
    } finally {
      setIsSyncingDrive(false);
    }
  };

  const handlePullSessionsFromDrive = async () => {
    if (!activeGasUrl) {
      setShowDriveSetup(true);
      showToast('먼저 학교 사본 시트의 Apps Script 웹 앱 URL을 연결해 주세요.', 'warning');
      return;
    }
    setIsSyncingDrive(true);
    try {
      const res = await loadSessionsFromDriveSheet(activeGasUrl);
      if (res.ok && res.sessions) {
        const merged = { ...sessionsMap, ...res.sessions };
        setSessionsMap(merged);
        try {
          localStorage.setItem(STANDARDIZATION_STORAGE, JSON.stringify(merged));
        } catch {
          // ignore
        }
        const count = Object.keys(res.sessions).length;
        showToast(`학교 시트에서 내부 표준화 세션 ${count}건을 불러왔습니다.`, 'success');
      } else {
        showToast(`불러오기 실패: ${res.error || '오류'}`, 'error');
      }
    } finally {
      setIsSyncingDrive(false);
    }
  };

  const handleCopySchoolShareLink = async () => {
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams();
    if (settings.liveWordsSheetUrl) params.set('sheet', settings.liveWordsSheetUrl);
    if (activeGasUrl) params.set('gas', activeGasUrl);
    if (settings.orgName) params.set('org', settings.orgName);
    const shareUrl = `${base}?${params.toString()}`;
    await navigator.clipboard.writeText(shareUrl);
    showToast('동학년 교사 공유 링크(?sheet + ?gas 포함)가 복사되었습니다.', 'success');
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

  const registerTeacherToSession = (rawName: string): boolean => {
    if (!session) return false;
    const name = rawName.trim();
    if (!name) {
      showToast('참가할 본인 성함을 입력해 주세요.', 'warning');
      return false;
    }
    if (session.teachers.includes(name)) {
      showToast(`"${name}" 선생님은 이미 참가 등록되어 있습니다.`, 'warning');
      return false;
    }
    const zeroScoreMap: Record<string, number> = {};
    for (const row of session.taskSpecificRubric) {
      zeroScoreMap[row.criterionId] = 0;
    }
    const nextSession: StandardizationSession = {
      ...session,
      teachers: [...session.teachers, name],
      samples: session.samples.map((s) => ({
        ...s,
        scoresByTeacher: {
          ...s.scoresByTeacher,
          [name]: { ...zeroScoreMap },
        },
      })),
    };
    saveSession(nextSession, `"${name}" 선생님이 내부 표준화에 참가했습니다. 표본 답안 채점을 시작해 주세요.`);
    if (activeGasUrl) {
      void saveSessionToDriveSheet(activeGasUrl, nextSession.id, nextSession);
    }
    return true;
  };

  const handleJoinStandardization = () => {
    if (registerTeacherToSession(joinNameInput)) {
      setJoinNameInput('');
      setShowJoinModal(false);
    }
  };

  const handleAddTeacher = () => {
    if (registerTeacherToSession(newTeacherName)) {
      setNewTeacherName('');
    }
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
    setActiveSampleIdx(session.samples.length);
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

  const handleLoadSampleBank = (bank: StandardizationSampleBank) => {
    if (!session || !currentTask) return;
    const zeroScoreMap: Record<string, number> = {};
    for (const row of session.taskSpecificRubric) {
      zeroScoreMap[row.criterionId] = 0;
    }
    const mappedSamples = mapSampleBankToRubric(bank, currentTask.rubric).map((s) => {
      const scoresByTeacher: Record<string, Record<string, number>> = {};
      for (const tName of session.teachers) {
        scoresByTeacher[tName] = { ...zeroScoreMap };
      }
      return {
        ...s,
        scoresByTeacher,
      };
    });
    saveSession(
      {
        ...session,
        teachers: [...session.teachers],
        samples: mappedSamples,
        generalAgreementNote: bank.generalAgreementNote,
      },
      `「${bank.title}」 표본 답안 ${mappedSamples.length}편을 불러왔습니다. 참여 교사가 직접 채점해 주세요.`
    );
    setActiveSampleIdx(0);
    setShowSampleBankDrawer(false);
  };

  const handleExportSessionJson = () => {
    if (!session) return;
    const safeTitle = session.taskTitle.replace(/[\\/:*?"<>|]/g, '_');
    downloadJsonFile(`내부표준화_공유세션_${safeTitle}.json`, stripLocalDataUrls(session));
    showToast('동학년 공유용 내부 표준화 JSON 파일이 다운로드되었습니다.', 'success');
  };

  const handleTriggerJsonImport = (mode: 'merge' | 'replace') => {
    jsonImportModeRef.current = mode;
    jsonFileInputRef.current?.click();
  };

  const handleJsonFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !session) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StandardizationSession;
      if (!parsed || !Array.isArray(parsed.samples) || !Array.isArray(parsed.teachers)) {
        showToast('올바른 내부 표준화 세션 JSON 파일이 아닙니다.', 'error');
        return;
      }
      if (jsonImportModeRef.current === 'merge') {
        const res = mergeStandardizationSessions(session, parsed);
        saveSession(
          res.merged,
          `동학년 채점 병합 완료! 신규 교사 ${res.addedTeachers.length}명, 병합 표본 ${res.mergedSampleCount}편, 추가 표본 ${res.addedSampleCount}편.`
        );
      } else {
        saveSession(
          {
            ...parsed,
            id: session.id,
            planId: session.planId,
            updatedAt: new Date().toISOString(),
          },
          `세션 파일("${file.name}")을 불러왔습니다.`
        );
        setActiveSampleIdx(0);
      }
    } catch {
      showToast('JSON 파일을 읽는 중 오류가 발생했습니다.', 'error');
    }
  };

  const handleOpenMinutes = () => {
    if (!session || !selectedPlan || !stdDiagnostic) return;
    const ok = openStandardizationMinutesWindow(session, selectedPlan, stdDiagnostic, settings.orgName);
    if (!ok) {
      showToast('팝업이 차단되었습니다. 브라우저 팝업 허용 후 다시 시도해 주세요.', 'warning');
    }
  };

  if (!selectedPlan || !session || !currentTask || !stdDiagnostic) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white rounded-2xl border border-[#DCE1E7] p-8 text-center space-y-4">
          <Scale className="w-8 h-8 text-[#005596] mx-auto" />
          <h1 className="text-lg font-extrabold text-[#1B365D]">
            먼저 [평가 설계] 탭에서 수행평가 계획을 열어 주세요
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            교사 주도 평가 설계 스튜디오에서 수행평가 설계서를 작성하면 해당 채점 기준표를 바탕으로 동학년 내부 표준화를 진행할 수 있습니다.
          </p>
          {onGoToAssessment && (
            <button
              type="button"
              onClick={onGoToAssessment}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-extrabold transition"
            >
              <ArrowLeft className="w-4 h-4" /> [평가 설계] 스튜디오로 이동
            </button>
          )}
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
              INTERNAL STANDARDIZATION · 대구미래역량 Ⅳ-3 일관된 평가 준거
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              수행평가 내부 표준화 · 채점 신뢰도 스튜디오
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/90 max-w-2xl">
              일반적 채점 기준표를 바탕으로 <strong>과제특수 채점 기준표</strong>를 명문화하고,
              동학년 교사들이 표본 답안을 공동 가채점하며 <strong>채점 편차 분석·경계 기준 합의</strong>를 기록합니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onGoToAssessment && (
              <button
                type="button"
                onClick={onGoToAssessment}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-xs font-bold"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> 평가 설계
              </button>
            )}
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
              onClick={handleOpenMinutes}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold"
            >
              <FileText className="w-3.5 h-3.5" /> 표준화 협의록 인쇄/PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white text-[#1B365D] hover:bg-sky-50 text-xs font-extrabold"
            >
              <Printer className="w-3.5 h-3.5" /> 화면 인쇄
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
              {plans.map((p) => {
                const taskForFormat = getTaskFromPlan(p, selectedFormat);
                return (
                  <option key={p.id} value={p.id}>
                    [{CURRICULUM_SUBJECTS[p.subjectId].name}] {taskForFormat.title} (
                    {p.academicYearSemester || '2026학년도 1학기'})
                  </option>
                );
              })}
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

      {/* Teacher Collaboration (JSON Export/Merge) & Sample Answer Bank Bar */}
      <section className="no-print bg-white rounded-2xl border border-[#DCE1E7] shadow-xs overflow-hidden">
        <input
          ref={jsonFileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleJsonFileSelected}
        />
        <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-indigo-50/50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-[#1B365D]">
                모의 채점 표본 뱅크 (4수준+경계 사례) · 동학년 JSON 채점 병합
              </div>
              <p className="text-[11px] text-slate-600">
                실제 학생 영어 답안 뱅크로 교과협의회 모의 채점을 진행하거나, 교사별 JSON 채점 파일을 하나로 병합해 편차를 즉시 분석하세요.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setJoinNameInput('');
                setShowJoinModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-xs transition"
            >
              <Users className="w-3.5 h-3.5" /> 내부표준화 참가하기
            </button>
            {STANDARDIZATION_SAMPLE_BANKS.filter((b) => b.format === 'written').map((bank) => (
              <button
                key={bank.id}
                type="button"
                onClick={() => handleLoadSampleBank(bank)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#005596] hover:bg-[#1B365D] text-white text-xs font-extrabold"
              >
                <BookOpen className="w-3.5 h-3.5" />
                {bank.schoolLevel === 'middle' ? '중학교 손글씨 (5편)' : '고등학교 손글씨 (5편)'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowSampleBankDrawer((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-[#1B365D] text-xs font-extrabold"
            >
              전체 표본 ({STANDARDIZATION_SAMPLE_BANKS.length})
              {showSampleBankDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleExportSessionJson}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold"
            >
              <FileJson className="w-3.5 h-3.5 text-indigo-600" /> JSON 내보내기
            </button>
            <button
              type="button"
              onClick={() => handleTriggerJsonImport('merge')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
              title="동학년 교사가 보낸 JSON 파일의 채점 점수를 현재 세션에 합칩니다"
            >
              <Upload className="w-3.5 h-3.5" /> 동료 채점 병합
            </button>
            <button
              type="button"
              onClick={() => handleTriggerJsonImport('replace')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-600 text-[11px] font-bold"
            >
              JSON 불러오기
            </button>
          </div>
        </div>

        {showSampleBankDrawer && (
          <div className="p-5 border-t border-indigo-100 bg-white grid grid-cols-1 md:grid-cols-3 gap-3">
            {STANDARDIZATION_SAMPLE_BANKS.map((bank) => (
              <div
                key={bank.id}
                className="rounded-xl border border-slate-200 hover:border-[#005596] bg-slate-50/70 p-4 flex flex-col justify-between gap-3 transition"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-extrabold">
                      {bank.badge}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {bank.format === 'written' ? '논술형' : '구술형'}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-[#1B365D] leading-snug">
                    {bank.title}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{bank.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleLoadSampleBank(bank)}
                  className="w-full py-2 rounded-lg bg-[#005596] hover:bg-[#1B365D] text-white text-xs font-extrabold transition"
                >
                  현재 루브릭에 이 표본 뱅크 적용
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Google Drive & Sheet Sync Bar (School-Independent via Copied Sheet Apps Script) */}
      <section className="no-print bg-white rounded-2xl border border-[#DCE1E7] shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                activeGasUrl ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-[#005596]'
              }`}
            >
              <Cloud className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-[#1B365D]">
                  학교 구글 드라이브 · 시트 동기화
                </span>
                {activeGasUrl ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                    {connectedInfo ? `연결됨 · ${connectedInfo.spreadsheetName}` : '웹 앱 URL 연결됨'}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-bold">
                    로컬 모드 (URL 연결 시 동학년 실시간 공유)
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                사본 시트의 Apps Script를 연결하면 스캔된 학생 답안(이미지/PDF)이 <strong>그 학교 선생님의 드라이브</strong>에 비공개 저장·동기화됩니다.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activeGasUrl && (
              <>
                <button
                  type="button"
                  disabled={isSyncingDrive}
                  onClick={handlePullSessionsFromDrive}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-[#005596] disabled:opacity-50"
                >
                  {isSyncingDrive ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudDownload className="w-3.5 h-3.5" />
                  )}
                  시트에서 불러오기
                </button>
                <button
                  type="button"
                  disabled={isSyncingDrive}
                  onClick={handlePushSessionToDrive}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  드라이브 · 시트에 저장
                </button>
                <button
                  type="button"
                  onClick={handleCopySchoolShareLink}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold text-slate-700"
                  title="같은 학교 동학년 교사에게 이 링크를 공유하면 별도 설정 없이 바로 드라이브 동기화됨"
                >
                  <Link2 className="w-3.5 h-3.5" /> 교사 공유 링크
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowDriveSetup((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-bold"
            >
              <Code2 className="w-3.5 h-3.5" />
              {showDriveSetup ? '설정 닫기' : '드라이브 연결 / 배포용 코드'}
              {showDriveSetup ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {showDriveSetup && (
          <div className="p-5 border-t border-slate-200 space-y-4 bg-white">
            {/* URL Input Row */}
            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold text-[#1B365D]">
                학교 사본 시트 Apps Script 웹 앱 URL
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={gasUrlInput}
                  onChange={(e) => setGasUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={isSyncingDrive}
                  onClick={handleSaveAndTestGasUrl}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#005596] hover:bg-[#1B365D] text-white text-xs font-extrabold shrink-0 disabled:opacity-50"
                >
                  {isSyncingDrive ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  URL 저장 및 연결 테스트
                </button>
              </div>
              {connectedInfo?.folderUrl && (
                <div className="text-[11px] text-emerald-700 font-semibold">
                  ✓ 저장 폴더:{' '}
                  <a
                    href={connectedInfo.folderUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    {connectedInfo.folderName} (구글 드라이브에서 열기)
                  </a>
                </div>
              )}
            </div>

            {/* 3-Step Guide + Code Copy */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[#1B365D]">
                  다른 학교에 시트 배포 시 설치 방법 (학교당 대표 교사 1회만 진행)
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(STANDARDIZATION_APPS_SCRIPT_CODE);
                      showToast('배포용 Apps Script(Code.gs) 전체 코드가 복사되었습니다.', 'success');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    <Copy className="w-3.5 h-3.5" /> Code.gs 원클릭 복사
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowScriptCode((v) => !v)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    {showScriptCode ? '코드 숨기기' : '코드 미리보기'}
                  </button>
                </div>
              </div>

              <ol className="text-xs text-slate-700 space-y-1 list-decimal list-inside leading-relaxed">
                <li>
                  배포받은 구글 시트를 <strong>사본 만들기</strong>로 내 드라이브에 복사한 뒤, 상단 메뉴{' '}
                  <code className="px-1 py-0.5 rounded bg-white border border-slate-200">
                    확장 프로그램 → Apps Script
                  </code>
                  를 엽니다.
                </li>
                <li>
                  기존 내용을 지우고 위 <strong>Code.gs 전체 코드</strong>를 붙여넣어 저장(Ctrl+S)합니다.
                </li>
                <li>
                  우측 상단 <strong>배포 → 새 배포 → 웹 앱</strong> 선택 → 실행 주체:{' '}
                  <strong>나</strong>, 액세스 권한: <strong>모든 사용자</strong>로 배포 후 생성된{' '}
                  <strong>웹 앱 URL</strong>을 위 입력칸에 붙여넣고 저장합니다. (이후{' '}
                  <strong>교사 공유 링크</strong>를 동학년 선생님들께 보내면 별도 설정 없이 바로 공동 사용 가능!)
                </li>
              </ol>

              {showScriptCode && (
                <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] overflow-x-auto max-h-64 leading-relaxed">
                  {STANDARDIZATION_APPS_SCRIPT_CODE}
                </pre>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Real-Time Standardization Diagnostic & Rater Calibration Feedback Panel */}
      <section className="no-print bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-extrabold text-[#005596] uppercase tracking-wider">
                STANDARDIZATION READINESS &amp; CALIBRATION FEEDBACK
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-black ${
                  stdDiagnostic.overallScore >= 85
                    ? 'bg-emerald-100 text-emerald-800'
                    : stdDiagnostic.overallScore >= 60
                    ? 'bg-sky-100 text-[#005596]'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                표준화 준비도 {stdDiagnostic.overallScore}점
              </span>
            </div>
            <h2 className="text-base font-extrabold text-[#1B365D]">
              내부 표준화 실시간 진단 · 교사 간 채점 신뢰도 피드백
            </h2>
          </div>
          <button
            type="button"
            disabled={isLoadingAiStd}
            onClick={handleRequestAiStdFeedback}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-extrabold disabled:opacity-50 transition"
          >
            {isLoadingAiStd ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            )}
            AI 표준화 경계 기준 컨설팅 (선택)
          </button>
        </div>

        {/* KPI & Band Coverage Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
            <div className="text-[11px] font-bold text-slate-500">과제특수 채점 기준 구체화율</div>
            <div className="flex items-baseline justify-between">
              <span className="text-lg font-black text-[#1B365D]">
                {stdDiagnostic.specCompletionPct}%
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                경계 메모 {stdDiagnostic.bandNoteCount}/{session.taskSpecificRubric.length}개
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-[#005596] rounded-full"
                style={{ width: `${stdDiagnostic.specCompletionPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-500">
              수준별 앵커(Anchor) 표본 확보 ({stdDiagnostic.coveredBands.length}/4 밴드)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BAND_META.map((b) => {
                const covered = stdDiagnostic.coveredBands.includes(b.id);
                return (
                  <span
                    key={b.id}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                      covered
                        ? b.badgeCls
                        : 'bg-white border border-dashed border-slate-300 text-slate-400'
                    }`}
                  >
                    {covered ? '✓ ' : ''}
                    {b.label}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-500">
              교사별 가채점 경향 (전체 평균 대비 편차)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stdDiagnostic.teacherBiasStats.map((st) => {
                const badgeCls =
                  st.tendencyLabel === '평균 부합'
                    ? 'bg-emerald-100 text-emerald-800'
                    : st.tendencyLabel === '엄격 경향'
                    ? 'bg-indigo-100 text-indigo-800'
                    : 'bg-amber-100 text-amber-900';
                return (
                  <span
                    key={st.teacherName}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-bold ${badgeCls}`}
                    title={`평균 ${st.avgScore}점 (전체 평균 대비 ${st.deltaFromMean >= 0 ? '+' : ''}${st.deltaFromMean}점)`}
                  >
                    {st.teacherName} {st.avgScore}점 ({st.tendencyLabel})
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Rule-Based Diagnostic Feedback Items */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {stdDiagnostic.items.map((item) => {
            const cls =
              item.severity === 'pass'
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                : item.severity === 'warn'
                ? 'bg-rose-50/80 border-rose-200 text-rose-950'
                : 'bg-amber-50/70 border-amber-200 text-amber-950';
            return (
              <div key={item.id} className={`rounded-xl border p-3 space-y-1 text-xs ${cls}`}>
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
              </div>
            );
          })}
        </div>

        {/* Optional AI Standardization Consulting Feedback */}
        {aiStdFeedback && (
          <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-extrabold text-[#1B365D]">
                <MessageSquareText className="w-4 h-4 text-[#005596]" />
                AI 내부 표준화 컨설팅 피드백 (협의회 참고용 · 자동 덮어쓰기 없음)
              </div>
              <span className="text-[10px] text-slate-500">{aiStdFeedback.generatedAt}</span>
            </div>
            <p className="text-slate-800 font-medium leading-relaxed">{aiStdFeedback.summary}</p>
            {aiStdFeedback.boundarySuggestions.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {aiStdFeedback.boundarySuggestions.map((b, i) => (
                  <div key={i} className="rounded-xl bg-white border border-sky-200 p-3 space-y-1">
                    <div className="font-extrabold text-[#005596]">[{b.element}] 경계 기준 제안</div>
                    <div className="text-[11px] text-slate-600">• 모호 지점: {b.issue}</div>
                    <div className="text-[11px] font-semibold text-slate-800">
                      • 추천 규칙: {b.suggestedBoundaryRule}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {aiStdFeedback.raterCalibrationNotes.length > 0 && (
                <div className="rounded-xl bg-white/80 border border-slate-200 p-3 space-y-1">
                  <div className="font-extrabold text-[#1B365D]">교사 간 채점 눈맞춤(Calibration) 조언</div>
                  <ul className="list-disc list-inside text-[11px] text-slate-700 space-y-0.5">
                    {aiStdFeedback.raterCalibrationNotes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiStdFeedback.discussionQuestions.length > 0 && (
                <div className="rounded-xl bg-white/80 border border-slate-200 p-3 space-y-1">
                  <div className="font-extrabold text-[#1B365D]">동학년 교과협의회 토의 안건</div>
                  <ul className="list-disc list-inside text-[11px] text-slate-700 space-y-0.5">
                    {aiStdFeedback.discussionQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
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
            <button
              type="button"
              onClick={() => {
                setJoinNameInput('');
                setShowJoinModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-xs transition"
            >
              <Users className="w-3.5 h-3.5" /> 내부표준화 참가하기
            </button>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newTeacherName}
                onChange={(e) => setNewTeacherName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddTeacher();
                }}
                placeholder="본인 성함 직접 입력..."
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs w-36"
              />
              <button
                type="button"
                onClick={handleAddTeacher}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                + 참가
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
          {session.teachers.length === 0 ? (
            <span className="text-xs text-amber-700 font-semibold">
              아직 참가한 교사가 없습니다. [내부표준화 참가하기]를 눌러 본인 성함을 입력해 주세요.
            </span>
          ) : (
            session.teachers.map((tName) => (
              <span
                key={tName}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-xs font-bold text-[#1B365D]"
              >
                {tName}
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
              </span>
            ))
          )}
        </div>

        {/* Sample Selector Tabs */}
        <div className="no-print flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
          {session.samples.map((smp, idx) => {
            const totals = session.teachers.map((tName) =>
              session.taskSpecificRubric.reduce(
                (sum, r) => sum + (Number(smp.scoresByTeacher[tName]?.[r.criterionId]) || 0),
                0
              )
            );
            const sp = totals.length > 1 ? Math.max(...totals) - Math.min(...totals) : 0;
            const isSelected = Math.min(activeSampleIdx, session.samples.length - 1) === idx;
            return (
              <button
                key={smp.id}
                type="button"
                onClick={() => setActiveSampleIdx(idx)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                  isSelected
                    ? 'bg-[#1B365D] text-white border-[#1B365D] shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>{smp.label}</span>
                {smp.attachment && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                      isSelected ? 'bg-white/20 text-sky-100' : 'bg-sky-50 text-[#005596]'
                    }`}
                  >
                    {smp.attachment.kind === 'pdf' ? 'PDF' : 'IMG'}
                  </span>
                )}
                {sp > 5 && (
                  <span className="w-2 h-2 rounded-full bg-amber-400" title={`편차 ${sp}점 · 협의 필요`} />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Sample Split-Screen Workspace */}
        {(() => {
          const sIdx = Math.min(activeSampleIdx, Math.max(0, session.samples.length - 1));
          const sample = session.samples[sIdx];
          if (!sample) return null;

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
              className={`rounded-2xl border-2 p-4 sm:p-5 space-y-4 ${
                needsDiscussion ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200 bg-slate-50/40'
              }`}
            >
              {/* Sample Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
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
                    onClick={() => {
                      saveSession({
                        ...session,
                        samples: session.samples.filter((_, i) => i !== sIdx),
                      });
                      setActiveSampleIdx(Math.max(0, sIdx - 1));
                    }}
                    className="no-print p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                    aria-label="표본 삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Split-Screen: Left = Scanned Image/PDF + Excerpt, Right = Multi-Teacher Scoring + Notes */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: Scanned Student Answer Viewer + Text Summary */}
                <div className="lg:col-span-6 space-y-3">
                  <SampleAttachmentPane
                    sampleLabel={sample.label}
                    attachment={sample.attachment}
                    gasUrl={activeGasUrl}
                    onChangeAttachment={(nextAtt) => {
                      const nextSession: StandardizationSession = {
                        ...session,
                        samples: session.samples.map((s, i) =>
                          i === sIdx ? { ...s, attachment: nextAtt } : s
                        ),
                      };
                      saveSession(nextSession);
                      if (activeGasUrl && nextAtt?.driveFileId) {
                        void saveSessionToDriveSheet(activeGasUrl, nextSession.id, nextSession);
                      }
                    }}
                    showToast={showToast}
                  />

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      표본 답안 텍스트 발췌 / 학생 수행 특징 메모
                    </label>
                    <textarea
                      rows={3}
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
                      placeholder="예: 핵심 어휘 6개 정확히 활용했으나 결론 문단이 1문장으로 짧음 (구술형은 발화 전사 메모 입력)..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs leading-relaxed"
                    />
                  </div>
                </div>

                {/* Right Column: Multi-Teacher Scoring Matrix + Band Characteristic Note */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-extrabold text-[#1B365D]">
                        교사별 공동 가채점표{' '}
                        <span className="font-semibold text-[#005596]">
                          (Step 4 채점 기준표 급간 연동)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowScoringRubricRef((v) => !v)}
                        className={`no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                          showScoringRubricRef
                            ? 'bg-[#005596] text-white border-[#005596]'
                            : 'bg-sky-50 text-[#005596] border-sky-200 hover:bg-sky-100'
                        }`}
                      >
                        <BookOpen className="w-3 h-3" />
                        {showScoringRubricRef ? '채점 기준표 닫기' : 'Step 4 채점 기준표 보며 채점'}
                      </button>
                    </div>

                    {showScoringRubricRef && (
                      <div className="no-print rounded-xl bg-sky-50/70 border border-sky-200 p-3 space-y-2 max-h-60 overflow-y-auto">
                        <div className="text-[11px] font-extrabold text-[#1B365D]">
                          Step 4 연동 4수준 채점 기준표 (총{' '}
                          {session.taskSpecificRubric.reduce((s, r) => s + r.points, 0)}점)
                        </div>
                        {session.taskSpecificRubric.map((r) => {
                          const { levelScores, descs } = getStep4LevelsForRow(r);
                          const bandNames = ['매우 높음', '높음', '보통', '낮음'];
                          const bandColors = [
                            'bg-emerald-50 border-emerald-200 text-emerald-950',
                            'bg-sky-50 border-sky-200 text-sky-950',
                            'bg-amber-50 border-amber-200 text-amber-950',
                            'bg-rose-50 border-rose-200 text-rose-950',
                          ];
                          return (
                            <div
                              key={r.criterionId}
                              className="rounded-lg bg-white border border-sky-200/80 p-2 space-y-1.5"
                            >
                              <div className="text-[11px] font-extrabold text-[#1B365D]">
                                {r.element}{' '}
                                <span className="text-[#005596]">
                                  ({r.points}점 · 급간 {levelScores.join('/')})
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {bandNames.map((bName, bIdx) => (
                                  <div
                                    key={bName}
                                    className={`rounded-md border px-2 py-1 text-[10px] leading-snug ${bandColors[bIdx]}`}
                                  >
                                    <strong>
                                      {bName} ({levelScores[bIdx]}점):
                                    </strong>{' '}
                                    {descs[bIdx]}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700 font-bold">
                            <th className="py-2 px-2.5 text-left border-b border-r border-slate-200">
                              평가 교사
                            </th>
                            {session.taskSpecificRubric.map((r) => {
                              const { levelScores } = getStep4LevelsForRow(r);
                              return (
                                <th
                                  key={r.criterionId}
                                  className="py-2 px-1.5 text-center border-b border-r border-slate-200"
                                >
                                  <div className="leading-tight">{r.element}</div>
                                  <div className="text-[10px] font-semibold text-[#005596]">
                                    {r.points}점 ({levelScores.join('/')})
                                  </div>
                                </th>
                              );
                            })}
                            <th className="py-2 px-2.5 text-center border-b border-slate-200">총점</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {session.teachers.length === 0 ? (
                            <tr>
                              <td
                                colSpan={session.taskSpecificRubric.length + 2}
                                className="py-6 px-4 text-center space-y-2.5 bg-slate-50/70"
                              >
                                <p className="text-xs font-bold text-slate-600">
                                  참가 등록된 교사가 아직 없습니다. 본인 성함을 입력해 내부표준화에 참가하세요.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setJoinNameInput('');
                                    setShowJoinModal(true);
                                  }}
                                  className="no-print inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-xs transition"
                                >
                                  <Users className="w-3.5 h-3.5" /> 내부표준화 참가하기
                                </button>
                              </td>
                            </tr>
                          ) : (
                            session.teachers.map((tName, tIdx) => (
                            <tr key={tName}>
                              <td className="py-2 px-2.5 font-bold text-[#1B365D] border-r border-slate-200 whitespace-nowrap align-middle">
                                {tName}
                              </td>
                              {session.taskSpecificRubric.map((r) => {
                                const val = sample.scoresByTeacher[tName]?.[r.criterionId] ?? 0;
                                const { levelScores, descs } = getStep4LevelsForRow(r);
                                const shortLabels = ['매우', '높음', '보통', '낮음'];
                                const activeStyles = [
                                  'bg-emerald-600 text-white border-emerald-600',
                                  'bg-sky-600 text-white border-sky-600',
                                  'bg-amber-500 text-white border-amber-500',
                                  'bg-rose-500 text-white border-rose-500',
                                ];
                                const updateScore = (nextScore: number) => {
                                  const num = Math.min(r.points, Math.max(0, nextScore));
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
                                };
                                return (
                                  <td
                                    key={r.criterionId}
                                    className="py-2 px-1.5 text-center border-r border-slate-200 align-middle"
                                  >
                                    <div className="flex flex-col items-center gap-1">
                                      <div className="no-print grid grid-cols-2 gap-1 w-full max-w-[112px]">
                                        {levelScores.map((lvScore, lvIdx) => {
                                          const isSelected = val === lvScore;
                                          return (
                                            <button
                                              key={lvIdx}
                                              type="button"
                                              title={`${shortLabels[lvIdx]} (${lvScore}점): ${descs[lvIdx]}`}
                                              onClick={() => updateScore(lvScore)}
                                              className={`px-1 py-0.5 rounded border text-[10px] font-extrabold leading-tight transition ${
                                                isSelected
                                                  ? activeStyles[lvIdx]
                                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                              }`}
                                            >
                                              {shortLabels[lvIdx]} {lvScore}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <input
                                        type="number"
                                        min={0}
                                        max={r.points}
                                        value={val}
                                        onChange={(e) => updateScore(Number(e.target.value) || 0)}
                                        className="w-16 px-1 py-0.5 rounded-md border border-slate-300 text-center text-[11px] font-bold text-slate-800"
                                      />
                                    </div>
                                  </td>
                                );
                              })}
                              <td className="py-2 px-2.5 text-center font-extrabold text-[#005596] whitespace-nowrap align-middle">
                                {teacherTotals[tIdx]}점
                              </td>
                            </tr>
                          ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Quick Band Characteristic Note + Push to Rubric */}
                  <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-2.5">
                    <label className="block text-xs font-extrabold text-amber-950">
                      해당 밴드 특성 메모 및 채점 합의 근거
                    </label>
                    <textarea
                      rows={3}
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
                      placeholder="예: 이 밴드 답안은 근거가 2개 이상이고 문법 오류가 의미 전달을 방해하지 않으므로 매우 높음 유지"
                      className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs leading-relaxed"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-amber-900">
                        협의된 경계 기준을 위 1번 세부 채점 기준표에 바로 누적할 수 있습니다.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleApplySampleNoteToRubric(sample)}
                        className="no-print inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0"
                      >
                        <ArrowDownToLine className="w-3.5 h-3.5" /> 기준표 메모에 반영
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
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

      {/* Join Internal Standardization Modal */}
      {showJoinModal && (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setShowJoinModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-[#1B365D] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#005596]" />
                  내부표준화 참가하기
                </h3>
                {(currentTeacherId || currentTeacherName) && (
                  <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[11px] font-bold text-[#005596]">
                    로그인: {currentTeacherId || currentTeacherName}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                선택된 평가 <strong>[{session.taskTitle}]</strong>의 공동 가채점에 참가합니다.
                채점표에 표시될 <strong>본인 성함</strong>을 입력해 주세요.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">참가 교사 성함</label>
              <input
                type="text"
                autoFocus
                value={joinNameInput}
                onChange={(e) => setJoinNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleJoinStandardization();
                }}
                placeholder="본인 성함을 입력하세요 (예: 홍길동)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#005596] focus:outline-none text-sm font-semibold"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowJoinModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleJoinStandardization}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-extrabold shadow-xs transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                참가 등록
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};