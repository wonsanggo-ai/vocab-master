import type { AssessmentDesignPlan, AssessmentFormat, RubricCriterion, SchoolLevel } from '../types';
import { computeDefaultLevelScores } from './curriculumData';

export interface SampleAnswerItem {
  id: string;
  label: string;
  band: 'veryHigh' | 'high' | 'medium' | 'low';
  isBorderline?: boolean;
  borderlineTag?: string;
  imagePath?: string;
  imageFileName?: string;
  excerpt: string;
  /** Relative level index (0=veryHigh, 1=high, 2=medium, 3=low) per simulated teacher */
  teacherLevelProfiles: Record<string, number[]>;
  consensusNote: string;
}

export interface StandardizationSampleBank {
  id: string;
  title: string;
  schoolLevel: SchoolLevel;
  format: AssessmentFormat;
  badge: string;
  description: string;
  teachers: string[];
  generalAgreementNote: string;
  samples: SampleAnswerItem[];
}

export const STANDARDIZATION_SAMPLE_BANKS: StandardizationSampleBank[] = [
  {
    id: 'bank-middle-written-local',
    title: '중학교 논술형 · 우리 학교/지역 소개 영어 칼럼 (RAFTs)',
    schoolLevel: 'middle',
    format: 'written',
    badge: '중등 쓰기 · 5편 (경계선 포함)',
    description:
      'A~D 4수준 실제 학생 영어 답안과 "어법은 깔끔하지만 맥락·청중을 놓친 B/C 경계 사례"를 포함해 동학년 모의 채점 연수에 바로 활용할 수 있습니다.',
    teachers: ['교사 A', '교사 B', '교사 C'],
    generalAgreementNote:
      '1. 의사소통을 방해하지 않는 사소한 철자·관사 오류(1~2건)는 매우 높음(A) 밴드를 유지한다.\n2. 문법이 정확하더라도 예상 독자(교환학생)와 목적(추천 칼럼)이 빠져 일기처럼 서술된 답안은 [내용 및 구성]에서 보통(C) 이하로 판정한다.\n3. 교사 간 총점 편차가 5점을 초과하는 표본은 재협의 후 과제특수 채점 기준표의 밴드 경계 메모에 명문화한다.',
    samples: [
      {
        id: 'mw-1',
        label: '표본 M-01 — 매우 높음 (명확한 독자·구체적 근거)',
        band: 'veryHigh',
        imagePath: './samples/middle-written-1.png',
        imageFileName: '중학교_논술형_표본_M01_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"Welcome to Daegu! If you visit our neighborhood this weekend, I strongly recommend walking along Kim Gwangseok-gil Street. First, you can enjoy colorful murals and live acoustic music every afternoon. Second, the small local cafes offer traditional snacks at a reasonable price. For exchange students who want to feel both modern culture and warm community spirit, this street is the best place to start. Don\'t miss the sunset photo spot near the main entrance!"\n[관찰 특징] 교환학생 독자를 명확히 호명하고 2가지 구체적 이유·추천 행동을 논리적으로 제시. 어휘 선택과 연결어(First, Second)가 자연스러움.',
        teacherLevelProfiles: {
          '교사 A': [0, 0, 0, 0],
          '교사 B': [0, 0, 0, 0],
          '교사 C': [0, 1, 0, 0],
        },
        consensusNote:
          '도입-근거(2개 이상)-추천 마무리가 모두 갖추어졌고 독자 친화적 어조가 뚜렷함. 매우 높음(A) 기준 앵커로 합의.',
      },
      {
        id: 'mw-2',
        label: '표본 M-02 — 높음 (핵심 내용 충족 · 일부 어법 실수)',
        band: 'high',
        imagePath: './samples/middle-written-2.png',
        imageFileName: '중학교_논술형_표본_M02_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"I want to introduce my favorite place in our town, Suseong Lake. It is very beautiful and many peoples go there at night. First, you can ride a duck boat with your friends and see the music fountain show. Also, there is many restaurants around the lake, so you can eat delicious food easily. Sometimes it is crowded, but it is still great place for visitors. I hope you visit Suseong Lake soon."\n[관찰 특징] 추천 장소와 이유 2가지가 명확하고 독자(you)를 의식함. 다만 peoples, there is many, great place 등 기초 문법 오류 3건 존재.',
        teacherLevelProfiles: {
          '교사 A': [1, 1, 1, 1],
          '교사 B': [0, 1, 1, 1],
          '교사 C': [1, 2, 1, 1],
        },
        consensusNote:
          '의미 전달에는 지장이 없는 기초 문법 오류(수 일치·관사)가 3건 있어 [언어 사용]은 높음(B)으로 채점. 내용과 목적은 충실하므로 전체 높음(B) 앵커로 합의.',
      },
      {
        id: 'mw-3',
        label: '표본 M-03 (B/C 경계) — 어법은 깔끔하나 맥락·갈래 이탈',
        band: 'medium',
        isBorderline: true,
        borderlineTag: 'B/C 경계 · 맥락 vs 어법',
        imagePath: './samples/middle-written-3.png',
        imageFileName: '중학교_논술형_표본_M03_경계사례_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"Last Saturday, I went to a park near my house with my family. The weather was sunny and warm. My brother played soccer and I rode my bicycle for one hour. After that, we ate chicken and drank juice together. We took many pictures and came back home at 6 p.m. I was very happy because it was a fun weekend."\n[관찰 특징] 문장 문법과 철자는 거의 완벽함. 그러나 과제 목적(외국인 친구에게 지역 명소를 추천하는 안내 칼럼)을 벗어나 개인 주말 일기로 작성됨.',
        teacherLevelProfiles: {
          '교사 A': [2, 0, 2, 2],
          '교사 B': [1, 0, 1, 1],
          '교사 C': [3, 1, 2, 2],
        },
        consensusNote:
          '[핵심 합의] 문법 정확성만으로 높은 점수를 주지 않기로 함. [언어 사용]은 높음(B)을 인정하되, [내용 및 구성]·[맥락/개념 이해] 영역은 과제 목적·독자 미충족으로 보통(C) 이하 적용.',
      },
      {
        id: 'mw-4',
        label: '표본 M-04 — 보통 (근거 부족 · 표현 단조로움)',
        band: 'medium',
        imagePath: './samples/middle-written-4.png',
        imageFileName: '중학교_논술형_표본_M04_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"Our school is good. There is big playground and library. Students play soccer and read books. Lunch is delicious. Teachers are kind. Come to our school."\n[관찰 특징] 주제는 맞으나 단순 문장 나열에 그치고 구체적 이유·예시나 연결어가 부족함. 분량과 세부 정보 확장이 필요함.',
        teacherLevelProfiles: {
          '교사 A': [2, 2, 2, 2],
          '교사 B': [2, 2, 2, 2],
          '교사 C': [2, 2, 3, 2],
        },
        consensusNote:
          '단순 단문 나열(5~6문장)로 핵심 사실은 전달되나 이유·근거 확장과 연결어 사용이 미흡하여 보통(C) 기준 앵커로 합의.',
      },
      {
        id: 'mw-5',
        label: '표본 M-05 — 노력 요함 (의미 전달 제한 · 미완성)',
        band: 'low',
        imagePath: './samples/middle-written-5.png',
        imageFileName: '중학교_논술형_표본_M05_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"My town is Daegu. Good food. Very hot summer. I like cafe and friend go. Thank you."\n[관찰 특징] 문장 구조가 완성되지 않은 어구 나열 위주이며, 독자에게 무엇을 왜 추천하는지 파악하기 어려움.',
        teacherLevelProfiles: {
          '교사 A': [3, 3, 3, 3],
          '교사 B': [3, 3, 3, 3],
          '교사 C': [3, 3, 3, 3],
        },
        consensusNote:
          '기초 문장 구조 미형성 및 과제 요구 정보 누락으로 노력 요함(D) 판정. 추후 스캐폴딩(문장 틀 제공) 후 보충 피드백 대상.',
      },
    ],
  },
  {
    id: 'bank-high-written-ai',
    title: '고등학교 공통영어1·2 논술형 · AI 시대 책임 있는 기술 활용 의견 글 (OREO)',
    schoolLevel: 'high',
    format: 'written',
    badge: '고등 논술 · 5편 (경계선 포함)',
    description:
      '고등학교 공통영어1·2 [내용·구성·언어·맥락] 평가 요소에 맞춘 4수준 의견 에세이와 "논지·비판적 사고는 우수하나 어법 오류가 많은 B/C 경계 사례"를 제공합니다.',
    teachers: ['교사 A', '교사 B', '교사 C'],
    generalAgreementNote:
      '1. 주장(Opinion)-근거(Reason)-구체 사례(Example)-반론 고려/재강조(Opinion)의 논리적 일관성을 최우선으로 평가한다.\n2. 고차원적 어휘·복합 구문을 시도하다 발생한 국지적 어법 오류는 단순 단문 반복보다 의사소통 전략 측면에서 긍정적으로 고려한다.\n3. 생성형 AI에 의존한 획일적 문구 대신 자신의 학교·사회 맥락 사례가 담긴 답안을 높게 평가한다.',
    samples: [
      {
        id: 'hw-1',
        label: '표본 H-01 — 매우 높음 (비판적 논지 · 반론 고려 · 학술 어휘)',
        band: 'veryHigh',
        imagePath: './samples/high-written-1.png',
        imageFileName: '고등학교_논술형_표본_H01_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"While generative AI tools can accelerate information gathering, high school students should establish clear ethical boundaries when using them for learning. First, relying on AI to draft entire essays undermines critical thinking, which is essential for independent problem-solving. For instance, in our school debate club, members who summarized articles themselves responded far more effectively to counterarguments than those who copied AI summaries. Although some argue that banning AI is unrealistic, teaching students to cite AI assistance transparently and verify sources offers a balanced solution. Therefore, schools must prioritize AI literacy over unconditional restriction."\n[관찰 특징] 양보절(While/Although)로 균형 잡힌 관점 제시, 학교 동아리 실제 사례 연결, 학술 어휘(undermines, transparently, prioritize) 정확 사용.',
        teacherLevelProfiles: {
          '교사 A': [0, 0, 0, 0],
          '교사 B': [0, 0, 0, 0],
          '교사 C': [0, 0, 0, 0],
        },
        consensusNote:
          '주장·근거·실제 사례·반론 고려·결론 재강조가 모두 긴밀하게 연결됨. 매우 높음(A) 기준 앵커로 전원 합의.',
      },
      {
        id: 'hw-2',
        label: '표본 H-02 — 높음 (논리적 전개 양호 · 근거 다소 일반적)',
        band: 'high',
        imagePath: './samples/high-written-2.png',
        imageFileName: '고등학교_논술형_표본_H02_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"I believe students should use AI carefully in school assignments. Firstly, AI is helpful because it can check grammar mistakes and explain difficult English words quickly. For example, when I study reading passages alone, AI helps me understand complex sentences. However, if students copy everything from AI, they cannot improve their real writing skills. In conclusion, we need to use AI as a helper, not as a replacement for our own thinking."\n[관찰 특징] 명확한 입장 및 OREO 구조 충족. 다만 근거가 다소 일반적이고 구문 다양성이 A수준 대비 평이함.',
        teacherLevelProfiles: {
          '교사 A': [1, 1, 1, 1],
          '교사 B': [1, 1, 0, 1],
          '교사 C': [1, 1, 1, 1],
        },
        consensusNote:
          '구조와 문법이 안정적이나 근거의 심층성과 어휘 다양성이 다소 평이하여 높음(B) 밴드로 합의.',
      },
      {
        id: 'hw-3',
        label: '표본 H-03 (B/C 경계) — 논지·사례는 탁월하나 어법 오류 다수',
        band: 'high',
        isBorderline: true,
        borderlineTag: 'B/C 경계 · 논지 vs 어법',
        imagePath: './samples/high-written-3.png',
        imageFileName: '고등학교_논술형_표본_H03_경계사례_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"In my opinion, AI use in class should allow with clear rule, not total ban. Because AI already part of our future job, students need learn how to ask good question and check fake information. For example, last month my team used AI for find environment data, and we found two wrong statistic so we fix it by reading government report. Even though many teacher worry about cheating, teach how to verify is more important than block website. So school should make guideline together with student."\n[관찰 특징] 실제 경험 기반의 매우 설득력 있는 논지와 반론 고려가 돋보임. 그러나 수동태(should allow), 관사·복수형, 동명사(teach/block) 등 어법 오류가 문장마다 반복됨.',
        teacherLevelProfiles: {
          '교사 A': [0, 2, 1, 0],
          '교사 B': [1, 3, 2, 1],
          '교사 C': [1, 2, 1, 1],
        },
        consensusNote:
          '[핵심 합의] 어법 오류가 많더라도 의미 전달이 명확하고 비판적 사고·실제 사례가 뛰어나므로 [내용 및 구성]은 높음~매우 높음(A~B)을 부여하고 [언어 사용]에서만 보통(C)으로 감점하는 분리 채점 원칙을 재확인.',
      },
      {
        id: 'hw-4',
        label: '표본 H-04 — 보통 (주장·근거 연결 미흡 · 반복 표현)',
        band: 'medium',
        imagePath: './samples/high-written-4.png',
        imageFileName: '고등학교_논술형_표본_H04_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"AI is very famous these days. Many people use AI every day. AI is good because it is fast and convenient. But AI is also bad because people become lazy. So we should be careful about AI. Thank you for reading my essay."\n[관찰 특징] 찬반을 단순 병렬 나열하여 필자의 명확한 입장과 구체적 근거·사례가 부족함.',
        teacherLevelProfiles: {
          '교사 A': [2, 2, 2, 2],
          '교사 B': [2, 2, 2, 2],
          '교사 C': [2, 1, 2, 2],
        },
        consensusNote:
          '구체적 예시 부재 및 입장 모호로 [내용 및 구성] 보통(C). 기초 어법은 유지되나 논설문 갈래 특성이 미흡함.',
      },
      {
        id: 'hw-5',
        label: '표본 H-05 — 노력 요함 (근거 누락 · 단편적 진술)',
        band: 'low',
        imagePath: './samples/high-written-5.png',
        imageFileName: '고등학교_논술형_표본_H05_손글씨.png',
        excerpt:
          '[학생 답안 발췌]\n"I think AI is good. It help homework fast. Sometimes wrong. I like AI very much."\n[관찰 특징] 논설문으로서 최소 구조(근거·사례·결론)가 결여되고 단문 나열에 머무름.',
        teacherLevelProfiles: {
          '교사 A': [3, 3, 3, 3],
          '교사 B': [3, 3, 3, 3],
          '교사 C': [3, 3, 3, 3],
        },
        consensusNote:
          '논지 전개 및 근거 제시 미흡으로 노력 요함(D) 합의.',
      },
    ],
  },
  {
    id: 'bank-oral-presentation-qa',
    title: '중·고 구술형 · 문화 다양성/사회 이슈 발표 및 2분 질의응답',
    schoolLevel: 'high',
    format: 'oral',
    badge: '구술·상호작용 · 4편 (암기 경계 포함)',
    description:
      '구술 발표와 즉흥 질의응답(Q&A)에서 자주 논쟁이 되는 "암기 낭독은 유창하지만 질의응답에 대응하지 못하는 경계 사례"를 포함한 표준화 표본입니다.',
    teachers: ['교사 A', '교사 B', '교사 C'],
    generalAgreementNote:
      '1. 대구미래역량교육과정 평가 원칙에 따라 단순 암기 낭독은 감점 요인이며, 즉흥 질의응답에서의 의미 협상과 우회 표현 전략을 중시한다.\n2. 발음·억양은 원어민 유사성이 아니라 "청중의 이해를 방해하지 않는 명료성·강세·휴지"를 기준으로 판정한다.',
    samples: [
      {
        id: 'or-1',
        label: '표본 A — 매우 높음 (청중 시선 · 자연스러운 즉흥 Q&A 대응)',
        band: 'veryHigh',
        excerpt:
          '[발화 및 Q&A 관찰 기록]\n- 발표: 메모 카드 키워드만 참고하며 청중과 시선을 맞추고, 적절한 강세·휴지로 2분간 주제(음식 문화와 정체성)를 논리적으로 설명.\n- Q&A: "What if someone dislikes traditional food?" 질문에 "That\'s a great point. Rather than forcing people to eat it, sharing the story behind the dish helps build respect..."라고 자연스럽게 즉흥 응답 및 추가 질문 유도.',
        teacherLevelProfiles: {
          '교사 A': [0, 0, 0],
          '교사 B': [0, 0, 0],
          '교사 C': [0, 0, 0],
        },
        consensusNote:
          '암기에 의존하지 않고 키워드 기반 자연 발화 + 즉흥 질의응답에서 명확한 근거 제시. 매우 높음(A) 앵커 합의.',
      },
      {
        id: 'or-2',
        label: '표본 B — 높음 (일부 머뭇거림 있으나 의미 협상 전략 우수)',
        band: 'high',
        excerpt:
          '[발화 및 Q&A 관찰 기록]\n- 발표: 1~2회 단어가 막혔으나 "Let me put it another way..."로 우회 표현하며 끝까지 발표 완수.\n- Q&A: 질문을 다시 확인("Could you repeat the second part?")한 뒤 핵심 의견을 2문장으로 명확히 답변.',
        teacherLevelProfiles: {
          '교사 A': [1, 1, 0],
          '교사 B': [1, 1, 1],
          '교사 C': [1, 1, 1],
        },
        consensusNote:
          '재질문·우회 표현 등 의사소통 전략을 적극 활용한 점을 긍정 평가하여 높음(B) 밴드로 합의.',
      },
      {
        id: 'or-3',
        label: '표본 B/C 경계 — 유창한 암기 낭독 · 질의응답 침묵 (핵심 협의 표본)',
        band: 'medium',
        isBorderline: true,
        borderlineTag: 'B/C 경계 · 암기 발표 vs Q&A',
        excerpt:
          '[발화 및 Q&A 관찰 기록]\n- 발표: 대본을 완벽히 외워 빠른 속도와 정확한 발음으로 2분간 낭독함(시선은 허공 고정, 억양 단조로움).\n- Q&A: "Why did you choose this example?" 질문에 15초간 침묵 후 "Because... it is good."으로 단답 응답하고 추가 질문에 답변 불가.',
        teacherLevelProfiles: {
          '교사 A': [1, 0, 3],
          '교사 B': [0, 0, 2],
          '교사 C': [2, 1, 3],
        },
        consensusNote:
          '[핵심 합의] 단순 암기 발표가 높은 점수를 받지 않도록 [상호작용 능력]은 노력 요함(D) 적용, [내용 및 구성]도 실제 이해 근거 부족으로 보통(C)으로 조정 합의.',
      },
      {
        id: 'or-4',
        label: '표본 D — 노력 요함 (대본 읽기 의존 · 의미 전달 어려움)',
        band: 'low',
        excerpt:
          '[발화 및 Q&A 관찰 기록]\n- 발표: 종이를 보며 작은 목소리로 더듬어 읽어 청중이 핵심 내용을 파악하기 어려움.\n- Q&A: 교사의 단순 예/아니오 질문에도 고개만 끄덕임.',
        teacherLevelProfiles: {
          '교사 A': [3, 3, 3],
          '교사 B': [3, 3, 3],
          '교사 C': [3, 3, 3],
        },
        consensusNote:
          '발화 명료성 및 상호작용 전반이 미흡하여 노력 요함(D) 판정. 개별 연습 후 재도전 기회 안내.',
      },
    ],
  },
];

