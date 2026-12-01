import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { LEVEL_STYLES } from '../data/defaultData';
import type { AppSettings, ParsedWordRow, VocabDeck, VocabWord } from '../types';
import {
  downloadCsvFile,
  getDeckUnits,
  getGoogleSheetId,
  normalizeGoogleSheetCsvUrl,
  parseWordRowsFromText,
} from '../utils/helpers';

interface WordFormState {
  unit: string;
  word: string;
  phonetic: string;
  pos: string;
  meaning: string;
  exampleEn: string;
  exampleKo: string;
}

interface AdminResourcesViewProps {
  decks: VocabDeck[];
  settings: AppSettings;
  isSyncingSheet: boolean;
  onImportWords: (rows: ParsedWordRow[], sourceLabel: string) => void;
  onSaveLiveSheetUrl: (url: string) => Promise<void>;
  onSyncLiveSheetNow: () => Promise<void>;
  onAddWord: (deckId: string, wordData: WordFormState) => void;
  onUpdateWord: (deckId: string, wordId: string, wordData: WordFormState) => void;
  onDeleteWord: (deckId: string, wordId: string) => void;
  onDeleteDeck: (deckId: string) => void;
  showToast: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

const SAMPLE_TSV = [
  '단어장명\t레벨\t단원\t영단어\t발음기호\t품사\t뜻\t영어예문\t한글해석\t뱃지이름',
  '초등 필수 파닉스\t초등·기초\tDay 01\tadventure\t/ədˈven.tʃər/\tn.\t모험\tReading books takes us on an exciting adventure.\t책을 읽는 것은 우리를 신나는 모험으로 데려간다.\t초등 어휘 마스터',
  '초등 필수 파닉스\t초등·기초\tDay 01\tcelebrate\t/ˈsel.ə.breɪt/\tv.\t축하하다, 기념하다\tWe will celebrate her birthday together tonight.\t우리는 오늘 밤 함께 그녀의 생일을 축하할 것이다.\t초등 어휘 마스터',
  '초등 필수 파닉스\t초등·기초\tDay 01\tgrateful\t/ˈɡreɪt.fəl/\tadj.\t감사하는\tI am grateful for all the help from my friends.\t나는 친구들의 모든 도움에 감사한다.\t초등 어휘 마스터',
].join('\n');

export const AdminResourcesView: React.FC<AdminResourcesViewProps> = ({
  decks,
  settings,
  isSyncingSheet,
  onImportWords,
  onSaveLiveSheetUrl,
  onSyncLiveSheetNow,
  onAddWord,
  onUpdateWord,
  onDeleteWord,
  onDeleteDeck,
  showToast,
}) => {
  const [liveUrlInput, setLiveUrlInput] = useState(settings.liveWordsSheetUrl || '');
  const [sheetUrl, setSheetUrl] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [previewRows, setPreviewRows] = useState<ParsedWordRow[]>([]);
  const [inspectDeckId, setInspectDeckId] = useState<string | null>(null);
  const [wordSearch, setWordSearch] = useState('');
  const [wordUnitFilter, setWordUnitFilter] = useState('all');
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState<WordFormState>({
    unit: 'A 단원',
    word: '',
    phonetic: '',
    pos: 'v.',
    meaning: '',
    exampleEn: '',
    exampleKo: '',
  });
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<WordFormState>({
    unit: '',
    word: '',
    phonetic: '',
    pos: '',
    meaning: '',
    exampleEn: '',
    exampleKo: '',
  });

  const inspectDeck = useMemo(
    () => (inspectDeckId ? decks.find((d) => d.id === inspectDeckId) || null : null),
    [decks, inspectDeckId]
  );

  const inspectUnits = useMemo(() => getDeckUnits(inspectDeck), [inspectDeck]);

  const filteredInspectWords = useMemo(() => {
    if (!inspectDeck) return [];
    const q = wordSearch.trim().toLowerCase();
    return inspectDeck.words.filter((w) => {
      const matchUnit = wordUnitFilter === 'all' || w.unit === wordUnitFilter;
      const matchQ =
        !q ||
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        w.unit.toLowerCase().includes(q);
      return matchUnit && matchQ;
    });
  }, [inspectDeck, wordSearch, wordUnitFilter]);

  const exportDecksToCsv = (targetDecks: VocabDeck[], filename: string) => {
    const header = [
      '단어장명',
      '레벨',
      '단원',
      '영단어',
      '발음기호',
      '품사',
      '뜻',
      '영어예문',
      '한글해석',
      '뱃지이름',
      '학교명',
      '학교로고URL',
    ];
    const rows: string[][] = [header];
    let isFirst = true;
    for (const d of targetDecks) {
      for (const w of d.words) {
        rows.push([
          d.name,
          d.level,
          w.unit,
          w.word,
          w.phonetic || '',
          w.pos || '',
          w.meaning,
          w.exampleEn || '',
          w.exampleKo || '',
          d.badgeName,
          isFirst ? settings.orgName : '',
          isFirst && settings.orgLogo && !settings.orgLogo.startsWith('data:') ? settings.orgLogo : '',
        ]);
        isFirst = false;
      }
    }
    downloadCsvFile(filename, rows);
    showToast(`${filename} 파일이 다운로드되었습니다. 구글 시트에 그대로 가져올 수 있습니다.`, 'success');
  };

  const startEditWord = (w: VocabWord) => {
    setEditingWordId(w.id);
    setEditForm({
      unit: w.unit,
      word: w.word,
      phonetic: w.phonetic || '',
      pos: w.pos || '',
      meaning: w.meaning,
      exampleEn: w.exampleEn || '',
      exampleKo: w.exampleKo || '',
    });
  };

  const shareableClassLink = (() => {
    const base = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    const normWords = normalizeGoogleSheetCsvUrl(settings.liveWordsSheetUrl || liveUrlInput);
    const normStudents = normalizeGoogleSheetCsvUrl(settings.liveStudentsSheetUrl || '');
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
      showToast('먼저 구글 스프레드시트 URL을 연동해 주세요.', 'warning');
      return;
    }
    try {
      await navigator.clipboard.writeText(shareableClassLink);
      showToast('학생 배포용 실시간 연동 링크가 복사되었습니다!', 'success');
    } catch {
      showToast('클립보드 복사에 실패했습니다.', 'error');
    }
  };

  const handleDownloadTemplate = () => {
    downloadCsvFile('VocabMaster_단어장_템플릿.csv', [
      ['단어장명', '레벨', '단원', '영단어', '발음기호', '품사', '뜻', '영어예문', '한글해석', '뱃지이름', '학교명', '학교로고URL'],
      [
        '초등 필수 파닉스',
        '초등·기초',
        'Day 01',
        'adventure',
        '/ədˈven.tʃər/',
        'n.',
        '모험',
        'Reading books takes us on an exciting adventure.',
        '책을 읽는 것은 우리를 신나는 모험으로 데려간다.',
        '초등 어휘 마스터',
        'OO고등학교',
        '',
      ],
    ]);
    showToast('단어장 CSV 템플릿이 다운로드되었습니다.', 'success');
  };

  const handleCopyTsv = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_TSV);
      showToast('구글 시트 붙여넣기용 샘플(TSV)이 복사되었습니다.', 'success');
    } catch {
      showToast('클립보드 복사에 실패했습니다.', 'error');
    }
  };

  const handleFetchUrl = async () => {
    const csvUrl = normalizeGoogleSheetCsvUrl(sheetUrl);
    if (!csvUrl) {
      showToast('구글 스프레드시트 URL을 입력해 주세요.', 'warning');
      return;
    }
    showToast('구글 스프레드시트 데이터를 불러오는 중...', 'info');
    try {
      const res = await fetch(csvUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const parsed = parseWordRowsFromText(text);
      if (parsed.length === 0) {
        showToast('유효한 단어 행을 찾지 못했습니다. 열 형식을 확인해 주세요.', 'warning');
        return;
      }
      setPreviewRows(parsed);
      showToast(`${parsed.length}개의 영단어를 불러왔습니다. 확인 후 최종 등록하세요.`, 'success');
    } catch {
      showToast(
        'URL 불러오기에 실패했습니다. 시트가 "웹에 게시(CSV)" 되었는지 확인하거나 CSV 업로드/붙여넣기를 이용해 주세요.',
        'error'
      );
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseWordRowsFromText(String(reader.result || ''));
      if (parsed.length === 0) {
        showToast('파일에서 유효한 영단어 행을 찾지 못했습니다.', 'warning');
        return;
      }
      setPreviewRows(parsed);
      showToast(`${file.name}에서 ${parsed.length}개 단어를 읽었습니다.`, 'success');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleParsePaste = () => {
    const parsed = parseWordRowsFromText(pasteText);
    if (parsed.length === 0) {
      showToast('붙여넣은 내용에서 유효한 단어 행을 찾지 못했습니다.', 'warning');
      return;
    }
    setPreviewRows(parsed);
    showToast(`${parsed.length}건이 파싱되었습니다. 미리보기를 확인 후 등록하세요.`, 'success');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Live Auto-Sync Card */}
      <section className="bg-gradient-to-r from-[#0F2C59] via-[#1B365D] to-[#005596] rounded-2xl p-6 text-white shadow-md space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-sky-200 mb-1">
              LIVE GOOGLE SHEETS AUTO-SYNC
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              통합 구글 시트 실시간 자동 연동 (단어장 + 학생명렬)
            </h2>
            <p className="text-sky-100 text-xs sm:text-sm mt-1">
              <strong>단어장</strong> 탭과 <strong>학생명렬</strong> 탭이 함께 들어 있는 구글 시트 URL 하나만 연결하면,
              시트를 수정할 때마다 <strong>단어장·학교명·학생 명렬이 모두 자동으로 반영</strong>됩니다.
            </p>
          </div>
          {settings.liveWordsSheetUrl && (
            <button
              type="button"
              disabled={isSyncingSheet}
              onClick={() => onSyncLiveSheetNow()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingSheet ? 'animate-spin' : ''}`} />
              {isSyncingSheet ? '동기화 중...' : '지금 시트 최신화'}
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={liveUrlInput}
            onChange={(e) => setLiveUrlInput(e.target.value)}
            placeholder="구글 시트 URL 또는 웹 게시 CSV 링크 붙여넣기..."
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-white text-slate-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-300"
          />
          <button
            type="button"
            disabled={isSyncingSheet}
            onClick={() => onSaveLiveSheetUrl(liveUrlInput)}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-extrabold shadow-xs transition shrink-0 disabled:opacity-60"
          >
            실시간 연동 저장 &amp; 불러오기
          </button>
        </div>

        {shareableClassLink && (
          <div className="p-3.5 rounded-xl bg-white/10 border border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-sky-200 flex items-center gap-1">
                <Share2 className="w-3.5 h-3.5" /> 학생 배포용 자동 연동 링크 (이 링크를 공유하세요)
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
              <Copy className="w-3.5 h-3.5" /> 학급 링크 복사
            </button>
          </div>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-[#005596] mb-1">
              01 GOOGLE SHEETS VOCABULARY
            </div>
            <h1 className="text-2xl font-extrabold text-[#1B365D]">
              영어 단어장 온라인 리소스 등록
            </h1>
            <div className="h-0.5 w-11 bg-[#005596] rounded-full mt-2" />
            <p className="text-sm text-slate-600 mt-1.5">
              구글 스프레드시트로 단어장을 작성한 뒤 <strong>웹 게시 CSV URL · 파일 업로드 · 복사 붙여넣기</strong>로
              즉시 학급 단어장에 반영합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
            >
              <Download className="w-4 h-4" /> CSV 템플릿 다운로드
            </button>
            <button
              type="button"
              onClick={handleCopyTsv}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
            >
              <Copy className="w-4 h-4" /> 시트 붙여넣기 샘플 복사
            </button>
          </div>
        </div>

        {/* Schema Table */}
        <div className="overflow-x-auto rounded-2xl border border-[#DCE1E7]">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#1B365D] text-white">
              <tr>
                <th className="py-2.5 px-3">단어장명*</th>
                <th className="py-2.5 px-3">레벨</th>
                <th className="py-2.5 px-3">단원</th>
                <th className="py-2.5 px-3">영단어*</th>
                <th className="py-2.5 px-3">발음기호</th>
                <th className="py-2.5 px-3">품사</th>
                <th className="py-2.5 px-3">뜻*</th>
                <th className="py-2.5 px-3">영어예문</th>
                <th className="py-2.5 px-3">한글해석</th>
                <th className="py-2.5 px-3">뱃지이름</th>
                <th className="py-2.5 px-3 bg-[#005596]">학교명(선택)</th>
                <th className="py-2.5 px-3 bg-[#005596]">학교로고URL(선택)</th>
              </tr>
            </thead>
            <tbody className="bg-slate-50 text-slate-700">
              <tr>
                <td className="py-2 px-3 font-semibold">수능 기출</td>
                <td className="py-2 px-3">고등·수능</td>
                <td className="py-2 px-3">Day 01</td>
                <td className="py-2 px-3 font-bold text-[#005596]">inevitable</td>
                <td className="py-2 px-3 font-mono">/ɪnˈev.ɪ.tə.bəl/</td>
                <td className="py-2 px-3">adj.</td>
                <td className="py-2 px-3">피할 수 없는</td>
                <td className="py-2 px-3">Change is inevitable.</td>
                <td className="py-2 px-3">변화는 피할 수 없다.</td>
                <td className="py-2 px-3">수능 마스터</td>
                <td className="py-2 px-3 font-bold text-[#1B365D]">OO고등학교</td>
                <td className="py-2 px-3 text-slate-400">https://...</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 3 Import Methods */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4 bg-slate-50 rounded-2xl p-5 border border-[#DCE1E7]">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-[#005596]" /> 방법 1. 구글 스프레드시트 CSV URL 불러오기
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                구글 시트 → <strong>파일 &gt; 공유 &gt; 웹에 게시 &gt; CSV</strong> 링크를 입력하세요.
              </p>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="url"
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#005596]"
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
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-emerald-600" /> 방법 2. CSV / TSV 파일 업로드
              </h2>
              <input
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleFileUpload}
                className="mt-2.5 block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-white file:text-slate-800 hover:file:bg-slate-100 border border-slate-300 rounded-xl bg-white p-1"
              />
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-5 border border-[#DCE1E7] flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <ClipboardPaste className="w-4 h-4 text-amber-600" /> 방법 3. 구글 시트 셀 직접 붙여넣기
              </h2>
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'단어장명\t레벨\t단원\t영단어\t발음기호\t품사\t뜻\t영어예문\t한글해석\t뱃지이름'}
                className="mt-2.5 w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#005596]"
              />
            </div>
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasteText(SAMPLE_TSV);
                  showToast('샘플 초등 단어장 3건이 입력되었습니다. [미리보기 파싱]을 눌러보세요.', 'info');
                }}
                className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                샘플 단어장 채우기
              </button>
              <button
                type="button"
                onClick={handleParsePaste}
                className="px-4 py-2 rounded-xl bg-[#1B365D] hover:bg-[#0F2C59] text-white text-xs font-bold"
              >
                미리보기 파싱
              </button>
            </div>
          </div>
        </div>

        {/* Preview Table */}
        {previewRows.length > 0 && (
          <div className="p-5 rounded-2xl bg-[#F5F7FA] border border-[#DCE1E7] border-l-4 border-l-[#005596] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-[#1B365D]">
                📋 등록 대기 중 영단어: {previewRows.length}건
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
                    onImportWords(previewRows, '구글 스프레드시트 등록');
                    setPreviewRows([]);
                    setPasteText('');
                  }}
                  className="px-4 py-1.5 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-extrabold"
                >
                  단어장에 최종 등록
                </button>
              </div>
            </div>
            <div className="overflow-x-auto max-h-56 bg-white rounded-xl border border-slate-200">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-100 text-slate-600 sticky top-0">
                  <tr>
                    <th className="py-2 px-3">단어장명</th>
                    <th className="py-2 px-3">레벨</th>
                    <th className="py-2 px-3">단원</th>
                    <th className="py-2 px-3">영단어</th>
                    <th className="py-2 px-3">뜻</th>
                    <th className="py-2 px-3">영어예문</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((r, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 font-bold">{r.deckName}</td>
                      <td className="py-2 px-3">{r.level}</td>
                      <td className="py-2 px-3">{r.unit}</td>
                      <td className="py-2 px-3 font-bold text-[#005596]">{r.word}</td>
                      <td className="py-2 px-3">{r.meaning}</td>
                      <td className="py-2 px-3 max-w-xs truncate">{r.exampleEn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Registered Decks */}
      <section className="bg-white rounded-2xl border border-[#DCE1E7] shadow-xs p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">
            현재 등록된 영어 단어장 ({decks.length}개 · 총{' '}
            {decks.reduce((acc, d) => acc + d.words.length, 0).toLocaleString()}단어)
          </h2>
          <button
            type="button"
            onClick={() =>
              exportDecksToCsv(
                decks,
                `VocabMaster_전체단어장_${new Date().toISOString().slice(0, 10)}.csv`
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
          >
            <Download className="w-3.5 h-3.5" /> 전체 단어장 CSV 내보내기 (시트 반영용)
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {decks.map((deck) => {
            const st = LEVEL_STYLES[deck.level] || LEVEL_STYLES['기타'];
            return (
              <div
                key={deck.id}
                className="p-4 rounded-2xl border border-[#DCE1E7] bg-slate-50/60 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${st.bg} ${st.text}`}>
                      {deck.level}
                    </span>
                    <span className="text-[11px] text-slate-400">{deck.sourceType}</span>
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900 mt-1.5">{deck.name}</h3>
                  <div className="text-xs text-slate-600 mt-1">
                    단어 <strong>{deck.words.length.toLocaleString()}개</strong> · 뱃지: {deck.badgeName}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#DCE1E7]/70">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectDeckId(deck.id);
                      setWordSearch('');
                      setWordUnitFilter('all');
                      setVisibleLimit(60);
                      setEditingWordId(null);
                      setShowAddForm(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#005596] hover:underline"
                  >
                    <Pencil className="w-3.5 h-3.5" /> 단어 목록 · 직접 편집
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDeck(deck.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 삭제
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Word Editor Modal */}
      {inspectDeck && (
        <div
          onClick={() => setInspectDeckId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden border border-[#DCE1E7] flex flex-col max-h-[88vh]"
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
              <div>
                <h3 className="text-lg font-extrabold text-[#1B365D]">
                  {inspectDeck.name} ({inspectDeck.words.length.toLocaleString()}단어)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  단어를 바로 추가·수정·삭제할 수 있습니다. 모든 학생 기기에도 반영하려면 [CSV 내보내기]로 구글 시트에 업데이트하세요.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportDecksToCsv(
                      [inspectDeck],
                      `${inspectDeck.name.replace(/[\\/:*?"<>|]/g, '_')}.csv`
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" /> CSV 내보내기
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1B365D] hover:bg-[#005596] text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" /> 새 단어 추가
                </button>
                <button
                  type="button"
                  onClick={() => setInspectDeckId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Search & Unit Filter Bar */}
            <div className="px-5 py-3 border-b border-slate-100 flex flex-col sm:flex-row gap-2 bg-white">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={wordSearch}
                  onChange={(e) => {
                    setWordSearch(e.target.value);
                    setVisibleLimit(60);
                  }}
                  placeholder="영단어 또는 뜻 검색..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#005596]"
                />
              </div>
              <select
                value={wordUnitFilter}
                onChange={(e) => {
                  setWordUnitFilter(e.target.value);
                  setVisibleLimit(60);
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-slate-50"
              >
                <option value="all">전체 단원 ({inspectDeck.words.length})</option>
                {inspectUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            {/* Add Word Inline Form */}
            {showAddForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!addForm.word.trim() || !addForm.meaning.trim()) {
                    showToast('영단어와 뜻은 필수 입력입니다.', 'warning');
                    return;
                  }
                  onAddWord(inspectDeck.id, addForm);
                  setAddForm({ ...addForm, word: '', phonetic: '', meaning: '', exampleEn: '', exampleKo: '' });
                  setShowAddForm(false);
                }}
                className="px-5 py-4 bg-sky-50/70 border-b border-sky-200 space-y-2.5"
              >
                <div className="text-xs font-extrabold text-[#1B365D]">+ 새 영단어 추가</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    value={addForm.word}
                    onChange={(e) => setAddForm({ ...addForm, word: e.target.value })}
                    placeholder="영단어* (예: accomplish)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={addForm.meaning}
                    onChange={(e) => setAddForm({ ...addForm, meaning: e.target.value })}
                    placeholder="한국어 뜻* (예: 성취하다)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={addForm.pos}
                    onChange={(e) => setAddForm({ ...addForm, pos: e.target.value })}
                    placeholder="품사 (예: v., n., adj.)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={addForm.unit}
                    onChange={(e) => setAddForm({ ...addForm, unit: e.target.value })}
                    placeholder="단원 (예: A 단원)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={addForm.phonetic}
                    onChange={(e) => setAddForm({ ...addForm, phonetic: e.target.value })}
                    placeholder="발음기호 또는 관련어 (선택)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={addForm.exampleEn}
                    onChange={(e) => setAddForm({ ...addForm, exampleEn: e.target.value })}
                    placeholder="영어 예문 (선택)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={addForm.exampleKo}
                    onChange={(e) => setAddForm({ ...addForm, exampleKo: e.target.value })}
                    placeholder="한글 해석 (선택)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-600"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-[#1B365D] text-white text-xs font-bold"
                  >
                    단어 저장
                  </button>
                </div>
              </form>
            )}

            {/* Words List */}
            <div className="p-5 overflow-y-auto space-y-2.5 flex-1">
              {filteredInspectWords.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  검색 조건에 맞는 단어가 없습니다.
                </div>
              ) : (
                <>
                  {filteredInspectWords.slice(0, visibleLimit).map((w, i) => {
                    const isEditing = editingWordId === w.id;
                    if (isEditing) {
                      return (
                        <div
                          key={w.id}
                          className="p-3.5 rounded-xl bg-amber-50/70 border-2 border-amber-300 space-y-2"
                        >
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <input
                              type="text"
                              value={editForm.word}
                              onChange={(e) => setEditForm({ ...editForm, word: e.target.value })}
                              placeholder="영단어*"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                            />
                            <input
                              type="text"
                              value={editForm.meaning}
                              onChange={(e) => setEditForm({ ...editForm, meaning: e.target.value })}
                              placeholder="뜻*"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={editForm.pos}
                              onChange={(e) => setEditForm({ ...editForm, pos: e.target.value })}
                              placeholder="품사"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={editForm.unit}
                              onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                              placeholder="단원"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={editForm.phonetic}
                              onChange={(e) => setEditForm({ ...editForm, phonetic: e.target.value })}
                              placeholder="발음기호/관련어"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={editForm.exampleEn}
                              onChange={(e) => setEditForm({ ...editForm, exampleEn: e.target.value })}
                              placeholder="영어 예문"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <input
                              type="text"
                              value={editForm.exampleKo}
                              onChange={(e) => setEditForm({ ...editForm, exampleKo: e.target.value })}
                              placeholder="한글 해석"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingWordId(null)}
                              className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-600"
                            >
                              취소
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!editForm.word.trim() || !editForm.meaning.trim()) {
                                  showToast('영단어와 뜻은 비워둘 수 없습니다.', 'warning');
                                  return;
                                }
                                onUpdateWord(inspectDeck.id, w.id, editForm);
                                setEditingWordId(null);
                              }}
                              className="inline-flex items-center gap-1 px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                            >
                              <Check className="w-3.5 h-3.5" /> 수정 저장
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={w.id}
                        className="p-3 rounded-xl bg-slate-50 border border-[#DCE1E7] flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-xs font-bold text-slate-400">{i + 1}.</span>
                            <span className="font-extrabold text-[#1B365D]">{w.word}</span>
                            {w.pos && <span className="text-xs font-bold text-[#005596]">{w.pos}</span>}
                            {w.phonetic && (
                              <span className="text-xs font-mono text-slate-500">{w.phonetic}</span>
                            )}
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500">
                              {w.unit}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-slate-800 mt-1">{w.meaning}</div>
                          {w.exampleEn && (
                            <div className="text-xs text-amber-900 mt-1">
                              {w.exampleEn} {w.exampleKo ? `— ${w.exampleKo}` : ''}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditWord(w)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-sky-50 text-xs font-bold text-[#005596]"
                          >
                            <Pencil className="w-3 h-3" /> 수정
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`"${w.word}" 단어를 삭제하시겠습니까?`)) {
                                onDeleteWord(inspectDeck.id, w.id);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-xs font-bold text-rose-600"
                          >
                            <Trash2 className="w-3 h-3" /> 삭제
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {filteredInspectWords.length > visibleLimit && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={() => setVisibleLimit((n) => n + 80)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                      >
                        더 보기 ({visibleLimit} / {filteredInspectWords.length}개 표시 중)
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
