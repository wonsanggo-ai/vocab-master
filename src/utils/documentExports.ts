import { CURRICULUM_SUBJECTS } from '../data/curriculumData';
import type {
  AssessmentDesignPlan,
  PerformanceTaskSection,
  StandardizationSession,
} from '../types';
import type { StandardizationDiagnosticReport } from './assessmentFeedback';

function escHtml(v: string | number | undefined | null): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nl2br(v: string | undefined | null): string {
  return escHtml(v).replace(/\n/g, '<br/>');
}

export function downloadJsonFile(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface MergeSessionResult {
  merged: StandardizationSession;
  addedTeachers: string[];
  mergedSampleCount: number;
  addedSampleCount: number;
}

/**
 * Merges an incoming colleague's StandardizationSession into the current session.
 * Preserves existing teacher scores while merging new teachers' scores per sample.
 */
export function mergeStandardizationSessions(
  current: StandardizationSession,
  incoming: StandardizationSession
): MergeSessionResult {
  const mergedTeachers = [...current.teachers];
  const addedTeachers: string[] = [];

  for (const t of incoming.teachers || []) {
    if (t && !mergedTeachers.includes(t)) {
      mergedTeachers.push(t);
      addedTeachers.push(t);
    }
  }

  // Merge taskSpecificRubric bandNotes if incoming has additional notes
  const mergedRubric = current.taskSpecificRubric.map((row, idx) => {
    const incRow =
      incoming.taskSpecificRubric?.find((r) => r.criterionId === row.criterionId) ||
      incoming.taskSpecificRubric?.[idx];
    if (!incRow) return row;
    let nextBandNotes = row.bandNotes || '';
    const incNote = (incRow.bandNotes || '').trim();
    if (incNote && !nextBandNotes.includes(incNote)) {
      nextBandNotes = nextBandNotes ? `${nextBandNotes}\n${incNote}` : incNote;
    }
    return {
      ...row,
      bandNotes: nextBandNotes,
    };
  });

  // Merge samples by label or index
  const mergedSamples = current.samples.map((s) => ({
    ...s,
    scoresByTeacher: { ...s.scoresByTeacher },
  }));

  let mergedSampleCount = 0;
  let addedSampleCount = 0;

  for (const incSample of incoming.samples || []) {
    const matchIdx = mergedSamples.findIndex(
      (s) => s.label.trim() === incSample.label.trim() || s.id === incSample.id
    );

    if (matchIdx >= 0) {
      const target = mergedSamples[matchIdx];
      for (const [teacher, scoreMap] of Object.entries(incSample.scoresByTeacher || {})) {
        if (!target.scoresByTeacher[teacher] || addedTeachers.includes(teacher)) {
          // Remap scores to current rubric IDs if needed
          const remapped: Record<string, number> = {};
          current.taskSpecificRubric.forEach((row, rIdx) => {
            const incRow =
              incoming.taskSpecificRubric?.find((r) => r.criterionId === row.criterionId) ||
              incoming.taskSpecificRubric?.[rIdx];
            const val =
              scoreMap[row.criterionId] ??
              (incRow ? scoreMap[incRow.criterionId] : undefined) ??
              0;
            remapped[row.criterionId] = Number(val) || 0;
          });
          target.scoresByTeacher[teacher] = remapped;
        }
      }
      const incConsensus = (incSample.consensusNote || '').trim();
      if (incConsensus && !target.consensusNote.includes(incConsensus)) {
        target.consensusNote = target.consensusNote
          ? `${target.consensusNote}\n[병합 메모] ${incConsensus}`
          : incConsensus;
      }
      mergedSampleCount += 1;
    } else {
      mergedSamples.push({
        ...incSample,
        id: `smp-merged-${Date.now()}-${addedSampleCount}`,
      });
      addedSampleCount += 1;
    }
  }

  let generalAgreementNote = current.generalAgreementNote || '';
  const incAgreement = (incoming.generalAgreementNote || '').trim();
  if (incAgreement && !generalAgreementNote.includes(incAgreement)) {
    generalAgreementNote = generalAgreementNote
      ? `${generalAgreementNote}\n\n[병합된 협의 사항]\n${incAgreement}`
      : incAgreement;
  }

  return {
    merged: {
      ...current,
      updatedAt: new Date().toISOString(),
      teachers: mergedTeachers,
      taskSpecificRubric: mergedRubric,
      samples: mergedSamples,
      generalAgreementNote,
    },
    addedTeachers,
    mergedSampleCount,
    addedSampleCount,
  };
}

function openPrintableDocument(title: string, bodyHtml: string): boolean {
  const win = window.open('', '_blank', 'width=980,height=820');
  if (!win) return false;
  win.document.open();
  win.document.write(`<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<title>${escHtml(title)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif;
    color: #1e293b;
    background: #f8fafc;
    margin: 0;
    padding: 20px;
    font-size: 12px;
    line-height: 1.55;
  }
  .toolbar {
    max-width: 820px;
    margin: 0 auto 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #1b365d;
    color: #fff;
    padding: 10px 16px;
    border-radius: 10px;
  }
  .toolbar button {
    background: #fff;
    color: #1b365d;
    border: none;
    padding: 7px 14px;
    border-radius: 8px;
    font-weight: 800;
    cursor: pointer;
    font-size: 12px;
  }
  .sheet {
    max-width: 820px;
    margin: 0 auto;
    background: #fff;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 26px 30px;
    box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
  }
  h1 {
    font-size: 19px;
    color: #1b365d;
    margin: 0 0 6px;
    border-bottom: 2.5px solid #1b365d;
    padding-bottom: 8px;
  }
  h2 {
    font-size: 13.5px;
    color: #005596;
    margin: 18px 0 8px;
    padding-left: 8px;
    border-left: 3.5px solid #005596;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 6px 14px;
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 10px 14px;
    margin: 10px 0 14px;
    font-size: 11.5px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 12px;
    font-size: 11px;
  }
  th, td {
    border: 1px solid #94a3b8;
    padding: 6px 8px;
    vertical-align: top;
    text-align: left;
  }
  th {
    background: #e2e8f0;
    color: #0f172a;
    font-weight: 700;
    text-align: center;
  }
  .center { text-align: center; }
  .badge {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 700;
    background: #e0f2fe;
    color: #0369a1;
  }
  .warn-badge { background: #fee2e2; color: #b91c1c; }
  .ok-badge { background: #dcfce7; color: #166534; }
  .box {
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 10px 12px;
    background: #f8fafc;
    margin: 8px 0;
  }
  .write-box {
    border: 1px dashed #94a3b8;
    border-radius: 8px;
    min-height: 68px;
    padding: 8px 10px;
    background: #fff;
    margin: 6px 0 12px;
  }
  .sign-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin-top: 16px;
  }
  .sign-cell {
    border: 1px solid #94a3b8;
    border-radius: 6px;
    padding: 8px 10px;
    text-align: center;
    font-size: 11px;
  }
  .footer {
    margin-top: 18px;
    text-align: right;
    font-size: 10px;
    color: #64748b;
  }
  @media print {
    body { background: #fff; padding: 0; }
    .toolbar { display: none; }
    .sheet { border: none; box-shadow: none; padding: 0; max-width: none; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <div><strong>${escHtml(title)}</strong> — 인쇄 또는 PDF로 저장할 수 있습니다.</div>
    <button onclick="window.print()">인쇄 / PDF 저장</button>
  </div>
  <div class="sheet">
    ${bodyHtml}
    <div class="footer">VocabMaster · 대구미래역량교육과정 영어과 평가 설계·표준화 스튜디오</div>
  </div>
</body>
</html>`);
  win.document.close();
  return true;
}

const BAND_LABEL: Record<'veryHigh' | 'high' | 'medium' | 'low', string> = {
  veryHigh: '매우 높음 (A)',
  high: '높음 (B)',
  medium: '보통 (C)',
  low: '낮음 (D)',
};

export function openStandardizationMinutesWindow(
  session: StandardizationSession,
  plan: AssessmentDesignPlan,
  diagnostic: StandardizationDiagnosticReport,
  orgName: string
): boolean {
  const subj = CURRICULUM_SUBJECTS[plan.subjectId];
  const today = new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const rubricRows = session.taskSpecificRubric
    .map(
      (r) => `<tr>
      <td><strong>${escHtml(r.element)}</strong><br/><span class="badge">${r.points}점</span></td>
      <td>${nl2br(r.veryHighSpec)}</td>
      <td>${nl2br(r.highSpec)}</td>
      <td>${nl2br(r.mediumSpec)}</td>
      <td>${nl2br(r.lowSpec)}</td>
      <td>${nl2br(r.bandNotes || '-')}</td>
    </tr>`
    )
    .join('');

  const sampleRows = session.samples
    .map((s) => {
      const totals = session.teachers.map((t) =>
        session.taskSpecificRubric.reduce(
          (sum, r) => sum + (Number(s.scoresByTeacher[t]?.[r.criterionId]) || 0),
          0
        )
      );
      const spread = totals.length > 0 ? Math.max(...totals) - Math.min(...totals) : 0;
      return `<tr>
        <td><strong>${escHtml(s.label)}</strong><br/><span class="badge">${BAND_LABEL[s.assignedBand]}</span></td>
        ${totals.map((v) => `<td class="center"><strong>${v}점</strong></td>`).join('')}
        <td class="center"><span class="badge ${spread > 5 ? 'warn-badge' : 'ok-badge'}">${spread}점</span></td>
        <td>${nl2br(s.consensusNote || '-')}</td>
      </tr>`;
    })
    .join('');

  const biasRows = diagnostic.teacherBiasStats
    .map(
      (b) => `<tr>
        <td class="center"><strong>${escHtml(b.teacherName)}</strong></td>
        <td class="center">${b.avgScore.toFixed(1)}점</td>
        <td class="center">${b.deltaFromMean >= 0 ? '+' : ''}${b.deltaFromMean.toFixed(1)}점</td>
        <td class="center"><span class="badge ${b.tendencyLabel === '평균 부합' ? 'ok-badge' : 'warn-badge'}">${b.tendencyLabel}</span></td>
      </tr>`
    )
    .join('');

  const body = `
    <h1>영어과 수행평가 내부 표준화 교과협의회 협의록</h1>
    <div class="meta-grid">
      <div><strong>학교 / 기관:</strong> ${escHtml(plan.schoolName || orgName)}</div>
      <div><strong>협의 일자:</strong> ${escHtml(today)}</div>
      <div><strong>교과 / 학년:</strong> ${escHtml(subj.schoolLabel)} ${escHtml(subj.name)} (${escHtml(plan.grade)})</div>
      <div><strong>평가 영역 / 유형:</strong> ${escHtml(session.taskTitle)} (${session.taskFormat === 'written' ? '논술형' : '구술형'})</div>
      <div><strong>참여 교사:</strong> ${escHtml(session.teachers.join(', '))}</div>
      <div><strong>표준화 준비도:</strong> ${diagnostic.overallScore}점 (과제특수화 ${diagnostic.specCompletionPct}% · 앵커 ${diagnostic.coveredBands.length}/4수준)</div>
    </div>

    <h2>1. 확정된 과제특수 채점 기준표</h2>
    <table>
      <thead>
        <tr>
          <th style="width:13%">평가 요소</th>
          <th style="width:17%">매우 높음 (A)</th>
          <th style="width:17%">높음 (B)</th>
          <th style="width:17%">보통 (C)</th>
          <th style="width:17%">낮음 (D)</th>
          <th style="width:19%">경계 특성 합의 메모</th>
        </tr>
      </thead>
      <tbody>${rubricRows}</tbody>
    </table>

    <h2>2. 표본 답안 공동 가채점 및 편차 협의 결과</h2>
    <table>
      <thead>
        <tr>
          <th style="width:22%">표본명 / 합의 밴드</th>
          ${session.teachers.map((t) => `<th>${escHtml(t)}</th>`).join('')}
          <th style="width:10%">편차</th>
          <th>합의 근거 및 경계 기준</th>
        </tr>
      </thead>
      <tbody>${sampleRows}</tbody>
    </table>

    ${
      biasRows
        ? `<h2>3. 교사별 채점 경향 분석 (신뢰도 점검)</h2>
           <table>
             <thead><tr><th>교사</th><th>표본 평균 총점</th><th>전체 평균 대비 편차</th><th>채점 경향</th></tr></thead>
             <tbody>${biasRows}</tbody>
           </table>`
        : ''
    }

    <h2>4. 교과협의회 최종 합의 사항</h2>
    <div class="box">${nl2br(session.generalAgreementNote || '합의 사항을 입력해 주세요.')}</div>

    <div class="sign-grid">
      ${session.teachers
        .map((t) => `<div class="sign-cell"><strong>${escHtml(t)}</strong><br/><br/>(서명 / 인)</div>`)
        .join('')}
    </div>
  `;

  return openPrintableDocument(`내부 표준화 협의록 — ${session.taskTitle}`, body);
}

export function openStudentChecklistWindow(
  plan: AssessmentDesignPlan,
  task: PerformanceTaskSection,
  orgName: string
): boolean {
  const subj = CURRICULUM_SUBJECTS[plan.subjectId];
  const rubricCheckRows = task.rubric
    .map(
      (r, idx) => `<tr>
        <td class="center"><strong>${idx + 1}</strong></td>
        <td><strong>${escHtml(r.element)}</strong><br/><span class="badge">${r.points}점</span></td>
        <td>
          <div><strong>[목표 기준]</strong> ${escHtml(r.veryHigh)}</div>
          <div style="color:#475569; margin-top:3px;"><strong>[기본 확인]</strong> ${escHtml(r.high)}</div>
        </td>
        <td class="center">☐ 매우 그렇다<br/>☐ 대체로 그렇다<br/>☐ 보완 필요</td>
      </tr>`
    )
    .join('');

  const body = `
    <h1>학생 자기평가 · 동료피드백 체크리스트</h1>
    <div class="meta-grid">
      <div><strong>학교 / 교과:</strong> ${escHtml(plan.schoolName || orgName)} · ${escHtml(subj.name)}</div>
      <div><strong>학년 / 반 / 번호 / 이름:</strong> ______학년 ___반 ___번 이름: ____________</div>
      <div><strong>수행과제명:</strong> ${escHtml(task.title || plan.title)}</div>
      <div><strong>평가 유형 / 시기:</strong> ${task.format === 'written' ? '논술형(쓰기)' : '구술형(말하기)'} · ${escHtml(task.assessmentPeriod || plan.assessmentPeriod || '학기 중')}</div>
    </div>

    <h2>1. 수행과제 안내 및 핵심 질문</h2>
    <div class="box">
      <div><strong>과제 내용:</strong> ${nl2br(task.taskDescription || plan.taskDescription)}</div>
      ${
        task.essentialQuestions.conceptual
          ? `<div style="margin-top:6px;"><strong>탐구 질문:</strong> ${escHtml(task.essentialQuestions.conceptual)}</div>`
          : ''
      }
    </div>

    <h2>2. 내 작품(발표) 스스로 점검하기 (자기평가)</h2>
    <table>
      <thead>
        <tr>
          <th style="width:6%">번호</th>
          <th style="width:18%">평가 요소</th>
          <th>성공 기준 (내가 도달해야 할 목표)</th>
          <th style="width:20%">자기 점검</th>
        </tr>
      </thead>
      <tbody>${rubricCheckRows}</tbody>
    </table>

    <h2>3. 짝(동료) 피드백 — 2 Stars & 1 Wish</h2>
    <div style="font-size:11px; color:#475569; margin-bottom:4px;">
      피드백 작성 친구: ___________________ (구체적인 근거 문장이나 표현을 들어 따뜻하고 명확하게 적어 주세요.)
    </div>
    <div class="write-box"><strong>★ 잘한 점 2가지 (2 Stars):</strong><br/>1) <br/>2) </div>
    <div class="write-box"><strong>☆ 보완하면 더 좋아질 점 1가지 (1 Wish):</strong><br/>- </div>

    <h2>4. 피드백 반영 및 최종 수정 계획</h2>
    <div class="write-box"><strong>내가 고치거나 보강할 구체적 부분:</strong><br/></div>
  `;

  return openPrintableDocument(`학생 자기평가·동료피드백 체크리스트 — ${task.title || plan.title}`, body);
}

export function openNeisObservationGuideWindow(
  plan: AssessmentDesignPlan,
  task: PerformanceTaskSection,
  orgName: string
): boolean {
  const subj = CURRICULUM_SUBJECTS[plan.subjectId];
  const matchedStandards = subj.standards.filter((s) => task.achievementCodes.includes(s.code));
  const conceptsText = plan.coreConcepts.length > 0 ? plan.coreConcepts.join(', ') : '의사소통, 맥락';

  const levelGuides = [
    {
      band: '매우 높음 (A)',
      cls: 'ok-badge',
      cues: task.rubric.map((r) => `[${r.element}] ${r.veryHigh}`).join(' / '),
      frame: `「${task.title || plan.title}」 수행 활동에서 '${conceptsText}' 개념을 깊이 이해하고, ${task.rubric
        .map((r) => `${r.element} 측면에서 (구체적 관찰 증거)`)
        .join(', ')}을(를) 일관되고 설득력 있게 구현함. 특히 (학생 고유의 사례·질의응답·수정 과정)을 통해 실제적 영어 의사소통 역량이 탁월하게 드러남.`,
    },
    {
      band: '높음 (B)',
      cls: 'badge',
      cues: task.rubric.map((r) => `[${r.element}] ${r.high}`).join(' / '),
      frame: `「${task.title || plan.title}」 활동에서 과제의 목적과 대상을 적절히 고려하여 ${task.rubric
        .map((r) => `${r.element}`)
        .join(', ')}을(를) 대체로 안정적으로 수행함. 교사 및 동료 피드백을 반영하여 (수정한 어휘·구조·표현)을 개선하려는 자기주도적 학습 태도가 돋보임.`,
    },
    {
      band: '보통 (C)',
      cls: 'badge',
      cues: task.rubric.map((r) => `[${r.element}] ${r.medium}`).join(' / '),
      frame: `「${task.title || plan.title}」 활동에 성실히 참여하여 핵심 내용을 부분적으로 표현함. (안내된 스캐폴딩/예시 구조)를 활용하여 기본 문장을 구성하였으며, 향후 (구체적 보완 영역)을 확장하는 연습을 통해 표현의 정교함을 높여가고 있음.`,
    },
    {
      band: '낮음 (D · 성장 지원)',
      cls: 'warn-badge',
      cues: task.rubric.map((r) => `[${r.element}] ${r.low}`).join(' / '),
      frame: `「${task.title || plan.title}」 활동에서 기초 어휘와 문장 틀의 도움을 받아 과제의 핵심 아이디어를 단계적으로 완성하고자 노력함. 교사의 개별 피드백을 바탕으로 (핵심 기초 표현 1~2개)를 익히며 영어 표현에 대한 자신감을 점진적으로 길러가고 있음.`,
    },
  ];

  const body = `
    <h1>NEIS 과목별 세부능력 및 특기사항(세특) 관찰 기록 가이드</h1>
    <div class="box" style="background:#eff6ff; border-color:#bfdbfe;">
      <strong>※ 교사 참고용 관찰 프레임 안내:</strong> 본 문서는 대구미래역량교육과정 성취기준과 교사가 설계한 4단계 루브릭을 연결한 <strong>수업 중 관찰 증거 기록 가이드</strong>입니다. 실제 NEIS 입력 시에는 반드시 괄호 <code>( )</code> 안에 해당 학생의 구체적 활동 증거·산출물·성장 과정을 교사가 직접 기록해 주세요.
    </div>

    <div class="meta-grid">
      <div><strong>학교 / 교과:</strong> ${escHtml(plan.schoolName || orgName)} · ${escHtml(subj.name)}</div>
      <div><strong>수행과제명:</strong> ${escHtml(task.title || plan.title)}</div>
      <div><strong>연계 핵심 개념:</strong> ${escHtml(conceptsText)}</div>
      <div><strong>성취기준:</strong> ${escHtml(task.achievementCodes.join(', ') || '미선택')}</div>
    </div>

    ${
      matchedStandards.length > 0
        ? `<h2>1. 연계 성취기준 확인</h2>
           <div class="box">${matchedStandards
             .map((s) => `<div><strong>${escHtml(s.code)}</strong> ${escHtml(s.text)}</div>`)
             .join('')}</div>`
        : ''
    }

    <h2>2. 성취수준별(A~D) 관찰 증거 포인트 & 서술 참고 프레임</h2>
    <table>
      <thead>
        <tr>
          <th style="width:14%">수준</th>
          <th style="width:36%">루브릭 기반 관찰 증거 포인트</th>
          <th style="width:50%">세특 서술 참고 구조 (괄호 안 개별 증거 필수 보완)</th>
        </tr>
      </thead>
      <tbody>
        ${levelGuides
          .map(
            (g) => `<tr>
              <td class="center"><span class="badge ${g.cls}">${g.band}</span></td>
              <td>${escHtml(g.cues)}</td>
              <td>${escHtml(g.frame)}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
  `;

  return openPrintableDocument(`NEIS 세특 관찰 기록 가이드 — ${task.title || plan.title}`, body);
}
