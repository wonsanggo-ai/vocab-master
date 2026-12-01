import React, { useMemo, useState } from 'react';
import { Copy, Download, KeyRound, RefreshCw, Share2, Trash2, UserPlus } from 'lucide-react';
import type { AppSettings, ParsedStudentRow, Student } from '../types';
import {
  downloadCsvFile,
  getGoogleSheetId,
  getStudentAvgTimeAttack,
  normalizeGoogleSheetCsvUrl,
  parseStudentRowsFromText,
} from '../utils/helpers';

interface AdminStudentsViewProps {
  students: Student[];
  settings: AppSettings;
  isSyncingSheet: boolean;
  onImportStudents: (rows: ParsedStudentRow[]) => void;
  onSaveLiveStudentsSheetUrl: (url: string) => Promise<void>;
  onSyncLiveStudentsNow: () => Promise<void>;
  onBulkSetPassword: (studentIds: string[], mode: 'same-as-id' | 'custom', customPw: string) => void;
  onDeleteStudent: (studentId: string) => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const AdminStudentsView: React.FC<AdminStudentsViewProps> = ({
  students,
  settings,
  isSyncingSheet,
  onImportStudents,
  onSaveLiveStudentsSheetUrl,
  onSyncLiveStudentsNow,
  onBulkSetPassword,
  onDeleteStudent,
  showToast,
}) => {
  const [liveStudentUrl, setLiveStudentUrl] = useState(settings.liveStudentsSheetUrl || '');
  const [sheetUrl, setSheetUrl] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [previewRows, setPreviewRows] = useState<ParsedStudentRow[]>([]);
  const [groupFilter, setGroupFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [bulkTarget, setBulkTarget] = useState<'unset' | 'all'>('unset');
  const [bulkMode, setBulkMode] = useState<'same-as-id' | 'custom'>('same-as-id');
  const [bulkCustomPw, setBulkCustomPw] = useState('');

  // Single quick add
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState('1학년');
  const [newClass, setNewClass] = useState('1반');
  const [newPw, setNewPw] = useState('');

  const shareableClassLink = (() => {
    const base = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    const normWords = normalizeGoogleSheetCsvUrl(settings.liveWordsSheetUrl || '');
    const normStudents = normalizeGoogleSheetCsvUrl(settings.liveStudentsSheetUrl || liveStudentUrl);
    if (!normWords && !normStudents) return '';
    const sameSheet =
      normWords && normStudents && getGoogleSheetId(normWords) && getGoogleSheetId(normWords) === getGoogleSheetId(normStudents);
    const params = new URLSearchParams();
    if (normWords) params.set('sheet', normWords);
    if (normStudents && !sameSheet) params.set('students', normStudents);
    if (settings.orgName) params.set('org', settings.orgName);
    return `${base}?${params.toString()}`;
  })();

  const handleCopyShareLink = async () => {
    if (!shareableClassLink) {
      showToast('먼저 구글 시트 URL을 연결해 주세요.', 'warning');
      return;
    }
    try {
      await navigator.clipboard.writeText(shareableClassLink);
      showToast('단어장+학생명렬 통합 배포 링크가 복사되었습니다!', 'success');
    } catch {
      showToast('클립보드 복사에 실패했습니다.', 'error');
    }
  };

  const handleQuickAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newId.trim() || !newName.trim()) {
      showToast('학생 아이디(학번)와 이름을 입력해 주세요.', 'warning');
      return;
    }
    onImportStudents([
      {
        id: newId.trim(),
        name: newName.trim(),
        group: newGroup.trim() || '1학년',
        classNum: newClass.trim() || '1반',
        password: newPw.trim(),
      },
    ]);
    setNewId('');
    setNewName('');
    setNewPw('');
  };

