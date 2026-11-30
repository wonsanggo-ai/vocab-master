import React, { useEffect, useState } from 'react';
import { BarChart3, GraduationCap, ImagePlus, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { AppSettings, Student, VocabDeck } from '../types';
import { resizeImageFileToDataUrl } from '../utils/helpers';

interface AdminStatsViewProps {
  students: Student[];
  decks: VocabDeck[];
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onResetAllData: () => void;
}

export const AdminStatsView: React.FC<AdminStatsViewProps> = ({
  students,
  decks,
  settings,
  onUpdateSettings,
  onResetAllData,
}) => {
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
  }, [settings.orgName, settings.orgLogo]);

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
