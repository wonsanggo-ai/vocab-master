import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Ear,
  FileText,
  HelpCircle,
  Keyboard,
  Play,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { LEVEL_STYLES } from '../data/defaultData';
import type { AppSettings, QuizType, Student, VocabDeck, VocabWord } from '../types';
import {
  computeTimeAttackScore,
  getDeckUnits,
  maskWordInSentence,
  normalizeAnswer,
  shuffleArray,
  speakEnglish,
  stopSpeech,
} from '../utils/helpers';

interface QuizQuestion {
  word: VocabWord;
  quizType: QuizType;
  askWord: boolean; // For MC: true = meaning->word, false = word->meaning
  prompt: string;
  subPrompt?: string;
  correctAnswer: string;
  options: string[];
}

interface QuizAnswer {
  question: QuizQuestion;
  userAnswer: string;
  isCorrect: boolean;
  elapsedSec: number;
}

interface StudentQuizViewProps {
  student: Student;
  decks: VocabDeck[];
  activeDeckId: string;
  settings: AppSettings;
  onSelectDeck: (deckId: string) => void;
  onSubmitQuizResult: (payload: {
    deckId: string;
    quizType: QuizType;
    score: number;
    taScore: number;
    avgSec: number;
    total: number;
    correct: number;
    wrongWordIds: string[];
    correctWordIds: string[];
  }) => void;
  onGoToStudy: (deckId: string, wrongOnlyIds?: string[]) => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  onRegisterBackHandler?: (handler: (() => boolean) | null) => void;
}

const QUIZ_TYPE_META: {
  id: QuizType;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'mc',
    label: '객관식 4지선다',
    desc: '영단어 ↔ 한국어 뜻 혼합 선택',
    icon: CheckCircle2,
  },
  {
    id: 'spelling',
    label: '스펠링 타이핑',
    desc: '뜻·품사를 보고 영단어 철자 직접 입력',
    icon: Keyboard,
  },
  {
    id: 'dictation',
    label: '듣기 받아쓰기',
    desc: '원어민 발음을 듣고 영단어 스펠링 입력',
    icon: Ear,
  },
  {
    id: 'cloze',
    label: '예문 빈칸 채우기',
    desc: '실전 영어 예문 속 빈칸에 알맞은 단어 입력',
    icon: FileText,
  },
];

