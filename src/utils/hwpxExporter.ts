import JSZip from 'jszip';
import {
  buildDefaultAbsenteeNotes,
  buildDefaultAssessmentPurpose,
  computeDefaultLevelScores,
  CURRICULUM_SUBJECTS,
  DEFAULT_AI_USAGE_POLICY,
} from '../data/curriculumData';
import type { AssessmentDesignPlan } from '../types';

const HP_NS = 'http://www.hancom.co.kr/hwpml/2011/paragraph';

function directChildrenByLocalName(parent: Element, localName: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i++) {
    const n = parent.childNodes[i];
    if (n.nodeType === 1 && (n as Element).localName === localName) {
      out.push(n as Element);
    }
  }
  return out;
}

function firstDescendantByLocalName(parent: Element, localName: string): Element | null {
  const list = parent.getElementsByTagName('*');
  for (let i = 0; i < list.length; i++) {
    if (list[i].localName === localName) return list[i];
  }
  return null;
}

function removeLineSegArrays(node: Element): void {
  const list = Array.from(node.getElementsByTagName('*')).filter(
    (el) => el.localName === 'linesegarray'
  );
  for (const el of list) {
    el.parentNode?.removeChild(el);
  }
}

function setParagraphSingleLine(doc: Document, p: Element, text: string): void {
  removeLineSegArrays(p);
  const runs = directChildrenByLocalName(p, 'run');
  let targetRun: Element;
  if (runs.length > 0) {
    targetRun = runs[0];
    // Remove extra runs
    for (let i = 1; i < runs.length; i++) {
      p.removeChild(runs[i]);
    }
  } else {
    targetRun = doc.createElementNS(HP_NS, 'hp:run');
    targetRun.setAttribute('charPrIDRef', '0');
    p.appendChild(targetRun);
  }

  // Keep only non-text control elements? No, for plain text cells/paragraphs clear children and set a single <hp:t>
  while (targetRun.firstChild) {
    targetRun.removeChild(targetRun.firstChild);
  }
  const tEl = doc.createElementNS(HP_NS, 'hp:t');
  tEl.textContent = text;
  targetRun.appendChild(tEl);
}

function setCellText(doc: Document, tc: Element, text: string): void {
  const subList = directChildrenByLocalName(tc, 'subList')[0];
  if (!subList) return;

  const existingPs = directChildrenByLocalName(subList, 'p');
  const templateP =
    existingPs.length > 0
      ? (existingPs[0].cloneNode(true) as Element)
      : (() => {
          const p = doc.createElementNS(HP_NS, 'hp:p');
          p.setAttribute('paraPrIDRef', '0');
          p.setAttribute('styleIDRef', '0');
          return p;
        })();

  // Remove all existing paragraphs from subList
  for (const oldP of existingPs) {
    subList.removeChild(oldP);
  }

  const lines = text.split('\n');
  const safeLines = lines.length > 0 ? lines : [''];
  for (const line of safeLines) {
    const pClone = templateP.cloneNode(true) as Element;
    pClone.setAttribute('id', String(Math.floor(Math.random() * 2000000000)));
    setParagraphSingleLine(doc, pClone, line);
    subList.appendChild(pClone);
  }
}

function getTableRows(tbl: Element): Element[] {
  return directChildrenByLocalName(tbl, 'tr');
}

function getRowCells(tr: Element): Element[] {
  return directChildrenByLocalName(tr, 'tc');
}

function replaceParagraphBlock(
  doc: Document,
  root: Element,
  startEl: Element,
  endExclusiveEl: Element,
  lines: string[]
): void {
  const templateP = startEl.cloneNode(true) as Element;
  removeLineSegArrays(templateP);

  // Collect elements to remove from startEl up to (not including) endExclusiveEl
  const toRemove: Node[] = [];
  let cursor: Node | null = startEl;
  while (cursor && cursor !== endExclusiveEl) {
    toRemove.push(cursor);
    cursor = cursor.nextSibling;
  }

  const safeLines = lines.filter((l) => l.trim().length > 0);
  const finalLines = safeLines.length > 0 ? safeLines : [''];
  for (const line of finalLines) {
    const pClone = templateP.cloneNode(true) as Element;
    pClone.setAttribute('id', String(Math.floor(Math.random() * 2000000000)));
    setParagraphSingleLine(doc, pClone, line);
    root.insertBefore(pClone, endExclusiveEl);
  }

  for (const node of toRemove) {
    root.removeChild(node);
  }
}