/**
 * Helper to map a bank's sample items onto any current task rubric's criteria IDs & levelScores.
 */
export function mapSampleBankToRubric(
  bank: StandardizationSampleBank,
  rubric: RubricCriterion[]
) {
  return bank.samples.map((s, idx) => {
    const scoresByTeacher: Record<string, Record<string, number>> = {};
    for (const teacher of bank.teachers) {
      const profile = s.teacherLevelProfiles[teacher] || [1, 1, 1, 1];
      const map: Record<string, number> = {};
      rubric.forEach((criterion, cIdx) => {
        const levelScores =
          criterion.levelScores && criterion.levelScores.length === 4
            ? criterion.levelScores
            : computeDefaultLevelScores(criterion.points);
        const levelIdx = profile[cIdx] ?? profile[profile.length - 1] ?? 1;
        map[criterion.id] = levelScores[Math.min(3, Math.max(0, levelIdx))] ?? levelScores[0];
      });
      scoresByTeacher[teacher] = map;
    }

    return {
      id: `smp-${bank.id}-${idx + 1}-${Date.now()}`,
      label: s.isBorderline && s.borderlineTag ? `${s.label}` : s.label,
      excerpt: s.excerpt,
      assignedBand: s.band,
      scoresByTeacher,
      consensusNote: s.consensusNote,
      ...(s.imagePath
        ? {
            attachment: {
              kind: 'image' as const,
              fileName: s.imageFileName || `${s.id}.png`,
              mimeType: 'image/png',
              localDataUrl: s.imagePath,
              anonymized: true,
              uploadedAt: new Date().toISOString(),
            },
          }
        : {}),
    };
  });
}