export const StudentQuizView: React.FC<StudentQuizViewProps> = ({
  student,
  decks,
  activeDeckId,
  settings,
  onSelectDeck,
  onSubmitQuizResult,
  onGoToStudy,
  showToast,
  onRegisterBackHandler,
}) => {
  const deck = decks.find((d) => d.id === activeDeckId) || decks[0];
  const [phase, setPhase] = useState<'setup' | 'active' | 'result'>('setup');

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (phase === 'active' || phase === 'result') {
        stopSpeech();
        setPhase('setup');
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [onRegisterBackHandler, phase]);
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [quizType, setQuizType] = useState<QuizType>('mc');
  const [quizCount, setQuizCount] = useState<string>('10');

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [selectedOpt, setSelectedOpt] = useState<string>('');
  const [textInput, setTextInput] = useState<string>('');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [submittedCurrent, setSubmittedCurrent] = useState<boolean>(false);
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [liveSec, setLiveSec] = useState<number>(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const units = useMemo(() => getDeckUnits(deck), [deck]);

  useEffect(() => {
    setUnitFilter('all');
    setPhase('setup');
  }, [activeDeckId]);

  useEffect(() => {
    if (phase !== 'active' || submittedCurrent) return;
    const handle = window.setInterval(() => {
      setLiveSec(Math.max(0, (Date.now() - startedAt) / 1000));
    }, 100);
    return () => window.clearInterval(handle);
  }, [phase, submittedCurrent, startedAt]);

  // Auto-speak in Dictation mode on each new question
  const currentQ = questions[currentIdx];
  useEffect(() => {
    if (phase === 'active' && currentQ && !submittedCurrent) {
      if (currentQ.quizType === 'dictation') {
        speakEnglish(currentQ.word.word, settings.ttsAccent, settings.ttsRate);
      }
      if (currentQ.quizType !== 'mc') {
        setTimeout(() => inputRef.current?.focus(), 60);
      }
    }
  }, [phase, currentIdx, currentQ, submittedCurrent, settings.ttsAccent, settings.ttsRate]);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  if (!deck) {
    return <div className="p-10 text-center text-slate-500">등록된 단어장이 없습니다.</div>;
  }

  const style = LEVEL_STYLES[deck.level] || LEVEL_STYLES['기타'];
  const unitPool =
    unitFilter === 'all' ? deck.words : deck.words.filter((w) => w.unit === unitFilter);

  const startQuiz = (customWords?: VocabWord[]) => {
    if (deck.words.length < 2) {
      showToast('테스트를 진행하려면 단어장에 최소 2개 이상의 단어가 필요합니다.', 'warning');
      return;
    }
    const source = customWords && customWords.length > 0 ? customWords.slice() : unitPool.slice();
    if (source.length === 0) {
      showToast('선택한 단원에 출제할 단어가 없습니다.', 'warning');
      return;
    }
    const shuffled = shuffleArray(source);
    const limit =
      customWords && customWords.length > 0
        ? shuffled.length
        : quizCount === 'all'
        ? shuffled.length
        : Math.min(Number(quizCount) || 10, shuffled.length);

    const chosen = shuffled.slice(0, limit);
    const built: QuizQuestion[] = chosen.map((w, idx) => {
      const distractors = shuffleArray(deck.words.filter((other) => other.id !== w.id)).slice(0, 3);
      if (quizType === 'mc') {
        const askWord = idx % 2 === 0;
        const options = askWord
          ? shuffleArray([w.word, ...distractors.map((d) => d.word)])
          : shuffleArray([w.meaning, ...distractors.map((d) => d.meaning)]);
        return {
          word: w,
          quizType: 'mc',
          askWord,
          prompt: askWord ? w.meaning : w.word,
          subPrompt: askWord ? w.pos : w.phonetic,
          correctAnswer: askWord ? w.word : w.meaning,
          options,
        };
      }
      if (quizType === 'spelling') {
        return {
          word: w,
          quizType: 'spelling',
          askWord: true,
          prompt: w.meaning,
          subPrompt: w.pos ? `품사: ${w.pos} · ${w.word.length}글자` : `${w.word.length}글자`,
          correctAnswer: w.word,
          options: [],
        };
      }
      if (quizType === 'dictation') {
        return {
          word: w,
          quizType: 'dictation',
          askWord: true,
          prompt: '원어민 발음을 듣고 알맞은 영단어 철자를 입력하세요.',
          subPrompt: `${w.pos ? `${w.pos} · ` : ''}${w.word.length}글자`,
          correctAnswer: w.word,
          options: [],
        };
      }
      // cloze
      const masked = maskWordInSentence(w.exampleEn || `I know the word ${w.word}.`, w.word);
      return {
        word: w,
        quizType: 'cloze',
        askWord: true,
        prompt: masked,
        subPrompt: w.exampleKo ? `${w.exampleKo} (뜻: ${w.meaning})` : `뜻: ${w.meaning}`,
        correctAnswer: w.word,
        options: shuffleArray([w.word, ...distractors.map((d) => d.word)]),
      };
    });

    setQuestions(built);
    setCurrentIdx(0);
    setAnswers([]);
    setSelectedOpt('');
    setTextInput('');
    setShowHint(false);
    setSubmittedCurrent(false);
    setStartedAt(Date.now());
    setLiveSec(0);
    setPhase('active');
  };

  const submitAnswer = (rawAns: string) => {
    if (!currentQ || submittedCurrent) return;
    const elapsedSec = Math.max(0.2, Math.round(((Date.now() - startedAt) / 1000) * 10) / 10);
    const isCorrect =
      currentQ.quizType === 'mc'
        ? rawAns === currentQ.correctAnswer
        : normalizeAnswer(rawAns) === normalizeAnswer(currentQ.correctAnswer);

    setSelectedOpt(rawAns);
    setLiveSec(elapsedSec);
    setSubmittedCurrent(true);
    setAnswers((prev) => [
      ...prev,
      { question: currentQ, userAnswer: rawAns, isCorrect, elapsedSec },
    ]);
  };

  const goNextQuestion = () => {
    stopSpeech();
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setSelectedOpt('');
      setTextInput('');
      setShowHint(false);
      setSubmittedCurrent(false);
      setStartedAt(Date.now());
      setLiveSec(0);
    } else {
      // Finish quiz
      const total = answers.length;
      const correctCount = answers.filter((a) => a.isCorrect).length;
      const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
      const avgSec =
        total > 0
          ? Math.round((answers.reduce((acc, a) => acc + a.elapsedSec, 0) / total) * 10) / 10
          : 0;
      const taScore = computeTimeAttackScore(score, avgSec);
      const wrongWordIds = answers.filter((a) => !a.isCorrect).map((a) => a.question.word.id);
      const correctWordIds = answers.filter((a) => a.isCorrect).map((a) => a.question.word.id);

      onSubmitQuizResult({
        deckId: deck.id,
        quizType,
        score,
        taScore,
        avgSec,
        total,
        correct: correctCount,
        wrongWordIds,
        correctWordIds,
      });

      if (score >= settings.passThreshold) {
        try {
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch {
          // ignore
        }
      }
      setPhase('result');
    }
  };

  if (phase === 'setup') {
    const earned = student.badges.find((b) => b.deckId === deck.id);
    const startCount =
      quizCount === 'all' ? unitPool.length : Math.min(Number(quizCount) || 10, unitPool.length);

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white rounded-2xl border border-[#DCE1E7] shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-2xl ${style.bg} ${style.text} flex items-center justify-center`}>
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#005596]">ENGLISH VOCABULARY TEST</div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                영어 단어 테스트 &amp; 뱃지 도전
              </h1>
            </div>
          </div>

          {/* 4 Quiz Type Cards */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              영어 특화 출제 유형 선택
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {QUIZ_TYPE_META.map((item) => {
                const Icon = item.icon;
                const active = quizType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQuizType(item.id)}
                    className={`text-left p-3.5 rounded-xl border-2 transition flex items-start gap-3 ${
                      active
                        ? 'bg-sky-50/70 border-[#005596] shadow-xs'
                        : 'bg-white border-[#DCE1E7] hover:border-slate-300'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#1B365D] text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">{item.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {item.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">응시 단어장</label>
              <select
                value={deck.id}
                onChange={(e) => onSelectDeck(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-slate-50"
              >
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.words.length})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">출제 단원</label>
              <select
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-slate-50"
              >
                <option value="all">전체 단원 ({deck.words.length}단어)</option>
                {units.map((u) => (
                  <option key={u} value={u}>
                    {u} ({deck.words.filter((w) => w.unit === u).length})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">문항 수</label>
              <select
                value={quizCount}
                onChange={(e) => setQuizCount(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold bg-slate-50"
              >
                <option value="10">10문항 랜덤 (추천)</option>
                <option value="20">20문항 랜덤</option>
                <option value="all">선택 범위 전체 ({unitPool.length}문항)</option>
              </select>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F5F7FA] border border-[#DCE1E7] border-l-4 border-l-[#005596] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-extrabold text-[#1B365D]">
                🏅 획득 가능 뱃지: {deck.badgeName}
              </div>
              <p className="text-xs text-[#005596]">
                <strong>{settings.passThreshold}점 이상</strong> 합격 시 뱃지 수여 ·{' '}
                <strong>100점 만점</strong> 달성 시 골드 마스터 뱃지 승급!
              </p>
            </div>
            {earned && (
              <span className="px-3 py-1 rounded-full bg-white text-emerald-700 border border-emerald-200 text-xs font-bold shrink-0">
                보유 중 ({earned.score}점)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => onGoToStudy(deck.id)}
              className="px-4 py-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              단어 먼저 복습하기
            </button>
            <button
              type="button"
              onClick={() => startQuiz()}
              className="px-7 py-3 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-sm font-extrabold shadow-sm transition flex items-center gap-2"
            >
              <Play className="w-4 h-4" /> 테스트 시작하기 ({startCount}문항)
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'active' && currentQ) {
    const total = questions.length;
    const pct = Math.round(((currentIdx + 1) / total) * 100);
    const lastAns = submittedCurrent ? answers[answers.length - 1] : null;
    const firstLetterHint = `${currentQ.word.word[0]}${'_'.repeat(Math.max(0, currentQ.word.word.length - 1))}`;

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`px-3 py-1 rounded-full text-xs font-bold ${style.bg} ${style.text}`}>
              {deck.name}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
              {QUIZ_TYPE_META.find((m) => m.id === currentQ.quizType)?.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold">
              ⏱️ {liveSec.toFixed(1)}초
            </span>
            <span className="text-sm font-extrabold text-slate-700">
              {currentIdx + 1} / {total}
            </span>
          </div>
        </div>

        <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
          <div className="h-full bg-[#005596] transition-all" style={{ width: `${pct}%` }} />
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE1E7] shadow-sm p-6 sm:p-8 space-y-6">
          {/* Prompt Box */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#005596]">
              {currentQ.quizType === 'mc'
                ? currentQ.askWord
                  ? '다음 한국어 뜻에 해당하는 영단어를 고르세요.'
                  : '다음 영단어의 올바른 한국어 뜻을 고르세요.'
                : currentQ.quizType === 'spelling'
                ? '다음 뜻에 해당하는 영단어 스펠링을 정확히 입력하세요.'
                : currentQ.quizType === 'dictation'
                ? '원어민 발음을 듣고 들리는 영단어를 받아쓰세요.'
                : '영어 예문의 빈칸(_____)에 들어갈 알맞은 영단어를 입력하세요.'}
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-[#DCE1E7] space-y-2.5">
              {currentQ.quizType === 'dictation' ? (
                <div className="flex flex-wrap items-center justify-center gap-2.5 py-3">
                  <button
                    type="button"
                    onClick={() => speakEnglish(currentQ.word.word, settings.ttsAccent, settings.ttsRate)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white font-bold text-sm shadow-xs transition"
                  >
                    <Volume2 className="w-5 h-5" /> 단어 발음 듣기
                  </button>
                  <button
                    type="button"
                    onClick={() => speakEnglish(currentQ.word.word, settings.ttsAccent, 0.68)}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs transition"
                  >
                    🐢 느리게 듣기
                  </button>
                  {currentQ.word.exampleEn && (
                    <button
                      type="button"
                      onClick={() =>
                        speakEnglish(currentQ.word.exampleEn, settings.ttsAccent, settings.ttsRate)
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs transition"
                    >
                      💬 예문으로 듣기
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="text-lg sm:text-xl font-extrabold text-slate-900 leading-relaxed">
                    {currentQ.prompt}
                  </div>
                  {currentQ.quizType === 'mc' && !currentQ.askWord && (
                    <button
                      type="button"
                      onClick={() => speakEnglish(currentQ.word.word, settings.ttsAccent, settings.ttsRate)}
                      className="p-2 rounded-xl bg-white border border-slate-300 text-[#005596] hover:bg-sky-50 shrink-0"
                      title="발음 듣기"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              {currentQ.subPrompt && (
                <div className="text-xs sm:text-sm text-slate-600">{currentQ.subPrompt}</div>
              )}
            </div>
          </div>

          {/* Input / Options */}
          {currentQ.quizType === 'mc' ? (
            <div className="grid grid-cols-1 gap-2.5">
              {currentQ.options.map((opt, idx) => {
                let cls =
                  'bg-white border-[#DCE1E7] hover:border-[#005596] hover:bg-sky-50/40 text-slate-800';
                if (submittedCurrent) {
                  if (opt === currentQ.correctAnswer) {
                    cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold';
                  } else if (opt === selectedOpt) {
                    cls = 'bg-rose-50 border-rose-500 text-rose-900';
                  } else {
                    cls = 'bg-slate-50 border-[#DCE1E7] text-slate-400';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={submittedCurrent}
                    onClick={() => submitAnswer(opt)}
                    className={`text-left p-4 rounded-2xl border-2 text-sm leading-relaxed transition flex items-start gap-3 ${cls}`}
                  >
                    <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!textInput.trim()) return;
                submitAnswer(textInput);
              }}
              className="space-y-3"
            >
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  disabled={submittedCurrent}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="영단어를 입력하고 Enter를 누르세요..."
                  className="flex-1 px-4 py-3.5 rounded-2xl border-2 border-slate-300 text-base font-bold focus:outline-none focus:border-[#005596]"
                />
                {!submittedCurrent && (
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="px-3.5 py-3 rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1 shrink-0"
                  >
                    <HelpCircle className="w-4 h-4" /> 힌트
                  </button>
                )}
              </div>

              {showHint && !submittedCurrent && (
                <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    철자 힌트: <strong className="font-mono tracking-widest">{firstLetterHint}</strong>{' '}
                    ({currentQ.word.word.length}글자)
                    {currentQ.quizType === 'dictation' && ` · 뜻: ${currentQ.word.meaning}`}
                  </span>
                </div>
              )}

              {currentQ.quizType === 'cloze' && !submittedCurrent && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">보기 참고:</span>
                  {currentQ.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setTextInput(opt)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-sky-100 text-xs font-semibold text-slate-700 transition"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {!submittedCurrent && (
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white font-bold text-sm transition"
                >
                  정답 확인
                </button>
              )}
            </form>
          )}

          {/* Feedback */}
          {submittedCurrent && lastAns && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-2xl border space-y-1.5 ${
                  lastAns.isCorrect
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="font-extrabold text-sm flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    {lastAns.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 정답입니다!
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600" /> 아쉽습니다. 정답:{' '}
                        <span className="underline">{currentQ.correctAnswer}</span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglish(currentQ.word.word, settings.ttsAccent, settings.ttsRate)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 text-xs font-bold text-[#005596]"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> {currentQ.word.word}
                  </button>
                </div>
                <p className="text-xs opacity-90">
                  <strong>{currentQ.word.word}</strong> ({currentQ.word.pos}) {currentQ.word.meaning}
                </p>
                {currentQ.word.exampleEn && (
                  <p className="text-xs opacity-90">
                    <strong>예문:</strong> {currentQ.word.exampleEn}
                    {currentQ.word.exampleKo ? ` — ${currentQ.word.exampleKo}` : ''}
                  </p>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={goNextQuestion}
                  className="px-6 py-3 rounded-xl bg-[#1B365D] hover:bg-[#0F2C59] text-white font-bold text-sm"
                >
                  {currentIdx + 1 < total ? '다음 문항 →' : '결과 확인 및 채점 완료'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Result Phase
  const total = answers.length;
  const correctCount = answers.filter((a) => a.isCorrect).length;
  const wrongAnswers = answers.filter((a) => !a.isCorrect);
  const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const avgSec =
    total > 0
      ? Math.round((answers.reduce((acc, a) => acc + a.elapsedSec, 0) / total) * 10) / 10
      : 0;
  const taScore = computeTimeAttackScore(score, avgSec);
  const passed = score >= settings.passThreshold;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-white rounded-2xl border border-[#DCE1E7] shadow-md p-7 sm:p-9 text-center space-y-5">
        <div className="text-5xl">{score === 100 ? '🏆' : passed ? '🏅' : '💪'}</div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          {score === 100
            ? '만점 달성! 골드 뱃지 획득!'
            : passed
            ? `축하합니다! ${deck.badgeName} 뱃지 획득!`
            : '조금만 더 복습해 보세요!'}
        </h1>

        <div className="inline-flex flex-wrap items-center justify-center gap-4 bg-slate-100 px-6 py-4 rounded-2xl">
          <div className="text-center px-2">
            <div className="text-[11px] font-bold text-slate-500">정확도 점수</div>
            <div className={`text-3xl font-extrabold ${passed ? 'text-[#005596]' : 'text-rose-600'}`}>
              {score}점
            </div>
          </div>
          <div className="text-slate-300 font-extrabold text-xl">|</div>
          <div className="text-center px-2">
            <div className="text-[11px] font-bold text-slate-500">타임어택 점수</div>
            <div className="text-3xl font-extrabold text-amber-600">{taScore}점</div>
          </div>
          <div className="text-slate-300 font-extrabold text-xl">|</div>
          <div className="text-center px-2">
            <div className="text-[11px] font-bold text-slate-500">평균 응답 속도</div>
            <div className="text-2xl font-extrabold text-slate-800">{avgSec}초</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          {wrongAnswers.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => startQuiz(wrongAnswers.map((a) => a.question.word))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold"
              >
                <RotateCcw className="w-4 h-4" /> 오답만 다시 풀기 ({wrongAnswers.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  onGoToStudy(
                    deck.id,
                    wrongAnswers.map((a) => a.question.word.id)
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold"
              >
                <BookOpen className="w-4 h-4" /> 오답만 카드로 복습
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="px-4 py-2.5 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs sm:text-sm font-bold"
          >
            다른 유형으로 재도전
          </button>
        </div>
      </div>

      {/* Answer Review List */}
      <div className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 font-extrabold text-[#1B365D] text-sm">
          문항별 상세 결과 ({correctCount}/{total} 정답)
        </div>
        <div className="divide-y divide-slate-100">
          {answers.map((a, idx) => (
            <div key={idx} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      a.isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {a.isCorrect ? '정답' : '오답'}
                  </span>
                  <span className="font-extrabold text-slate-900">{a.question.word.word}</span>
                  <span className="text-xs text-slate-500">{a.question.word.meaning}</span>
                </div>
                {!a.isCorrect && (
                  <div className="text-xs text-rose-600 mt-1">
                    내 답안: <strong>{a.userAnswer || '(미입력)'}</strong> → 정답:{' '}
                    <strong>{a.question.correctAnswer}</strong>
                  </div>
                )}
              </div>
              <span className="text-xs font-semibold text-slate-400 shrink-0">{a.elapsedSec}초</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
