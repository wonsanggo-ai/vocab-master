import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  RefreshCw,
  Scale,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { LoginView } from './components/LoginView';
import { StudentDecksView } from './components/StudentDecksView';

const AdminAssessmentView = lazy(() =>
  import('./components/AdminAssessmentView').then((m) => ({ default: m.AdminAssessmentView }))
);
const AdminResourcesView = lazy(() =>
  import('./components/AdminResourcesView').then((m) => ({ default: m.AdminResourcesView }))
);
const AdminStandardizationView = lazy(() =>
  import('./components/AdminStandardizationView').then((m) => ({
    default: m.AdminStandardizationView,
  }))
);
const AdminStatsView = lazy(() =>
  import('./components/AdminStatsView').then((m) => ({ default: m.AdminStatsView }))
);
const AdminStudentsView = lazy(() =>
  import('./components/AdminStudentsView').then((m) => ({ default: m.AdminStudentsView }))
);
const StudentAssessmentView = lazy(() =>
  import('./components/StudentAssessmentView').then((m) => ({ default: m.StudentAssessmentView }))
);
const StudentQuizView = lazy(() =>
  import('./components/StudentQuizView').then((m) => ({ default: m.StudentQuizView }))
);
const StudentRankingView = lazy(() =>
  import('./components/StudentRankingView').then((m) => ({ default: m.StudentRankingView }))
);
const StudentStudyView = lazy(() =>
  import('./components/StudentStudyView').then((m) => ({ default: m.StudentStudyView }))
);
const TeacherDashboardView = lazy(() =>
  import('./components/TeacherDashboardView').then((m) => ({ default: m.TeacherDashboardView }))
);
import { DEFAULT_DECKS, DEFAULT_SETTINGS, DEFAULT_STUDENTS, DEFAULT_TEACHERS } from './data/defaultData';
import type {
  AdminTab,
  AppSettings,
  ParsedStudentRow,
  ParsedWordRow,
  QuizType,
  Session,
  Student,
  StudentTab,
  TeacherAccount,
  ToastItem,
  VocabDeck,
} from './types';
import {
  deriveSheetTabCsvUrl,
  extractSchoolMetaFromRows,
  makeWordId,
  normalizeGoogleSheetCsvUrl,
  parseStudentRowsFromText,
  parseTeacherRowsFromText,
  parseWordRowsFromText,
} from './utils/helpers';

const STORAGE_KEY = 'vocabmaster_app_state_v2';
const SESSION_KEY = 'vocabmaster_session_v1';

type NavHistoryEntry =
  | { role: 'student'; tab: StudentTab; deckId: string; wrongReviewIds: string[] }
  | { role: 'admin'; tab: AdminTab };

function buildDecksFromRows(rows: ParsedWordRow[], sourceLabel: string): VocabDeck[] {
  const result: VocabDeck[] = [];
  for (const r of rows) {
    let target = result.find((d) => d.name === r.deckName);
    if (!target) {
      target = {
        id: `deck-${result.length + 1}-${r.deckName.replace(/[^a-zA-Z0-9가-힣]/g, '')}`,
        name: r.deckName,
        level: r.level || '기타',
        badgeName: r.badgeName || `${r.deckName} 마스터`,
        sourceType: sourceLabel,
        words: [],
      };
      result.push(target);
    }
    target.words.push({
      id: `w-${result.indexOf(target) + 1}-${target.words.length + 1}`,
      unit: r.unit,
      word: r.word,
      phonetic: r.phonetic,
      pos: r.pos,
      meaning: r.meaning,
      exampleEn: r.exampleEn,
      exampleKo: r.exampleKo,
    });
  }
  return result;
}

function loadPersistedData(): {
  decks: VocabDeck[];
  students: Student[];
  teachers: TeacherAccount[];
  settings: AppSettings;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        decks: Array.isArray(parsed.decks) && parsed.decks.length > 0 ? parsed.decks : DEFAULT_DECKS,
        students:
          Array.isArray(parsed.students) && parsed.students.length > 0
            ? parsed.students
            : DEFAULT_STUDENTS,
        teachers:
          Array.isArray(parsed.teachers) && parsed.teachers.length > 0
            ? parsed.teachers
            : DEFAULT_TEACHERS,
        settings: parsed.settings
          ? {
              ...DEFAULT_SETTINGS,
              ...parsed.settings,
              orgName:
                !parsed.settings.orgName || /vocabmaster/i.test(String(parsed.settings.orgName))
                  ? DEFAULT_SETTINGS.orgName
                  : parsed.settings.orgName,
              liveWordsSheetUrl:
                parsed.settings.liveWordsSheetUrl || DEFAULT_SETTINGS.liveWordsSheetUrl,
              liveStudentsSheetUrl:
                !parsed.settings.liveStudentsSheetUrl ||
                parsed.settings.liveStudentsSheetUrl.includes('1Vj7WtI3h9XxdctmTrxjjRAAY6OQpcO1WbpmGkPxrjIc')
                  ? DEFAULT_SETTINGS.liveStudentsSheetUrl
                  : parsed.settings.liveStudentsSheetUrl,
              liveTeachersSheetUrl:
                parsed.settings.liveTeachersSheetUrl || DEFAULT_SETTINGS.liveTeachersSheetUrl,
            }
          : DEFAULT_SETTINGS,
      };
    }
  } catch {
    // ignore
  }
  return {
    decks: DEFAULT_DECKS,
    students: DEFAULT_STUDENTS,
    teachers: DEFAULT_TEACHERS,
    settings: DEFAULT_SETTINGS,
  };
}

