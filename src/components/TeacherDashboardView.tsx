import React, { useMemo, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import type { AppSettings, Student, VocabDeck } from '../types';
import { downloadCsvFile, getStudentAvgTimeAttack } from '../utils/helpers';

interface TeacherDashboardViewProps {
  students: Student[];
  decks: VocabDeck[];
  settings: AppSettings;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  students,
  decks,
  settings,
  showToast,
}) => {
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [deckFilter, setDeckFilter] = useState<string>('all');

  const availableGroups = useMemo(() => {
    return Array.from(new Set(students.map((s) => s.group))).sort();
  }, [students]);

  const availableClasses = useMemo(() => {
    return Array.from(
      new Set(
        students
          .filter((s) => groupFilter === 'all' || s.group === groupFilter)
          .map((s) => s.classNum)
      )
    ).sort();
  }, [students, groupFilter]);

  const selectedDeck = deckFilter === 'all' ? null : decks.find((d) => d.id === deckFilter) || null;
  const targetDecks = selectedDeck ? [selectedDeck] : decks;
  const totalWordsInScope = targetDecks.reduce((acc, d) => acc + d.words.length, 0);

  const rows = useMemo(() => {
    return students
      .filter(
        (s) =>
          (groupFilter === 'all' || s.group === groupFilter) &&
          (classFilter === 'all' || s.classNum === classFilter)
      )
      .slice()
      .sort((a, b) => a.id.localeCompare(b.id, 'ko'))
      .map((stu) => {
        const memCount = targetDecks.reduce(
          (acc, d) => acc + d.words.filter((w) => stu.memorized.includes(w.id)).length,
          0
        );
        const memPct = totalWordsInScope > 0 ? Math.round((memCount / totalWordsInScope) * 100) : 0;

        if (selectedDeck) {
          const hist = stu.quizHistory.filter((q) => q.deckId === selectedDeck.id);
          const badge = stu.badges.find((b) => b.deckId === selectedDeck.id);
          const bestScore = hist.reduce((mx, q) => Math.max(mx, q.score), badge?.score || 0);
          const bestTa = hist.reduce((mx, q) => Math.max(mx, q.taScore), badge?.score || 0);
          return {
            student: stu,
            scopeLabel: selectedDeck.name,
            memCount,
            totalWords: totalWordsInScope,
            memPct,
            attempted: hist.length > 0 || Boolean(badge),
            attempts: hist.length,
            bestScore,
            bestTa,
            badgeCount: badge ? 1 : 0,
            badgeTier: badge?.tier || '',
            lastDate: hist[hist.length - 1]?.date || badge?.date || '-',
          };
        }

        const hist = stu.quizHistory;
        const bestScore = hist.reduce((mx, q) => Math.max(mx, q.score), 0);
        const avgTa = getStudentAvgTimeAttack(stu);
        return {
          student: stu,
          scopeLabel: '전체 단어장',
          memCount,
          totalWords: totalWordsInScope,
          memPct,
          attempted: hist.length > 0 || stu.badges.length > 0,
          attempts: hist.length,
          bestScore,
          bestTa: avgTa,
          badgeCount: stu.badges.length,
          badgeTier: stu.badges.some((b) => b.tier === 'gold') ? 'gold' : stu.badges.length > 0 ? 'silver' : '',
          lastDate: hist[hist.length - 1]?.date || '-',
        };
      });
  }, [students, groupFilter, classFilter, targetDecks, totalWordsInScope, selectedDeck]);

  const studentCount = rows.length;
  const avgMemPct =
    studentCount > 0 ? Math.round(rows.reduce((a, r) => a + r.memPct, 0) / studentCount) : 0;
  const attemptedCount = rows.filter((r) => r.attempted).length;
  const badgeStudentCount = rows.filter((r) => r.badgeCount > 0).length;
  const attemptPct = studentCount > 0 ? Math.round((attemptedCount / studentCount) * 100) : 0;
  const badgePct = studentCount > 0 ? Math.round((badgeStudentCount / studentCount) * 100) : 0;

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const header = [
      '학생아이디',
      '이름',
      '그룹',
      '반',
      '단어장범위',
      '암기단어수',
      '전체단어수',
      '암기율(%)',
      '응시횟수',
      '최고점수',
      selectedDeck ? '타임어택최고' : '타임어택평균',
      '뱃지현황',
      '최근응시일',
    ];
    const dataRows = rows.map((r) => [
      r.student.id,
      r.student.name,
      r.student.group,
      r.student.classNum,
      r.scopeLabel,
      r.memCount,
      r.totalWords,
      r.memPct,
      r.attempts,
      r.attempted ? r.bestScore : '미응시',
      r.attempted ? r.bestTa : '미응시',
      selectedDeck
        ? r.badgeTier === 'gold'
          ? '골드'
          : r.badgeCount > 0
          ? '획득'
          : '미획득'
        : `${r.badgeCount}개`,
      r.lastDate,
    ]);
    downloadCsvFile(`VocabMaster_학습현황_${today}.csv`, [header, ...dataRows]);
    showToast('학반 학습 현황 CSV 파일이 다운로드되었습니다.', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <section className="bg-gradient-to-r from-[#0F2C59] via-[#1B365D] to-[#005596] rounded-2xl p-6 text-white shadow-md space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-sky-200 mb-1">
              TEACHER DASHBOARD · {settings.orgName}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              담당 학반 · 영어 단어장 학습 대시보드
            </h1>
            <p className="text-sky-100 text-xs sm:text-sm mt-1">
              그룹·반·단어장별로 학생들의 영단어 암기율과 테스트 성취도를 실시간으로 확인하고 CSV로 내보낼 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold shadow-xs transition shrink-0"
          >
            <Download className="w-4 h-4" /> 현황 CSV(엑셀) 다운로드
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/15">
          <div>
            <label className="block text-[11px] font-bold text-sky-200 mb-1">그룹 (학년)</label>
            <select
              value={groupFilter}
              onChange={(e) => {
                setGroupFilter(e.target.value);
                setClassFilter('all');
              }}
              className="w-full px-3 py-2 rounded-xl bg-white text-slate-900 text-xs sm:text-sm font-bold"
            >
              <option value="all">전체 그룹</option>
              {availableGroups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-sky-200 mb-1">담당 반</label>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white text-slate-900 text-xs sm:text-sm font-bold"
            >
              <option value="all">전체 반</option>
              {availableClasses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-sky-200 mb-1">단어장 범위</label>
            <select
              value={deckFilter}
              onChange={(e) => setDeckFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white text-slate-900 text-xs sm:text-sm font-bold"
            >
              <option value="all">전체 단어장 ({decks.length}개)</option>
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.level}] {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setGroupFilter('all');
                setClassFilter('all');
                setDeckFilter('all');
              }}
              className="w-full py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/25 transition inline-flex items-center justify-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 필터 초기화
            </button>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-[#DCE1E7] p-4 sm:p-5 shadow-xs">
          <div className="text-xs font-bold text-slate-500">대상 학생 수</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#1B365D] mt-1">
            {studentCount}명
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {selectedDeck ? selectedDeck.name : '전체 단어장 기준'}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE1E7] p-4 sm:p-5 shadow-xs">
          <div className="text-xs font-bold text-slate-500">평균 단어 암기율</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#005596] mt-1">{avgMemPct}%</div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-[#005596] rounded-full" style={{ width: `${avgMemPct}%` }} />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE1E7] p-4 sm:p-5 shadow-xs">
          <div className="text-xs font-bold text-slate-500">테스트 응시 현황</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 mt-1">
            {attemptedCount}/{studentCount}{' '}
            <span className="text-sm font-bold">({attemptPct}%)</span>
          </div>
          <div
            className={`text-[11px] mt-1 ${
              studentCount - attemptedCount > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600'
            }`}
          >
            미응시 {studentCount - attemptedCount}명
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-[#DCE1E7] p-4 sm:p-5 shadow-xs">
          <div className="text-xs font-bold text-slate-500">뱃지 보유 학생</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-1">
            🏅 {badgeStudentCount}명
          </div>
          <div className="text-[11px] text-slate-500 mt-1">달성률 {badgePct}%</div>
        </div>
      </section>

      {/* Table */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#1B365D]">
            학생별 단어 암기 · 테스트 성취도 ({studentCount}명)
          </h2>
        </div>
        {rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            선택한 조건에 해당하는 학생이 없습니다.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="bg-slate-50 text-xs font-bold text-slate-500 border-b border-[#DCE1E7]">
                <tr>
                  <th className="py-3 px-4">아이디</th>
                  <th className="py-3 px-4">이름</th>
                  <th className="py-3 px-4">소속</th>
                  <th className="py-3 px-4">단어 암기 진도</th>
                  <th className="py-3 px-4 text-center">테스트 상태</th>
                  <th className="py-3 px-4 text-right">
                    {selectedDeck ? '최고점 / 타임어택' : '최고점 / TA평균'}
                  </th>
                  <th className="py-3 px-4 text-center">뱃지</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.student.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-bold text-slate-900">{r.student.id}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{r.student.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {r.student.group} {r.student.classNum}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 min-w-[130px]">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#005596] rounded-full"
                            style={{ width: `${r.memPct}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-700">
                          {r.memCount}/{r.totalWords} ({r.memPct}%)
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {r.attempted ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                          응시 ({r.attempts}회)
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-bold">
                          미응시
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-bold text-slate-700">
                      {r.attempted ? `${r.bestScore}점 / ${r.bestTa}점` : '-'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {selectedDeck ? (
                        r.badgeTier === 'gold' ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                            🏆 골드
                          </span>
                        ) : r.badgeCount > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                            🏅 획득
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                          🏅 {r.badgeCount}개
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