  const groups = useMemo(() => ['all', ...Array.from(new Set(students.map((s) => s.group))).sort()], [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchG = groupFilter === 'all' || s.group === groupFilter;
      const matchQ = !q || s.id.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
      return matchG && matchQ;
    });
  }, [students, groupFilter, search]);

  const unsetCount = filteredStudents.filter((s) => !s.password).length;

  const handleFetchUrl = async () => {
    const csvUrl = normalizeGoogleSheetCsvUrl(sheetUrl);
    if (!csvUrl) {
      showToast('구글 스프레드시트 URL을 입력해 주세요.', 'warning');
      return;
    }
    try {
      const res = await fetch(csvUrl);
      if (!res.ok) throw new Error('fetch failed');
      const parsed = parseStudentRowsFromText(await res.text());
      if (parsed.length === 0) {
        showToast('유효한 학생 명단을 찾지 못했습니다.', 'warning');
        return;
      }
      setPreviewRows(parsed);
      showToast(`${parsed.length}명의 학생 정보를 불러왔습니다.`, 'success');
    } catch {
      showToast('URL 불러오기에 실패했습니다. CSV 업로드 또는 붙여넣기를 이용해 주세요.', 'error');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseStudentRowsFromText(String(reader.result || ''));
      if (parsed.length > 0) {
        setPreviewRows(parsed);
        showToast(`${parsed.length}명의 학생 정보를 읽었습니다.`, 'success');
      } else {
        showToast('유효한 학생 행을 찾지 못했습니다.', 'warning');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Live Student Roster Google Sheet Auto-Sync */}
      <section className="bg-gradient-to-r from-[#0F2C59] via-[#1B365D] to-[#005596] rounded-2xl p-6 text-white shadow-md space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-sky-200 mb-1">
              LIVE STUDENT ROSTER SYNC
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              구글 시트 학생 명렬 실시간 자동 연동
            </h2>
            <p className="text-sky-100 text-xs sm:text-sm mt-1">
              통합 마스터 구글 시트의 <strong>학생명렬</strong> 탭(<code>학생아이디, 이름, 학년, 반, 비밀번호</code>)이 기본 연동되어 있습니다.
              원하면 별도의 학생 명렬 시트 URL로 변경할 수도 있습니다.
            </p>
          </div>
          {settings.liveStudentsSheetUrl && (
            <button
              type="button"
              disabled={isSyncingSheet}
              onClick={() => onSyncLiveStudentsNow()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingSheet ? 'animate-spin' : ''}`} />
              {isSyncingSheet ? '동기화 중...' : '지금 명렬 최신화'}
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={liveStudentUrl}
            onChange={(e) => setLiveStudentUrl(e.target.value)}
            placeholder="학생 명렬 구글 시트 링크 붙여넣기 (링크가 있는 모든 사용자 보기)..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-white text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-300"
          />
          <button
            type="button"
            disabled={isSyncingSheet}
            onClick={() => onSaveLiveStudentsSheetUrl(liveStudentUrl)}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-extrabold shadow-xs transition shrink-0 disabled:opacity-60"
          >
            명렬 시트 연동 저장 &amp; 불러오기
          </button>
        </div>

        {shareableClassLink && (
          <div className="p-3.5 rounded-xl bg-white/10 border border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-sky-200 flex items-center gap-1">
                <Share2 className="w-3.5 h-3.5" /> 단어장 + 학생 명렬 통합 배포 링크 (학생/학교 배포용)
              </div>
              <div className="text-xs font-mono text-white/90 truncate mt-0.5">
                {shareableClassLink}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#1B365D] hover:bg-sky-50 text-xs font-extrabold shrink-0"
            >
              <Copy className="w-3.5 h-3.5" /> 통합 링크 복사
            </button>
          </div>
        )}
      </section>

      {/* Quick Add Single Student */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-3">
        <h2 className="text-sm font-extrabold text-[#1B365D] flex items-center gap-1.5">
          <UserPlus className="w-4 h-4 text-[#005596]" /> 학생 1명 간편 추가
        </h2>
        <form onSubmit={handleQuickAddStudent} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
          <input
            type="text"
            required
            value={newId}
            onChange={(e) => setNewId(e.target.value)}
            placeholder="학번/아이디* (예: 10105)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="이름* (예: 홍길동)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="text"
            value={newGroup}
            onChange={(e) => setNewGroup(e.target.value)}
            placeholder="학년 (예: 1학년)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="text"
            value={newClass}
            onChange={(e) => setNewClass(e.target.value)}
            placeholder="반 (예: 1반)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="text"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            placeholder="비밀번호 (선택)"
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <button
            type="submit"
            className="py-2 px-3 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-extrabold"
          >
            학생 추가
          </button>
        </form>
      </section>

      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-[#005596] mb-1">
              02 STUDENT ACCOUNTS
            </div>
            <h1 className="text-2xl font-extrabold text-[#1B365D]">
              학생 아이디 구글 스프레드시트 등록
            </h1>
            <div className="h-0.5 w-11 bg-[#005596] rounded-full mt-2" />
            <p className="text-sm text-slate-600 mt-1.5">
              양식(<code className="bg-slate-100 px-1.5 py-0.5 rounded">학생아이디, 이름, 그룹, 반, 비밀번호</code>)으로
              학생 계정을 일괄 등록하거나 업데이트합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadCsvFile('VocabMaster_학생명단_템플릿.csv', [
                ['학생아이디', '이름', '그룹', '반', '비밀번호'],
                ['10301', '김하늘', '1학년', '3반', ''],
                ['10302', '이도현', '1학년', '3반', ''],
              ]);
              showToast('학생 명단 CSV 템플릿이 다운로드되었습니다.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
          >
            <Download className="w-4 h-4" /> 학생 명단 CSV 템플릿
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4 bg-slate-50 rounded-2xl p-5 border border-[#DCE1E7]">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">방법 1. 구글 시트 URL 불러오기</h2>
              <div className="mt-2 flex gap-2">
                <input
                  type="url"
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  placeholder="구글 시트 웹 게시 CSV URL 입력..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={handleFetchUrl}
                  className="px-4 py-2 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-bold shrink-0"
                >
                  불러오기
                </button>
              </div>
            </div>
            <div className="pt-3 border-t border-[#DCE1E7]">
              <h2 className="text-sm font-extrabold text-slate-900">방법 2. CSV 파일 업로드</h2>
              <input
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleFileUpload}
                className="mt-2 block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-white file:text-slate-800 border border-slate-300 rounded-xl bg-white p-1"
              />
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-5 border border-[#DCE1E7] flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                방법 3. 구글 스프레드시트 셀 복사 · 붙여넣기
              </h2>
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'학생아이디\t이름\t그룹\t반\t비밀번호\n10301\t김하늘\t1학년\t3반\t'}
                className="mt-2 w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
              />
            </div>
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setPasteText(
                    '학생아이디\t이름\t그룹\t반\t비밀번호\n10301\t김하늘\t1학년\t3반\t\n10302\t이도현\t1학년\t3반\t\n20301\t박서현\t2학년\t3반\t'
                  )
                }
                className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700"
              >
                샘플 3명 채우기
              </button>
              <button
                type="button"
                onClick={() => {
                  const parsed = parseStudentRowsFromText(pasteText);
                  if (parsed.length === 0) {
                    showToast('유효한 학생 데이터를 찾지 못했습니다.', 'warning');
                    return;
                  }
                  setPreviewRows(parsed);
                }}
                className="px-4 py-2 rounded-xl bg-[#1B365D] hover:bg-[#0F2C59] text-white text-xs font-bold"
              >
                미리보기 파싱
              </button>
            </div>
          </div>
        </div>

        {previewRows.length > 0 && (
          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-emerald-900">
                👤 등록 대기 학생: {previewRows.length}명
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewRows([])}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onImportStudents(previewRows);
                    setPreviewRows([]);
                    setPasteText('');
                  }}
                  className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                >
                  학생 아이디 일괄 등록
                </button>
              </div>
            </div>
            <div className="overflow-x-auto max-h-44 bg-white rounded-xl border border-emerald-100">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-600">
                  <tr>
                    <th className="py-2 px-3">아이디</th>
                    <th className="py-2 px-3">이름</th>
                    <th className="py-2 px-3">그룹</th>
                    <th className="py-2 px-3">반</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 px-3 font-bold">{r.id}</td>
                      <td className="py-2 px-3">{r.name}</td>
                      <td className="py-2 px-3">{r.group}</td>
                      <td className="py-2 px-3">{r.classNum}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Bulk Password */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-5 space-y-3">
        <div>
          <h2 className="text-sm font-extrabold text-[#1B365D] flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-[#005596]" /> 학생 비밀번호 일괄 설정
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            현재 필터된 학생({filteredStudents.length}명 중 비번 미설정 {unsetCount}명)에게 초기 비밀번호를
            부여합니다.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">적용 대상</label>
            <select
              value={bulkTarget}
              onChange={(e) => setBulkTarget(e.target.value as 'unset' | 'all')}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold"
            >
              <option value="unset">비번 미설정 학생만 ({unsetCount}명)</option>
              <option value="all">현재 표시된 학생 전체 ({filteredStudents.length}명)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">설정 방식</label>
            <select
              value={bulkMode}
              onChange={(e) => setBulkMode(e.target.value as 'same-as-id' | 'custom')}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold"
            >
              <option value="same-as-id">본인 아이디와 동일하게</option>
              <option value="custom">공통 초기 비밀번호 입력</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">공통 비밀번호</label>
            <input
              type="text"
              value={bulkCustomPw}
              onChange={(e) => setBulkCustomPw(e.target.value)}
              disabled={bulkMode !== 'custom'}
              placeholder="예: vocab2026"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs disabled:bg-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const targets =
                bulkTarget === 'unset'
                  ? filteredStudents.filter((s) => !s.password)
                  : filteredStudents;
              if (targets.length === 0) {
                showToast('비밀번호를 설정할 대상 학생이 없습니다.', 'warning');
                return;
              }
              if (bulkMode === 'custom' && bulkCustomPw.trim().length < 2) {
                showToast('공통 비밀번호를 2자 이상 입력해 주세요.', 'warning');
                return;
              }
              onBulkSetPassword(
                targets.map((s) => s.id),
                bulkMode,
                bulkCustomPw.trim()
              );
            }}
            className="py-2 px-4 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-extrabold"
          >
            일괄 비밀번호 저장
          </button>
        </div>
      </section>

      {/* Student List */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-extrabold text-slate-900">
              등록된 학생 명단 ({filteredStudents.length}명)
            </h2>
            <div className="flex gap-1">
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    groupFilter === g ? 'bg-[#1B365D] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {g === 'all' ? '전체' : g}
                </button>
              ))}
            </div>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="아이디 또는 이름 검색..."
            className="px-3.5 py-2 rounded-xl border border-[#DCE1E7] text-xs w-full sm:w-56"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-slate-50 text-xs font-bold text-slate-500 border-b border-[#DCE1E7]">
              <tr>
                <th className="py-3 px-4">아이디</th>
                <th className="py-3 px-4">이름</th>
                <th className="py-3 px-4">그룹 · 반</th>
                <th className="py-3 px-4 text-center">비밀번호</th>
                <th className="py-3 px-4 text-center">보유 뱃지</th>
                <th className="py-3 px-4 text-right">타임어택 평균</th>
                <th className="py-3 px-4 text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-slate-900">{s.id}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{s.name}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {s.group} {s.classNum}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {s.password ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                        설정됨
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">
                        미설정
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                      🏅 {s.badges.length}개
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-[#005596]">
                    {getStudentAvgTimeAttack(s)}점
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteStudent(s.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> 삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
