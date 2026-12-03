import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Copy,
  Download,
  GraduationCap,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Save,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import type { AppSettings, Student, TeacherAccount, VocabDeck } from '../types';
import {
  downloadCsvFile,
  getGoogleSheetId,
  normalizeGoogleSheetCsvUrl,
  resizeImageFileToDataUrl,
} from '../utils/helpers';

interface AdminStatsViewProps {
  students: Student[];
  teachers: TeacherAccount[];
  decks: VocabDeck[];
  settings: AppSettings;
  isSyncingSheet: boolean;
  onUpdateSettings: (next: AppSettings) => void;
  onSaveLiveSheetUrl: (url: string) => Promise<void>;
  onSyncLiveSheetNow: () => Promise<void>;
  onSaveLiveStudentsSheetUrl: (url: string) => Promise<void>;
  onSyncLiveStudentsNow: () => Promise<void>;
  onSaveLiveTeachersSheetUrl: (url: string) => Promise<void>;
  onSyncLiveTeachersNow: () => Promise<void>;
  onResetAllData: () => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const AdminStatsView: React.FC<AdminStatsViewProps> = ({
  students,
  teachers,
  decks,
  settings,
  isSyncingSheet,
  onUpdateSettings,
  onSaveLiveSheetUrl,
  onSyncLiveSheetNow,
  onSaveLiveStudentsSheetUrl,
  onSyncLiveStudentsNow,
  onSaveLiveTeachersSheetUrl,
  onSyncLiveTeachersNow,
  onResetAllData,
  showToast,
}) => {
  const [liveWordsUrl, setLiveWordsUrl] = useState(settings.liveWordsSheetUrl || '');
  const [liveStudentUrl, setLiveStudentUrl] = useState(settings.liveStudentsSheetUrl || '');
  const [liveTeacherUrl, setLiveTeacherUrl] = useState(settings.liveTeachersSheetUrl || '');
  const [orgName, setOrgName] = useState(settings.orgName);
  const [orgLogo, setOrgLogo] = useState(settings.orgLogo || '');
  const [logoError, setLogoError] = useState('');
  const [passThreshold, setPassThreshold] = useState(settings.passThreshold);
  const [adminId, setAdminId] = useState(settings.adminId);
  const [adminPw, setAdminPw] = useState(settings.adminPw);
  const [superAdminId, setSuperAdminId] = useState(settings.superAdminId || 'admin');
  const [superAdminPw, setSuperAdminPw] = useState(settings.superAdminPw || 'admin1234');
  const [ttsAccent, setTtsAccent] = useState<'en-US' | 'en-GB'>(settings.ttsAccent);
  const [ttsRate, setTtsRate] = useState(settings.ttsRate);

  useEffect(() => {
    setOrgName(settings.orgName);
    setOrgLogo(settings.orgLogo || '');
    setLiveWordsUrl(settings.liveWordsSheetUrl || '');
    setLiveStudentUrl(settings.liveStudentsSheetUrl || '');
    setLiveTeacherUrl(settings.liveTeachersSheetUrl || '');
  }, [
    settings.orgName,
    settings.orgLogo,
    settings.liveWordsSheetUrl,
    settings.liveStudentsSheetUrl,
    settings.liveTeachersSheetUrl,
  ]);

  const handleDownloadTeacherSheetTemplate = () => {
    const header = ['아이디', '비밀번호', '이름', '모둠'];
    const rows = teachers.map((t) => [t.id, t.password, t.name, t.team || '']);
    downloadCsvFile('교사명렬_구글시트_템플릿.csv', [header, ...rows]);
    showToast('구글 시트 [교사명렬] 탭용 CSV 템플릿(20개 계정)을 다운로드했습니다.', 'success');
  };

  const shareableClassLink = (() => {
    const base =
      typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    const normWords = normalizeGoogleSheetCsvUrl(settings.liveWordsSheetUrl || liveWordsUrl);
    const normStudents = normalizeGoogleSheetCsvUrl(settings.liveStudentsSheetUrl || liveStudentUrl);
    if (!normWords && !normStudents) return '';
    const sameSheet =
      normWords &&
      normStudents &&
      getGoogleSheetId(normWords) &&
      getGoogleSheetId(normWords) === getGoogleSheetId(normStudents);
    const params = new URLSearchParams();
    if (normWords) params.set('sheet', normWords);
    if (normStudents && !sameSheet) params.set('students', normStudents);
    if (settings.standardizationGasUrl) params.set('gas', settings.standardizationGasUrl);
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

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError('');
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 256);
      setOrgLogo(dataUrl);
      onUpdateSettings({
        ...settings,
        orgName: orgName.trim() || settings.orgName,
        orgLogo: dataUrl,
      });
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : '로고 업로드에 실패했습니다.');
    }
    e.target.value = '';
  };

  const deckStats = decks.map((d) => {
    const total = d.words.length;
    const avgMemPct =
      students.length > 0 && total > 0
        ? Math.round(
            (students.reduce(
              (acc, s) => acc + d.words.filter((w) => s.memorized.includes(w.id)).length / total,
              0
            ) /
              students.length) *
              100
          )
        : 0;
    const badgeHolders = students.filter((s) => s.badges.some((b) => b.deckId === d.id)).length;
    return { deck: d, avgMemPct, badgeHolders };
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      ...settings,
      orgName: orgName.trim() || 'VocabMaster 영어 학습실',
      orgLogo: orgLogo.trim(),
      passThreshold: Math.min(100, Math.max(50, Number(passThreshold) || 80)),
      adminId: adminId.trim() || 'teacher',
      adminPw: adminPw.trim() || '1234',
      superAdminId: superAdminId.trim() || 'admin',
      superAdminPw: superAdminPw.trim() || 'admin1234',
      ttsAccent,
      ttsRate: Math.min(1.4, Math.max(0.6, Number(ttsRate) || 0.95)),
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Visual Deck Stats */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-6 space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#005596]" />
          <h1 className="text-xl font-extrabold text-[#1B365D]">단어장별 평균 암기율 &amp; 뱃지 현황</h1>
        </div>
        <div className="space-y-3.5">
          {deckStats.map(({ deck, avgMemPct, badgeHolders }) => (
            <div key={deck.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="font-bold text-slate-800">
                  [{deck.level}] {deck.name} ({deck.words.length}단어)
                </span>
                <span className="text-slate-600 font-semibold">
                  평균 암기율 <strong className="text-[#005596]">{avgMemPct}%</strong> · 뱃지{' '}
                  <strong className="text-amber-700">{badgeHolders}명</strong>
                </span>
              </div>
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#1B365D] to-[#005596] rounded-full transition-all"
                  style={{ width: `${avgMemPct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Unified Google Sheets Live Auto-Sync (Words + Student Roster) */}
      <section className="bg-gradient-to-r from-[#0F2C59] via-[#1B365D] to-[#005596] rounded-2xl p-6 text-white shadow-md space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-sky-200 mb-1">
              LIVE GOOGLE SHEETS AUTO-SYNC
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              통합 구글 시트 실시간 자동 연동 (단어장 + 학생명렬)
            </h2>
            <p className="text-sky-100 text-xs sm:text-sm mt-1">
              <strong>단어장</strong> 탭과 <strong>학생명렬</strong> 탭이 함께 들어 있는 통합 구글 시트 URL 하나만 연결하면,
              시트를 수정할 때마다 <strong>단어장·학교명·학생 명렬이 모두 자동으로 반영</strong>됩니다.
            </p>
          </div>
          {(settings.liveWordsSheetUrl || settings.liveStudentsSheetUrl) && (
            <button
              type="button"
              disabled={isSyncingSheet}
              onClick={async () => {
                if (settings.liveWordsSheetUrl) await onSyncLiveSheetNow();
                if (settings.liveStudentsSheetUrl) await onSyncLiveStudentsNow();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingSheet ? 'animate-spin' : ''}`} />
              {isSyncingSheet ? '동기화 중...' : '지금 전체 시트 최신화'}
            </button>
          )}
        </div>

        {/* Unified Master Sheet (Words + Auto-derived Student Roster) */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-sky-200">
            ① 통합 마스터 시트 URL (단어장 + 학교명 + 학생명렬 자동 연동)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={liveWordsUrl}
              onChange={(e) => setLiveWordsUrl(e.target.value)}
              placeholder="통합 구글 시트 URL 또는 웹 게시 CSV 링크 붙여넣기..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-300"
            />
            <button
              type="button"
              disabled={isSyncingSheet}
              onClick={() => onSaveLiveSheetUrl(liveWordsUrl)}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-extrabold shadow-xs transition shrink-0 disabled:opacity-60"
            >
              통합 시트 저장 &amp; 불러오기
            </button>
          </div>
        </div>

        {/* Optional Separate Student Roster Sheet URL */}
        <div className="space-y-1.5 pt-2 border-t border-white/15">
          <label className="block text-xs font-bold text-sky-200">
            ② 학생 명렬 시트 URL (통합 시트의 <code>학생명렬</code> 탭이 자동 연결되며, 별도 시트를 쓸 때만 변경)
          </label>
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
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs sm:text-sm font-extrabold shadow-xs transition shrink-0 disabled:opacity-60"
            >
              명렬 시트 저장 &amp; 불러오기
            </button>
          </div>
        </div>

        {/* 3. Teacher Accounts Google Sheet Sync */}
        <div className="p-4 rounded-xl bg-white/10 border border-white/15 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              3. 교사 계정 시트 ([교사명렬] 탭 · 현재 {teachers.length}명 등록)
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleDownloadTeacherSheetTemplate}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold"
              >
                <Download className="w-3 h-3" /> 교사명렬 CSV 템플릿 (20명)
              </button>
              {settings.liveTeachersSheetUrl && (
                <button
                  type="button"
                  disabled={isSyncingSheet}
                  onClick={onSyncLiveTeachersNow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isSyncingSheet ? 'animate-spin' : ''}`} /> 지금 동기화
                </button>
              )}
            </div>
          </div>
          <p className="text-[11px] text-sky-100/90 leading-relaxed">
            구글 시트에 <strong>교사명렬</strong> 탭을 만들고 열을 <code>아이디, 비밀번호, 이름, 모둠</code>으로
            구성하면 <code>teacher1~teacher20</code> 계정의 비밀번호·실명·모둠을 시트에서 실시간 관리할 수 있습니다.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={liveTeacherUrl}
              onChange={(e) => setLiveTeacherUrl(e.target.value)}
              placeholder="교사명렬 탭 구글 시트 CSV URL 붙여넣기..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white text-slate-900 text-xs sm:text-sm font-medium focus:outline-none"
            />
            <button
              type="button"
              disabled={isSyncingSheet}
              onClick={() => onSaveLiveTeachersSheetUrl(liveTeacherUrl)}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold shadow-xs transition shrink-0 disabled:opacity-60"
            >
              교사 시트 저장 &amp; 불러오기
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1 max-h-24 overflow-y-auto">
            {teachers.map((t) => (
              <span
                key={t.id}
                className="px-2 py-0.5 rounded-md bg-white/15 border border-white/15 text-[11px] font-semibold text-sky-50"
              >
                {t.id} ({t.name}{t.team ? ` · ${t.team}` : ''})
              </span>
            ))}
          </div>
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

      {/* Platform Settings */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-6 space-y-5">
        <div>
          <div className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-[#005596]">
            PLATFORM SETTINGS
          </div>
          <h2 className="text-xl font-extrabold text-[#1B365D] mt-0.5">기관 · 테스트 · 발음(TTS) 설정</h2>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* School Logo Direct Upload */}
          <div className="sm:col-span-2 p-4 rounded-2xl bg-slate-50 border border-[#DCE1E7] flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-white border-2 border-[#DCE1E7] shadow-xs flex items-center justify-center overflow-hidden shrink-0">
              {orgLogo ? (
                <img
                  src={orgLogo}
                  alt="학교 로고 미리보기"
                  className="w-14 h-14 object-contain"
                />
              ) : (
                <GraduationCap className="w-8 h-8 text-[#1B365D]" />
              )}
            </div>
            <div className="flex-1 space-y-2 min-w-0">
              <div>
                <div className="text-sm font-extrabold text-[#1B365D]">학교 · 기관 로고 설정</div>
                <p className="text-xs text-slate-500">
                  PNG/JPG/SVG 로고 파일을 직접 업로드하면 자동 최적화되어 로그인 화면과 상단 헤더에 즉시 표시됩니다. (구글 시트의 <code>학교로고URL</code> 열로도 설정 가능)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-bold cursor-pointer transition">
                  <ImagePlus className="w-4 h-4" /> 로고 이미지 직접 업로드
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
                {orgLogo && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrgLogo('');
                      onUpdateSettings({ ...settings, orgLogo: '' });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 기본 아이콘으로 복원
                  </button>
                )}
              </div>
              <input
                type="url"
                value={orgLogo.startsWith('data:') ? '' : orgLogo}
                onChange={(e) => setOrgLogo(e.target.value)}
                placeholder="또는 외부 로고 이미지 URL 붙여넣기 (https://...)"
                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
              />
              {logoError && <p className="text-xs text-rose-600 font-semibold">{logoError}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              학교 / 기관명 (구글 시트 <code>학교명</code> 열 연동)
            </label>
            <input
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              뱃지 합격 기준 점수 (50~100점)
            </label>
            <input
              type="number"
              min={50}
              max={100}
              value={passThreshold}
              onChange={(e) => setPassThreshold(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">관리자 아이디 (Admin)</label>
            <input
              type="text"
              value={superAdminId}
              onChange={(e) => setSuperAdminId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">관리자 비밀번호 (Admin)</label>
            <input
              type="password"
              value={superAdminPw}
              onChange={(e) => setSuperAdminPw(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">교사 아이디 (Teacher)</label>
            <input
              type="text"
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">교사 비밀번호 (Teacher)</label>
            <input
              type="password"
              value={adminPw}
              onChange={(e) => setAdminPw(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">기본 영어 발음 억양</label>
            <select
              value={ttsAccent}
              onChange={(e) => setTtsAccent(e.target.value as 'en-US' | 'en-GB')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="en-US">🇺🇸 미국 영어 (en-US)</option>
              <option value="en-GB">🇬🇧 영국 영어 (en-GB)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              기본 TTS 읽기 속도 ({ttsRate}x)
            </label>
            <input
              type="range"
              min={0.7}
              max={1.2}
              step={0.05}
              value={ttsRate}
              onChange={(e) => setTtsRate(Number(e.target.value))}
              className="w-full mt-2 accent-[#005596]"
            />
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onResetAllData}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
            >
              <RotateCcw className="w-4 h-4" /> 전체 데이터 초기 샘플로 복원
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-sm font-bold"
            >
              <Save className="w-4 h-4" /> 설정 저장
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};