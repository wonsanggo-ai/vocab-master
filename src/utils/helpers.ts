import type { ParsedStudentRow, ParsedWordRow, Student, TeacherAccount, VocabDeck, VocabWord } from '../types';

export function speakEnglish(text: string, accent: 'en-US' | 'en-GB' = 'en-US', rate = 0.95): boolean {
  const clean = String(text || '').trim();
  if (!clean) return false;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    const hasHangul = /[가-힣]/.test(clean);
    const hasLatin = /[A-Za-z]/.test(clean);
    utter.lang = hasLatin ? accent : hasHangul ? 'ko-KR' : accent;
    utter.rate = Math.min(1.5, Math.max(0.5, rate));
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((v) => v.lang.toLowerCase().startsWith(utter.lang.toLowerCase()));
    if (preferred) utter.voice = preferred;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeech(): void {
  try {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

export function getDeckUnits(deck: VocabDeck | null | undefined): string[] {
  if (!deck) return [];
  const seen = new Set<string>();
  const units: string[] = [];
  for (const w of deck.words) {
    const u = String(w.unit || '핵심 단원').trim();
    if (!seen.has(u)) {
      seen.add(u);
      units.push(u);
    }
  }
  return units;
}

export function maskWordInSentence(sentence: string, word: string): string {
  const cleanWord = word.trim();
  if (!sentence || !cleanWord) return sentence || '_____';
  const escaped = cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Match exact word or simple inflections (s, es, ed, ing, d)
  const regex = new RegExp(`\\b${escaped}(?:s|es|ed|d|ing)?\\b`, 'gi');
  if (regex.test(sentence)) {
    return sentence.replace(regex, '_____');
  }
  // Fallback: stem match (for words ending in e/y)
  if (cleanWord.length > 4) {
    const stem = cleanWord.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stemRegex = new RegExp(`\\b${stem}[a-z]*\\b`, 'gi');
    if (stemRegex.test(sentence)) {
      return sentence.replace(stemRegex, '_____');
    }
  }
  return `${sentence} (_____)`;
}

export function normalizeAnswer(str: string): string {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:'"()\-]/g, '')
    .replace(/\s+/g, ' ');
}

export function computeTimeAttackScore(score: number, avgSec: number): number {
  if (score <= 0) return 0;
  // Concept Master style speed bonus: faster answers earn up to +30 bonus points
  const speedBonus = Math.max(0, Math.round((8 - Math.min(8, avgSec)) * 4));
  return Math.round(score + (score >= 60 ? speedBonus : Math.round(speedBonus * 0.4)));
}

export function getStudentAvgTimeAttack(stu: Student): number {
  if (!stu.quizHistory.length) return 0;
  const sum = stu.quizHistory.reduce((acc, q) => acc + Number(q.taScore ?? q.score ?? 0), 0);
  return Math.round(sum / stu.quizHistory.length);
}

export function getStudentAvgScore(stu: Student): number {
  if (!stu.quizHistory.length) return 0;
  const sum = stu.quizHistory.reduce((acc, q) => acc + Number(q.score ?? 0), 0);
  return Math.round(sum / stu.quizHistory.length);
}

export function getStudentAvgSpeed(stu: Student): number {
  const timed = stu.quizHistory.filter((q) => Number(q.avgSec || 0) > 0);
  if (!timed.length) return 0;
  const sum = timed.reduce((acc, q) => acc + Number(q.avgSec), 0);
  return Math.round((sum / timed.length) * 10) / 10;
}

export function getRankedStudents(students: Student[], groupFilter: string): Student[] {
  const list = students.filter((s) => (groupFilter === 'all' ? true : s.group === groupFilter));
  return list.slice().sort((a, b) => {
    const badgeDiff = b.badges.length - a.badges.length;
    if (badgeDiff !== 0) return badgeDiff;
    const taDiff = getStudentAvgTimeAttack(b) - getStudentAvgTimeAttack(a);
    if (taDiff !== 0) return taDiff;
    const avgDiff = getStudentAvgScore(b) - getStudentAvgScore(a);
    if (avgDiff !== 0) return avgDiff;
    const spdA = getStudentAvgSpeed(a) || 999;
    const spdB = getStudentAvgSpeed(b) || 999;
    if (spdA !== spdB) return spdA - spdB;
    return a.name.localeCompare(b.name, 'ko');
  });
}

export function downloadCsvFile(filename: string, rows: (string | number)[][]): void {
  const csvContent = rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? '');
          return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        })
        .join(',')
    )
    .join('\r\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseDelimitedText(text: string): string[][] {
  const clean = (text || '').replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const firstLine = clean.split(/\r?\n/)[0] || '';
  const delimiter = firstLine.includes('\t') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell !== ''));
}

