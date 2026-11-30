import React, { useState } from 'react';
import { BookOpen, GraduationCap, LogIn, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';
import type { AppSettings, Student } from '../types';

interface LoginViewProps {
  settings: AppSettings;
  students: Student[];
  onStudentLogin: (studentId: string, remember: boolean) => void;
  onAdminLogin: (level: 'teacher' | 'superadmin') => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  settings,
  students,
  onStudentLogin,
  onAdminLogin,
  showToast,
}) => {
  const [tab, setTab] = useState<'student' | 'admin'>('student');
  const [stuId, setStuId] = useState('');
  const [stuPw, setStuPw] = useState('');
  const [remember, setRemember] = useState(true);
  const [adminId, setAdminId] = useState('');
  const [adminPw, setAdminPw] = useState('');

  const handleStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = stuId.trim();
    const found = students.find((s) => s.id.toLowerCase() === trimmed.toLowerCase());
    if (!found) {
      showToast('등록되지 않은 학생 아이디입니다. 담당 선생님께 문의하거나 체험 아이디(10101)를 사용해 보세요.', 'error');
      return;
    }
    if (found.password && found.password !== stuPw.trim()) {
      showToast('비밀번호가 일치하지 않습니다.', 'error');
      return;
    }
    onStudentLogin(found.id, remember);
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = adminId.trim();
    const pw = adminPw.trim();
    if (id === settings.superAdminId && pw === settings.superAdminPw) {
      onAdminLogin('superadmin');
    } else if (id === settings.adminId && pw === settings.adminPw) {
      onAdminLogin('teacher');
    } else {
      showToast('교사 또는 관리자 아이디/비밀번호가 올바르지 않습니다.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Hero Card */}
        <div className="lg:col-span-7 bg-[#1B365D] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden shadow-xl border-t-4 border-[#005596]">
          <div className="absolute right-0 top-0 w-72 h-72 bg-[#005596]/25 rounded-full -translate-y-1/2 translate-x-1/3 pointer-events-none" />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 pb-4 mb-5 border-b border-white/15">
              <div className="flex items-center gap-3">
                {settings.orgLogo ? (
                  <img
                    src={settings.orgLogo}
                    alt={`${settings.orgName} 로고`}
                    className="w-12 h-12 rounded-full object-contain bg-white p-1 shadow-sm shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-6 h-6 text-sky-200" />
                  </div>
                )}
                <div>
                  <div className="text-xs font-bold tracking-[0.16em] uppercase text-sky-200">
                    UNIVERSAL ENGLISH VOCABULARY
                  </div>
                  <div className="text-sm font-extrabold text-white">{settings.orgName}</div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-sky-100">
                학급 · 그룹 운영형
              </span>
            </div>

            <div className="text-xs font-bold tracking-[0.18em] uppercase text-sky-300 mb-2">
              {settings.orgName}
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              영어 단어 학습 플랫폼
              <br />
              <span className="text-sky-200 text-2xl sm:text-3xl font-bold">
                보카마스터 (VocabMaster)
              </span>
            </h1>
            <p className="mt-4 text-slate-200 text-sm leading-relaxed">
              단어·발음·품사·예문을 <strong>구글 스프레드시트</strong>와 실시간으로 연동해 학급·그룹 단위로
              운영합니다. 플래시카드 집중모드로 암기하고, <strong>스펠링·받아쓰기·예문 빈칸</strong> 테스트를
              통과해 마스터 뱃지와 랭킹에 도전하세요.
            </p>
          </div>

          <div className="relative z-10 mt-6 pt-4 border-t border-white/15 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                <div className="text-xs font-extrabold text-sky-200 flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5" /> 집중모드 · 원어민 TTS
                </div>
                <div className="text-[11px] text-slate-200 mt-1 leading-relaxed">
                  미국/영국 발음 듣기, 자동전환 집중모드, 카드 섞기 지원
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                <div className="text-xs font-extrabold text-sky-200 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> 4종 영어 특화 퀴즈
                </div>
                <div className="text-[11px] text-slate-200 mt-1 leading-relaxed">
                  객관식, 스펠링 타이핑, 듣기 받아쓰기, 예문 빈칸 채우기
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                <div className="text-xs font-extrabold text-sky-200 flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" /> 교사 대시보드 · 시트
                </div>
                <div className="text-[11px] text-slate-200 mt-1 leading-relaxed">
                  학반별 진도 추적, 구글 시트/CSV 일괄 등록 및 현황 내보내기
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-300 pt-2 border-t border-white/10">
              <span>학교 · 학원 · 스터디 그룹 어디서나 바로 사용</span>
              <span className="font-bold text-white">{settings.orgName}</span>
            </div>
          </div>
        </div>

        {/* Right Sign-in Card */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-7 sm:p-8 shadow-md border border-[#DCE1E7] flex flex-col justify-center">
          <div className="mb-5">
            <div className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-[#005596]">
              SIGN IN
            </div>
            <h2 className="text-xl font-extrabold text-[#1B365D] mt-0.5">
              {settings.orgName} 통합 로그인
            </h2>
            <div className="h-0.5 w-11 bg-[#005596] rounded-full mt-2" />
          </div>

          <div className="flex p-1 bg-[#F5F7FA] border border-[#DCE1E7] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => setTab('student')}
              className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition ${
                tab === 'student'
                  ? 'bg-[#1B365D] text-white shadow-xs'
                  : 'text-[#666666] hover:text-[#1B365D]'
              }`}
            >
              학생 로그인
            </button>
            <button
              type="button"
              onClick={() => setTab('admin')}
              className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition ${
                tab === 'admin'
                  ? 'bg-[#1B365D] text-white shadow-xs'
                  : 'text-[#666666] hover:text-[#1B365D]'
              }`}
            >
              교사 · 관리자
            </button>
          </div>

          {tab === 'student' ? (
            <form onSubmit={handleStudentSubmit} className="space-y-4">
              <div>
                <label htmlFor="stu-id" className="block text-xs font-bold text-slate-700 mb-1.5">
                  학생 아이디 (학번)
                </label>
                <input
                  id="stu-id"
                  type="text"
                  required
                  value={stuId}
                  onChange={(e) => setStuId(e.target.value)}
                  placeholder="예: 10101"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#005596]"
                />
              </div>
              <div>
                <label htmlFor="stu-pw" className="block text-xs font-bold text-slate-700 mb-1.5">
                  비밀번호 (미설정 계정은 비워두세요)
                </label>
                <input
                  id="stu-pw"
                  type="password"
                  value={stuPw}
                  onChange={(e) => setStuPw(e.target.value)}
                  placeholder="선생님이 지정한 경우 입력"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#005596]"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded text-[#005596]"
                />
                이 기기에서 자동 로그인 유지
              </label>
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" /> 영어 단어 학습 시작하기
              </button>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-[#DCE1E7] text-xs text-slate-600 leading-relaxed space-y-1.5">
                <div>
                  데모 학생 계정: <strong className="text-[#1B365D]">10101</strong> (김민준) ·{' '}
                  <strong className="text-[#1B365D]">20101</strong> (강현우) · 비밀번호 없음
                </div>
                <div className="flex gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onStudentLogin('10101', remember)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-[#005596]"
                  >
                    10101 바로 체험 →
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-id" className="block text-xs font-bold text-slate-700 mb-1.5">
                  교사 · 관리자 아이디
                </label>
                <input
                  id="admin-id"
                  type="text"
                  required
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="관리자(admin) 또는 교사(teacher)"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#005596]"
                />
              </div>
              <div>
                <label htmlFor="admin-pw" className="block text-xs font-bold text-slate-700 mb-1.5">
                  비밀번호
                </label>
                <input
                  id="admin-pw"
                  type="password"
                  required
                  value={adminPw}
                  onChange={(e) => setAdminPw(e.target.value)}
                  placeholder="비밀번호 입력"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#005596]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-[#1B365D] hover:bg-[#0F2C59] text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" /> 교사 · 관리자 대시보드 입장
              </button>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-[#DCE1E7] text-xs text-slate-600 leading-relaxed space-y-2">
                <div>
                  • <strong>관리자 계정</strong>: <strong className="text-[#1B365D]">{settings.superAdminId}</strong> /{' '}
                  <strong className="text-[#1B365D]">{settings.superAdminPw}</strong>
                  <br />• <strong>교사 계정</strong>: <strong className="text-[#1B365D]">{settings.adminId}</strong> /{' '}
                  <strong className="text-[#1B365D]">{settings.adminPw}</strong>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onAdminLogin('superadmin')}
                    className="px-2.5 py-1 rounded-lg bg-[#1B365D] text-white hover:bg-[#005596] text-[11px] font-bold"
                  >
                    관리자 바로 체험 →
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdminLogin('teacher')}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-bold text-[#005596]"
                  >
                    교사 바로 체험 →
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
