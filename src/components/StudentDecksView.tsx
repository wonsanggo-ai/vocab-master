import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Layers, Search, Sparkles } from 'lucide-react';
import { LEVEL_STYLES } from '../data/defaultData';
import type { AppSettings, Student, VocabDeck } from '../types';
import { getRankedStudents, getStudentAvgTimeAttack } from '../utils/helpers';

interface StudentDecksViewProps {
  student: Student;
  students: Student[];
  decks: VocabDeck[];
  settings: AppSettings;
  onOpenStudy: (deckId: string) => void;
  onOpenQuiz: (deckId: string) => void;
}

export const StudentDecksView: React.FC<StudentDecksViewProps> = ({
  student,
  students,
  decks,
  settings,
  onOpenStudy,
  onOpenQuiz,
}) => {
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const levels = useMemo(() => {
    const set = new Set<string>();
    decks.forEach((d) => set.add(d.level));
    return ['all', ...Array.from(set)];
  }, [decks]);

  const rankInfo = useMemo(() => {
    const ranked = getRankedStudents(students, student.group);
    const idx = ranked.findIndex((s) => s.id === student.id);
    return { rank: idx >= 0 ? idx + 1 : ranked.length, total: ranked.length };
  }, [students, student]);

  const avgTaScore = getStudentAvgTimeAttack(student);

  const filteredDecks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return decks.filter((d) => {
      const matchLevel = levelFilter === 'all' || d.level === levelFilter;
      const matchQ =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.level.toLowerCase().includes(q) ||
        d.words.some(
          (w) =>
            w.word.toLowerCase().includes(q) ||
            w.meaning.toLowerCase().includes(q) ||
            w.unit.toLowerCase().includes(q)
        );
      return matchLevel && matchQ;
    });
  }, [decks, levelFilter, search]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Hero Banner */}
      <section className="bg-gradient-to-r from-[#0F2C59] via-[#1B365D] to-[#005596] rounded-2xl p-6 sm:p-7 text-white shadow-md border-l-4 border-sky-300">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <div className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-sky-200 mb-1.5">
              01 VOCABULARY DECKS · {settings.orgName}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {student.name} 학생의 영어 단어 학습 현황
            </h1>
            <p className="text-sky-100 text-sm mt-1.5">
              학습할 단어장을 선택해 발음과 예문으로 암기하고, 테스트에서{' '}
              <strong>{settings.passThreshold}점 이상</strong>을 달성해 마스터 뱃지를 획득하세요.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="bg-white/15 backdrop-blur-xs rounded-2xl px-4 py-3 text-center">
              <div className="text-xs text-sky-100">획득 뱃지</div>
              <div className="text-2xl font-extrabold mt-0.5">
                {student.badges.length}
                <span className="text-sm font-normal">/{decks.length}</span>
              </div>
            </div>
            <div className="bg-white/15 backdrop-blur-xs rounded-2xl px-4 py-3 text-center">
              <div className="text-xs text-sky-100">{student.group} 랭킹</div>
              <div className="text-2xl font-extrabold mt-0.5 text-amber-300">{rankInfo.rank}위</div>
            </div>
            <div className="bg-white/15 backdrop-blur-xs rounded-2xl px-4 py-3 text-center">
              <div className="text-xs text-sky-100">타임어택 평균</div>
              <div className="text-2xl font-extrabold mt-0.5">{avgTaScore}점</div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter + Search */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {levels.map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setLevelFilter(lv)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                levelFilter === lv
                  ? 'bg-[#1B365D] text-white border-[#1B365D]'
                  : 'bg-white text-slate-600 border-[#DCE1E7] hover:bg-slate-100'
              }`}
            >
              {lv === 'all' ? '전체 단어장' : lv}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="단어장 또는 영단어 검색..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#DCE1E7] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#005596]"
          />
        </div>
      </section>

      {/* Deck Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredDecks.length === 0 ? (
          <div className="col-span-full bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
            조건에 맞는 단어장이 없습니다. 다른 레벨을 선택하거나 검색어를 지워보세요.
          </div>
        ) : (
          filteredDecks.map((deck) => {
            const style = LEVEL_STYLES[deck.level] || LEVEL_STYLES['기타'];
            const memCount = deck.words.filter((w) => student.memorized.includes(w.id)).length;
            const totalCount = deck.words.length;
            const progressPct = totalCount > 0 ? Math.round((memCount / totalCount) * 100) : 0;
            const earnedBadge = student.badges.find((b) => b.deckId === deck.id);
            const bestScore = student.quizHistory
              .filter((q) => q.deckId === deck.id)
              .reduce((mx, q) => Math.max(mx, q.score), 0);

            return (
              <article
                key={deck.id}
                className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs hover:shadow-md transition p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-11 h-11 rounded-2xl ${style.bg} ${style.text} flex items-center justify-center shrink-0`}
                      >
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold ${style.bg} ${style.text}`}
                        >
                          {deck.level}
                        </span>
                        <h2 className="text-lg font-extrabold text-slate-900 mt-0.5 leading-snug">
                          {deck.name}
                        </h2>
                      </div>
                    </div>
                    {earnedBadge ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                          earnedBadge.tier === 'gold'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {earnedBadge.tier === 'gold' ? '🏆 골드' : '🏅 뱃지'}
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 shrink-0">
                        미획득
                      </span>
                    )}
                  </div>

                  <div className="mt-3 text-xs text-slate-500 flex items-center justify-between">
                    <span>
                      어휘 <strong>{totalCount}개</strong> · 최고점{' '}
                      <strong>{bestScore > 0 ? `${bestScore}점` : '미응시'}</strong>
                    </span>
                    <span className="text-[11px] text-slate-400 truncate max-w-[120px]">
                      {deck.sourceType}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-slate-600">단어 암기 진도</span>
                      <span className="text-[#005596]">
                        {memCount}/{totalCount} ({progressPct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#005596] rounded-full transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Sample Word Chips */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {Array.from({ length: Math.min(4, deck.words.length) }, (_, idx) => {
                      const pickIdx =
                        deck.words.length <= 4
                          ? idx
                          : Math.floor(((idx + 0.5) * deck.words.length) / 4);
                      const w = deck.words[pickIdx];
                      return (
                        <span
                          key={w.id}
                          className="px-2 py-0.5 rounded-md bg-slate-50 border border-[#DCE1E7] text-[11px] font-semibold text-slate-700"
                        >
                          {w.word}
                        </span>
                      );
                    })}
                    {deck.words.length > 4 && (
                      <span className="px-1.5 py-0.5 text-[11px] text-slate-400">
                        +{deck.words.length - 4}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenStudy(deck.id)}
                    className="py-2.5 px-3 rounded-xl bg-[#F5F7FA] hover:bg-[#E8EEF5] border border-[#DCE1E7] text-[#005596] font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <Layers className="w-4 h-4" /> 단어 암기
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenQuiz(deck.id)}
                    className="py-2.5 px-3 rounded-xl bg-[#1B365D] hover:bg-[#0F2C59] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <CheckCircle2 className="w-4 h-4" /> 테스트 도전
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {student.wrongWordIds.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-amber-950">
                최근 틀린 영단어 {student.wrongWordIds.length}개가 오답노트에 저장되어 있습니다.
              </div>
              <div className="text-xs text-amber-800 mt-0.5">
                단어 암기 또는 테스트 화면에서 오답 단어만 골라 빠르게 복습할 수 있습니다.
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