function loadPersistedSession(): Session {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw) as Session;
  } catch {
    // ignore
  }
  return null;
}

export default function App() {
  const initial = loadPersistedData();
  const [decks, setDecks] = useState<VocabDeck[]>(initial.decks);
  const [students, setStudents] = useState<Student[]>(initial.students);
  const [teachers, setTeachers] = useState<TeacherAccount[]>(initial.teachers);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);
  const [session, setSession] = useState<Session>(() => loadPersistedSession());

  const [studentTab, setStudentTab] = useState<StudentTab>('decks');
  const [adminTab, setAdminTab] = useState<AdminTab>('assessment');
  const [activeDeckId, setActiveDeckId] = useState<string>(initial.decks[0]?.id || '');
  const [wrongReviewIds, setWrongReviewIds] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [hasLocalWordEdits, setHasLocalWordEdits] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vocabmaster_local_word_edits_v1') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ decks, students, teachers, settings }));
    } catch {
      // ignore
    }
    if (settings.orgName) {
      document.title = `${settings.orgName} — VocabMaster (영어과 평가 설계 · 내부 표준화)`;
    }
  }, [decks, students, teachers, settings]);

  const showToast = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const navStackRef = useRef<NavHistoryEntry[]>([]);
  const childBackHandlerRef = useRef<(() => boolean) | null>(null);
  const lastBackToastAtRef = useRef<number>(0);
  const latestNavStateRef = useRef({
    session,
    studentTab,
    adminTab,
    activeDeckId,
    wrongReviewIds,
    mobileMenuOpen,
  });
  latestNavStateRef.current = {
    session,
    studentTab,
    adminTab,
    activeDeckId,
    wrongReviewIds,
    mobileMenuOpen,
  };

  const registerBackHandler = useCallback((handler: (() => boolean) | null) => {
    childBackHandlerRef.current = handler;
  }, []);

  const navigateStudentTab = useCallback(
    (nextTab: StudentTab, opts?: { deckId?: string; wrongIds?: string[] }) => {
      const nextDeckId = opts?.deckId ?? activeDeckId;
      const nextWrongIds = opts?.wrongIds ?? wrongReviewIds;
      const changed =
        nextTab !== studentTab ||
        nextDeckId !== activeDeckId ||
        nextWrongIds.join(',') !== wrongReviewIds.join(',');

      if (changed) {
        navStackRef.current.push({
          role: 'student',
          tab: studentTab,
          deckId: activeDeckId,
          wrongReviewIds: wrongReviewIds.slice(),
        });
        if (navStackRef.current.length > 50) {
          navStackRef.current.shift();
        }
      }

      if (opts?.deckId !== undefined) setActiveDeckId(opts.deckId);
      if (opts?.wrongIds !== undefined) setWrongReviewIds(opts.wrongIds);
      setStudentTab(nextTab);
    },
    [studentTab, activeDeckId, wrongReviewIds]
  );

  const navigateAdminTab = useCallback(
    (nextTab: AdminTab) => {
      if (nextTab !== adminTab) {
        navStackRef.current.push({ role: 'admin', tab: adminTab });
        if (navStackRef.current.length > 50) {
          navStackRef.current.shift();
        }
      }
      setAdminTab(nextTab);
    },
    [adminTab]
  );

  // Prevent browser Back button from exiting the web app; navigate inside the app instead
  useEffect(() => {
    const currentUrl = window.location.href;
    if (window.history.state?.__vmGuard !== 'active') {
      window.history.replaceState({ __vmGuard: 'root' }, '', currentUrl);
      window.history.pushState({ __vmGuard: 'active', gestured: false }, '', currentUrl);
    }

    const armHistoryGuard = () => {
      if (window.history.state?.__vmGuard !== 'active' || !window.history.state?.gestured) {
        window.history.pushState({ __vmGuard: 'active', gestured: true }, '', window.location.href);
      }
    };

    const handlePopState = () => {
      // Immediately re-push guard entry so Back never leaves the web page
      window.history.pushState({ __vmGuard: 'active', gestured: false }, '', window.location.href);

      const state = latestNavStateRef.current;

      if (state.mobileMenuOpen) {
        setMobileMenuOpen(false);
        return;
      }

      if (childBackHandlerRef.current && childBackHandlerRef.current()) {
        return;
      }

      if (state.session) {
        while (navStackRef.current.length > 0) {
          const prev = navStackRef.current.pop()!;
          if (prev.role !== state.session.role) continue;
          if (prev.role === 'student') {
            setActiveDeckId(prev.deckId);
            setWrongReviewIds(prev.wrongReviewIds);
            setStudentTab(prev.tab);
          } else {
            setAdminTab(prev.tab);
          }
          return;
        }

        if (state.session.role === 'student' && state.studentTab !== 'decks') {
          setWrongReviewIds([]);
          setStudentTab('decks');
          return;
        }

        if (state.session.role === 'admin' && state.adminTab !== 'assessment') {
          setAdminTab('assessment');
          return;
        }
      }

      const now = Date.now();
      if (now - lastBackToastAtRef.current > 2500) {
        lastBackToastAtRef.current = now;
        showToast('현재 메인 화면입니다. 뒤로 가기로 페이지가 종료되지 않습니다.', 'info');
      }
    };

    window.addEventListener('pointerdown', armHistoryGuard, { capture: true, passive: true });
    window.addEventListener('keydown', armHistoryGuard, { capture: true, passive: true });
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('pointerdown', armHistoryGuard, { capture: true });
      window.removeEventListener('keydown', armHistoryGuard, { capture: true });
      window.removeEventListener('popstate', handlePopState);
    };
  }, [showToast]);

  const currentStudent =
    session?.role === 'student'
      ? students.find((s) => s.id === session.studentId) || null
      : null;

  const handleStudentLogin = (studentId: string, remember: boolean) => {
    const next: Session = { role: 'student', studentId };
    navStackRef.current = [];
    setSession(next);
    setStudentTab('decks');
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      if (remember) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    const stu = students.find((s) => s.id === studentId);
    if (stu) showToast(`${stu.group} ${stu.name} 학생, 환영합니다!`, 'success');
  };

  const handleAdminLogin = (
    level: 'teacher' | 'superadmin',
    teacherInfo?: { id: string; name: string }
  ) => {
    const next: Session = {
      role: 'admin',
      adminLevel: level,
      ...(teacherInfo ? { teacherId: teacherInfo.id, teacherName: teacherInfo.name } : {}),
    };
    navStackRef.current = [];
    setSession(next);
    setAdminTab('assessment');
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    showToast(
      level === 'superadmin'
        ? '관리자 모드로 로그인했습니다.'
        : teacherInfo
        ? `${teacherInfo.name} (${teacherInfo.id}) 계정으로 로그인했습니다.`
        : '교사 모드로 로그인했습니다.',
      'success'
    );
  };

  const handleLogout = () => {
    navStackRef.current = [];
    setSession(null);
    setWrongReviewIds([]);
    setMobileMenuOpen(false);
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    showToast('로그아웃되었습니다.');
  };

  const handleToggleMemorized = (wordId: string) => {
    if (!currentStudent) return;
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== currentStudent.id) return s;
        const exists = s.memorized.includes(wordId);
        return {
          ...s,
          memorized: exists ? s.memorized.filter((id) => id !== wordId) : [...s.memorized, wordId],
        };
      })
    );
  };

  const handleSubmitQuizResult = (payload: {
    deckId: string;
    quizType: QuizType;
    score: number;
    taScore: number;
    avgSec: number;
    total: number;
    correct: number;
    wrongWordIds: string[];
    correctWordIds: string[];
  }) => {
    if (!currentStudent) return;
    const deck = decks.find((d) => d.id === payload.deckId);
    if (!deck) return;
    const today = new Date().toISOString().slice(0, 10);
    const passed = payload.score >= settings.passThreshold;
    const tier: 'silver' | 'gold' = payload.score === 100 ? 'gold' : 'silver';

    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== currentStudent.id) return s;
        const nextHistory = [
          ...s.quizHistory,
          {
            id: makeWordId('qh'),
            deckId: deck.id,
            deckName: deck.name,
            quizType: payload.quizType,
            score: payload.score,
            taScore: payload.taScore,
            avgSec: payload.avgSec,
            total: payload.total,
            correct: payload.correct,
            date: today,
          },
        ];

        const nextWrongSet = new Set(s.wrongWordIds);
        payload.wrongWordIds.forEach((id) => nextWrongSet.add(id));
        payload.correctWordIds.forEach((id) => nextWrongSet.delete(id));

        const nextBadges = s.badges.slice();
        if (passed) {
          const existingIdx = nextBadges.findIndex((b) => b.deckId === deck.id);
          if (existingIdx >= 0) {
            if (payload.score >= nextBadges[existingIdx].score) {
              nextBadges[existingIdx] = {
                ...nextBadges[existingIdx],
                score: payload.score,
                tier: payload.score === 100 ? 'gold' : nextBadges[existingIdx].tier,
                date: today,
              };
            }
          } else {
            nextBadges.push({
              deckId: deck.id,
              deckName: deck.name,
              badgeName: deck.badgeName,
              score: payload.score,
              tier,
              date: today,
            });
          }
        }

        return {
          ...s,
          quizHistory: nextHistory,
          wrongWordIds: Array.from(nextWrongSet),
          badges: nextBadges,
        };
      })
    );

    if (passed) {
      showToast(`축하합니다! ${deck.badgeName} 뱃지를 획득했습니다!`, 'success');
    }
  };

  const syncWordsFromSheetUrl = useCallback(
    async (rawUrl: string, silent = false): Promise<boolean> => {
      const csvUrl = normalizeGoogleSheetCsvUrl(rawUrl);
      if (!csvUrl) return false;
      setIsSyncingSheet(true);
      try {
        const sep = csvUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${csvUrl}${sep}_t=${Date.now()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        const rows = parseWordRowsFromText(text);
        if (rows.length === 0) {
          if (!silent) showToast('시트에서 유효한 영단어 행을 찾지 못했습니다. 열 구성을 확인해 주세요.', 'warning');
          return false;
        }
        const builtDecks = buildDecksFromRows(rows, '구글 시트 실시간 연동');
        if (builtDecks.length > 0) {
          setDecks(builtDecks);
          setHasLocalWordEdits(false);
          try {
            localStorage.removeItem('vocabmaster_local_word_edits_v1');
          } catch {
            // ignore
          }
          setActiveDeckId((prevId) =>
            builtDecks.some((d) => d.id === prevId) ? prevId : builtDecks[0].id
          );
        }
        const meta = extractSchoolMetaFromRows(rows);
        if (meta.schoolName || meta.schoolLogoUrl) {
          setSettings((prev) => ({
            ...prev,
            ...(meta.schoolName ? { orgName: meta.schoolName } : {}),
            ...(meta.schoolLogoUrl && !prev.orgLogo.startsWith('data:')
              ? { orgLogo: meta.schoolLogoUrl }
              : {}),
          }));
        }
        showToast(
          meta.schoolName
            ? `[${meta.schoolName}] 구글 시트에서 영단어 ${rows.length}건을 반영했습니다.`
            : `구글 시트에서 최신 영단어 ${rows.length}건을 반영했습니다.`,
          'success'
        );
        return true;
      } catch {
        if (!silent) {
          showToast(
            '구글 시트 동기화에 실패했습니다. 시트가 "웹에 게시(CSV)"로 공개되어 있는지 확인해 주세요.',
            'error'
          );
        }
        return false;
      } finally {
        setIsSyncingSheet(false);
      }
    },
    [showToast]
  );

  const syncStudentsFromSheetUrl = useCallback(
    async (rawUrl: string, silent = false): Promise<boolean> => {
      const csvUrl = normalizeGoogleSheetCsvUrl(rawUrl);
      if (!csvUrl) return false;
      setIsSyncingSheet(true);
      try {
        const sep = csvUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${csvUrl}${sep}_t=${Date.now()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        const rows = parseStudentRowsFromText(text);
        if (rows.length === 0) {
          if (!silent)
            showToast('시트에서 유효한 학생 명렬을 찾지 못했습니다. 열 구성을 확인해 주세요.', 'warning');
          return false;
        }
        setStudents((prev) => {
          const prevMap = new Map(prev.map((s) => [s.id.toLowerCase(), s]));
          return rows.map((r) => {
            const existing = prevMap.get(r.id.toLowerCase());
            if (existing) {
              return {
                ...existing,
                id: r.id,
                name: r.name,
                group: r.group,
                classNum: r.classNum,
                password: r.password || existing.password,
              };
            }
            return {
              id: r.id,
              name: r.name,
              group: r.group,
              classNum: r.classNum,
              password: r.password,
              memorized: [],
              wrongWordIds: [],
              badges: [],
              quizHistory: [],
            };
          });
        });
        if (!silent) showToast(`구글 시트에서 학생 명렬 ${rows.length}명을 반영했습니다.`, 'success');
        return true;
      } catch {
        if (!silent) {
          showToast(
            '학생 명렬 시트 동기화에 실패했습니다. 시트가 "링크가 있는 모든 사용자 보기"로 공개되어 있는지 확인해 주세요.',
            'error'
          );
        }
        return false;
      } finally {
        setIsSyncingSheet(false);
      }
    },
    [showToast]
  );

  const syncTeachersFromSheetUrl = useCallback(
    async (rawUrl: string, silent = false): Promise<boolean> => {
      const csvUrl = normalizeGoogleSheetCsvUrl(rawUrl);
      if (!csvUrl) return false;
      setIsSyncingSheet(true);
      try {
        const sep = csvUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${csvUrl}${sep}_t=${Date.now()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        const rows = parseTeacherRowsFromText(text);
        if (rows.length === 0) {
          if (!silent)
            showToast('시트에서 유효한 교사 명렬을 찾지 못했습니다. [아이디, 비밀번호, 이름, 모둠] 열 구성을 확인해 주세요.', 'warning');
          return false;
        }
        setTeachers(rows);
        if (!silent) showToast(`구글 시트에서 교사 계정 ${rows.length}개를 반영했습니다.`, 'success');
        return true;
      } catch {
        if (!silent) {
          showToast(
            '교사 명렬 시트 동기화에 실패했습니다. 시트에 [교사명렬] 탭이 있고 "링크가 있는 모든 사용자 보기"로 공개되어 있는지 확인해 주세요.',
            'error'
          );
        }
        return false;
      } finally {
        setIsSyncingSheet(false);
      }
    },
    [showToast]
  );

  // Auto-sync on boot from ?sheet=... / ?students=... / ?teachers=... URL params or saved live URLs
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramSheet = params.get('sheet')?.trim() || '';
    const paramStudents = params.get('students')?.trim() || '';
    const paramTeachers = params.get('teachers')?.trim() || '';
    const paramOrg = params.get('org')?.trim() || '';
    const paramGas = params.get('gas')?.trim() || '';

    if (paramSheet || paramStudents || paramTeachers || paramOrg || paramGas) {
      const derivedStudents =
        paramStudents || (paramSheet ? deriveSheetTabCsvUrl(paramSheet, '학생명렬') : '');
      const derivedTeachers =
        paramTeachers || (paramSheet ? deriveSheetTabCsvUrl(paramSheet, '교사명렬') : '');
      setSettings((prev) => ({
        ...prev,
        liveWordsSheetUrl: paramSheet || prev.liveWordsSheetUrl,
        liveStudentsSheetUrl: derivedStudents || prev.liveStudentsSheetUrl,
        liveTeachersSheetUrl: derivedTeachers || prev.liveTeachersSheetUrl,
        orgName: paramOrg || prev.orgName,
        standardizationGasUrl: paramGas || prev.standardizationGasUrl,
      }));
    }

    const wordsUrlToSync = paramSheet || settings.liveWordsSheetUrl;
    if (wordsUrlToSync && (!hasLocalWordEdits || Boolean(paramSheet))) {
      void syncWordsFromSheetUrl(wordsUrlToSync, true).then((ok) => {
        if (!ok) {
          fetch('./curriculum-vocab.csv')
            .then((r) => (r.ok ? r.text() : ''))
            .then((txt) => {
              const fallbackRows = parseWordRowsFromText(txt);
              if (fallbackRows.length > 0) {
                const built = buildDecksFromRows(fallbackRows, '2022 개정 기본 어휘');
                setDecks(built);
                setActiveDeckId(built[0].id);
              }
            })
            .catch(() => {});
        }
      });
    } else {
      fetch('./curriculum-vocab.csv')
        .then((r) => (r.ok ? r.text() : ''))
        .then((txt) => {
          const fallbackRows = parseWordRowsFromText(txt);
          if (fallbackRows.length > 0) {
            const built = buildDecksFromRows(fallbackRows, '2022 개정 기본 어휘');
            setDecks(built);
            setActiveDeckId(built[0].id);
          }
        })
        .catch(() => {});
    }

    const studentsUrlToSync =
      paramStudents ||
      (paramSheet ? deriveSheetTabCsvUrl(paramSheet, '학생명렬') : '') ||
      settings.liveStudentsSheetUrl;
    if (studentsUrlToSync) {
      void syncStudentsFromSheetUrl(studentsUrlToSync, true);
    }

    const teachersUrlToSync =
      paramTeachers ||
      (paramSheet ? deriveSheetTabCsvUrl(paramSheet, '교사명렬') : '') ||
      settings.liveTeachersSheetUrl;
    if (teachersUrlToSync) {
      void syncTeachersFromSheetUrl(teachersUrlToSync, true);
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveLiveSheetUrl = async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setSettings((prev) => ({ ...prev, liveWordsSheetUrl: '' }));
      showToast('실시간 단어장 구글 시트 연동이 해제되었습니다.', 'info');
      return;
    }
    const normalized = normalizeGoogleSheetCsvUrl(trimmed);
    const ok = await syncWordsFromSheetUrl(normalized, false);
    if (ok) {
      const autoStudentsTab = deriveSheetTabCsvUrl(trimmed, '학생명렬');
      let syncedStudents = false;
      if (autoStudentsTab) {
        syncedStudents = await syncStudentsFromSheetUrl(autoStudentsTab, true);
      }
      setSettings((prev) => ({
        ...prev,
        liveWordsSheetUrl: normalized,
        ...(syncedStudents ? { liveStudentsSheetUrl: autoStudentsTab } : {}),
      }));
      if (syncedStudents) {
        showToast('같은 시트의 [학생명렬] 탭도 자동으로 함께 연동되었습니다!', 'success');
      }
    }
  };

  const handleSaveLiveStudentsSheetUrl = async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setSettings((prev) => ({ ...prev, liveStudentsSheetUrl: '' }));
      showToast('실시간 학생 명렬 구글 시트 연동이 해제되었습니다.', 'info');
      return;
    }
    const normalized = normalizeGoogleSheetCsvUrl(trimmed);
    const ok = await syncStudentsFromSheetUrl(normalized, false);
    if (ok) {
      setSettings((prev) => ({ ...prev, liveStudentsSheetUrl: normalized }));
    }
  };

  const handleSaveLiveTeachersSheetUrl = async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setSettings((prev) => ({ ...prev, liveTeachersSheetUrl: '' }));
      showToast('실시간 교사 계정 구글 시트 연동이 해제되었습니다. (기본 20개 계정 유지)', 'info');
      return;
    }
    const normalized = normalizeGoogleSheetCsvUrl(trimmed);
    const ok = await syncTeachersFromSheetUrl(normalized, false);
    if (ok) {
      setSettings((prev) => ({ ...prev, liveTeachersSheetUrl: normalized }));
    }
  };

  const handleImportWords = (rows: ParsedWordRow[], sourceLabel: string) => {
    setDecks((prev) => {
      const next = prev.map((d) => ({ ...d, words: d.words.slice() }));
      for (const r of rows) {
        let target = next.find((d) => d.name === r.deckName);
        if (!target) {
          target = {
            id: makeWordId('deck'),
            name: r.deckName,
            level: r.level || '기타',
            badgeName: r.badgeName || `${r.deckName} 마스터`,
            sourceType: sourceLabel,
            words: [],
          };
          next.push(target);
        }
        const existingWord = target.words.find(
          (w) => w.word.toLowerCase() === r.word.toLowerCase()
        );
        if (existingWord) {
          existingWord.unit = r.unit;
          existingWord.phonetic = r.phonetic || existingWord.phonetic;
          existingWord.pos = r.pos || existingWord.pos;
          existingWord.meaning = r.meaning;
          existingWord.exampleEn = r.exampleEn || existingWord.exampleEn;
          existingWord.exampleKo = r.exampleKo || existingWord.exampleKo;
        } else {
          target.words.push({
            id: makeWordId('w'),
            unit: r.unit,
            word: r.word,
            phonetic: r.phonetic,
            pos: r.pos,
            meaning: r.meaning,
            exampleEn: r.exampleEn,
            exampleKo: r.exampleKo,
          });
        }
      }
      return next;
    });
    const meta = extractSchoolMetaFromRows(rows);
    if (meta.schoolName || meta.schoolLogoUrl) {
      setSettings((prev) => ({
        ...prev,
        ...(meta.schoolName ? { orgName: meta.schoolName } : {}),
        ...(meta.schoolLogoUrl ? { orgLogo: meta.schoolLogoUrl } : {}),
      }));
    }
    showToast(`${rows.length}개의 영단어가 단어장에 등록되었습니다.`, 'success');
  };

  const handleDeleteDeck = (deckId: string) => {
    const target = decks.find((d) => d.id === deckId);
    if (!target) return;
    if (!window.confirm(`"${target.name}" 단어장을 삭제하시겠습니까?`)) return;
    setDecks((prev) => prev.filter((d) => d.id !== deckId));
    setHasLocalWordEdits(true);
    try {
      localStorage.setItem('vocabmaster_local_word_edits_v1', 'true');
    } catch {
      // ignore
    }
    showToast(`${target.name} 단어장이 삭제되었습니다.`, 'info');
  };

  const handleAddWord = (
    deckId: string,
    wordData: {
      unit: string;
      word: string;
      phonetic: string;
      pos: string;
      meaning: string;
      exampleEn: string;
      exampleKo: string;
    }
  ) => {
    setDecks((prev) =>
      prev.map((d) =>
        d.id !== deckId
          ? d
          : {
              ...d,
              words: [
                {
                  id: makeWordId('w'),
                  unit: wordData.unit.trim() || '핵심 단원',
                  word: wordData.word.trim(),
                  phonetic: wordData.phonetic.trim(),
                  pos: wordData.pos.trim(),
                  meaning: wordData.meaning.trim(),
                  exampleEn: wordData.exampleEn.trim(),
                  exampleKo: wordData.exampleKo.trim(),
                },
                ...d.words,
              ],
            }
      )
    );
    setHasLocalWordEdits(true);
    try {
      localStorage.setItem('vocabmaster_local_word_edits_v1', 'true');
    } catch {
      // ignore
    }
    showToast(`"${wordData.word.trim()}" 단어가 추가되었습니다.`, 'success');
  };

  const handleUpdateWord = (
    deckId: string,
    wordId: string,
    wordData: {
      unit: string;
      word: string;
      phonetic: string;
      pos: string;
      meaning: string;
      exampleEn: string;
      exampleKo: string;
    }
  ) => {
    setDecks((prev) =>
      prev.map((d) =>
        d.id !== deckId
          ? d
          : {
              ...d,
              words: d.words.map((w) =>
                w.id !== wordId
                  ? w
                  : {
                      ...w,
                      unit: wordData.unit.trim() || w.unit,
                      word: wordData.word.trim(),
                      phonetic: wordData.phonetic.trim(),
                      pos: wordData.pos.trim(),
                      meaning: wordData.meaning.trim(),
                      exampleEn: wordData.exampleEn.trim(),
                      exampleKo: wordData.exampleKo.trim(),
                    }
              ),
            }
      )
    );
    setHasLocalWordEdits(true);
    try {
      localStorage.setItem('vocabmaster_local_word_edits_v1', 'true');
    } catch {
      // ignore
    }
    showToast(`"${wordData.word.trim()}" 단어가 수정되었습니다.`, 'success');
  };

  const handleDeleteWord = (deckId: string, wordId: string) => {
    setDecks((prev) =>
      prev.map((d) =>
        d.id !== deckId ? d : { ...d, words: d.words.filter((w) => w.id !== wordId) }
      )
    );
    setHasLocalWordEdits(true);
    try {
      localStorage.setItem('vocabmaster_local_word_edits_v1', 'true');
    } catch {
      // ignore
    }
    showToast('단어가 삭제되었습니다.', 'info');
  };

  const handleImportStudents = (rows: ParsedStudentRow[]) => {
    setStudents((prev) => {
      const next = prev.slice();
      for (const r of rows) {
        const idx = next.findIndex((s) => s.id === r.id);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            name: r.name,
            group: r.group,
            classNum: r.classNum,
            password: r.password || next[idx].password,
          };
        } else {
          next.push({
            id: r.id,
            name: r.name,
            group: r.group,
            classNum: r.classNum,
            password: r.password,
            memorized: [],
            wrongWordIds: [],
            badges: [],
            quizHistory: [],
          });
        }
      }
      return next;
    });
    showToast(`${rows.length}명의 학생 계정이 반영되었습니다.`, 'success');
  };

  const handleBulkSetPassword = (
    studentIds: string[],
    mode: 'same-as-id' | 'custom',
    customPw: string
  ) => {
    const idSet = new Set(studentIds);
    setStudents((prev) =>
      prev.map((s) =>
        idSet.has(s.id)
          ? { ...s, password: mode === 'same-as-id' ? s.id : customPw }
          : s
      )
    );
    showToast(`${studentIds.length}명의 학생 비밀번호가 저장되었습니다.`, 'success');
  };

  const handleDeleteStudent = (studentId: string) => {
    const target = students.find((s) => s.id === studentId);
    if (!target) return;
    if (!window.confirm(`${target.name} (${target.id}) 학생 계정을 삭제하시겠습니까?`)) return;
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    showToast('학생 계정이 삭제되었습니다.', 'info');
  };

  const handleResetAllData = () => {
    if (!window.confirm('모든 단어장·학생·학습 기록을 초기 샘플 상태로 되돌리시겠습니까?')) return;
    setDecks(DEFAULT_DECKS);
    setStudents(DEFAULT_STUDENTS);
    setSettings(DEFAULT_SETTINGS);
    setActiveDeckId(DEFAULT_DECKS[0].id);
    showToast('초기 샘플 데이터로 복원되었습니다.', 'success');
  };

  const studentNavItems: { id: StudentTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'decks', label: '단어장 탐색', icon: LayoutGrid },
    { id: 'study', label: '단어 암기', icon: Layers },
    { id: 'quiz', label: '영어 테스트', icon: CheckCircle2 },
    { id: 'assessment', label: '수행평가 안내', icon: ClipboardList },
    { id: 'ranking', label: '그룹 랭킹', icon: Trophy },
  ];

  const adminNavItems: { id: AdminTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'assessment', label: '평가 설계', icon: ClipboardCheck },
    { id: 'standardization', label: '내부 표준화', icon: Scale },
    { id: 'dashboard', label: '학반 대시보드', icon: LayoutDashboard },
    { id: 'resources', label: '단어장 리소스', icon: FileSpreadsheet },
    { id: 'students', label: '학생 관리', icon: Users },
    { id: 'stats', label: '통계 · 설정', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#1E293B]">
      {/* Toast Stack */}
      <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => {
          const colors = {
            success: 'bg-emerald-600 text-white',
            error: 'bg-rose-600 text-white',
            warning: 'bg-amber-600 text-white',
            info: 'bg-[#1B365D] text-white',
          };
          return (
            <div
              key={t.id}
              className={`toast-enter pointer-events-auto px-4 py-3 rounded-xl shadow-lg text-sm font-medium ${colors[t.type]}`}
            >
              {t.message}
            </div>
          );
        })}
      </div>

      {!session ? (
        <LoginView
          settings={settings}
          students={students}
          teachers={teachers}
          onStudentLogin={handleStudentLogin}
          onAdminLogin={handleAdminLogin}
          showToast={showToast}
        />
      ) : (
        <>
          {/* Sticky Header */}
          <header className="no-print sticky top-0 z-40 bg-white border-b-2 border-[#1B365D] shadow-xs">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  if (session.role === 'student') navigateStudentTab('decks', { wrongIds: [] });
                  else navigateAdminTab('assessment');
                }}
                className="flex items-center gap-2.5 text-left min-w-0"
              >
                {settings.orgLogo ? (
                  <img
                    src={settings.orgLogo}
                    alt={`${settings.orgName} 로고`}
                    className="w-9 h-9 rounded-full object-contain bg-white border border-slate-200 p-0.5 shadow-xs shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-[#1B365D] text-white flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5 text-sky-200" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-extrabold text-[#1B365D] leading-tight truncate">
                    {settings.orgName}
                  </div>
                  <div className="hidden sm:block text-[11px] text-slate-500 leading-tight">
                    VocabMaster · 영어과 평가 설계 · 내부 표준화
                  </div>
                </div>
              </button>

              {/* Desktop Navigation */}
              <nav className="hidden md:flex items-center gap-1">
                {session.role === 'student'
                  ? studentNavItems.map((item) => {
                      const Icon = item.icon;
                      const active = studentTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            navigateStudentTab(item.id, { wrongIds: [] });
                          }}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition ${
                            active
                              ? 'bg-[#1B365D] text-white shadow-xs'
                              : 'text-slate-700 hover:text-[#005596] hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          {item.label}
                        </button>
                      );
                    })
                  : adminNavItems.map((item) => {
                      const Icon = item.icon;
                      const active = adminTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigateAdminTab(item.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition ${
                            active
                              ? 'bg-[#1B365D] text-white shadow-xs'
                              : 'text-slate-700 hover:text-[#005596] hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          {item.label}
                        </button>
                      );
                    })}
              </nav>

              {/* Right Controls */}
              <div className="flex items-center gap-2">
                {(settings.liveWordsSheetUrl ||
                  settings.liveStudentsSheetUrl ||
                  settings.liveTeachersSheetUrl) && (
                  <button
                    type="button"
                    disabled={isSyncingSheet}
                    onClick={async () => {
                      if (settings.liveWordsSheetUrl) {
                        await syncWordsFromSheetUrl(settings.liveWordsSheetUrl, false);
                      }
                      if (settings.liveStudentsSheetUrl) {
                        await syncStudentsFromSheetUrl(settings.liveStudentsSheetUrl, false);
                      }
                      if (settings.liveTeachersSheetUrl) {
                        await syncTeachersFromSheetUrl(settings.liveTeachersSheetUrl, false);
                      }
                    }}
                    title="연결된 구글 시트에서 최신 영단어·학생명렬·교사명렬 불러오기"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-[#005596] disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSheet ? 'animate-spin' : ''}`} />
                    <span className="hidden sm:inline">시트 최신화</span>
                  </button>
                )}
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      session.role === 'student'
                        ? 'bg-emerald-500'
                        : session.adminLevel === 'superadmin'
                        ? 'bg-amber-500'
                        : 'bg-indigo-500'
                    }`}
                  />
                  {session.role === 'student' && currentStudent ? (
                    <>
                      <span>
                        {currentStudent.group} {currentStudent.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800">
                        🏅 {currentStudent.badges.length}
                      </span>
                    </>
                  ) : (
                    <span>
                      {session.role === 'admin' && session.adminLevel === 'superadmin'
                        ? '관리자 모드'
                        : session.role === 'admin' && session.teacherName
                        ? `${session.teacherName}${session.teacherId ? ` (${session.teacherId})` : ''}`
                        : '교사 모드'}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">로그아웃</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  className="md:hidden p-1.5 rounded-lg border border-slate-300 text-slate-700"
                  aria-label="메뉴"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Mobile Nav Bar */}
            {mobileMenuOpen && (
              <div className="md:hidden border-t border-slate-200 bg-white px-3 py-2 flex gap-1.5 overflow-x-auto no-scrollbar">
                {session.role === 'student'
                  ? studentNavItems.map((item) => {
                      const Icon = item.icon;
                      const active = studentTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            navigateStudentTab(item.id, { wrongIds: [] });
                            setMobileMenuOpen(false);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold shrink-0 ${
                            active ? 'bg-[#1B365D] text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {item.label}
                        </button>
                      );
                    })
                  : adminNavItems.map((item) => {
                      const Icon = item.icon;
                      const active = adminTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            navigateAdminTab(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold shrink-0 ${
                            active ? 'bg-[#1B365D] text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {item.label}
                        </button>
                      );
                    })}
              </div>
            )}
          </header>

          {/* Main Content */}
          <main className="flex-1">
            <Suspense
              fallback={
                <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm font-bold text-slate-500">
                  화면을 불러오는 중입니다...
                </div>
              }
            >
            {session.role === 'student' && currentStudent ? (
              <>
                {studentTab === 'decks' && (
                  <StudentDecksView
                    student={currentStudent}
                    students={students}
                    decks={decks}
                    settings={settings}
                    onOpenStudy={(deckId) => {
                      navigateStudentTab('study', { deckId, wrongIds: [] });
                    }}
                    onOpenQuiz={(deckId) => {
                      navigateStudentTab('quiz', { deckId });
                    }}
                  />
                )}
                {studentTab === 'study' && (
                  <StudentStudyView
                    student={currentStudent}
                    decks={decks}
                    activeDeckId={activeDeckId}
                    wrongOnlyIds={wrongReviewIds}
                    settings={settings}
                    onSelectDeck={(id) => {
                      setActiveDeckId(id);
                      setWrongReviewIds([]);
                    }}
                    onExitWrongReview={() => setWrongReviewIds([])}
                    onToggleMemorized={handleToggleMemorized}
                    onGoToQuiz={(deckId) => {
                      navigateStudentTab('quiz', { deckId });
                    }}
                    onRegisterBackHandler={registerBackHandler}
                  />
                )}
                {studentTab === 'quiz' && (
                  <StudentQuizView
                    student={currentStudent}
                    decks={decks}
                    activeDeckId={activeDeckId}
                    settings={settings}
                    onSelectDeck={setActiveDeckId}
                    onSubmitQuizResult={handleSubmitQuizResult}
                    onGoToStudy={(deckId, wrongIds) => {
                      navigateStudentTab('study', { deckId, wrongIds: wrongIds || [] });
                    }}
                    showToast={showToast}
                    onRegisterBackHandler={registerBackHandler}
                  />
                )}
                {studentTab === 'assessment' && (
                  <StudentAssessmentView
                    student={currentStudent}
                    decks={decks}
                    settings={settings}
                    onOpenStudy={(deckId) => {
                      navigateStudentTab('study', { deckId, wrongIds: [] });
                    }}
                  />
                )}
                {studentTab === 'ranking' && (
                  <StudentRankingView
                    currentStudent={currentStudent}
                    students={students}
                    decks={decks}
                    onChallengeDeck={(deckId) => {
                      navigateStudentTab('quiz', { deckId });
                    }}
                  />
                )}
              </>
            ) : (
              <>
                {adminTab === 'dashboard' && (
                  <TeacherDashboardView
                    students={students}
                    decks={decks}
                    settings={settings}
                    showToast={showToast}
                  />
                )}
                {adminTab === 'resources' && (
                  <AdminResourcesView
                    decks={decks}
                    settings={settings}
                    onImportWords={handleImportWords}
                    onAddWord={handleAddWord}
                    onUpdateWord={handleUpdateWord}
                    onDeleteWord={handleDeleteWord}
                    onDeleteDeck={handleDeleteDeck}
                    showToast={showToast}
                  />
                )}
                {adminTab === 'students' && (
                  <AdminStudentsView
                    students={students}
                    onImportStudents={handleImportStudents}
                    onBulkSetPassword={handleBulkSetPassword}
                    onDeleteStudent={handleDeleteStudent}
                    showToast={showToast}
                  />
                )}
                {adminTab === 'assessment' && (
                  <AdminAssessmentView
                    decks={decks}
                    settings={settings}
                    showToast={showToast}
                    onGoToStandardization={() => navigateAdminTab('standardization')}
                  />
                )}
                {adminTab === 'standardization' && (
                  <AdminStandardizationView
                    settings={settings}
                    onUpdateSettings={(next) => setSettings(next)}
                    showToast={showToast}
                    onGoToAssessment={() => navigateAdminTab('assessment')}
                    currentTeacherId={
                      session.role === 'admin' ? session.teacherId : undefined
                    }
                    currentTeacherName={
                      session.role === 'admin' ? session.teacherName : undefined
                    }
                  />
                )}
                {adminTab === 'stats' && (
                  <AdminStatsView
                    students={students}
                    teachers={teachers}
                    decks={decks}
                    settings={settings}
                    isSyncingSheet={isSyncingSheet}
                    onUpdateSettings={(next) => {
                      setSettings(next);
                      showToast('플랫폼 설정이 저장되었습니다.', 'success');
                    }}
                    onSaveLiveSheetUrl={handleSaveLiveSheetUrl}
                    onSyncLiveSheetNow={async () => {
                      if (settings.liveWordsSheetUrl) {
                        await syncWordsFromSheetUrl(settings.liveWordsSheetUrl, false);
                      }
                    }}
                    onSaveLiveStudentsSheetUrl={handleSaveLiveStudentsSheetUrl}
                    onSyncLiveStudentsNow={async () => {
                      if (settings.liveStudentsSheetUrl) {
                        await syncStudentsFromSheetUrl(settings.liveStudentsSheetUrl, false);
                      }
                    }}
                    onSaveLiveTeachersSheetUrl={handleSaveLiveTeachersSheetUrl}
                    onSyncLiveTeachersNow={async () => {
                      if (settings.liveTeachersSheetUrl) {
                        await syncTeachersFromSheetUrl(settings.liveTeachersSheetUrl, false);
                      }
                    }}
                    onResetAllData={handleResetAllData}
                    showToast={showToast}
                  />
                )}
              </>
            )}
            </Suspense>
          </main>

          <footer className="no-print border-t border-[#DCE1E7] bg-white py-4 px-4 text-center text-xs text-slate-500">
            <strong>VocabMaster</strong> · {settings.orgName} · 대구미래역량교육과정 영어과 평가 설계 · 내부 표준화 · 어휘 학습 플랫폼
          </footer>
        </>
      )}
    </div>
  );
}