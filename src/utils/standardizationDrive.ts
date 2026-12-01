import type { StandardizationSession } from '../types';

export const STANDARDIZATION_APPS_SCRIPT_CODE = `/**
 * VocabMaster 내부 표준화 · 구글 드라이브 & 시트 양방향 동기화 스크립트
 * -------------------------------------------------------------------------
 * [설치 방법 — 학교당 대표 교사 1회만 진행]
 * 1. 이 구글 시트를 사본으로 만든 뒤, 상단 메뉴 [확장 프로그램] → [Apps Script]를 엽니다.
 * 2. 기존 코드를 모두 지우고 이 코드 전체를 붙여넣은 뒤 저장(Ctrl+S)합니다.
 * 3. 우측 상단 [배포] → [새 배포] → 유형: [웹 앱] 선택
 *    - 실행 주체: 나(본인 계정)
 *    - 액세스 권한이 있는 사용자: 모든 사용자
 *    → [배포] 클릭 후 권한 승인 → 생성된 "웹 앱 URL"을 복사해
 *    VocabMaster [내부 표준화] → [드라이브 동기화 설정]에 붙여넣으세요.
 *
 * [보안 안내]
 * - 스캔된 학생 답안(이미지/PDF)은 이 시트를 복사한 선생님 본인의 구글 드라이브
 *   "VocabMaster_내부표준화_표본" 폴더에 비공개로 저장되며, 원작자 드라이브에는 저장되지 않습니다.
 */

const SHEET_TAB_NAME = '내부표준화';
const DRIVE_FOLDER_NAME = 'VocabMaster_내부표준화_표본';

function getOrCreateFolder_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ssFile = DriveApp.getFileById(ss.getId());
  const parents = ssFile.getParents();
  const baseFolder = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  const existing = baseFolder.getFoldersByName(DRIVE_FOLDER_NAME);
  if (existing.hasNext()) {
    return existing.next();
  }
  return baseFolder.createFolder(DRIVE_FOLDER_NAME);
}

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_TAB_NAME);
    sheet.appendRow([
      '세션키',
      '최종수정일시',
      '평가계획명',
      '평가유형',
      '참여교사',
      '표본수',
      '세션JSON',
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || 'ping';

    if (action === 'ping') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const folder = getOrCreateFolder_();
      return jsonOut_({
        ok: true,
        spreadsheetName: ss.getName(),
        folderName: folder.getName(),
        folderUrl: folder.getUrl(),
      });
    }

    if (action === 'listSessions') {
      const sheet = getOrCreateSheet_();
      const values = sheet.getDataRange().getValues();
      const sessions = {};
      for (let i = 1; i < values.length; i++) {
        const key = String(values[i][0] || '').trim();
        const rawJson = String(values[i][6] || '').trim();
        if (!key || !rawJson) continue;
        try {
          sessions[key] = JSON.parse(rawJson);
        } catch (err) {
          // skip invalid row
        }
      }
      return jsonOut_({ ok: true, sessions: sessions });
    }

    if (action === 'getFile') {
      const fileId = String(params.fileId || '').trim();
      if (!fileId) return jsonOut_({ ok: false, error: 'fileId가 필요합니다.' });
      const file = DriveApp.getFileById(fileId);
      const blob = file.getBlob();
      const mimeType = blob.getContentType() || 'application/octet-stream';
      const base64 = Utilities.base64Encode(blob.getBytes());
      return jsonOut_({
        ok: true,
        fileId: file.getId(),
        fileName: file.getName(),
        mimeType: mimeType,
        dataUrl: 'data:' + mimeType + ';base64,' + base64,
        webUrl: file.getUrl(),
      });
    }

    return jsonOut_({ ok: false, error: '지원하지 않는 action입니다: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action || '';

    if (action === 'uploadFile') {
      const dataUrl = String(body.dataUrl || '');
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return jsonOut_({ ok: false, error: '올바른 파일 데이터(dataUrl)가 아닙니다.' });
      }
      const mimeType = body.mimeType || match[1];
      const bytes = Utilities.base64Decode(match[2]);
      const safeName = String(body.fileName || 'sample_file').replace(/[\\\\/:*?"<>|]/g, '_');
      const stampedName =
        Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss') +
        '_' +
        safeName;

      const folder = getOrCreateFolder_();
      const blob = Utilities.newBlob(bytes, mimeType, stampedName);
      const file = folder.createFile(blob);

      return jsonOut_({
        ok: true,
        fileId: file.getId(),
        fileName: file.getName(),
        mimeType: mimeType,
        webUrl: file.getUrl(),
      });
    }

    if (action === 'saveSession') {
      const sessionKey = String(body.sessionKey || '').trim();
      const sessionObj = body.session;
      if (!sessionKey || !sessionObj) {
        return jsonOut_({ ok: false, error: 'sessionKey와 session이 필요합니다.' });
      }

      const sheet = getOrCreateSheet_();
      const values = sheet.getDataRange().getValues();
      let targetRow = -1;
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][0] || '').trim() === sessionKey) {
          targetRow = i + 1;
          break;
        }
      }

      const rowData = [
        sessionKey,
        new Date().toISOString(),
        String(sessionObj.planTitle || ''),
        sessionObj.taskFormat === 'oral' ? '구술형' : '논술형',
        Array.isArray(sessionObj.teachers) ? sessionObj.teachers.join(', ') : '',
        Array.isArray(sessionObj.samples) ? sessionObj.samples.length : 0,
        JSON.stringify(sessionObj),
      ];

      if (targetRow > 0) {
        sheet.getRange(targetRow, 1, 1, rowData.length).setValues([rowData]);
      } else {
        sheet.appendRow(rowData);
      }

      return jsonOut_({ ok: true, sessionKey: sessionKey });
    }

    if (action === 'deleteFile') {
      const fileId = String(body.fileId || '').trim();
      if (fileId) {
        DriveApp.getFileById(fileId).setTrashed(true);
      }
      return jsonOut_({ ok: true });
    }

    return jsonOut_({ ok: false, error: '지원하지 않는 action입니다: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
`;