export async function buildOfficialEvalPlanHwpxBlob(
  plan: AssessmentDesignPlan
): Promise<Blob> {
  const res = await fetch('./templates/eval-plan-template.hwpx');
  if (!res.ok) {
    throw new Error(`HWPX 공식 템플릿을 불러오지 못했습니다. (HTTP ${res.status})`);
  }
  const arrayBuffer = await res.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const secFile = zip.file('Contents/section0.xml');
  if (!secFile) {
    throw new Error('HWPX 템플릿 내부에 Contents/section0.xml이 없습니다.');
  }
  const secXmlText = await secFile.async('string');

  const parser = new DOMParser();
  const doc = parser.parseFromString(secXmlText, 'application/xml');
  const parseError = doc.getElementsByTagName('parsererror')[0];
  if (parseError) {
    throw new Error('HWPX XML 파싱에 실패했습니다.');
  }

  const root = doc.documentElement;
  const topPs = directChildrenByLocalName(root, 'p');

  const subject = CURRICULUM_SUBJECTS[plan.subjectId];
  const matchedStandards = subject.standards.filter((s) =>
    plan.achievementCodes.includes(s.code)
  );
  const totalPoints = plan.rubric.reduce((sum, r) => sum + (Number(r.points) || 0), 0);
  const semester = plan.academicYearSemester?.trim() || '2026학년도 1학기';
  const credits = plan.credits?.trim() || (plan.schoolLevel === 'high' ? '3' : '3~4');
  const scale = plan.achievementScale?.trim() || '5단계';
  const targetClasses = plan.targetClasses?.trim() || `${plan.grade} 전체`;
  const teacherName = plan.teacherName?.trim() || '담당교사';
  const reflectionRatio = plan.reflectionRatio?.trim() || '50%';
  const assessmentPeriod = plan.assessmentPeriod?.trim() || '학기 중';
  const evalMethodShort = plan.format === 'written' ? '서답형(서논술형)' : '구술형';
  const purposeText =
    plan.assessmentPurposeAndPolicy?.trim() || buildDefaultAssessmentPurpose(subject.name);
  const aiAllowed = plan.aiUsagePolicy?.allowed?.trim() || DEFAULT_AI_USAGE_POLICY.allowed;
  const aiProhibited =
    plan.aiUsagePolicy?.prohibited?.trim() || DEFAULT_AI_USAGE_POLICY.prohibited;
  const absenteeText =
    plan.absenteeAndNotes?.trim() || buildDefaultAbsenteeNotes(plan.title);

  // 1. P[00] Title Table
  const titleTbl = firstDescendantByLocalName(topPs[0], 'tbl');
  if (titleTbl) {
    const titleCell = getRowCells(getTableRows(titleTbl)[0])[0];
    setCellText(doc, titleCell, `${semester} (${subject.name})과 평가 운영 계획`);
  }

  // 2. P[01] Basic Info Table (2x6)
  const infoTbl = firstDescendantByLocalName(topPs[1], 'tbl');
  if (infoTbl) {
    const dataRow = getTableRows(infoTbl)[1];
    const cells = getRowCells(dataRow);
    if (cells.length >= 6) {
      setCellText(doc, cells[0], plan.schoolName);
      setCellText(doc, cells[1], plan.grade);
      setCellText(doc, cells[2], credits);
      setCellText(doc, cells[3], scale);
      setCellText(doc, cells[4], targetClasses);
      setCellText(doc, cells[5], teacherName);
    }
  }

  // 3. P[15] Evaluation Overview Table (11x3)
  const overviewTbl = firstDescendantByLocalName(topPs[15], 'tbl');
  if (overviewTbl) {
    const rows = getTableRows(overviewTbl);
    // R01: 반영 비율 전체
    if (rows[1]) {
      const c = getRowCells(rows[1]);
      if (c[1]) setCellText(doc, c[1], reflectionRatio);
    }
    // R02: 횟수/영역
    if (rows[2]) {
      const c = getRowCells(rows[2]);
      if (c[1]) setCellText(doc, c[1], plan.title);
      if (c[2]) setCellText(doc, c[2], '-');
    }
    // R03: 평가 방법
    if (rows[3]) {
      const c = getRowCells(rows[3]);
      if (c[1]) setCellText(doc, c[1], evalMethodShort);
      if (c[2]) setCellText(doc, c[2], '-');
    }
    // R04: 영역 만점
    if (rows[4]) {
      const c = getRowCells(rows[4]);
      if (c[1]) setCellText(doc, c[1], `${totalPoints}점`);
      if (c[2]) setCellText(doc, c[2], '-');
    }
    // R05: 반영 비율
    if (rows[5]) {
      const c = getRowCells(rows[5]);
      if (c[1]) setCellText(doc, c[1], reflectionRatio);
      if (c[2]) setCellText(doc, c[2], '-');
    }
    // R06: 교육과정 성취기준
    if (rows[6]) {
      const c = getRowCells(rows[6]);
      if (c[1]) setCellText(doc, c[1], plan.achievementCodes.join('\n'));
      if (c[2]) setCellText(doc, c[2], '-');
    }
    // R07: 관련 대단원
    if (rows[7]) {
      const c = getRowCells(rows[7]);
      if (c[1]) setCellText(doc, c[1], plan.unitName);
      if (c[2]) setCellText(doc, c[2], '-');
    }
    // R08: 평가 시기
    if (rows[8]) {
      const c = getRowCells(rows[8]);
      if (c[1]) setCellText(doc, c[1], assessmentPeriod);
      if (c[2]) setCellText(doc, c[2], '-');
    }
    // R09: 동점자 처리기준 순위
    if (rows[9]) {
      const c = getRowCells(rows[9]);
      if (c[1]) setCellText(doc, c[1], '·');
      if (c[2]) setCellText(doc, c[2], '·');
    }
  }

  // 4. P[20] Subject name line under "3. 기준 성취율과 성취도"
  if (topPs[20]) {
    setParagraphSingleLine(
      doc,
      topPs[20],
      `  가. ${subject.name} 과목 성취도는 성취수준별 추정분할점수로 산출한다.`
    );
  }

  // 4-1. P[22] Fix E-grade cell ("40%이상 ~ 60%미만") overlapping runs/linesegarray
  const scaleTbl = firstDescendantByLocalName(topPs[22], 'tbl');
  if (scaleTbl) {
    const row0 = getTableRows(scaleTbl)[0];
    if (row0) {
      const cells = getRowCells(row0);
      if (cells[5]) {
        setCellText(doc, cells[5], '40%이상 ~ 60%미만');
      }
    }
  }

  // 4-2. P[23] Clean "다. 최소 성취수준 보장에 관한 사항은 다음에 따른다." spacing
  if (topPs[23]) {
    setParagraphSingleLine(
      doc,
      topPs[23],
      '  다. 최소 성취수준 보장에 관한 사항은 다음에 따른다.'
    );
  }

  // 5. P[29] Task title heading "가. {title}"
  if (topPs[29]) {
    setParagraphSingleLine(doc, topPs[29], `가. ${plan.title}`);
  }

  // 6. P[30] Detailed Plan Table (9x7)
  const detailTbl = firstDescendantByLocalName(topPs[30], 'tbl');
  if (detailTbl) {
    const rows = getTableRows(detailTbl);
    const coreIdeaCombined = [plan.coreIdeas2022, plan.reconstructedCoreIdeas]
      .map((v) => v.trim())
      .filter(Boolean)
      .join('\n');
    const questionsCombined = [
      plan.essentialQuestions.factual ? `[사실적] ${plan.essentialQuestions.factual}` : '',
      plan.essentialQuestions.conceptual ? `[개념적] ${plan.essentialQuestions.conceptual}` : '',
      plan.essentialQuestions.debatable ? `[토론적] ${plan.essentialQuestions.debatable}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const standardsText = matchedStandards.map((s) => `${s.code} ${s.text}`).join('\n');
    const taskFlowCombined = [plan.taskDescription, plan.taskSteps]
      .map((v) => v.trim())
      .filter(Boolean)
      .join('\n');

    // R00: 핵심 아이디어
    if (rows[0]) setCellText(doc, getRowCells(rows[0])[1], coreIdeaCombined);
    // R01: 핵심질문
    if (rows[1]) setCellText(doc, getRowCells(rows[1])[1], questionsCombined);
    // R02: 교육과정 성취기준
    if (rows[2]) setCellText(doc, getRowCells(rows[2])[1], standardsText);
    // R04: 지식·이해 | 과정·기능 | 가치·태도
    if (rows[4]) {
      const c = getRowCells(rows[4]);
      if (c[0]) setCellText(doc, c[0], plan.contentElements.knowledge);
      if (c[1]) setCellText(doc, c[1], plan.contentElements.process);
      if (c[2]) setCellText(doc, c[2], plan.contentElements.attitude);
    }
    // R05: 수행과제 흐름/단계
    if (rows[5]) setCellText(doc, getRowCells(rows[5])[1], taskFlowCombined);
    // R06: AI 활용
    if (rows[6]) {
      setCellText(doc, getRowCells(rows[6])[1], `허용: ${aiAllowed}\n금지: ${aiProhibited}`);
    }
    // R07 & R08: 평가요소별 배점 (3 slots in template grid)
    if (rows[7] && rows[8]) {
      const nameCells = getRowCells(rows[7]); // [0]=header, [1]=slot1, [2]=slot2, [3]=slot3
      const ptsCells = getRowCells(rows[8]); // [0]=slot1, [1]=slot2, [2]=slot3
      const rub = plan.rubric;
      if (rub.length <= 3) {
        for (let s = 0; s < 3; s++) {
          const item = rub[s];
          if (nameCells[s + 1]) setCellText(doc, nameCells[s + 1], item ? item.element : '-');
          if (ptsCells[s]) setCellText(doc, ptsCells[s], item ? String(item.points) : '-');
        }
      } else {
        // 4+ elements: put first 2 in slots 1-2, group remaining in slot 3
        if (nameCells[1]) setCellText(doc, nameCells[1], rub[0].element);
        if (ptsCells[0]) setCellText(doc, ptsCells[0], String(rub[0].points));
        if (nameCells[2]) setCellText(doc, nameCells[2], rub[1].element);
        if (ptsCells[1]) setCellText(doc, ptsCells[1], String(rub[1].points));
        const rest = rub.slice(2);
        if (nameCells[3]) {
          setCellText(doc, nameCells[3], rest.map((r) => r.element).join(' / '));
        }
        if (ptsCells[2]) {
          setCellText(doc, ptsCells[2], rest.map((r) => String(r.points)).join(' / '));
        }
      }
    }
  }

  // 7. P[31] Rubric Table (dynamic 4-row blocks per criterion)
  const rubricTbl = firstDescendantByLocalName(topPs[31], 'tbl');
  if (rubricTbl && plan.rubric.length > 0) {
    const origRows = getTableRows(rubricTbl);
    // origRows[0] is header; origRows[1..4] is the 4-row block template
    const blockTemplates = origRows.slice(1, 5).map((r) => r.cloneNode(true) as Element);

    // Remove all existing data rows (origRows[1..])
    for (let i = 1; i < origRows.length; i++) {
      rubricTbl.removeChild(origRows[i]);
    }

    plan.rubric.forEach((criterion, idx) => {
      const scores =
        criterion.levelScores && criterion.levelScores.length === 4
          ? criterion.levelScores
          : computeDefaultLevelScores(criterion.points);
      const descriptors = [
        criterion.veryHigh,
        criterion.high,
        criterion.medium,
        criterion.low,
      ];
      const baseRowAddr = 1 + idx * 4;

      for (let offset = 0; offset < 4; offset++) {
        const trClone = blockTemplates[offset].cloneNode(true) as Element;
        const cells = getRowCells(trClone);

        // Update cellAddr rowAddr for every cell in this row
        for (const tc of cells) {
          const addr = directChildrenByLocalName(tc, 'cellAddr')[0];
          if (addr) {
            addr.setAttribute('rowAddr', String(baseRowAddr + offset));
          }
        }

        if (offset === 0) {
          // 3 cells: [0]=element(points) rowSpan=4, [1]=score, [2]=descriptor
          if (cells[0]) setCellText(doc, cells[0], `${criterion.element}\n(${criterion.points})`);
          if (cells[1]) setCellText(doc, cells[1], String(scores[0]));
          if (cells[2]) setCellText(doc, cells[2], descriptors[0]);
        } else {
          // 2 cells: [0]=score, [1]=descriptor
          if (cells[0]) setCellText(doc, cells[0], String(scores[offset]));
          if (cells[1]) setCellText(doc, cells[1], descriptors[offset]);
        }

        rubricTbl.appendChild(trClone);
      }
    });

    rubricTbl.setAttribute('rowCnt', String(1 + plan.rubric.length * 4));
  }

  // 8. Replace Purpose/Policy block (P[04]..P[12], stopping before P[13])
  // and Absentee/Notes block (P[33]..end)
  // Note: Do paragraph block replacements AFTER table indexing so topPs indices stay valid!
  const purposeLines = purposeText.split('\n');
  if (topPs[4] && topPs[13]) {
    replaceParagraphBlock(doc, root, topPs[4], topPs[13], purposeLines);
  }

  if (topPs[33]) {
    const absenteeLines = absenteeText.split('\n');
    const templateNoteP = topPs[33].cloneNode(true) as Element;
    removeLineSegArrays(templateNoteP);

    // Remove from topPs[33] to end of root
    const toRemove: Node[] = [];
    let cursor: Node | null = topPs[33];
    while (cursor) {
      toRemove.push(cursor);
      cursor = cursor.nextSibling;
    }
    for (const node of toRemove) {
      root.removeChild(node);
    }

    for (const line of absenteeLines.filter((l) => l.trim().length > 0)) {
      const pClone = templateNoteP.cloneNode(true) as Element;
      pClone.setAttribute('id', String(Math.floor(Math.random() * 2000000000)));
      setParagraphSingleLine(doc, pClone, line);
      root.appendChild(pClone);
    }
  }

  // Serialize updated section0.xml
  const serializer = new XMLSerializer();
  let updatedXml = serializer.serializeToString(doc);
  if (!updatedXml.startsWith('<?xml')) {
    updatedXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>${updatedXml}`;
  }

  // Rebuild ZIP ensuring mimetype is first and uncompressed (STORE) per HWPX OCF spec
  const outZip = new JSZip();
  const mimeContent = (await zip.file('mimetype')?.async('string')) || 'application/hwp+zip';
  outZip.file('mimetype', mimeContent, { compression: 'STORE' });

  const fileNames = Object.keys(zip.files).filter(
    (name) => !zip.files[name].dir && name !== 'mimetype'
  );

  for (const name of fileNames) {
    if (name === 'Contents/section0.xml') {
      outZip.file(name, updatedXml, { compression: 'DEFLATE' });
    } else if (name === 'Preview/PrvText.txt') {
      const previewTxt = `${semester} (${subject.name})과 평가 운영 계획\n${plan.schoolName} / ${plan.grade} / ${plan.title}`;
      outZip.file(name, previewTxt, { compression: 'DEFLATE' });
    } else {
      const content = await zip.files[name].async('uint8array');
      outZip.file(name, content, { compression: 'DEFLATE' });
    }
  }

  return outZip.generateAsync({
    type: 'blob',
    mimeType: 'application/hwp+zip',
  });
}
