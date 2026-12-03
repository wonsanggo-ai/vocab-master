import React, { useState } from 'react';
import { BookOpen, ClipboardCheck, GraduationCap, LogIn, Scale, ShieldCheck } from 'lucide-react';
import type { AppSettings, Student, TeacherAccount } from '../types';

interface LoginViewProps {
  settings: AppSettings;
  students: Student[];
  teachers: TeacherAccount[];
  onStudentLogin: (studentId: string, remember: boolean) => void;
  onAdminLogin: (
    level: 'teacher' | 'superadmin',
    teacherInfo?: { id: string; name: string }
  ) => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  settings,
  students,
  teachers,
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
      showToast('등록되지 않은 학생 아이디입니다. 담당 선생님께 문의해 주세요.', 'error');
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
    const normId = id.replace(/\s+/g, '').toLowerCase();
    const pw = adminPw.trim();
    if (id === settings.superAdminId && pw === settings.superAdminPw) {
      onAdminLogin('superadmin', { id: settings.superAdminId, name: '관리자' });
      return;
    }
    const matchedTeacher = teachers.find(
      (t) => t.id.replace(/\s+/g, '').toLowerCase() === normId
    );
    if (matchedTeacher && matchedTeacher.password === pw) {
      onAdminLogin('teacher', { id: matchedTeacher.id, name: matchedTeacher.name });
      return;
    }
    if (id === settings.adminId && pw === settings.adminPw) {
      onAdminLogin('teacher', { id: settings.adminId, name: '대표 교사' });
      return;
    }
    showToast('교사 또는 관리자 아이디/비밀번호가 올바르지 않습니다.', 'error');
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
                    ENGLISH ASSESSMENT &amp; STANDARDIZATION
                  </div>
                  <div className="text-sm font-extrabold text-white">{settings.orgName}</div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-sky-100">
                대구미래역량교육과정 (2026)
              </span>
            </div>

            <div className="text-xs font-bold tracking-[0.18em] uppercase text-sky-300 mb-2">
              {settings.orgName}
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              영어과 평가 설계 · 내부 표준화
              <br />
              <span className="text-sky-200 text-2xl sm:text-3xl font-bold">
                VocabMaster
              </span>
            </h1>
            <p className="mt-4 text-slate-200 text-sm leading-relaxed">
              <strong>대구미래역량교육과정 영어과(중학교·고등학교 공통영어1·2)</strong>를 기반으로 교사가
              직접 5단계(Step-by-Step)로 수행평가를 설계하고, <strong>실시간 교육과정 정합성 피드백</strong>과
              동학년 <strong>과제특수 채점 기준표 · 공동 가채점 내부 표준화</strong>를 운영합니다.
            </p>
          </div>

          <div className="relative z-10 mt-6 pt-4 border-t border-white/15 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                <div className="text-xs font-extrabold text-sky-200 flex items-center gap-1">
                  <ClipboardCheck className="w-3.5 h-3.5" /> 5단계 교사 평가 설계
                </div>
                <div className="text-[11px] text-slate-200 mt-1 leading-relaxed">
                  성취기준·핵심개념·3층위 질문·4수준 채점 기준표 단계별 설계 &amp; 실시간 코칭
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                <div className="text-xs font-extrabold text-sky-200 flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5" /> 동학년 내부 표준화
                </div>
                <div className="text-[11px] text-slate-200 mt-1 leading-relaxed">
                  과제특수 채점 기준 명문화, 표본 답안 공동 가채점 편차·경향 분석 및 HWPX 출력
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/10 border border-white/10">
                <div className="text-xs font-extrabold text-sky-200 flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" /> 연계 어휘 · 평가 안내
                </div>
                <div className="text-[11px] text-slate-200 mt-1 leading-relaxed">
                  단원 연계 단어장 암기·4종 퀴즈 및 학생용 수행평가 사전 안내·자기점검 지원
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-300 pt-2 border-t border-white/10">
              <span>교사 전문성 기반 수업·평가 일체화 &amp; 채점 신뢰도 플랫폼</span>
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
              <div className="p-3.5 rounded-xl bg-slate-50 border border-[#DCE1E7] text-xs text-slate-600 leading-relaxed">
                본인의 <strong className="text-slate-800">학번(아이디)</strong>으로 로그인하세요. 계정이 보이지 않거나 비밀번호를 잊은 경우 담당 선생님께 문의해 주세요.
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
                  autoComplete="username"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="교사 또는 관리자 아이디를 입력하세요"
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
                  autoComplete="current-password"
                  value={adminPw}
                  onChange={(e) => setAdminPw(e.target.value)}
                  placeholder="비밀번호를 입력하세요"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#005596]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-[#1B365D] hover:bg-[#0F2C59] text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" /> 교사 · 관리자 대시보드 입장
              </button>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-[#DCE1E7] text-xs text-slate-600 leading-relaxed space-y-1">
                <div>
                  교사·관리자 전용 계정으로 로그인하면{' '}
                  <strong className="text-slate-800">
                    5단계 수행평가 설계·실시간 피드백, 동학년 내부 표준화(과제특수 기준·공동 가채점),
                    학반 대시보드 및 단어장 관리
                  </strong>{' '}
                  기능을 이용할 수 있습니다.
                </div>
                <div className="text-[11px] text-[#005596] font-semibold">
                  연수·실습 교사 계정: <code>teacher1</code> ~ <code>teacher20</code> (또는 <code>teacher</code>) · 비밀번호 <code>1234</code>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};