export interface DiagnosticWorkshopSamplePlan {
  id: string;
  tag: string;
  badgeCls: string;
  title: string;
  subtitle: string;
  plan: Omit<AssessmentDesignPlan, 'id' | 'updatedAt'>;
}

export const DIAGNOSTIC_WORKSHOP_PLAN_SAMPLES: DiagnosticWorkshopSamplePlan[] = [
  {
    id: 'workshop-before-flawed',
    tag: '진단 체험 (Before · 개선 필요)',
    badgeCls: 'bg-rose-100 text-rose-800 border-rose-200',
    title: '전형적인 아쉬운 평가 설계안 (피드백 체험용)',
    subtitle:
      '태도 성취기준 단독 선정, 암기식 발표 과제, 추상적 루브릭("잘함/보통/미흡"), 질문·WHERETO 누락이 포함된 예시입니다. 우측 실시간 진단 패널이 어떤 문제를 짚어주는지 바로 확인해 보세요.',
    plan: {
      schoolLevel: 'middle',
      subjectId: 'middle_english',
      schoolName: '대구미래중학교',
      grade: '중학교 2학년',
      academicYearSemester: '2026학년도 1학기',
      credits: '3',
      achievementScale: '5단계',
      targetClasses: '2학년 전체',
      teacherName: '체험 교사',
      reflectionRatio: '25%',
      assessmentPeriod: '5월 중',
      domain: 'production',
      format: 'oral',
      title: '영어 본문 암기 발표하기',
      unitName: 'Lesson 3. My Hobby',
      competencies: ['의사소통 역량'],
      coreConcepts: ['의사소통'],
      commandTerms: [],
      achievementCodes: ['[9영02-09]'],
      coreIdeas2022: '영어로 자신 있게 말한다.',
      reconstructedCoreIdeas: '취미를 영어로 발표할 수 있다.',
      essentialQuestions: {
        factual: '나의 취미는 무엇인가',
        conceptual: '',
        debatable: '',
      },
      contentElements: {
        knowledge: '취미 관련 단어',
        process: '본문 외우기',
        attitude: '자신감 있게 발표하기',
      },
      taskDescription:
        '교과서 3과 본문을 그대로 암기하여 교실 앞에서 1분 동안 외워서 발표한다. 틀리지 않고 빠르게 암기해 말하는 것이 목표이다.',
      taskSteps: '1. 본문 암기 -> 2. 순서대로 나와서 발표',
      rubric: [
        {
          id: 'rub-bad-1',
          element: '발표 태도 및 암기력',
          points: 50,
          levelScores: [50, 40, 30, 20],
          veryHigh: '매우 잘함',
          high: '잘함',
          medium: '보통',
          low: '미흡',
        },
        {
          id: 'rub-bad-2',
          element: '발음',
          points: 30,
          levelScores: [30, 25, 20, 15],
          veryHigh: '발음이 좋음',
          high: '발음이 괜찮음',
          medium: '보통임',
          low: '노력 필요',
        },
      ],
      lessonPlans: [
        {
          id: 'lp-bad-1',
          session: '1차시',
          methods: '단어 뜻 받아쓰기',
          focus: '교과서 단어 외우기',
          wheretoTags: ['E'],
        },
        {
          id: 'lp-bad-2',
          session: '2차시',
          methods: '앞에 나와서 암기 발표',
          focus: '본문 암기 및 채점',
          wheretoTags: ['E2'],
        },
      ],
      transferGoal: '',
      publishedToStudents: false,
    },
  },
];