export function normalizeGasUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed;
}

export async function pingGasEndpoint(gasUrl: string): Promise<{
  ok: boolean;
  spreadsheetName?: string;
  folderName?: string;
  folderUrl?: string;
  error?: string;
}> {
  const url = normalizeGasUrl(gasUrl);
  if (!url) return { ok: false, error: 'Apps Script 웹 앱 URL을 입력해 주세요.' };
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}action=ping&_t=${Date.now()}`);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    return data;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '연결에 실패했습니다. 배포 권한(모든 사용자)을 확인해 주세요.',
    };
  }
}

export async function uploadFileToDrive(
  gasUrl: string,
  payload: {
    fileName: string;
    mimeType: string;
    dataUrl: string;
  }
): Promise<{
  ok: boolean;
  fileId?: string;
  fileName?: string;
  mimeType?: string;
  webUrl?: string;
  error?: string;
}> {
  const url = normalizeGasUrl(gasUrl);
  if (!url) return { ok: false, error: 'Apps Script 웹 앱 URL이 설정되지 않았습니다.' };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'uploadFile',
        fileName: payload.fileName,
        mimeType: payload.mimeType,
        dataUrl: payload.dataUrl,
      }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '드라이브 업로드에 실패했습니다.',
    };
  }
}

export async function fetchDriveFileDataUrl(
  gasUrl: string,
  fileId: string
): Promise<{
  ok: boolean;
  fileName?: string;
  mimeType?: string;
  dataUrl?: string;
  webUrl?: string;
  error?: string;
}> {
  const url = normalizeGasUrl(gasUrl);
  if (!url) return { ok: false, error: 'Apps Script 웹 앱 URL이 설정되지 않았습니다.' };
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}action=getFile&fileId=${encodeURIComponent(fileId)}&_t=${Date.now()}`);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '드라이브 파일을 불러오지 못했습니다.',
    };
  }
}

export function stripLocalDataUrls(session: StandardizationSession): StandardizationSession {
  return {
    ...session,
    samples: session.samples.map((sample) =>
      sample.attachment
        ? {
            ...sample,
            attachment: {
              ...sample.attachment,
              // 드라이브에 업로드된 파일은 시트 셀 용량 보호를 위해 localDataUrl 제외
              localDataUrl: sample.attachment.driveFileId ? undefined : sample.attachment.localDataUrl,
            },
          }
        : sample
    ),
  };
}

export async function saveSessionToDriveSheet(
  gasUrl: string,
  sessionKey: string,
  session: StandardizationSession
): Promise<{ ok: boolean; error?: string }> {
  const url = normalizeGasUrl(gasUrl);
  if (!url) return { ok: false, error: 'Apps Script 웹 앱 URL이 설정되지 않았습니다.' };
  try {
    const cleaned = stripLocalDataUrls(session);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'saveSession',
        sessionKey,
        session: cleaned,
      }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '시트 저장에 실패했습니다.',
    };
  }
}

export async function loadSessionsFromDriveSheet(gasUrl: string): Promise<{
  ok: boolean;
  sessions?: Record<string, StandardizationSession>;
  error?: string;
}> {
  const url = normalizeGasUrl(gasUrl);
  if (!url) return { ok: false, error: 'Apps Script 웹 앱 URL이 설정되지 않았습니다.' };
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}action=listSessions&_t=${Date.now()}`);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '시트에서 표준화 데이터를 불러오지 못했습니다.',
    };
  }
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
    reader.readAsDataURL(file);
  });
}

export function compressImageDataUrl(
  dataUrl: string,
  maxDim = 1600,
  quality = 0.84
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('이미지를 불러오지 못했습니다.'));
    img.src = dataUrl;
  });
}

export function dataUrlToBlobUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return dataUrl;
  const mime = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}
