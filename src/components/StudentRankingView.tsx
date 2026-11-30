import React, { useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { Student, VocabDeck } from '../types';
import {
  getRankedStudents,
  getStudentAvgScore,
  getStudentAvgSpeed,
  getStudentAvgTimeAttack,
} from '../utils/helpers';

interface StudentRankingViewProps {
  currentStudent: Student;
  students: Student[];
  decks: VocabDeck[];
  onChallengeDeck: (deckId: string) => void;
}

export const StudentRankingView: React.FC<StudentRankingViewProps> = ({
  currentStudent,
  students,
  decks,
  onChallengeDeck,
}) => {
  const [mode, setMode] = useState<'overall' | 'deck'>('overall');
  const [groupTab, setGroupTab] = useState<string>('all');
  const [selectedDeckId, setSelectedDeckId] = useState<string>(decks[0]?.id || '');

  const groups = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => set.add(s.group));
    return ['all', ...Array.from(set).sort()];
  }, [students]);

  const overallList = useMemo(() => getRankedStudents(students, groupTab), [students, groupTab]);

  const deckEntries = useMemo(() => {
    const deck = decks.find((d) => d.id === selectedDeckId) || decks[0];
    if (!deck) return [];
    const list = students.filter((s) => (groupTab === 'all' ? true : s.group === groupTab));
    return list
      .map((s) => {
        const hist = s.quizHistory.filter((q) => q.deckId === deck.id);
        const badge = s.badges.find((b) => b.deckId === deck.id);
        const memCount = deck.words.filter((w) => s.memorized.includes(w.id)).length;
        if (hist.length === 0 && !badge) return null;
        const bestScore = hist.reduce((mx, q) => Math.max(mx, q.score), badge?.score || 0);
        const bestTa = hist.reduce((mx, q) => Math.max(mx, q.taScore), badge?.score || 0);
        const bestSec = hist.reduce(
          (mn, q) => (q.avgSec > 0 && (mn === 0 || q.avgSec < mn) ? q.avgSec : mn),
          0
        );
        return { student: s, bestScore, bestTa, bestSec, badge, memCount, total: deck.words.length };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.bestTa - a.bestTa || b.bestScore - a.bestScore);
  }, [students, decks, selectedDeckId, groupTab]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <section className="bg-gradient-to-r from-[#0F2C59] via-[#1B365D] to-[#005596] rounded-2xl p-6 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-sky-200 mb-1">
            LEADERBOARD &amp; BADGES
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
            <Trophy className="w-7 h-7 text-amber-300" /> 그룹별 · 단어장별 랭킹
          </h1>
          <p className="text-sky-100 text-xs sm:text-sm mt-1">
            획득 뱃지 수, 타임어택 평균 점수, 정확도, 응답 속도 순으로 실시간 집계됩니다.
          </p>
        </div>
        <div className="flex bg-white/15 p-1 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setMode('overall')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              mode === 'overall' ? 'bg-white text-[#1B365D]' : 'text-white hover:bg-white/10'
            }`}
          >
            종합 랭킹
          </button>
          <button
            type="button"
            onClick={() => setMode('deck')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              mode === 'deck' ? 'bg-white text-[#1B365D]' : 'text-white hover:bg-white/10'
            }`}
          >
            단어장별 랭킹
          </button>
        </div>
      </section>

      {/* Group Tabs + Deck Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupTab(g)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                groupTab === g
                  ? 'bg-[#1B365D] text-white border-[#1B365D]'
                  : 'bg-white text-slate-600 border-[#DCE1E7] hover:bg-slate-100'
              }`}
            >
              {g === 'all' ? '전체 그룹' : g}
            </button>
          ))}
        </div>

        {mode === 'deck' && (
          <div className="flex items-center gap-2">
            <select
              value={selectedDeckId}
              onChange={(e) => setSelectedDeckId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-800"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.level}] {d.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onChallengeDeck(selectedDeckId)}
              className="px-3.5 py-2 rounded-xl bg-[#005596] hover:bg-[#1B365D] text-white text-xs font-bold"
            >
              도전하기
            </button>
          </div>
        )}
      </div>

      {/* Ranking Table */}
      <div className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {mode === 'overall' ? (
            <table className="w-full text-sm text-left border-collapse">
              <thead className="bg-slate-50 text-xs font-bold text-slate-500 border-b border-[#DCE1E7]">
                <tr>
                  <th className="py-3 px-4">순위</th>
                  <th className="py-3 px-4">학생</th>
                  <th className="py-3 px-4">소속</th>
                  <th className="py-3 px-4 text-center">획득 뱃지</th>
                  <th className="py-3 px-4 text-right">타임어택 평균</th>
                  <th className="py-3 px-4 text-right">정확도 / 속도</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overallList.map((s, idx) => {
                  const isMe = s.id === currentStudent.id;
                  const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`;
                  return (
                    <tr key={s.id} className={isMe ? 'bg-sky-50/70 font-bold' : 'hover:bg-slate-50'}>
                      <td className="py-3 px-4 font-extrabold text-slate-900">{medal}</td>
                      <td className="py-3 px-4 text-slate-900">
                        {s.name}{' '}
                        {isMe && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-[#005596] text-white text-[10px]">
                            나
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {s.group} {s.classNum}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                          🏅 {s.badges.length}개
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-[#005596]">
                        {getStudentAvgTimeAttack(s)}점
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-600">
                        {getStudentAvgScore(s)}점 · {getStudentAvgSpeed(s) || '-'}초
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : deckEntries.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              아직 이 단어장 테스트에 응시한 학생이 없습니다. 첫 번째 기록에 도전해 보세요!
            </div>
          ) : (
            <table className="w-full text-sm text-left border-collapse">
              <thead className="bg-slate-50 text-xs font-bold text-slate-500 border-b border-[#DCE1E7]">
                <tr>
                  <th className="py-3 px-4">순위</th>
                  <th className="py-3 px-4">학생</th>
                  <th className="py-3 px-4">소속</th>
                  <th className="py-3 px-4 text-center">뱃지</th>
                  <th className="py-3 px-4 text-right">타임어택 최고</th>
                  <th className="py-3 px-4 text-right">최고점 / 속도</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deckEntries.map((entry, idx) => {
                  const isMe = entry.student.id === currentStudent.id;
                  const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`;
                  return (
                    <tr
                      key={entry.student.id}
                      className={isMe ? 'bg-sky-50/70 font-bold' : 'hover:bg-slate-50'}
                    >
                      <td className="py-3 px-4 font-extrabold text-slate-900">{medal}</td>
                      <td className="py-3 px-4 text-slate-900">{entry.student.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {entry.student.group} {entry.student.classNum}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {entry.badge ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                            {entry.badge.tier === 'gold' ? '🏆 골드' : '🏅 획득'}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-[#005596]">
                        {entry.bestTa}점
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-600">
                        {entry.bestScore}점 · {entry.bestSec || '-'}초
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
