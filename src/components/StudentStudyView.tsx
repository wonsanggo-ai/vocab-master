import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  BookmarkCheck,
  BookMarked,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Pause,
  Play,
  RotateCw,
  Shuffle,
  Square,
  Volume2,
} from 'lucide-react';
import { LEVEL_STYLES } from '../data/defaultData';
import type { AppSettings, Student, VocabDeck } from '../types';
import { getDeckUnits, shuffleArray, speakEnglish, stopSpeech } from '../utils/helpers';

interface StudentStudyViewProps {
  student: Student;
  decks: VocabDeck[];
  activeDeckId: string;
  wrongOnlyIds: string[];
  settings: AppSettings;
  onSelectDeck: (deckId: string) => void;
  onExitWrongReview: () => void;
  onToggleMemorized: (wordId: string) => void;
  onGoToQuiz: (deckId: string) => void;
  onRegisterBackHandler?: (handler: (() => boolean) | null) => void;
}

export const StudentStudyView: React.FC<StudentStudyViewProps> = ({
  student,
  decks,
  activeDeckId,
  wrongOnlyIds,
  settings,
  onSelectDeck,
  onExitWrongReview,
  onToggleMemorized,
  onGoToQuiz,
  onRegisterBackHandler,
}) => {
  const deck = decks.find((d) => d.id === activeDeckId) || decks[0];
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [onlyUnmemorized, setOnlyUnmemorized] = useState(false);
  const [shuffled, setShuffled] = useState(true);
  const [shuffledOrder, setShuffledOrder] = useState<string[]>(() =>
    deck ? shuffleArray(deck.words.map((w) => w.id)) : []
  );
  const [reverseMode, setReverseMode] = useState(false); // false: EN->KO, true: KO->EN
  const [studyMode, setStudyMode] = useState<'flashcard' | 'list'>('flashcard');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [accent, setAccent] = useState<'en-US' | 'en-GB'>(settings.ttsAccent);

  // Auto-play Focus Mode
  const [autoPlay, setAutoPlay] = useState(false);
  const [autoPaused, setAutoPaused] = useState(false);
  const [autoSec, setAutoSec] = useState<number>(3);
  const [autoTts, setAutoTts] = useState<boolean>(true);
  const [barCycle, setBarCycle] = useState(0);

  const touchStartX = useRef<number | null>(null);

  const units = useMemo(() => getDeckUnits(deck), [deck]);

  useEffect(() => {
    setUnitFilter('all');
    setCardIndex(0);
    setFlipped(false);
    setShuffledOrder(deck ? shuffleArray(deck.words.map((w) => w.id)) : []);
  }, [activeDeckId, deck?.words.length]);

  const isWrongReview = wrongOnlyIds.length > 0;

  const filteredWords = useMemo(() => {
    if (!deck) return [];
    let list = deck.words.slice();
    if (isWrongReview) {
      const set = new Set(wrongOnlyIds);
      list = list.filter((w) => set.has(w.id));
    } else {
      if (unitFilter !== 'all') {
        list = list.filter((w) => String(w.unit || '핵심 단원').trim() === unitFilter);
      }
      if (onlyUnmemorized) {
        list = list.filter((w) => !student.memorized.includes(w.id));
      }
    }
    if (shuffled && list.length > 1) {
      const map = new Map(list.map((w) => [w.id, w]));
      const ordered = shuffledOrder
        .filter((id) => map.has(id))
        .map((id) => {
          const item = map.get(id)!;
          map.delete(id);
          return item;
        });
      if (map.size > 0) {
        ordered.push(...shuffleArray(Array.from(map.values())));
      }
      return ordered;
    }
    return list;
  }, [deck, isWrongReview, wrongOnlyIds, unitFilter, onlyUnmemorized, student.memorized, shuffled, shuffledOrder]);

  const safeIndex = filteredWords.length > 0 ? Math.min(cardIndex, filteredWords.length - 1) : 0;
  const current = filteredWords[safeIndex];
  const isFocusMode = autoPlay && studyMode === 'flashcard' && Boolean(current);

  // Speak word automatically in Focus Mode when showing a new front card
  useEffect(() => {
    if (isFocusMode && !autoPaused && autoTts && current && !flipped && !reverseMode) {
      speakEnglish(current.word, accent, settings.ttsRate);
    }
  }, [isFocusMode, autoPaused, autoTts, current, flipped, reverseMode, accent, settings.ttsRate]);

  // Auto-play interval
  useEffect(() => {
    if (!isFocusMode || autoPaused || filteredWords.length === 0) return;
    setBarCycle((c) => c + 1);
    const ms = Math.min(30, Math.max(1, autoSec)) * 1000;
    const timer = window.setInterval(() => {
      setFlipped((prevFlipped) => {
        if (!prevFlipped) {
          setBarCycle((c) => c + 1);
          return true;
        }
        setCardIndex((idx) => (idx + 1) % filteredWords.length);
        setBarCycle((c) => c + 1);
        return false;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [isFocusMode, autoPaused, autoSec, filteredWords.length]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (studyMode !== 'flashcard') return;
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (e.code === 'Escape' && autoPlay) {
        e.preventDefault();
        setAutoPlay(false);
        setAutoPaused(false);
        stopSpeech();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.code === 'ArrowRight' && filteredWords.length > 0) {
        stopSpeech();
        setCardIndex((i) => (i + 1) % filteredWords.length);
        setFlipped(false);
      } else if (e.code === 'ArrowLeft' && filteredWords.length > 0) {
        stopSpeech();
        setCardIndex((i) => (i - 1 + filteredWords.length) % filteredWords.length);
        setFlipped(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studyMode, autoPlay, filteredWords.length]);

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (autoPlay) {
        setAutoPlay(false);
        setAutoPaused(false);
        stopSpeech();
        return true;
      }
      return false;
    });
    return () => onRegisterBackHandler(null);
  }, [onRegisterBackHandler, autoPlay]);

  useEffect(() => {
    return () => stopSpeech();
  }, []);

  if (!deck) {
    return <div className="p-10 text-center text-slate-500">등록된 단어장이 없습니다.</div>;
  }

  const style = LEVEL_STYLES[deck.level] || LEVEL_STYLES['기타'];
  const memCount = deck.words.filter((w) => student.memorized.includes(w.id)).length;

  const handleToggleShuffle = () => {
    if (!shuffled) {
      setShuffledOrder(shuffleArray(deck.words.map((w) => w.id)));
      setShuffled(true);
    } else {
      setShuffled(false);
      setShuffledOrder([]);
    }
    setCardIndex(0);
    setFlipped(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current == null || filteredWords.length <= 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 48) {
      stopSpeech();
      if (dx < 0) setCardIndex((i) => (i + 1) % filteredWords.length);
      else setCardIndex((i) => (i - 1 + filteredWords.length) % filteredWords.length);
      setFlipped(false);
    }
  };

  const renderFlashcard = (inFocus: boolean) => {
    if (!current) return null;
    const isMem = student.memorized.includes(current.id);

    return (
      <div
        className={`perspective-1000 ${inFocus ? 'w-full max-w-2xl study-focus-card' : ''}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          onClick={() => setFlipped((f) => !f)}
          className={`flip-card-inner cursor-pointer ${flipped ? 'is-flipped' : ''}`}
        >
          {/* Front Face */}
          <div
            className={`flip-face bg-white border-2 border-[#DCE1E7] shadow-lg p-6 sm:p-8 flex flex-col justify-between ${
              inFocus ? 'min-h-[410px]' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${style.bg} ${style.text}`}>
                {current.unit}
              </span>
              <div className="flex items-center gap-1.5">
                {!reverseMode && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakEnglish(current.word, accent, settings.ttsRate);
                    }}
                    title="발음 듣기"
                    className="p-2 rounded-full bg-slate-100 hover:bg-sky-100 text-[#005596] transition"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                )}
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                    isMem ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isMem ? '✓ 암기 완료' : '학습 중'}
                </span>
              </div>
            </div>

            <div className="my-6 text-center space-y-3 px-2 sm:px-4">
              <div className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-[#005596]">
                {deck.name} · {reverseMode ? '뜻 → 영단어' : 'ENGLISH WORD'}
              </div>
              {reverseMode ? (
                <>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 text-xs font-bold text-slate-600">
                    {current.pos || 'word'}
                  </div>
                  <h2
                    className={`${
                      inFocus ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'
                    } font-extrabold text-[#1B365D] leading-snug`}
                  >
                    {current.meaning}
                  </h2>
                  <div className="h-0.5 w-11 bg-[#005596] rounded-full mx-auto" />
                  <p className="text-xs sm:text-sm text-slate-500 pt-1">
                    이 뜻에 해당하는 영단어와 철자를 떠올린 뒤 카드를 눌러 확인하세요.
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-center gap-2">
                    {current.pos && (
                      <span className="px-2 py-0.5 rounded-md bg-sky-50 text-[#005596] text-xs font-extrabold border border-sky-200">
                        {current.pos}
                      </span>
                    )}
                    {current.phonetic && (
                      <span className="text-sm font-mono text-slate-500">{current.phonetic}</span>
                    )}
                  </div>
                  <h2
                    className={`${
                      inFocus ? 'text-4xl sm:text-5xl' : 'text-3xl sm:text-4xl'
                    } font-extrabold text-[#1B365D] tracking-tight`}
                  >
                    {current.word}
                  </h2>
                  <div className="h-0.5 w-11 bg-[#005596] rounded-full mx-auto" />
                  <p className="text-xs sm:text-sm text-slate-500 pt-1">
                    단어의 뜻과 예문을 떠올린 뒤 카드를 눌러 확인하세요.
                  </p>
                </>
              )}
            </div>

            <div className="text-center text-xs font-bold text-[#005596] flex items-center justify-center gap-1">
              <RotateCw className="w-3.5 h-3.5" />
              {inFocus
                ? autoPaused
                  ? '일시정지됨 · 카드를 눌러 뒤집기'
                  : `${autoSec}초 뒤 자동으로 뒤집힙니다`
                : '클릭하여 뜻 · 예문 보기'}
            </div>
          </div>

          {/* Back Face */}
          <div
            className={`flip-face flip-back bg-[#1B365D] text-white border-2 border-sky-500/60 shadow-lg p-6 sm:p-8 flex flex-col justify-between ${
              inFocus ? 'min-h-[410px]' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/15 text-sky-200">
                {deck.name} · {current.unit}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speakEnglish(current.exampleEn || current.word, accent, settings.ttsRate);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold text-white"
              >
                <Volume2 className="w-3.5 h-3.5" /> 예문 듣기
              </button>
            </div>

            <div className="my-4 space-y-4">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white">{current.word}</h3>
                {current.pos && (
                  <span className="text-xs font-bold text-sky-300">{current.pos}</span>
                )}
                {current.phonetic && (
                  <span className="text-xs font-mono text-slate-300">{current.phonetic}</span>
                )}
              </div>

              <div className="bg-white/10 rounded-2xl p-4 border border-white/10">
                <div className="text-xs font-bold text-emerald-300 mb-1 flex items-center gap-1">
                  <BookMarked className="w-3.5 h-3.5" /> 핵심 뜻
                </div>
                <p className="text-base sm:text-lg font-bold text-white">{current.meaning}</p>
                {current.synonyms && (
                  <p className="text-xs text-sky-200 mt-1.5">유의어: {current.synonyms}</p>
                )}
              </div>

              {current.exampleEn && (
                <div className="bg-amber-500/15 rounded-2xl p-4 border border-amber-400/30 space-y-1">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1">
                    <Lightbulb className="w-3.5 h-3.5" /> 실전 예문
                  </div>
                  <p className="text-sm sm:text-base text-amber-50 leading-relaxed font-medium">
                    {current.exampleEn}
                  </p>
                  {current.exampleKo && (
                    <p className="text-xs text-amber-200/90 leading-relaxed">{current.exampleKo}</p>
                  )}
                </div>
              )}
            </div>

            <div className="text-center text-xs text-slate-400">
              {inFocus
                ? autoPaused
                  ? '일시정지됨 · 좌우 스와이프로 이동'
                  : `${autoSec}초 뒤 다음 카드로 넘어갑니다`
                : '클릭하면 앞면으로 돌아갑니다'}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {isWrongReview && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900">
          <div className="text-xs sm:text-sm font-extrabold flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            오답 영단어 집중 복습 중 ({filteredWords.length}개)
          </div>
          <button
            type="button"
            onClick={onExitWrongReview}
            className="px-3 py-1.5 rounded-xl bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 text-xs font-bold"
          >
            전체 카드로 돌아가기
          </button>
        </div>
      )}

      {/* Control Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#DCE1E7] shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 flex-1">
            <select
              value={deck.id}
              onChange={(e) => onSelectDeck(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 font-bold text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#005596]"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.level}] {d.name} ({d.words.length})
                </option>
              ))}
            </select>
            <select
              value={unitFilter}
              disabled={isWrongReview}
              onChange={(e) => {
                setUnitFilter(e.target.value);
                setCardIndex(0);
                setFlipped(false);
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#005596]"
            >
              <option value="all">전체 단원 ({deck.words.length})</option>
              {units.map((u) => (
                <option key={u} value={u}>
                  {u} ({deck.words.filter((w) => w.unit === u).length})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-2.5">
            <span className="text-xs font-semibold text-slate-500">
              암기 완료{' '}
              <strong className="text-[#005596]">
                {memCount}/{deck.words.length}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onGoToQuiz(deck.id)}
              className="px-3.5 py-1.5 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-bold transition"
            >
              테스트 도전 →
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer select-none px-2.5 py-1.5 rounded-xl bg-slate-100">
              <input
                type="checkbox"
                checked={onlyUnmemorized}
                disabled={isWrongReview}
                onChange={(e) => {
                  setOnlyUnmemorized(e.target.checked);
                  setCardIndex(0);
                  setFlipped(false);
                }}
                className="rounded text-[#005596]"
              />
              미암기만 보기
            </label>
            <button
              type="button"
              onClick={handleToggleShuffle}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                shuffled
                  ? 'bg-[#005596] text-white border-[#005596]'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" /> {shuffled ? '랜덤 순서 (켜짐)' : '순서대로 보기'}
            </button>
            {shuffled && (
              <button
                type="button"
                onClick={() => {
                  setShuffledOrder(shuffleArray(deck.words.map((w) => w.id)));
                  setCardIndex(0);
                  setFlipped(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-sky-200 bg-sky-50 text-[#005596] hover:bg-sky-100 transition"
              >
                다시 섞기
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setReverseMode((r) => !r);
                setFlipped(false);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                reverseMode
                  ? 'bg-amber-500 text-white border-amber-500'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> {reverseMode ? '뜻 → 영단어' : '영단어 → 뜻'}
            </button>
            <button
              type="button"
              onClick={() => setAccent((a) => (a === 'en-US' ? 'en-GB' : 'en-US'))}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              title="TTS 발음 억양 전환"
            >
              {accent === 'en-US' ? '🇺🇸 미국 발음' : '🇬🇧 영국 발음'}
            </button>
          </div>
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setStudyMode('flashcard')}
              className={`px-3 py-1 rounded-lg text-xs font-bold ${
                studyMode === 'flashcard' ? 'bg-white text-[#005596] shadow-xs' : 'text-slate-600'
              }`}
            >
              플래시카드
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setStudyMode('list');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold ${
                studyMode === 'list' ? 'bg-white text-[#005596] shadow-xs' : 'text-slate-600'
              }`}
            >
              목록 정리
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {filteredWords.length === 0 ? (
        <div className="bg-white rounded-2xl border border-emerald-200 p-10 text-center space-y-3 shadow-xs">
          <div className="text-4xl">🎉</div>
          <h2 className="text-xl font-extrabold text-slate-900">
            {deck.name} 단어를 모두 암기했습니다!
          </h2>
          <p className="text-sm text-slate-600">
            이제 영어 테스트에 도전해 <strong>{deck.badgeName}</strong> 뱃지를 획득해 보세요.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setOnlyUnmemorized(false);
                setUnitFilter('all');
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              전체 카드 다시 보기
            </button>
            <button
              type="button"
              onClick={() => onGoToQuiz(deck.id)}
              className="px-5 py-2.5 rounded-xl bg-[#1B365D] text-white text-sm font-bold hover:bg-[#005596]"
            >
              영어 테스트 시작
            </button>
          </div>
        </div>
      ) : studyMode === 'flashcard' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 px-1">
            <span>
              카드 {safeIndex + 1} / {filteredWords.length}
            </span>
            <span>
              탭 · 스와이프 또는 <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded text-[11px]">Space</kbd>
            </span>
          </div>

          {!isFocusMode && renderFlashcard(false)}

          {/* Navigation Row */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                setCardIndex((i) => (i - 1 + filteredWords.length) % filteredWords.length);
                setFlipped(false);
              }}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
            >
              <ChevronLeft className="w-4 h-4" /> 이전
            </button>
            <button
              type="button"
              onClick={() => current && onToggleMemorized(current.id)}
              className={`px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-1.5 transition ${
                current && student.memorized.includes(current.id)
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-[#1B365D] text-white hover:bg-[#005596]'
              }`}
            >
              {current && student.memorized.includes(current.id) ? (
                <>
                  <CheckCircle2 className="w-4 h-4" /> 외웠어요 (해제)
                </>
              ) : (
                <>
                  <BookmarkCheck className="w-4 h-4" /> 외웠어요 체크 ✓
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                setCardIndex((i) => (i + 1) % filteredWords.length);
                setFlipped(false);
              }}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
            >
              다음 <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Focus Mode Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 rounded-2xl border border-[#DCE1E7] shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAutoPlay(true);
                  setAutoPaused(false);
                }}
                className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 bg-[#1B365D] text-white hover:bg-[#005596] transition"
              >
                <Play className="w-3.5 h-3.5" /> 자동전환 시작 (집중모드)
              </button>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoTts}
                  onChange={(e) => setAutoTts(e.target.checked)}
                  className="rounded text-[#005596]"
                />
                카드 전환 시 자동 발음
              </label>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <span>전환 간격</span>
              <button
                type="button"
                onClick={() => setAutoSec((s) => Math.max(1, s - 1))}
                className="w-7 h-7 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-extrabold"
              >
                -
              </button>
              <input
                type="number"
                min={1}
                max={30}
                value={autoSec}
                onChange={(e) => setAutoSec(Math.min(30, Math.max(1, Number(e.target.value) || 3)))}
                className="w-12 text-center py-1 rounded-lg border border-slate-300 bg-white font-extrabold text-[#1B365D] text-xs"
              />
              <button
                type="button"
                onClick={() => setAutoSec((s) => Math.min(30, s + 1))}
                className="w-7 h-7 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-extrabold"
              >
                +
              </button>
              <span>초</span>
            </div>
          </div>
        </div>
      ) : (
        /* List View */
        <div className="grid grid-cols-1 gap-3.5">
          {filteredWords.map((w, idx) => {
            const isMem = student.memorized.includes(w.id);
            return (
              <div
                key={w.id}
                className="bg-white rounded-2xl border border-[#DCE1E7] border-l-4 border-l-[#005596] p-5 shadow-xs space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                    <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${style.bg} ${style.text}`}>
                      {w.unit}
                    </span>
                    <h3 className="text-lg font-extrabold text-slate-900">{w.word}</h3>
                    {w.pos && <span className="text-xs font-bold text-[#005596]">{w.pos}</span>}
                    {w.phonetic && <span className="text-xs font-mono text-slate-400">{w.phonetic}</span>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakEnglish(w.word, accent, settings.ttsRate)}
                      title="발음 듣기"
                      className="p-2 rounded-xl bg-slate-100 hover:bg-sky-100 text-[#005596] transition"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleMemorized(w.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        isMem
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-[#005596]'
                      }`}
                    >
                      {isMem ? '✓ 암기 완료' : '암기 체크'}
                    </button>
                  </div>
                </div>
                <p className="text-sm font-semibold text-slate-800">
                  {w.meaning}
                  {w.synonyms && (
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      (유의어: {w.synonyms})
                    </span>
                  )}
                </p>
                {w.exampleEn && (
                  <div className="text-xs sm:text-sm text-amber-950 bg-amber-50 border border-amber-200/70 rounded-xl px-3.5 py-2.5 space-y-0.5">
                    <div className="font-medium">{w.exampleEn}</div>
                    {w.exampleKo && <div className="text-xs text-amber-800/90">{w.exampleKo}</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Focus Mode Overlay */}
      {isFocusMode && current && (
        <div className="study-focus-overlay fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-4 sm:p-8 bg-slate-950/75 backdrop-blur-md">
          <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-white text-xs font-bold shadow-sm">
            <span
              className={`w-2 h-2 rounded-full ${
                autoPaused ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
              }`}
            />
            <span>{autoPaused ? '집중모드 · 일시정지' : `집중모드 · 자동전환 (${autoSec}초)`}</span>
            <span className="text-white/40">|</span>
            <span className="text-sky-200">
              {safeIndex + 1} / {filteredWords.length}
            </span>
          </div>

          {renderFlashcard(true)}

          <div className="w-full max-w-2xl h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              key={barCycle}
              className="h-full bg-sky-400 rounded-full"
              style={
                autoPaused
                  ? { width: '100%' }
                  : { animation: `focusBarShrink ${autoSec}s linear forwards` }
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setAutoPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm border border-white/25 transition"
            >
              {autoPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              {autoPaused ? '다시 재생' : '일시정지'}
            </button>
            <button
              type="button"
              onClick={() => onToggleMemorized(current.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl font-bold text-xs sm:text-sm border transition ${
                student.memorized.includes(current.id)
                  ? 'bg-emerald-500 text-white border-emerald-400 hover:bg-emerald-600'
                  : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
              }`}
            >
              <BookmarkCheck className="w-4 h-4" />
              {student.memorized.includes(current.id) ? '암기 완료됨' : '외웠어요 체크'}
            </button>
            <button
              type="button"
              onClick={() => speakEnglish(current.word, accent, settings.ttsRate)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm border border-white/25 transition"
            >
              <Volume2 className="w-4 h-4" /> 발음 듣기
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setAutoPaused(false);
                stopSpeech();
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-white hover:bg-rose-50 text-rose-600 font-extrabold text-xs sm:text-sm shadow-xl border border-white/40 transition"
            >
              <Square className="w-3.5 h-3.5 fill-current" /> 집중모드 종료
            </button>
          </div>
          <div className="text-[11px] text-white/60">
            모바일 좌우 스와이프로 이동 · Space 뒤집기 · Esc 종료
          </div>
        </div>
      )}
    </div>
  );
};