export function normalizeGoogleSheetCsvUrl(rawUrl: string): string {
  const url = (rawUrl || '').trim();
  if (!url) return '';
  if (url.includes('output=csv') || url.includes('format=csv') || url.includes('tqx=out:csv')) return url;
  const match = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) {
    const gidMatch = url.match(/gid=(\d+)/);
    const gidPart = gidMatch ? `&gid=${gidMatch[1]}` : '';
    return `https://docs.google.com/spreadsheets/d/${match[1]}/gviz/tq?tqx=out:csv${gidPart}`;
  }
  return url;
}

export function deriveSheetTabCsvUrl(rawUrl: string, tabName: string): string {
  const url = (rawUrl || '').trim();
  const match = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) return '';
  return `https://docs.google.com/spreadsheets/d/${match[1]}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
}

export function getGoogleSheetId(rawUrl: string): string {
  const match = (rawUrl || '').trim().match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : '';
}

export function parseWordRowsFromText(text: string): ParsedWordRow[] {
  const rows = parseDelimitedText(text);
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.replace(/\s+/g, '').toLowerCase());
  const hasHeader =
    header.some((h) => h.includes('단어장') || h.includes('영단어') || h.includes('word') || h.includes('뜻'));
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const schoolColIdx = hasHeader
    ? header.findIndex((h) => h.includes('학교명') || h.includes('기관명') || h === 'school')
    : 10;
  const logoColIdx = hasHeader
    ? header.findIndex((h) => h.includes('로고') || h.includes('logo'))
    : 11;

  const parsed: ParsedWordRow[] = [];
  for (const r of dataRows) {
    // Expected columns: 단어장명, 레벨, 단원, 영단어, 발음기호, 품사, 뜻, 영어예문, 한글해석, 뱃지이름, [학교명], [학교로고URL]
    const deckName = (r[0] || '').trim();
    const level = (r[1] || '기타').trim() || '기타';
    const unit = (r[2] || 'Day 01').trim() || 'Day 01';
    const word = (r[3] || '').trim();
    const phonetic = (r[4] || '').trim();
    const pos = (r[5] || '').trim();
    const meaning = (r[6] || '').trim();
    const exampleEn = (r[7] || '').trim();
    const exampleKo = (r[8] || '').trim();
    const badgeName = (r[9] || `${deckName} 마스터`).trim();
    const schoolName = (schoolColIdx >= 0 ? r[schoolColIdx] : r[10] || '').trim();
    const schoolLogoUrl = (logoColIdx >= 0 ? r[logoColIdx] : r[11] || '').trim();
    if (!deckName || !word || !meaning) continue;
    parsed.push({
      deckName,
      level,
      unit,
      word,
      phonetic,
      pos,
      meaning,
      exampleEn,
      exampleKo,
      badgeName,
      ...(schoolName ? { schoolName } : {}),
      ...(schoolLogoUrl ? { schoolLogoUrl } : {}),
    });
  }
  return parsed;
}

export function extractSchoolMetaFromRows(rows: ParsedWordRow[]): {
  schoolName?: string;
  schoolLogoUrl?: string;
} {
  let schoolName = '';
  let schoolLogoUrl = '';
  for (const r of rows) {
    if (!schoolName && r.schoolName) schoolName = r.schoolName;
    if (!schoolLogoUrl && r.schoolLogoUrl) schoolLogoUrl = r.schoolLogoUrl;
    if (schoolName && schoolLogoUrl) break;
  }
  return {
    ...(schoolName ? { schoolName } : {}),
    ...(schoolLogoUrl ? { schoolLogoUrl } : {}),
  };
}

export function resizeImageFileToDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('이미지 파일을 읽을 수 없습니다.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('유효한 이미지 형식이 아닙니다.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function parseStudentRowsFromText(text: string): ParsedStudentRow[] {
  const rows = parseDelimitedText(text);
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.replace(/\s+/g, '').toLowerCase());
  const hasHeader = header.some(
    (h) =>
      h.includes('아이디') ||
      h.includes('학번') ||
      h.includes('이름') ||
      h.includes('성명') ||
      h === 'id' ||
      h === 'name'
  );
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const idIdx = hasHeader
    ? header.findIndex((h) => h.includes('아이디') || h.includes('학번') || h === 'id')
    : 0;
  const nameIdx = hasHeader
    ? header.findIndex((h) => h.includes('이름') || h.includes('성명') || h === 'name')
    : 1;
  const groupIdx = hasHeader
    ? header.findIndex((h) => h.includes('학년') || h.includes('그룹') || h === 'grade' || h === 'group')
    : 2;
  const classIdx = hasHeader
    ? header.findIndex((h) => h === '반' || h.includes('학반') || h.includes('분반') || h === 'class')
    : 3;
  const pwIdx = hasHeader
    ? header.findIndex((h) => h.includes('비밀번호') || h.includes('비번') || h.includes('password') || h === 'pw')
    : 4;

  const parsed: ParsedStudentRow[] = [];
  for (const r of dataRows) {
    const id = (r[idIdx >= 0 ? idIdx : 0] || '').trim();
    const name = (r[nameIdx >= 0 ? nameIdx : 1] || '').trim();
    const rawGroup = (r[groupIdx >= 0 ? groupIdx : 2] || '1학년').trim() || '1학년';
    const rawClass = (r[classIdx >= 0 ? classIdx : 3] || '1반').trim() || '1반';
    const group = /^\d+$/.test(rawGroup) ? `${rawGroup}학년` : rawGroup;
    const classNum = /^\d+$/.test(rawClass) ? `${rawClass}반` : rawClass;
    const password = (r[pwIdx >= 0 ? pwIdx : 4] || '').trim();
    if (!id || !name) continue;
    parsed.push({ id, name, group, classNum, password });
  }
  return parsed;
}

export function parseTeacherRowsFromText(text: string): TeacherAccount[] {
  const rows = parseDelimitedText(text);
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.replace(/\s+/g, '').toLowerCase());
  const hasHeader = header.some(
    (h) =>
      h.includes('아이디') ||
      h.includes('교사') ||
      h.includes('이름') ||
      h.includes('성명') ||
      h === 'id' ||
      h === 'name'
  );
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const idIdx = hasHeader
    ? header.findIndex((h) => h.includes('아이디') || h === 'id' || h === 'teacherid')
    : 0;
  const pwIdx = hasHeader
    ? header.findIndex((h) => h.includes('비밀번호') || h.includes('비번') || h.includes('password') || h === 'pw')
    : 1;
  const nameIdx = hasHeader
    ? header.findIndex((h) => h.includes('이름') || h.includes('성명') || h.includes('교사명') || h === 'name')
    : 2;
  const teamIdx = hasHeader
    ? header.findIndex((h) => h.includes('모둠') || h.includes('소속') || h.includes('조') || h.includes('팀') || h === 'team' || h === 'group')
    : 3;

  const parsed: TeacherAccount[] = [];
  const seen = new Set<string>();
  for (const r of dataRows) {
    const rawId = (r[idIdx >= 0 ? idIdx : 0] || '').trim();
    if (!rawId) continue;
    const normKey = rawId.replace(/\s+/g, '').toLowerCase();
    if (seen.has(normKey)) continue;
    seen.add(normKey);

    const password = (r[pwIdx >= 0 ? pwIdx : 1] || '1234').trim() || '1234';
    const name = (r[nameIdx >= 0 ? nameIdx : 2] || rawId).trim() || rawId;
    const team = (r[teamIdx >= 0 ? teamIdx : 3] || '').trim();
    parsed.push({
      id: rawId.replace(/\s+/g, ''),
      password,
      name,
      ...(team ? { team } : {}),
    });
  }
  return parsed;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function makeWordId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getDeckSampleWords(deck: VocabDeck): VocabWord[] {
  return deck.words.slice(0, 4);
}
