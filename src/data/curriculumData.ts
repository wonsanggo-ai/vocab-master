import type {
  AchievementStandard,
  AssessmentDesignPlan,
  AssessmentFormat,
  CurriculumSubjectId,
  LanguageDomain,
  PerformanceTaskSection,
  RubricCriterion,
  SchoolLevel,
} from '../types';

export interface CompetencyInfo {
  id: string;
  name: string;
  mapped2022: string;
  description: string;
  englishImplementation: string;
}

export interface CommandTermInfo {
  term: string;
  en: string;
  definition: string;
}

export interface CoreConceptInfo {
  name: string;
  en: string;
  group: '언어 요소·기능' | '언어 사용 목적';
  definition: string;
  assessmentTip: string;
}

export interface ConceptInquiryScaffold {
  id: string;
  schoolLevel: SchoolLevel;
  domain: 'reception' | 'production';
  sourceRef: string;
  coreIdea2022: string;
  coreConcepts: string[];
  reconstructedCoreIdea: string;
  essentialQuestions: {
    factual: string;
    conceptual: string;
    debatable: string;
  };
  contentElements: {
    knowledge: string;
    process: string;
    attitude: string;
  };
}

export interface CurriculumSubjectMeta {
  id: CurriculumSubjectId;
  schoolLevel: SchoolLevel;
  schoolLabel: string;
  name: string;
  noticeRef: string;
  vocabGuideline: string;
  defaultGrade: string;
  coreConcepts: string[];
  commandTerms: CommandTermInfo[];
  standards: AchievementStandard[];
}

export interface CurriculumExampleTemplate {
  id: string;
  label: string;
  badge: string;
  sourceNote: string;
  schoolLevel: SchoolLevel;
  subjectId: CurriculumSubjectId;
  domain: LanguageDomain;
  format: AssessmentFormat;
  plan: Omit<AssessmentDesignPlan, 'id' | 'updatedAt'>;
}

export interface RubricPresetOption {
  id: string;
  label: string;
  sourceRef: string;
  format: AssessmentFormat | 'reception';
  schoolLevel: SchoolLevel | 'all';
  description: string;
  criteria: RubricCriterion[];
}

export const DAEGU_LEARNER_PROFILES = [
  {
    title: '성찰하고 배려하며 소통하는 사람',
    desc: '자신의 생각과 감정을 돌아보고 타인의 입장을 존중하며 공감과 배려로 협력·소통하는 학습자',
  },
  {
    title: '생각하고 질문하며 탐구하는 사람',
    desc: '일상과 학습 속에서 문제를 발견하고 의미 있는 질문을 만들며 다양한 관점에서 탐색·분석하는 학습자',
  },
  {
    title: '균형감과 원칙으로 도전하는 사람',
    desc: '목표를 세워 꾸준히 도전하고 공동체의 규범·윤리를 고려해 책임 있는 결정을 내리는 학습자',
  },
];

export const DAEGU_TEACHER_PROFILES = [
  {
    title: '전문성과 공공성을 갖춘 교사',
    desc: '깊이 있는 교과 전문성과 교육과정 운영 능력을 바탕으로 모두의 성장을 위한 배움의 장을 주도',
  },
  {
    title: '자율성과 책임감을 갖춘 교사',
    desc: '교육과정의 설계자이자 실행자로서 자율적 판단과 실천으로 수업·평가를 설계하고 과정과 의미에 주목',
  },
  {
    title: '윤리성과 소명감을 갖춘 교사',
    desc: '학생 한 사람 한 사람의 가능성과 존엄을 인식하고 신뢰·존중의 관계 속에서 성장을 지원하는 동반자',
  },
];

export const DAEGU_COMPETENCIES: CompetencyInfo[] = [
  {
    id: 'empathy_comm',
    name: '공감 소통 역량',
    mapped2022: '심미적 감성 역량 + 협력적 소통 역량',
    description:
      '인간에 대한 공감적 이해를 바탕으로 삶의 의미를 발견하고 자신의 생각과 감정을 효과적으로 표현하며 타인의 의견을 경청·존중하는 역량',
    englishImplementation:
      '영어 토의·토론, 발표, 역할극, 인터뷰, 다양한 갈래의 글쓰기, 세계 문화·문학·예술 텍스트 감상',
  },
  {
    id: 'creative_convergence',
    name: '창의융합적 사고 역량',
    mapped2022: '지식정보처리 역량 + 창의적 사고 역량',
    description:
      '다양한 분야의 지식, 정보, 기술, 경험을 비판적으로 분석하고 융합적으로 활용하여 새로운 의미를 창출하고 통합적으로 문제를 해결하는 역량',
    englishImplementation:
      '영어 독서, 텍스트 분석, 발표, 정보 윤리 준수, 디지털·AI 도구 활용, 문제 해결 프로젝트 수행',
  },
  {
    id: 'self_management',
    name: '자기관리 역량',
    mapped2022: '자기관리 역량',
    description:
      '자아정체성과 자신감을 가지고 스스로 학습 목표와 계획을 수립하며 전략을 점검·조절하고 회복탄력성을 발휘해 자기 주도적으로 성장하는 역량',
    englishImplementation:
      '장·단기 학습 목표 수립, 자기 성찰 일지, 일정·과제 관리, 어휘·초인지 전략 평가 및 조정, 사전·디지털 도구 활용',
  },
  {
    id: 'community',
    name: '공동체 역량',
    mapped2022: '공동체 역량',
    description:
      '지역·국가·세계 공동체 구성원에게 요구되는 가치와 태도를 지니고 문화적 다양성을 존중하며 협력적으로 공동의 문제를 해결하는 역량',
    englishImplementation:
      '홍보 및 캠페인 활동, 연설, 소셜 미디어 예절 소통, 짝·모둠 협력 프로젝트, 건설적 동료 피드백 교환',
  },
];

export const DAEGU_ASSESSMENT_PRINCIPLES = [
  {
    title: '학습을 위한 평가',
    desc: '단순 성적 산출이 아니라 학습 과정과 결과에 대한 개별화 피드백·자기평가·동료평가로 학생의 자기 주도적 성장과 수업 개선을 지원합니다.',
  },
  {
    title: '과정 중심 평가',
    desc: '계획·실행·수정·완성의 전 과정에 주목하여 학습 일지, 초안-교정본 비교, 피드백 반영 및 오류 수정 능력까지 평가에 반영합니다.',
  },
  {
    title: '성취기준에 근거한 평가',
    desc: '단편적 암기 평가를 지양하고, 핵심 개념·핵심 아이디어·성취기준에 따라 학생이 새로운 맥락에서 실제로 무엇을 할 수 있는지 직접 평가합니다.',
  },
  {
    title: '일관된 평가 준거 적용',
    desc: '배울 기회를 주지 않은 내용·기능은 평가하지 않으며, 4수준 채점 기준과 예시 답안 공유·공동 채점·협의회 표준화로 신뢰도와 공정성을 확보합니다.',
  },
];

export const CORE_CONCEPT_DEFINITIONS: Record<string, CoreConceptInfo> = {
  의사소통: {
    name: '의사소통',
    en: 'Communication',
    group: '언어 사용 목적',
    definition:
      '발신자와 수신자 사이에서 텍스트의 유형과 맥락을 바탕으로 기호·사실·생각·감정을 주고받으며 사람 사이의 이해와 연결을 이루는 과정입니다.',
    assessmentTip: '일방향 암기 재생이 아니라 실제 청중·독자에게 의미가 전달되고 상호작용이 일어나는 과제로 설계하세요.',
  },
  의미: {
    name: '의미',
    en: 'Meaning',
    group: '언어 요소·기능',
    definition:
      '어휘·문장·텍스트에 담긴 내용과 사고로, 사전적 의미뿐 아니라 함축적·문맥적·기능적·문화적 의미까지 아우르는 복합 개념입니다.',
    assessmentTip: '핵심 정보·세부사항 파악뿐 아니라 맥락 속 함축 의미 추론이나 의도에 맞는 어휘 선택을 평가 요소에 반영하세요.',
  },
  맥락: {
    name: '맥락',
    en: 'Context',
    group: '언어 요소·기능',
    definition:
      '텍스트를 표현하고 이해하는 데 필요한 언어적·물리적·사회문화적 상황 요소(참여자 관계, 장소, 사회문화적 가치관 등)입니다.',
    assessmentTip: '수행과제 지시문에 구체적인 실제 상황(GRASPS/RAFTs)을 부여하여 맥락에 맞는 격식·표현 선택을 확인하세요.',
  },
  대상: {
    name: '대상',
    en: 'Audience',
    group: '언어 요소·기능',
    definition:
      '메시지를 받아들이는 청자나 독자로, 연령·배경지식·사회문화적 특성에 따라 텍스트의 내용·어조·형식·격식을 결정짓는 핵심 요소입니다.',
    assessmentTip: '예상 독자/청중(예: 외국인 교류학생, 학교 신문 독자, 지역 주민)을 명시하면 학생의 어조·격식 조절 능력을 평가할 수 있습니다.',
  },
  목적: {
    name: '목적',
    en: 'Purpose',
    group: '언어 요소·기능',
    definition:
      '의사소통을 통해 이루고자 하는 의도나 목표(정보 전달, 설득, 감정 표현, 친교, 문제 해결 등)로 텍스트 구조와 표현 선택을 이끕니다.',
    assessmentTip: '과제의 소통 목적(설득·안내·묘사·제안 등)과 수행 지시어(주장하다·설명하다·묘사하다)를 일치시키세요.',
  },
  유형: {
    name: '유형',
    en: 'Form',
    group: '언어 요소·기능',
    definition:
      '글이나 말의 종류(갈래: 에세이, 기행문, 이메일, 안내문, 기사, 연설, 발표, 인터뷰 등)와 그에 따른 문체·구성 특징입니다.',
    assessmentTip: '특정 갈래(text type)를 지정하거나 학생이 목적·대상에 맞는 갈래를 선택해 구성요소를 갖추도록 채점 기준에 명시하세요.',
  },
  구조: {
    name: '구조',
    en: 'Structure',
    group: '언어 요소·기능',
    definition:
      '텍스트 전체를 이루는 조직 방식(서론-본론-결론, OREO, 인과·비교·대조 등 전개 방식, 응집 장치)과 문법 요소들의 결합 체계입니다.',
    assessmentTip: '채점 기준의 [내용 및 구성]과 [언어 사용]에서 논리적 조직(도입-전개-마무리, 전환 표현) 및 문법 구조 활용을 함께 살펴보세요.',
  },
  문화: {
    name: '문화',
    en: 'Culture',
    group: '언어 사용 목적',
    definition:
      '공동체가 공유하는 신념·가치관·생활 양식·소통 관습으로, 타문화에 대한 공감·포용 및 세계시민 의식 함양의 기반이 됩니다.',
    assessmentTip: '우리 문화와 타 문화의 비교·소개 또는 문화적 다양성 존중 태도를 수행 과제 맥락이나 자기·동료 성찰에 연결하세요.',
  },
  전략: {
    name: '전략',
    en: 'Strategy',
    group: '언어 요소·기능',
    definition:
      '효과적인 의미 구성과 의사소통 문제 해결을 위해 활용하는 인지·메타인지·사회정서적 방법(훑어읽기, 의미 협상, 우회 표현, 고쳐쓰기 등)입니다.',
    assessmentTip: '결과물뿐 아니라 계획·초안 점검·동료 피드백 반영·우회 표현 등 전·중·후 전략 활용 과정을 형성평가와 연계하세요.',
  },
  연결: {
    name: '연결',
    en: 'Connections',
    group: '언어 사용 목적',
    definition:
      '텍스트 속 사람·사물·개념·경험 사이의 관계이자, 텍스트 간 비교 및 학습자의 삶·타 교과·지역·세계 현안과의 확장적 연결입니다.',
    assessmentTip: '교과서 지문에서 배운 개념을 학생 자신의 경험이나 지역·글로벌 문제 해결 과제로 전이(Transfer)하도록 설계하세요.',
  },
};

export const CONCEPT_INQUIRY_SCAFFOLDS: ConceptInquiryScaffold[] = [
  // 중학교 부록 1 (p.116~118) 원문 6개
  {
    id: 'mid-rec-structure',
    schoolLevel: 'middle',
    domain: 'reception',
    sourceRef: '중학교 영어과 부록 1 (p.116)',
    coreIdea2022: '[이해] 적절한 사고 과정 및 전략을 활용하여 담화나 글의 의미를 파악하고 분석한다.',
    coreConcepts: ['구조', '의사소통'],
    reconstructedCoreIdea: '텍스트 구조에 대한 이해는 성공적 의사소통의 가능성을 높인다.',
    essentialQuestions: {
      factual: '텍스트 구조는 무엇인가?',
      conceptual: '텍스트 구조는 의미 파악에 어떤 영향을 주는가?',
      debatable: '구조의 이해는 의사소통이 일어나기 위해 꼭 필요한가?',
    },
    contentElements: {
      knowledge:
        '[언어] 이야기·서사 및 운문(수필, 단편소설, 대본, 여행일지), 친교·사회적 담화와 글(이메일, 소셜미디어, 인터뷰), 정보 전달·주장 목적의 글',
      process: '적절한 전략 활용하여 듣거나 읽기 / 일이나 사건의 순서·전후·인과 관계 파악하기',
      attitude: '자신감을 가지고 관심 분야에 대해 적극적으로 듣거나 읽는 태도',
    },
  },
  {
    id: 'mid-rec-strategy',
    schoolLevel: 'middle',
    domain: 'reception',
    sourceRef: '중학교 영어과 부록 1 (p.116)',
    coreIdea2022: '[이해] 적절한 사고 과정 및 전략을 활용하여 담화나 글의 의미를 파악하고 분석한다.',
    coreConcepts: ['의미', '전략'],
    reconstructedCoreIdea: '효과적 의미 구성이 일어나기 위해서는 적절한 사고 전략이 필요하다.',
    essentialQuestions: {
      factual: '의미를 이해하는 데 사용할 수 있는 사고 전략에는 어떤 것들이 있을까?',
      conceptual: '왜 어떤 전략은 특정한 글이나 상황에서 더 효과적일까?',
      debatable: '모든 독자에게 같은 전략이 효과적일 수 있을까?',
    },
    contentElements: {
      knowledge: '[맥락] 다양한 의사소통 상황 및 목적, 친숙한 주제의 담화와 글',
      process: '세부 정보 파악하기 / 줄거리나 요지·주제 파악하기 / 순서·전후·원인과 결과 파악하기',
      attitude: '자신감을 가지고 관심 분야에 대해 적극적으로 듣거나 읽는 태도',
    },
  },
  {
    id: 'mid-rec-culture',
    schoolLevel: 'middle',
    domain: 'reception',
    sourceRef: '중학교 영어과 부록 1 (p.116~117)',
    coreIdea2022:
      '[이해] 의사소통 목적과 상황에 맞게 배경지식을 활용하고 관점, 목적과 맥락을 파악함으로써 담화나 글을 이해하는 능력을 함양한다.',
    coreConcepts: ['문화', '의미'],
    reconstructedCoreIdea: '문화적 배경은 언어적 표현의 의미 해석에 중요한 역할을 한다.',
    essentialQuestions: {
      factual: '의미 전달에 영향을 주는 문화의 요소와 일상 표현의 예는 어떤 것이 있을까?',
      conceptual: '문화적 배경은 어떻게 특정 언어 표현의 숨겨진 의미나 함축을 이끌어내는가?',
      debatable: '문화적 배경에 따른 의미 차이는 글로벌 시대에 더 큰 문제가 될까, 기회가 될까?',
    },
    contentElements: {
      knowledge: '[맥락] 다양한 문화권에 속한 사람들의 언어적·비언어적 의사소통 방식',
      process: '세부 정보·요지 파악하기 / 기분이나 감정 추론하기 / 화자·필자의 의도나 목적 추론하기',
      attitude: '다양한 의견과 관점을 존중하는 태도',
    },
  },
  {
    id: 'mid-prod-form',
    schoolLevel: 'middle',
    domain: 'production',
    sourceRef: '중학교 영어과 부록 1 (p.117)',
    coreIdea2022: '[표현] 적절한 사고 과정 및 전략을 활용하여 의미를 표현하거나 교환한다.',
    coreConcepts: ['유형', '전략'],
    reconstructedCoreIdea: '텍스트의 유형에 따라 적절한 표현 전략을 선택하는 것이 중요하다.',
    essentialQuestions: {
      factual: '텍스트의 유형을 결정하는 것은 무엇일까?',
      conceptual: '텍스트의 목적은 표현 전략에 어떤 영향을 줄까? 우리는 왜 다양한 유형의 텍스트를 사용하는가?',
      debatable: '특정한 목적을 위한 텍스트 유형은 항상 정해져 있을까?',
    },
    contentElements: {
      knowledge:
        '[언어] 일기·기행문·대본 / 편지·이메일·소셜 미디어 / 공지·안내·보고·기사·광고 / 논설·연설\n[맥락] 다양한 의사소통 상황 및 목적',
      process: '일기·편지·이메일 등 쓰기 / 적절한 매체와 전략을 활용하여 상황·목적에 맞게 말하거나 쓰기',
      attitude: '상대방을 배려하며 말하거나 쓰는 태도 / 정보 윤리를 준수하며 말하거나 쓰는 태도',
    },
  },
  {
    id: 'mid-prod-structure',
    schoolLevel: 'middle',
    domain: 'production',
    sourceRef: '중학교 영어과 부록 1 (p.117~118)',
    coreIdea2022: '[표현] 적절한 사고 과정 및 전략을 활용하여 의미를 표현하거나 교환한다.',
    coreConcepts: ['구조', '의미'],
    reconstructedCoreIdea: '텍스트의 구조는 전달하고자 하는 의미에 영향을 준다.',
    essentialQuestions: {
      factual: '글의 구조에는 어떤 유형들이 있고, 각각 어떤 방식으로 정보가 배열되는가?',
      conceptual: '같은 정보를 다양한 구조로 배열하면 의미가 어떻게 달라질 수 있을까?',
      debatable: '글의 구조를 바꾸면 독자는 같은 정보를 다르게 해석하게 될까?',
    },
    contentElements: {
      knowledge: '[언어] 서사·친교·정보 전달·주장 목적의 담화와 글, 논리적 전개 구조',
      process: '사람·사물·감정 묘사하기 / 자신의 의견 주장하기 / 적절한 전략 활용하여 창의적으로 말하거나 쓰기',
      attitude: '상대방을 배려하며 말하거나 쓰는 태도',
    },
  },
  {
    id: 'mid-prod-context',
    schoolLevel: 'middle',
    domain: 'production',
    sourceRef: '중학교 영어과 부록 1 (p.118)',
    coreIdea2022:
      '[표현] 의사소통 목적과 상황에 맞게 적절한 매체를 활용하여 자신의 감정이나 의견을 담화나 글로 표현하는 능력을 함양한다.',
    coreConcepts: ['의사소통', '맥락'],
    reconstructedCoreIdea: '의사소통은 언어가 사용되는 사회적·문화적 맥락을 고려할 때 더욱 효과적으로 이루어진다.',
    essentialQuestions: {
      factual: '의사소통 상황에서 반드시 고려해야 할 사회적·문화적 맥락 요소는 무엇일까?',
      conceptual: '왜 사회적 맥락은 언어 선택에 영향을 줄까? 표면적 정보 너머의 맥락 이해는 왜 중요한가?',
      debatable: '모든 상황에서 문화적 맥락을 고려해야 하는 걸까? 맥락 고려는 항상 효율적일까?',
    },
    contentElements: {
      knowledge: '[맥락] 다양한 의사소통 상황 및 목적, 다양한 문화권의 언어적·비언어적 의사소통 방식',
      process: '사회·문화적 맥락에 맞는 언어적·비언어적 표현으로 의사 전달하기 / 순서·인과 설명 및 의견 주장하기',
      attitude: '문화적 차이를 존중하고 맥락에 맞게 의사소통하려는 태도 / 상대방을 배려하는 태도',
    },
  },
  // 고등학교 공통영어1·2 부록 1 (p.100~102) 원문 4개
  {
    id: 'high-rec-strategy',
    schoolLevel: 'high',
    domain: 'reception',
    sourceRef: '고등학교 공통영어1·2 부록 1 (p.100~101)',
    coreIdea2022: '[이해] 말이나 글의 성격에 따른 적절한 듣기 또는 읽기 전략의 활용은 내용에 대한 이해를 증진한다.',
    coreConcepts: ['목적', '전략', '의미'],
    reconstructedCoreIdea: '유능한 독자는 목적에 따라 다른 전략을 사용하여 빠르고 정확하게 의미를 구성한다.',
    essentialQuestions: {
      factual: '특정 정보를 빠르게 찾기 위한 전략에는 어떤 것들이 있을까?',
      conceptual: '왜 어떤 전략은 특정한 글이나 상황에서 더 효과적일까?',
      debatable: '모든 독자에게 같은 전략이 효과적일 수 있을까?',
    },
    contentElements: {
      knowledge: '[언어·맥락] 서사·운문, 친교·사회적 글, 정보 전달·교환 글, 의견·주장 목적의 담화와 글, 다양한 소통 목적',
      process: '세부 정보·주제·요지 파악하기 / 분위기·심정·의도·함축 의미 추론하기 / 전개 방식과 구조 파악 / 적절한 듣기·읽기 전략 적용',
      attitude: '다양한 관점과 의견에 대한 포용적 태도 / 목적과 흥미를 가지고 자발적으로 자료를 찾아 읽는 태도',
    },
  },
  {
    id: 'high-rec-culture',
    schoolLevel: 'high',
    domain: 'reception',
    sourceRef: '고등학교 공통영어1·2 부록 1 (p.101)',
    coreIdea2022:
      '[이해] 배경지식을 활용하여 다양한 말이나 글의 맥락적 의미를 파악하는 활동은 소통과 새로운 지식 정보를 습득하는 바탕이 된다.',
    coreConcepts: ['문화', '의미'],
    reconstructedCoreIdea: '해당 문화에 대한 풍부한 배경지식이 있으면 의미를 더 정교하고 정확하게 이해할 수 있다.',
    essentialQuestions: {
      factual: '의미 전달에 영향을 주는 문화의 요소는 어떤 것이 있을까?',
      conceptual: '언어와 문화는 서로 어떤 관계에 있는가?',
      debatable: '문화 이해는 언어 학습에 반드시 필요한가? 문화적 배경에 따른 의미 차이는 세계화 시대에 문제일까, 기회일까?',
    },
    contentElements: {
      knowledge: '[언어·맥락] 우리 문화와 타 문화의 생활 양식·문화 예술을 다룬 다양한 갈래의 담화와 글',
      process: '일이나 사건의 원인과 결과 파악하기 / 기분·감정 및 의도·목적 추론하기',
      attitude: '다양한 관점과 의견에 대한 포용적 태도 / 타인의 의견이나 느낌을 공감하고 자신을 돌아보는 성찰적 태도',
    },
  },
  {
    id: 'high-prod-form',
    schoolLevel: 'high',
    domain: 'production',
    sourceRef: '고등학교 공통영어1·2 부록 1 (p.101)',
    coreIdea2022:
      '[표현] 다양한 말하기 또는 쓰기 전략의 활용은 표현 내용을 효과적으로 전달하거나 공유할 수 있도록 한다.',
    coreConcepts: ['목적', '맥락', '유형', '의미'],
    reconstructedCoreIdea: '목적과 맥락에 알맞은 유형을 선택하여 내용을 조직하면 의미를 더 효과적으로 전달할 수 있다.',
    essentialQuestions: {
      factual: '이 유형의 글(또는 담화)은 어떤 구조와 구성요소를 지니는가?',
      conceptual: '글을 잘 쓰는(말하는) 사람은 어떻게 독자·청중의 관심을 사로잡고 유지하는가?',
      debatable: '맥락에 따른 유형 선택은 의미의 효과적인 전달에 영향을 미치는 결정적 요인이 될 수 있는가?',
    },
    contentElements: {
      knowledge: '[언어·맥락] 목적별 텍스트 갈래(안내·보고·기사·광고·논설·연설·에세이), 담화표지 및 조직 구조',
      process: '소통의 목적에 맞게 말하거나 쓰기 / 적절한 말하기 또는 쓰기 전략 적용하기',
      attitude: '자신의 생각이나 감정을 자신감 있게 표현하며 소통에 적극적으로 참여하는 태도',
    },
  },
  {
    id: 'high-prod-audience',
    schoolLevel: 'high',
    domain: 'production',
    sourceRef: '고등학교 공통영어1·2 본문 (p.19, 32) & 부록 1 (p.102)',
    coreIdea2022:
      '[표현] 목적과 맥락에 맞게 자신의 생각이나 감정을 표현하거나 전달하는 활동은 자신과 타인을 이해하고 서로 소통하며 배우는 삶의 바탕이 된다.',
    coreConcepts: ['의사소통', '목적', '대상', '맥락', '의미'],
    reconstructedCoreIdea: '효과적인 의사소통은 목적, 대상, 맥락을 고려하여 의미를 전달함으로써 이루어진다.',
    essentialQuestions: {
      factual: '이 글(발화)의 대상과 목적을 고려할 때 어떤 어조와 격식을 사용해야 하는가?',
      conceptual: '텍스트의 목적은 표현 전략에 어떤 영향을 줄까? 효과적인 의사소통을 위해 무엇을 고려해야 하는가?',
      debatable: '어법은 반드시 정확하게 사용해야 하는가?',
    },
    contentElements: {
      knowledge: '[언어·맥락] 다양한 단어·어구·문장 구조, 의사소통 기능, 의견 전달·교환이나 주장 목적의 말이나 글, 격식(formality)과 어조(tone)',
      process: '의견이나 감정 및 감상 표현하기 / 어휘나 표현 점검하기 / 소통의 목적에 맞게 말하거나 쓰기',
      attitude: '배경이나 관점이 다른 청자·독자와 열린 마음으로 소통하는 태도 / 올바른 언어 사용 자세 및 정보 윤리 실천 의식',
    },
  },
];

export const CURRICULUM_TOPICS_BYULPYO1 = [
  { id: 't1', category: '개인생활', items: '취미·여가·여행·운동, 건강·영양 관리, 개인 일상·관심사' },
  { id: 't2', category: '가정생활', items: '의복·음식·주거, 명절·가족 행사·가정 일상' },
  { id: 't3', category: '학교생활', items: '학교 활동·학습 방법, 교우 관계, 진로·진학 탐색' },
  { id: 't4', category: '사회생활', items: '일·직업 윤리, 온라인·소셜 미디어 소통, 지역·사회적 행사' },
  { id: 't5', category: '문화', items: '우리 문화 소개, 세대·문화권 간 차이, 세계 의식주·예술·전통·문화 교류' },
  { id: 't6', category: '민주시민', items: '배려·봉사·인권·양성평등·평화, 미디어 리터러시, 사회 현안과 세계시민 참여' },
  { id: 't7', category: '생태전환', items: '자연환경과 생태 윤리, 기후변화·생태계 탐구, 지속가능한 생태전환 실천' },
  { id: 't8', category: '디지털·AI', items: '디지털 기술 활용, 온라인 협업, 정보 수집·분석·생성, 디지털·AI 정보 윤리' },
  { id: 't9', category: '일반교양', items: '생활·재난 안전, 자연 현상, 인문·사회·과학·예술 학문 소양 및 창의적 상상력' },
];

export const COMMUNICATIVE_FUNCTIONS_BYULPYO2 = [
  {
    area: 'Ⅰ. 정보 전달',
    items: [
      '개인·사물·장소·인물 묘사하기',
      '습관·일과·경험·사건 진술 및 보고하기',
      '사실 확인·상술·수정하기',
      '질문하고 답하기',
    ],
  },
  {
    area: 'Ⅱ. 태도 및 의견',
    items: [
      '동의·이의 제기 및 의견 묻기',
      '확실성·가능성·의무·허가 표현하기',
      '희망·계획·의도 표현하기',
      '감정·공감·위로·만족 표현하기',
      '제안·권유·충고·설득하기',
    ],
  },
  {
    area: 'Ⅲ. 담화와 글 구성·소통 개선',
    items: [
      '대화·발표 시작 및 주제 소개하기',
      '예시 들기·열거하기·강조하기·정의하기',
      '요약하기 및 마무리하기',
      '반복·확인·설명 요청 및 이해 점검하기(의미 협상)',
    ],
  },
];

export const RECOMMENDED_GRAMMAR_BYULPYO4: Record<SchoolLevel, string[]> = {
  middle: [
    '5형식 문장 및 수여동사 (give/make/elect)',
    '사역동사(make/have/let) · 지각동사 구문',
    '현재완료 · 현재완료진행 · 과거완료',
    '조동사 (should/must/had better/used to)',
    '수동태 (조동사 수동태 포함)',
    'to부정사 (명사·형용사·부사적 용법, 의미상 주어, enough/too)',
    '동명사 및 주요 관용 표현',
    '관계대명사(who/which/that/whose/what) · 관계부사',
    '간접의문문 및 명사절 접속사(that/if/whether)',
    '비교급 · 최상급 · 원급 (The 비교급, the 비교급)',
    '가정법 과거 (If I were ~, I wish ~)',
    '분사(현재분사·과거분사 후치수식) 및 기초 분사구문',
  ],
  high: [
    '미래완료 (will have p.p.) 및 완료부정사 (to have p.p.)',
    '동명사의 의미상 주어 및 관용 표현 (It goes without saying that ~)',
    '화법 전환 및 시제 일치 (Direct / Indirect Speech)',
    '조건 부사절 심화 (unless, in case, on condition that, provided that)',
    '가정법 과거완료 · 혼합가정법 · If 생략 도치 · Without/But for 구문',
    '제안·주장·요구 당위절 (suggest that S (should) V)',
    '조동사 + have p.p. (must/may/should/cannot have p.p.)',
    '전치사 + 관계대명사 (in which) · 계속적 용법 · 복합관계사 (whoever)',
    '독립분사구문 · 완료분사구문 · with + 목적어 + 분사 부대상황',
    '태도 표지 (Stance Markers: Frankly speaking, To be sure 등)',
    '부정어·부사구 도치 (Not a word did he say) 및 생략(Ellipsis)',
    'It ~ that 강조구문 · 선행사 포함 관계절(What절) · 동격 that절',
    '완료/미래완료 수동태 및 지각·사역동사의 수동태 (be seen/made to V)',
  ],
};

export const LANGUAGE_STRATEGIES = {
  listening: '전(상황·목적 확인, 예상 질문) → 중(메모·핵심어·비언어 단서 주목) → 후(핵심 정보 정리·요약)',
  reading: '전(구조·제목 보고 예측, 배경지식 활성화) → 중(담화표지 주의, 문맥 속 어휘 추측) → 후(도식 조직자 구조화, 삶과 연결)',
  speaking: '전(청중·목적 고려 발표 메모·매체 계획) → 중(의미 협상, 우회 표현, 핵심어 반복, 비언어 단서 조절) → 후(녹음·점검표 성찰, 피드백 반영)',
  writing: '전(대상·목적·갈래·격식 선정, 글감 조직) → 중(담화표지·응집성·다양한 구문으로 초고 작성) → 후(점검표·동료/교사 피드백 반영 Revising & Editing)',
  metacognitive: '어근·접사 파생 지식 및 사전 활용 전략 / 청자·독자·화자·필자로서 강약점 성찰 및 전략 조정',
};

export const LEARNING_SKILLS_5 = [
  { name: '사고 기능', desc: '논리적 구조 분석, 사실과 의견 구분, 다양한 관점 비교·종합·일반화' },
  { name: '정보처리 기능', desc: '영어 자료 검색·선별, 출처의 공신력 판단, 올바른 인용·요약·재진술(정보 윤리)' },
  { name: '의사소통 기능', desc: '청중·목적·문화적 맥락을 고려한 의미 협상, 논리적 발표·토론·글쓰기, 비언어 단서 활용' },
  { name: '자기관리 기능', desc: '단기·장기 학습 목표 및 일정 관리, 오류 성찰, 말하기·쓰기 불안 극복 및 회복탄력성' },
  { name: '공동체 기능', desc: '타문화 존중, 짝·모둠 협력 과제 수행, 건설적 동료 피드백 주고받기' },
];

export const TASK_DESIGN_FRAMEWORKS = [
  {
    id: 'grasps',
    name: 'GRASPS 모형 (실제적 수행과제)',
    summary: 'Goal(목표) · Role(역할) · Audience(청중/독자) · Situation(실제 상황) · Product(산출물/발표) · Standards(성공 기준)',
    template:
      '[Goal 목표] \n[Role 나의 역할] \n[Audience 예상 독자/청중] \n[Situation 실제 맥락·상황] \n[Product/Performance 산출물·발화 갈래] \n[Standards 핵심 성공 기준] ',
  },
  {
    id: 'rafts',
    name: 'RAFTs 모형 (맥락 기반 쓰기·말하기)',
    summary: 'Role(화자/필자 역할) · Audience(청자/독자) · Format(글·말의 갈래) · Topic(주제 및 소통 목적)',
    template:
      '[Role 역할] \n[Audience 대상(독자/청중)] \n[Format 갈래(에세이/편지/안내문/발표 등) 및 격식·어조] \n[Topic & Purpose 주제 및 의사소통 목적] ',
  },
  {
    id: 'tap_oreo',
    name: 'T.A.P. + OREO 논리 구조형',
    summary: 'Text type(갈래) · Audience(대상) · Purpose(목적) 분석 후 Opinion-Reason-Example-Opinion 전개',
    template:
      '[T.A.P. 조건] 갈래(Text type):  / 대상(Audience):  / 목적(Purpose): \n[구성 조건 (OREO)] 도입(의견·주장 제시) → 본론(근거 및 구체적 사례·자료 인용) → 결론(주장 재강조 및 제언)',
  },
];

export const DOMAIN_LABELS: Record<LanguageDomain, { label: string; sub: string }> = {
  reception: { label: '이해 (Reception)', sub: '듣기 · 읽기 · 보기(viewing)' },
  production: { label: '표현 (Production)', sub: '말하기 · 쓰기 · 제시하기(presenting)' },
  integrated: { label: '이해·표현 통합', sub: '듣기·읽기 기반 말하기/쓰기 통합 수행' },
};

export const FORMAT_LABELS: Record<AssessmentFormat, { label: string; sub: string }> = {
  written: { label: '서답형(서논술형) 평가', sub: '쓰기·읽기 기반 서술형/논술형 수행 과제' },
  oral: { label: '구술형 평가', sub: '말하기·듣기·상호작용 기반 개인/모둠 구술·발표·토론' },
};

const MIDDLE_STANDARDS: AchievementStandard[] = [
  // 이해 영역
  { code: '[9영01-01]', domain: 'reception', text: '단어, 어구, 문장을 듣고 연음이나 축약된 소리를 식별한다.', concepts: ['의미'], category: '지식·이해' },
  { code: '[9영01-02]', domain: 'reception', text: '친숙한 주제에 관한 담화나 글에서 세부 정보를 파악한다.', concepts: ['의미'], category: '지식·이해' },
  { code: '[9영01-03]', domain: 'reception', text: '친숙한 주제에 관한 담화나 글의 중심 내용을 파악한다.', concepts: ['의미'], category: '지식·이해' },
  { code: '[9영01-04]', domain: 'reception', text: '친숙한 주제에 관한 담화나 글에서 일이나 사건의 논리적 관계를 파악한다.', concepts: ['맥락', '구조'], category: '지식·이해' },
  { code: '[9영01-05]', domain: 'reception', text: '친숙한 주제에 관한 담화나 글에서 인물의 기분이나 감정을 추론한다.', concepts: ['맥락'], category: '지식·이해' },
  { code: '[9영01-06]', domain: 'reception', text: '친숙한 주제에 관한 담화나 글에서 화자나 필자의 의도나 목적을 추론한다.', concepts: ['맥락'], category: '지식·이해' },
  { code: '[9영01-07]', domain: 'reception', text: '단어, 어구, 문장의 함축적 의미를 추론한다.', concepts: ['의미'], category: '지식·이해' },
  { code: '[9영01-08]', domain: 'reception', text: '적절한 전략을 활용하여 다양한 매체로 표현된 담화나 글을 듣거나 읽는다.', concepts: ['전략'], category: '과정·기능' },
  { code: '[9영01-09]', domain: 'reception', text: '다양한 관점을 존중하는 태도로 듣거나 읽는다.', concepts: ['문화'], category: '가치·태도' },
  { code: '[9영01-10]', domain: 'reception', text: '자신의 관심사에 관한 다양한 담화나 글을 선택하여 적극적으로 듣거나 읽는다.', concepts: ['의사소통'], category: '가치·태도' },
  // 표현 영역
  { code: '[9영02-01]', domain: 'production', text: '연음이나 축약된 소리를 활용하여 단어, 어구, 문장을 말한다.', concepts: ['의미', '구조'], category: '지식·이해' },
  { code: '[9영02-02]', domain: 'production', text: '대상이나 인물의 감정을 묘사한다.', concepts: ['의미', '맥락'], category: '지식·이해' },
  { code: '[9영02-03]', domain: 'production', text: '친숙한 주제에 관해 사실적 정보를 설명한다.', concepts: ['의미', '구조', '유형'], category: '지식·이해' },
  { code: '[9영02-04]', domain: 'production', text: '친숙한 주제에 관해 경험이나 계획을 설명한다.', concepts: ['의미', '맥락', '구조'], category: '지식·이해' },
  { code: '[9영02-05]', domain: 'production', text: '친숙한 주제에 관해 일이나 사건의 논리적 관계를 설명한다.', concepts: ['구조', '맥락'], category: '지식·이해' },
  { code: '[9영02-06]', domain: 'production', text: '친숙한 주제에 관해 자신의 의견을 주장한다.', concepts: ['의미', '맥락', '유형'], category: '지식·이해' },
  { code: '[9영02-07]', domain: 'production', text: '친숙한 주제에 관해 듣거나 읽고 내용을 요약한다.', concepts: ['의미', '구조'], category: '지식·이해' },
  { code: '[9영02-08]', domain: 'production', text: '간단한 일기, 편지, 이메일 등의 글을 쓴다.', concepts: ['유형', '맥락', '구조'], category: '지식·이해' },
  { code: '[9영02-09]', domain: 'production', text: '적절한 매체를 활용하여 정보 윤리를 준수하며 말하거나 쓴다.', concepts: ['전략'], category: '과정·기능' },
  { code: '[9영02-10]', domain: 'production', text: '적절한 전략을 활용하여 상황이나 목적에 맞게 말하거나 쓴다.', concepts: ['전략', '맥락'], category: '과정·기능' },
  { code: '[9영02-11]', domain: 'production', text: '상대방을 배려하는 태도로 말하거나 쓴다.', concepts: ['의사소통', '문화'], category: '가치·태도' },
];

const HIGH_COMMON1_STANDARDS: AchievementStandard[] = [
  // 이해 영역
  { code: '[10공영1-01-01]', domain: 'reception', text: '말이나 글에 포함된 세부 정보를 파악한다.', concepts: ['의미'], category: '지식·이해' },
  { code: '[10공영1-01-02]', domain: 'reception', text: '말이나 글의 주제나 요지를 파악한다.', concepts: ['의미'], category: '지식·이해' },
  { code: '[10공영1-01-03]', domain: 'reception', text: '말이나 글의 분위기나 화자나 인물의 심정 및 의도 등을 추론한다.', concepts: ['맥락', '목적'], category: '지식·이해' },
  { code: '[10공영1-01-04]', domain: 'reception', text: '말이나 글에 나타난 일이나 사건의 논리적 관계를 파악한다.', concepts: ['구조', '연결'], category: '지식·이해' },
  { code: '[10공영1-01-05]', domain: 'reception', text: '말이나 글에 포함된 표현의 함축적 의미를 추론한다.', concepts: ['의미', '맥락'], category: '지식·이해' },
  { code: '[10공영1-01-06]', domain: 'reception', text: '말이나 글의 전개 방식이나 구조를 파악한다.', concepts: ['구조', '유형'], category: '지식·이해' },
  { code: '[10공영1-01-07]', domain: 'reception', text: '말이나 글의 이해를 위한 적절한 전략을 적용한다.', concepts: ['전략'], category: '과정·기능' },
  { code: '[10공영1-01-08]', domain: 'reception', text: '말이나 글에 나타난 다양한 관점이나 의견을 포용적인 태도로 분석한다.', concepts: ['문화', '대상'], category: '가치·태도' },
  // 표현 영역
  { code: '[10공영1-02-01]', domain: 'production', text: '실물, 그림, 사진, 도표 등을 활용하여 내용을 설명한다.', concepts: ['의미', '유형'], category: '지식·이해' },
  { code: '[10공영1-02-02]', domain: 'production', text: '사실적 정보나 지식을 말이나 글로 전달한다.', concepts: ['의미', '구조'], category: '지식·이해' },
  { code: '[10공영1-02-03]', domain: 'production', text: '경험이나 계획 등을 말하거나 기술한다.', concepts: ['맥락', '구조'], category: '지식·이해' },
  { code: '[10공영1-02-04]', domain: 'production', text: '자신의 생각이나 의견, 감정, 감상 등을 표현한다.', concepts: ['의사소통', '목적', '대상'], category: '지식·이해' },
  { code: '[10공영1-02-05]', domain: 'production', text: '듣거나 읽은 내용을 요약하여 말하거나 기술한다.', concepts: ['의미', '구조'], category: '과정·기능' },
  { code: '[10공영1-02-06]', domain: 'production', text: '어휘나 표현을 점검하여 내용을 명확하게 전달한다.', concepts: ['구조', '전략'], category: '과정·기능' },
  { code: '[10공영1-02-07]', domain: 'production', text: '적절한 전략과 다양한 매체를 활용하여 상황과 목적에 맞게 말하거나 쓴다.', concepts: ['전략', '목적', '유형'], category: '과정·기능' },
  { code: '[10공영1-02-08]', domain: 'production', text: '상대방의 생각이나 관점을 존중하고 언어 예절을 갖추어 표현한다.', concepts: ['대상', '문화'], category: '가치·태도' },
];

const HIGH_COMMON2_STANDARDS: AchievementStandard[] = [
  // 이해 영역
  { code: '[10공영2-01-01]', domain: 'reception', text: '말이나 글에 포함된 세부 정보를 파악한다.', concepts: ['의미'], category: '지식·이해' },
  { code: '[10공영2-01-02]', domain: 'reception', text: '말이나 글의 주제나 요지를 파악한다.', concepts: ['의미'], category: '지식·이해' },
  { code: '[10공영2-01-03]', domain: 'reception', text: '말이나 글의 분위기나 화자나 인물의 심정 및 의도 등을 추론한다.', concepts: ['맥락', '목적'], category: '지식·이해' },
  { code: '[10공영2-01-04]', domain: 'reception', text: '말이나 글에 나타난 일이나 사건의 논리적 관계를 파악한다.', concepts: ['구조', '연결'], category: '지식·이해' },
  { code: '[10공영2-01-05]', domain: 'reception', text: '말이나 글에 포함된 표현의 함축적 의미를 추론한다.', concepts: ['의미', '맥락'], category: '지식·이해' },
  { code: '[10공영2-01-06]', domain: 'reception', text: '말이나 글의 전개 방식이나 구조를 파악한다.', concepts: ['구조', '유형'], category: '지식·이해' },
  { code: '[10공영2-01-07]', domain: 'reception', text: '다양한 매체의 말이나 글을 비판적으로 이해한다.', concepts: ['맥락', '연결', '문화'], category: '과정·기능' },
  { code: '[10공영2-01-08]', domain: 'reception', text: '말이나 글의 이해를 위한 적절한 전략을 적용한다.', concepts: ['전략'], category: '과정·기능' },
  // 표현 영역
  { code: '[10공영2-02-01]', domain: 'production', text: '실물, 그림, 사진, 도표 등을 활용하여 내용을 설명한다.', concepts: ['의미', '유형'], category: '지식·이해' },
  { code: '[10공영2-02-02]', domain: 'production', text: '사실적 정보나 지식을 말이나 글로 전달한다.', concepts: ['의미', '구조'], category: '지식·이해' },
  { code: '[10공영2-02-03]', domain: 'production', text: '경험이나 계획 등을 말하거나 기술한다.', concepts: ['맥락', '구조'], category: '지식·이해' },
  { code: '[10공영2-02-04]', domain: 'production', text: '자신의 생각이나 의견, 감정, 감상 등을 표현한다.', concepts: ['의사소통', '목적', '대상'], category: '지식·이해' },
  { code: '[10공영2-02-05]', domain: 'production', text: '듣거나 읽은 내용을 요약하여 말하거나 기술한다.', concepts: ['의미', '구조'], category: '과정·기능' },
  { code: '[10공영2-02-06]', domain: 'production', text: '다양한 소통의 목적에 맞게 말하거나 글로 표현한다.', concepts: ['목적', '유형', '맥락'], category: '지식·이해' },
  { code: '[10공영2-02-07]', domain: 'production', text: '어휘나 표현을 점검하여 내용을 명확하게 전달한다.', concepts: ['구조', '전략'], category: '과정·기능' },
  { code: '[10공영2-02-08]', domain: 'production', text: '적절한 전략과 다양한 매체를 활용하여 상황과 목적에 맞게 말하거나 쓴다.', concepts: ['전략', '목적', '유형'], category: '과정·기능' },
  { code: '[10공영2-02-09]', domain: 'production', text: '다른 사람과 의견을 조율하며 문제 해결을 위해 협력한다.', concepts: ['의사소통', '연결', '문화'], category: '가치·태도' },
];

const HIGH_COMMAND_TERMS: CommandTermInfo[] = [
  { term: '묘사하다', en: 'describe', definition: '사람, 장소, 감정, 사건 등을 구체적으로 생생하게 말이나 글로 표현하다.' },
  { term: '분석하다', en: 'analyze', definition: '말이나 글을 구성요소로 나누고 관계·기능을 체계적으로 검토하여 구조나 의미를 밝혀내다.' },
  { term: '상호작용하다', en: 'interact', definition: '두 사람 이상이 의미를 주고받으며 상대방의 반응에 따라 행동이나 표현을 조정하며 함께 의미를 구성하다.' },
  { term: '설명하다', en: 'explain', definition: '개념, 현상, 이유 등을 자세히 풀어 말하다.' },
  { term: '요약하다', en: 'summarize', definition: '말이나 글의 핵심 내용을 짧고 간결하게 정리하다.' },
  { term: '전달하다', en: 'communicate', definition: '정보나 생각을 말, 글, 신체 움직임, 시각적 자료 등을 활용해 체계적으로 조직하여 청중이나 독자와 공유하다.' },
  { term: '조직하다', en: 'organize', definition: '정보나 생각을 적절하거나 체계적인 순서로 만들어 텍스트에 구조를 부여하다.' },
  { term: '주장하다', en: 'argue', definition: '자신의 생각이나 입장을 분명하게 말하고, 그것을 뒷받침하는 근거를 제시하다.' },
  { term: '추론하다', en: 'infer', definition: '겉으로 드러나지 않은 정보를 글이나 말의 단서를 통해 짐작하거나 판단하다.' },
  { term: '파악하다', en: 'identify', definition: '여러 가능성 중에서 하나의 답을 구하거나 다른 것과 구별되는 사실·특징을 인식하고 간략히 진술하다.' },
  { term: '활용하다', en: 'use', definition: '지식이나 기능을 새로운 상황이나 과제에 적절히 적용하여 문제를 해결하거나 의미를 구성하다.' },
];

export const CURRICULUM_SUBJECTS: Record<CurriculumSubjectId, CurriculumSubjectMeta> = {
  middle_english: {
    id: 'middle_english',
    schoolLevel: 'middle',
    schoolLabel: '중학교',
    name: '중학교 영어',
    noticeRef: '대구광역시교육청 고시 제2026-3호 【별책 8】',
    vocabGuideline: '기본 어휘 1,500단어 이내 (기본 어휘 목록 90% 이상 권장 · 36개 파생 접사 포함)',
    defaultGrade: '1학년',
    coreConcepts: ['의사소통', '의미', '맥락', '유형', '구조', '전략', '문화'],
    commandTerms: [
      { term: '파악하다', en: 'identify', definition: '글이나 말에 담긴 정보, 의미, 의도, 구조, 논리적 관계 등을 분석하여 정확히 인식하다.' },
      { term: '분석하다', en: 'analyze', definition: '말이나 글을 구성요소로 나누고 그 사이의 관계나 기능을 체계적으로 검토하여 의미나 특성을 밝혀내다.' },
      { term: '조직하다', en: 'organize', definition: '아이디어나 정보를 적절하거나 체계적인 순서로 만들다.' },
      { term: '제시하다', en: 'present', definition: '정보, 생각, 감정, 주장 등을 묘사·설명·주장하며 말이나 글, 시각 자료로 체계적으로 전달하다.' },
      { term: '묘사하다', en: 'describe', definition: '제시하다의 하위 수행: 사람, 사물, 장소, 감정 등을 구체적으로 표현하다.' },
      { term: '설명하다', en: 'explain', definition: '제시하다의 하위 수행: 사실적 정보, 방법·절차, 경험·계획, 인과 관계를 풀어 전달하다.' },
      { term: '주장하다', en: 'argue', definition: '제시하다의 하위 수행: 친숙한 주제에 관해 자신의 생각과 근거를 분명히 제시하다.' },
      { term: '요약하다', en: 'summarize', definition: '말이나 글의 핵심 내용을 짧고 간결하게 정리하다.' },
      { term: '활용하다', en: 'use', definition: '지식이나 기능을 새로운 상황이나 과제에 적절히 적용하여 문제를 해결하거나 의미를 구성하다.' },
    ],
    standards: MIDDLE_STANDARDS,
  },
  high_common1: {
    id: 'high_common1',
    schoolLevel: 'high',
    schoolLabel: '고등학교',
    name: '공통영어1',
    noticeRef: '대구광역시교육청 고시 제2026-4호 【별책 7】',
    vocabGuideline: '공통영어 1·2 합본 1,800단어 이내 (기본 어휘 목록 90% 이상 권장 · 36개 파생 접사 포함)',
    defaultGrade: '1학년',
    coreConcepts: ['의사소통', '의미', '맥락', '대상', '목적', '유형', '구조', '문화', '전략', '연결'],
    commandTerms: HIGH_COMMAND_TERMS,
    standards: HIGH_COMMON1_STANDARDS,
  },
  high_common2: {
    id: 'high_common2',
    schoolLevel: 'high',
    schoolLabel: '고등학교',
    name: '공통영어2',
    noticeRef: '대구광역시교육청 고시 제2026-4호 【별책 7】',
    vocabGuideline: '공통영어 1·2 합본 1,800단어 이내 (기본 어휘 목록 90% 이상 권장 · 36개 파생 접사 포함)',
    defaultGrade: '1학년',
    coreConcepts: ['의사소통', '의미', '맥락', '대상', '목적', '유형', '구조', '문화', '전략', '연결'],
    commandTerms: HIGH_COMMAND_TERMS,
    standards: HIGH_COMMON2_STANDARDS,
  },
};

export function computeDefaultLevelScores(points: number): [number, number, number, number] {
  const max = Math.max(4, Math.round(points));
  const l1 = max;
  const l2 = Math.max(3, Math.round(max * 0.75));
  const l3 = Math.max(2, Math.round(max * 0.5));
  const l4 = Math.max(1, Math.round(max * 0.25));
  return [l1, l2, l3, l4];
}

export const DEFAULT_AI_USAGE_POLICY = {
  allowed: '어휘 선택을 위한 유의어 사전 활용, 작성 문장의 문법·철자 및 구두점 교정 참고',
  prohibited: 'AI를 활용한 전체 본문/발표 원고 자동 생성, 타인 아이디어 및 구조의 무단 복제(표절)',
};

export function buildDefaultAssessmentPurpose(subjectName: string): string {
  return [
    `가. ${subjectName} 과목의 성취기준과 핵심 아이디어를 바탕으로, 실제 삶과 연계된 맥락에서 영어를 이해하고 표현하는 능력을 종합적으로 평가한다.`,
    '나. 단편적 지식이나 단순 암기 위주의 평가를 지양하고, 목적·대상·맥락에 적합한 텍스트(글·말·멀티모달 자료)를 기획하고 표현하는 수행 능력을 직접 평가한다.',
    '다. 학습 과정과 결과에 대한 개별화된 피드백·자기평가·동료평가를 통해 학생 스스로 언어 능력 발달을 성찰하고 학습 전략을 조정하도록 지원한다.',
    '라. 핵심 질문을 바탕으로 개념적 사고력과 문제 해결력을 발휘하는 과정 중심 평가를 운영하며, 수업 중 배울 기회를 충분히 제공한 내용과 기능만을 평가한다.',
    '마. 4수준 채점 기준표와 예시 답안을 사전에 안내하고, 교과협의회 공동 채점 및 내부 표준화를 통해 평가의 신뢰도와 공정성을 확보한다.',
    '바. 평가 전 과정에서 정보 윤리 및 학업 윤리(출처 표기, 표절 금지)를 지도하며, AI 도구는 교사가 사전 안내한 허용 범위 내에서만 활용하도록 한다.',
    '사. 학생의 수준과 특성을 고려하여 세부 주제나 표현 매체 선택권을 부여하고 맞춤형 보충 자료·문장 틀을 제공하는 등 모두의 성장을 지원한다.',
  ].join('\n');
}

export function buildDefaultAbsenteeNotes(taskTitle: string): string {
  const title = taskTitle.trim() || '수행평가 영역';
  return [
    '가. 수행평가 영역별 결시생 및 전·편입생 성적은 다음에 따라 처리한다.',
    `1) ${title}`,
    '  가) 결시생: 추가 응시 기회를 제공하여 점수를 산출함. 장기 결석 등으로 인해 수행평가에 참여하지 않을 경우, 관련 평가요소 최하점의 40%를 부여함.',
    '  나) 전·편입생: 추가 응시 기회를 제공하여 점수를 산출함. 수행평가에 참여하지 않을 경우, 관련 평가요소 최하점의 40%를 부여함. (단, 원적교에서 실시한 수행평가가 있는 전입생의 경우 본교의 수행평가 영역과 일치하거나 유사할 경우 그대로 인정할 수 있음.)',
    '나. 건강장애로 인한 병원학교 및 원격수업 등으로 수행평가에 참여하기 어려운 경우에는 동일 과제나 대체 과제를 제시(이메일 또는 우편송부 등)한다. 미제출 시 영역별 최하점의 40%를 부여한다.',
    '다. 지체장애, 감각장애(시각, 청각) 학생의 수행평가는 평가의 본래 목적을 해치지 않는 범위 내에서 장애 특성에 맞게 조정하여 개별 수행 과제를 부여한다. 과제의 제시 형태 및 반응 형태, 평가 시간, 평가 환경 등을 조정하여 학생이 장애로 인한 불이익을 당하지 않도록 한다.',
    '라. 수행평가의 전 과정에서 학업윤리를 준수하고, 다음 사항은 부정행위로 처리한다.',
    '  1) 표절 및 AI 도구 부정 사용',
    '  2) 공모 및 담합',
    '  3) 자신의 작품 재사용',
    '마. 위 조항을 적용하기 어려운 경우에는 학업성적관리규정에 준하거나 학업성적관리위원회 심의를 거쳐 결정한다.',
  ].join('\n');
}

export function getGeneralRubricPreset(
  format: AssessmentFormat,
  schoolLevel: SchoolLevel
): RubricCriterion[] {
  if (format === 'oral') {
    return [
      {
        id: 'rub-oral-1',
        element: '내용 및 구성',
        points: 40,
        levelScores: [40, 30, 20, 10],
        veryHigh:
          '과제가 효과적으로 수행됨. 모든 내용이 주제와 관련이 있으며 충분한 세부사항을 제시하고, 도입-전개-마무리와 전환 표현을 통해 내용을 일관되게 분명하고 논리적으로 제시하여 전달이 잘 됨.',
        high: '과제가 대체로 효과적으로 수행됨. 내용이 대체로 주제와 관련이 있으며 세부사항을 비교적 충분히 제시하고, 내용을 비교적 분명하고 논리적으로 제시함.',
        medium:
          '과제가 부분적으로 수행됨. 내용의 일부가 주제와 관련이 있으며 세부사항을 일부 제시하고, 일부 내용이 논리적으로 제시됨.',
        low: '과제가 제한적으로 수행됨. 주제와 관련된 내용이나 세부사항이 매우 제한적으로 관찰되며, 내용이 분명하지 않고 논리적으로 구성되지 않아 전달에 어려움이 있음.',
      },
      {
        id: 'rub-oral-2',
        element: '언어 사용 (어휘·문법·발음·억양)',
        points: 30,
        levelScores: [30, 23, 15, 7],
        veryHigh:
          '언어를 상당히 정확하고 매우 효과적으로 사용함. 다양한 어휘와 문법 구조를 일관되게 적절히 사용하여 의사소통에 방해가 거의 없고, 발음과 억양(강약·높낮이·휴지)이 자연스러움.',
        high: '언어를 대체로 정확하고 효과적으로 사용함. 비교적 다양한 어휘와 문법 구조를 대체로 적절히 사용하며 일부 문법 오류가 있으나 의사소통에 방해가 크지 않고 발음·억양이 이해하기 쉬움.',
        medium:
          '언어를 부분적으로 정확하게 사용하며 기본적 의미 전달이 가능함. 기본 문법 구조는 대체로 정확하나 복잡한 구조나 발음·억양으로 인해 의사소통을 방해할 때가 있음.',
        low: '언어를 제한적으로 사용함. 일부 적절한 어휘와 기본적인 문법 구조를 주로 사용하며, 반복적 오류와 발음·억양 문제로 인해 내용 전달이 원활하지 않음.',
      },
      {
        id: 'rub-oral-3',
        element: '상호작용 능력',
        points: 30,
        levelScores: [30, 23, 15, 7],
        veryHigh:
          '내용 전달이나 상호작용이 일관되게 효과적으로 이루어짐. 청중·상대방에 적절하게 반응하며 상호작용을 능동적으로 이끌고, 상황과 목적에 적합한 자세·비언어적 표현·태도를 보임.',
        high: '내용 전달이나 상호작용이 대체로 효과적으로 이루어짐. 청중·상대방의 질문이나 반응에 비교적 적절하게 응대하며 상황과 목적에 대체로 적합한 태도와 격식을 유지함.',
        medium:
          '내용 전달이나 상호작용이 일부 효과적으로 이루어짐. 청중·상대방에 대체로 적절하게 반응하며 상호작용이 부분적으로 이루어지고, 의사소통을 크게 방해하지 않음.',
        low: '내용 전달이나 상호작용이 제한적으로 이루어짐. 청중·상대방에 대한 반응이 부적절하거나 상호작용이 단절되기도 하며, 상황·목적에 맞지 않는 태도로 의사소통에 어려움이 발생함.',
      },
    ];
  }

  return [
    {
      id: 'rub-writ-1',
      element: '내용 및 구성',
      points: 40,
      levelScores: [40, 30, 20, 10],
      veryHigh:
        '과제가 효과적으로 수행됨. 모든 내용이 주제와 관련이 있으며 충분한 세부 사항을 제시하고, 글의 갈래에 맞는 구조와 응집 장치를 사용해 일관되게 분명하고 논리적으로 조직함.',
      high: '과제가 대체로 수행됨. 내용이 대체로 주제와 관련이 있으며 세부 사항을 비교적 충분히 제시하고, 내용을 비교적 분명하고 논리적으로 제시함.',
      medium:
        '과제가 부분적으로 수행됨. 내용의 일부가 주제와 관련이 있으며 세부 사항을 일부 제시하고, 일부 내용이 논리적으로 제시됨.',
      low: '과제가 제한적으로 수행됨. 주제와 관련된 내용이나 세부 사항이 매우 제한적으로 관찰되며, 내용이 분명하지 않고 논리적으로 구성되지 않아 전달에 어려움이 있음.',
    },
    {
      id: 'rub-writ-2',
      element: '언어 사용 (어휘·문법·표기법)',
      points: 30,
      levelScores: [30, 23, 15, 7],
      veryHigh:
        '언어를 상당히 정확하고 매우 효과적으로 사용함. 다양한 어휘와 문법 구조를 일관되게 적절히 활용하고 영어 표기법(문단 형식, 문장부호, 띄어쓰기, 대소문자)을 정확하게 사용하여 의사소통에 방해가 거의 없음.',
      high: '언어를 대체로 정확하고 효과적으로 사용함. 비교적 다양한 어휘와 문법 구조를 대체로 적절히 사용하며 일부 오류가 있으나 의사소통에 방해가 크게 되지 않음.',
      medium:
        '언어를 부분적으로 정확하게 사용하며 기본적 의미 전달이 가능함. 기본 문법 구조는 대체로 정확하나 복잡한 구조에서는 의사소통을 방해하는 오류가 보임.',
      low: '언어를 제한적으로 사용함. 일부 적절한 어휘와 기본적인 문법 구조를 주로 사용하며, 잦은 오류로 인해 내용 전달에 어려움이 있음.',
    },
    {
      id: 'rub-writ-3',
      element: schoolLevel === 'high' ? '의사소통에 대한 개념적 이해' : '의사소통 맥락에 대한 이해',
      points: 30,
      levelScores: [30, 23, 15, 7],
      veryHigh:
        '글쓰기의 상황 및 목적에 대한 이해가 충분히 입증됨. 상황과 목적·대상에 가장 적합한 글의 갈래(text type)를 선정하고 과제가 요구하는 형식·격식(formality)·어조(tone)를 일관되게 사용함.',
      high: '글쓰기의 상황 및 목적에 대한 이해가 대체로 입증됨. 상황과 목적에 적합한 갈래를 선정하고 과제가 요구하는 형식·격식·어조를 대체로 적절히 사용함.',
      medium:
        '글쓰기의 상황 및 목적에 대한 이해가 어느 정도 입증됨. 상황과 목적에 어느 정도 적합한 갈래를 선정하고 과제가 요구하는 형식·격식·어조를 일부 사용함.',
      low: '글쓰기의 상황 및 목적에 대한 이해가 제한적임. 상황과 목적에 적합한 갈래를 선정하지 않았거나 형식·격식·어조가 대체로 과제에 맞지 않음.',
    },
  ];
}

export function getRubricPresetsFor(schoolLevel: SchoolLevel): RubricPresetOption[] {
  return [
    {
      id: `preset-writ-general-${schoolLevel}`,
      label:
        schoolLevel === 'high'
          ? '쓰기 일반적 채점 기준표 (3요소 · 부록 5 원문)'
          : '쓰기 일반적 채점 기준표 (3요소 · 부록 2 원문)',
      sourceRef:
        schoolLevel === 'high'
          ? '고등학교 공통영어1·2 부록 5 (p.109~110)'
          : '중학교 영어과 부록 2 (p.121~122)',
      format: 'written',
      schoolLevel,
      description: '내용 및 구성(40) + 언어 사용[표기법 포함](30) + 의사소통 맥락/개념적 이해[갈래·격식·어조](30)',
      criteria: getGeneralRubricPreset('written', schoolLevel),
    },
    {
      id: 'preset-writ-4elem',
      label: '표현(쓰기) 4요소 균등 채점 기준표 (어휘·언어형식·구성·전략)',
      sourceRef: '중학교 영어과 Ⅲ장 (p.32~33) & 부록 3 예시 (p.124)',
      format: 'written',
      schoolLevel: 'all',
      description: '다양한 어휘 활용(25) + 다양한 언어 형식 사용(25) + 구성 및 조직(25) + 전략 활용(25)',
      criteria: [
        {
          id: 'rub-w4-1',
          element: '다양한 어휘 활용',
          points: 25,
          levelScores: [25, 20, 15, 10],
          veryHigh: '과제 수행을 위해 다양하고 적절한 어휘를 정확하게 활용한다.',
          high: '과제 수행을 위해 다양하고 적절한 어휘를 대체로 정확하게 활용한다.',
          medium: '과제 수행을 위해 적절한 어휘를 부분적으로 활용한다.',
          low: '과제 수행을 위해 주어진 어휘를 제한적으로 활용한다.',
        },
        {
          id: 'rub-w4-2',
          element: '다양한 언어 형식 사용',
          points: 25,
          levelScores: [25, 20, 15, 10],
          veryHigh: '과제 수행을 위해 다양하고 적절한 언어 형식을 정확하게 활용한다.',
          high: '과제 수행을 위해 다양하고 적절한 언어 형식을 대체로 정확하게 활용한다.',
          medium: '과제 수행을 위해 적절한 언어 형식을 부분적으로 활용한다.',
          low: '과제 수행을 위해 제시된 언어 형식을 제한적으로 활용한다.',
        },
        {
          id: 'rub-w4-3',
          element: '구성 및 조직',
          points: 25,
          levelScores: [25, 20, 15, 10],
          veryHigh: '주제와 관련된 설명, 정보, 세부 사항을 충분하고 논리적으로 제시한다.',
          high: '주제와 관련된 설명, 정보, 세부 사항을 대체로 논리적으로 제시한다.',
          medium: '주제와 관련된 설명, 정보, 세부 사항을 부분적으로 제시한다.',
          low: '주제와 관련된 설명, 정보, 세부 사항을 제한적으로 제시한다.',
        },
        {
          id: 'rub-w4-4',
          element: '전략 활용',
          points: 25,
          levelScores: [25, 20, 15, 10],
          veryHigh: '의사소통의 맥락과 목적에 맞게 적절한 언어·사고·점검 전략을 다양하게 활용한다.',
          high: '의사소통의 맥락과 목적에 맞게 적절한 전략을 대체로 활용한다.',
          medium: '의사소통의 맥락과 목적에 맞게 전략을 부분적으로 활용한다.',
          low: '예시를 참고하여 전략을 제한적으로 활용한다.',
        },
      ],
    },
    {
      id: `preset-oral-general-${schoolLevel}`,
      label:
        schoolLevel === 'high'
          ? '말하기 일반적 채점 기준표 (3요소 · 부록 5 원문)'
          : '말하기 일반적 채점 기준표 (3요소 · 부록 2 원문)',
      sourceRef:
        schoolLevel === 'high'
          ? '고등학교 공통영어1·2 부록 5 (p.107~108)'
          : '중학교 영어과 부록 2 (p.119~120)',
      format: 'oral',
      schoolLevel,
      description: '내용 및 구성(40) + 언어 사용[발음·억양](30) + 상호작용 능력[질의응답·비언어 태도](30)',
      criteria: getGeneralRubricPreset('oral', schoolLevel),
    },
    {
      id: `preset-reception-${schoolLevel}`,
      label:
        schoolLevel === 'high'
          ? '이해(듣기·읽기) 영역 일반화 평가 기준 (4요소 · Ⅲ장 원문)'
          : '이해(듣기·읽기·보기) 영역 개념 기반 평가 기준 (4요소 · Ⅲ장 원문)',
      sourceRef:
        schoolLevel === 'high'
          ? '고등학교 공통영어1·2 Ⅲ. 교수·학습 평가 (p.27)'
          : '중학교 영어과 Ⅲ. 교수·학습 평가 (p.31~32)',
      format: 'reception',
      schoolLevel,
      description:
        schoolLevel === 'high'
          ? '핵심 정보 파악(25) + 내재적 정보 추론(25) + 구조와 언어 규범 분석(25) + 이해 전략 활용(25)'
          : '맥락 파악(25) + 의미 파악(25) + 구조 분석(25) + 이해 전략 활용(25)',
      criteria:
        schoolLevel === 'high'
          ? [
              {
                id: 'rub-rec-h1',
                element: '핵심 정보 파악',
                points: 25,
                levelScores: [25, 20, 15, 10],
                veryHigh: '말이나 글의 핵심 정보와 주제·요지를 정확하게 파악한다.',
                high: '말이나 글의 핵심 정보와 주제·요지를 대체로 정확하게 파악한다.',
                medium: '말이나 글의 핵심 정보와 주제·요지를 부분적으로 파악한다.',
                low: '말이나 글의 핵심 정보와 주제·요지를 제한적으로 파악한다.',
              },
              {
                id: 'rub-rec-h2',
                element: '내재적 정보 추론',
                points: 25,
                levelScores: [25, 20, 15, 10],
                veryHigh: '말이나 글의 분위기·심정·의도 및 함축적 의미를 정확하게 추론한다.',
                high: '말이나 글의 내재적 정보를 대체로 정확하게 추론한다.',
                medium: '말이나 글의 내재적 정보를 부분적으로 추론한다.',
                low: '말이나 글의 내재적 정보를 제한적으로 추론한다.',
              },
              {
                id: 'rub-rec-h3',
                element: '구조와 언어 규범 분석',
                points: 25,
                levelScores: [25, 20, 15, 10],
                veryHigh: '말이나 글의 논리적 전개 구조와 언어 규범을 정확하게 분석한다.',
                high: '말이나 글의 구조와 언어 규범을 대체로 정확하게 분석한다.',
                medium: '말이나 글의 구조와 언어 규범을 부분적으로 분석한다.',
                low: '말이나 글의 구조와 언어 규범을 제한적으로 분석한다.',
              },
              {
                id: 'rub-rec-h4',
                element: '이해를 위한 전략 활용',
                points: 25,
                levelScores: [25, 20, 15, 10],
                veryHigh: '말이나 글의 이해를 위해 다양한 듣기·읽기 전략을 능숙하게 활용한다.',
                high: '말이나 글의 이해를 위해 전략을 대체로 능숙하게 활용한다.',
                medium: '말이나 글의 이해를 위해 전략을 부분적으로 활용한다.',
                low: '말이나 글의 이해를 위해 전략을 제한적으로 활용한다.',
              },
            ]
          : [
              {
                id: 'rub-rec-m1',
                element: '맥락 파악',
                points: 25,
                levelScores: [25, 20, 15, 10],
                veryHigh: '말이나 글의 의사소통 상황·심정·의도 등 맥락을 정확하게 파악한다.',
                high: '말이나 글의 맥락을 대체로 정확하게 파악한다.',
                medium: '말이나 글의 맥락을 부분적으로 파악한다.',
                low: '말이나 글의 맥락을 제한적으로 파악한다.',
              },
              {
                id: 'rub-rec-m2',
                element: '의미 파악',
                points: 25,
                levelScores: [25, 20, 15, 10],
                veryHigh: '말이나 글의 세부 정보, 중심 내용, 함축적 의미를 정확하게 파악한다.',
                high: '말이나 글의 의미를 대체로 정확하게 파악한다.',
                medium: '말이나 글의 의미를 부분적으로 파악한다.',
                low: '말이나 글의 의미를 제한적으로 파악한다.',
              },
              {
                id: 'rub-rec-m3',
                element: '구조 분석',
                points: 25,
                levelScores: [25, 20, 15, 10],
                veryHigh: '말이나 글에 나타난 사건의 순서·인과 등 논리적 구조를 정확하게 분석한다.',
                high: '말이나 글의 구조를 대체로 정확하게 분석한다.',
                medium: '말이나 글의 구조를 부분적으로 분석한다.',
                low: '말이나 글의 구조를 제한적으로 분석한다.',
              },
              {
                id: 'rub-rec-m4',
                element: '이해를 위한 전략 활용',
                points: 25,
                levelScores: [25, 20, 15, 10],
                veryHigh: '말이나 글의 이해를 위해 적절한 전략을 다양하게 활용한다.',
                high: '말이나 글의 이해를 위해 전략을 대체로 활용한다.',
                medium: '말이나 글의 이해를 위해 전략을 부분적으로 활용한다.',
                low: '말이나 글의 이해를 위해 전략을 제한적으로 활용한다.',
              },
            ],
    },
  ];
}

export function createBlankTaskSection(
  format: AssessmentFormat,
  schoolLevel: SchoolLevel,
  ratio: string,
  period: string,
  rank: string
): PerformanceTaskSection {
  return {
    enabled: true,
    format,
    domain: format === 'oral' ? 'integrated' : 'production',
    title: '',
    unitName: '',
    reflectionRatio: ratio,
    assessmentPeriod: period,
    tieBreakerRank: rank,
    achievementCodes: [],
    coreIdeas2022: '',
    reconstructedCoreIdeas: '',
    essentialQuestions: {
      factual: '',
      conceptual: '',
      debatable: '',
    },
    contentElements: {
      knowledge: '',
      process: '',
      attitude: '',
    },
    taskDescription: '',
    taskSteps: '',
    aiUsagePolicy: { ...DEFAULT_AI_USAGE_POLICY },
    rubric: getGeneralRubricPreset(format, schoolLevel).map((r) => ({
      ...r,
      id: `${r.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    })),
  };
}

export const CURRICULUM_EXAMPLES: CurriculumExampleTemplate[] = [
  {
    id: 'ex-middle-written',
    label: '중학교 영어 · 서답형(서논술형) 공식 예시',
    badge: 'PDF 부록3 원문',
    sourceNote: '중학교 대구미래역량교육과정 영어과 (고시 제2026-3호) 부록 3 (p.123~128)',
    schoolLevel: 'middle',
    subjectId: 'middle_english',
    domain: 'production',
    format: 'written',
    plan: {
      schoolLevel: 'middle',
      subjectId: 'middle_english',
      schoolName: '대구미래중학교',
      grade: '1학년',
      domain: 'production',
      format: 'written',
      title: '여행 저널 작성하기',
      unitName: 'My Dream Trip',
      competencies: ['창의융합적 사고 역량', '공동체 역량'],
      coreConcepts: ['유형', '맥락', '구조', '전략', '문화'],
      commandTerms: ['설명하다', '제시하다', '활용하다'],
      achievementCodes: ['[9영02-03]', '[9영02-04]', '[9영02-09]', '[9영02-10]', '[9영02-11]'],
      coreIdeas2022:
        '[표현] 의사소통 목적과 상황에 맞게 적절한 매체를 활용하여 자신의 감정이나 의견을 담화나 글로 표현하는 능력을 함양한다.\n[표현] 적절한 사고 과정 및 전략을 활용하여 의미를 표현하거나 교환한다.',
      reconstructedCoreIdeas: '적절한 텍스트 유형으로 내용을 표현하기 위해서는 맥락에 대한 이해가 필요하다.',
      essentialQuestions: {
        factual: '텍스트 유형에는 어떤 종류가 있고, 각각 어떤 표현 방식을 사용하는가?',
        conceptual: '텍스트의 목적은 표현 전략에 어떤 영향을 줄까?',
        debatable: '특정한 목적을 위한 텍스트 유형은 항상 정해져 있을까?',
      },
      contentElements: {
        knowledge:
          '[언어] 이야기나 서사 및 운문(기행문) / 의사소통기능(장소·사물 묘사, 감정 표현) / 문법(동명사, 감각동사, There is/are, be going to, to부정사의 명사적 용법)\n[맥락] 문화 관련(다양한 문화권의 관습·규범·여행지·건축물), 언어적·비언어적 의사소통 방식',
        process: '일기·편지·이메일 등 쓰기 / 적절한 매체 활용하여 말하거나 쓰기 / 적절한 전략 활용하여 말하거나 쓰기',
        attitude: '상대방을 배려하여 쓰는 태도 / 정보 윤리를 준수하여 쓰는 태도',
      },
      taskDescription:
        '자신이 관심 있는 나라를 선정하여 여행 계획을 수립한 후, 예상 독자와 목적(T.A.P.)을 고려하여 그에 대한 여행 저널(Travel Journal)을 영어로 작성하기 (GRASPS 기반 실제적 맥락 과제)',
      taskSteps:
        '1) 여행 저널의 정의, 목적, 작성 시기에 따른 내용 분석\n2) 해당 나라의 문화를 반영하여 여행 책자를 디자인한 후, 예상 독자를 고려한 디자인 이유 설명\n3) 책자에 필요한 정보와 시각 자료를 수집한 후, 이를 설명하는 글 작성 (출처 APA 방식 표기)\n4) 작성한 글에 대한 언어적, 내용적 피드백 교환 및 최종 저널 완성',
      rubric: [
        {
          id: 'mw-1',
          element: '다양한 어휘 활용',
          points: 25,
          levelScores: [25, 20, 15, 10],
          veryHigh: '과제 수행(여행저널 작성)을 위해 다양하고 적절한 어휘를 정확하게 활용한다.',
          high: '과제 수행(여행저널 작성)을 위해 다양하고 적절한 어휘를 대체로 정확하게 활용한다.',
          medium: '과제 수행(여행 저널)을 위해 부분적으로 적절한 어휘를 활용한다.',
          low: '과제 수행(여행 저널)을 위해 주어진 어휘를 제한적으로 활용한다.',
        },
        {
          id: 'mw-2',
          element: '다양한 언어 형식 사용',
          points: 25,
          levelScores: [25, 20, 15, 10],
          veryHigh: '과제 수행(여행 저널)을 위해 다양하고 적절한 언어 형식을 정확하게 활용한다.',
          high: '과제 수행(여행 저널)을 위해 다양하고 적절한 언어 형식을 대체로 정확하게 활용한다.',
          medium: '과제 수행(여행 저널)을 위해 적절한 언어 형식을 부분적으로 활용한다.',
          low: '과제 수행(여행 저널)을 위해 (제시된) 언어 형식을 제한적으로 활용한다.',
        },
        {
          id: 'mw-3',
          element: '구성 및 조직',
          points: 25,
          levelScores: [25, 20, 15, 10],
          veryHigh: '주제와 관련된 설명, 정보, 세부 사항을 충분하고 논리적으로 제시한다.',
          high: '주제와 관련된 설명, 정보, 세부사항을 대체로 논리적으로 제시한다.',
          medium: '주제와 관련된 설명, 정보, 세부사항을 부분적으로 제시한다.',
          low: '주제와 관련된 설명, 정보, 세부사항을 제한적으로 제시한다.',
        },
        {
          id: 'mw-4',
          element: '전략 활용',
          points: 25,
          levelScores: [25, 20, 15, 10],
          veryHigh: '여행 저널 작성을 위해 적절한 언어, 사고, 문화 이해 전략을 다양하게 활용한다.',
          high: '여행 저널 작성을 위해 적절한 언어, 사고, 문화 이해 전략을 대체로 활용한다.',
          medium: '여행 저널 작성을 위해 언어, 사고, 문화 이해 전략을 일부 활용한다.',
          low: '여행 저널 작성을 위해 예시를 참고하여 언어, 사고, 문화 이해 전략을 제한적으로 활용한다.',
        },
      ],
      lessonPlans: [
        {
          id: 'mw-l1',
          session: '1차시',
          methods: '강의식 수업, 토론 수업, 탐구 학습',
          focus:
            '단원 핵심 개념·평가 기준 및 과제 안내 / Unit orientation: 문화에 대한 정의 내리기 및 나라별 문화 차이 토론',
          wheretoTags: ['W', 'H'],
        },
        {
          id: 'mw-l2',
          session: '2~5차시',
          methods: '토론 수업, 탐구 학습, 짝 활동',
          focus:
            '교과서 텍스트 읽기(Think-Pair-Share 어휘 유추), 생활 양식 다양성 탐구, 핵심 문법(동명사·감각동사·There is/are) 학습 및 개별화 어휘 지원',
          wheretoTags: ['E', 'T'],
        },
        {
          id: 'mw-l3',
          session: '6~8차시',
          methods: '탐구 학습, 형성평가',
          focus:
            'Reading Analysis — T.A.P.(Text type, Audience, Purpose) 분석 및 [형성평가] 제시된 글의 T.A.P. 분석하기, 개별 피드백 제공',
          wheretoTags: ['E', 'R', 'E2'],
        },
        {
          id: 'mw-l4',
          session: '9~14차시',
          methods: '개별 탐구 수업, 짝 활동, 발표 수업',
          focus:
            'Travel Journal 특징 정리, 여행 수필·책자 비교 분석, Continent Card 자료 조사 및 추천 여행지 공유(be going to, to부정사)',
          wheretoTags: ['E', 'T', 'O'],
        },
        {
          id: 'mw-l5',
          session: '15~22차시',
          methods: '프로젝트 학습, 개별 조사 활동, 형성평가',
          focus:
            'GRASPS 안내 및 여행 책자 표지 제작, 모델 텍스트 활용 본문 작성(All about / Must-visit Place / Ticket & Accommodation), 정보 출처 표기(학문적 진실성), [형성평가] 책자 내용 점검 및 피드백',
          wheretoTags: ['E', 'R', 'E2', 'T'],
        },
        {
          id: 'mw-l6',
          session: '23~26차시',
          methods: '수행평가, 성찰',
          focus:
            '[수행평가] 여행 저널 작성하기 실시 / 채점 기준표 연계 개인별·모둠별 피드백 제공 / 개념적 이해 및 문화적 이해 단원 성찰 활동',
          wheretoTags: ['R', 'E2', 'O'],
        },
      ],
    },
  },
  {
    id: 'ex-middle-oral',
    label: '중학교 영어 · 구술형 예시 (말하기 채점 기준)',
    badge: 'PDF 부록1·2 기반',
    sourceNote: '중학교 대구미래역량교육과정 영어과 부록 1(핵심 아이디어) & 부록 2 가. 말하기 일반적 채점 기준표 (p.118~120)',
    schoolLevel: 'middle',
    subjectId: 'middle_english',
    domain: 'integrated',
    format: 'oral',
    plan: {
      schoolLevel: 'middle',
      subjectId: 'middle_english',
      schoolName: '대구미래중학교',
      grade: '2학년',
      domain: 'integrated',
      format: 'oral',
      title: '우리 동네·세계 문화 소개 및 질의응답 구술 발표',
      unitName: 'Culture & Local Community',
      competencies: ['공감 소통 역량', '공동체 역량'],
      coreConcepts: ['의사소통', '맥락', '문화', '전략'],
      commandTerms: ['파악하다', '조직하다', '제시하다', '설명하다', '활용하다'],
      achievementCodes: ['[9영01-03]', '[9영02-03]', '[9영02-10]', '[9영02-11]'],
      coreIdeas2022:
        '[이해] 의사소통 목적과 상황에 맞게 배경지식을 활용하고 관점, 목적과 맥락을 파악함으로써 담화나 글을 이해한다.\n[표현] 의사소통 목적과 상황에 맞게 적절한 매체를 활용하여 자신의 감정이나 의견을 담화나 글로 표현하는 능력을 함양한다.',
      reconstructedCoreIdeas:
        '의사소통은 언어가 사용되는 사회적·문화적 맥락을 고려할 때 더욱 효과적으로 이루어진다.',
      essentialQuestions: {
        factual: '의사소통 상황에서 반드시 고려해야 할 사회·문화적 맥락 요소는 무엇일까?',
        conceptual: '왜 사회적·문화적 맥락은 영어 표현과 억양·태도 선택에 영향을 줄까?',
        debatable: '모든 상황에서 문화적 맥락을 고려하는 것이 항상 가장 효율적인 소통 방식일까?',
      },
      contentElements: {
        knowledge:
          '[언어] 정보 전달·교환 목적의 담화(소개·안내 발표), 장소·문화 묘사 의사소통 기능, 발음·강세·억양\n[맥락] 지역사회 명소 및 다양한 문화권의 관습·생활 양식, 언어적·비언어적 의사소통 방식',
        process: '그림·사진 등 시각 자료를 활용하여 설명하기 / 청중을 고려한 말하기 전략 활용하기 / 질문에 적절히 응대하기',
        attitude: '문화적 차이를 존중하고 상대방을 배려하며 소통하는 태도',
      },
      taskDescription:
        '외국인 교류 학생(청중)에게 대구 지역 명소 또는 자신이 조사한 세계 문화를 시각 자료(사진·슬라이드)와 함께 2분 내외로 소개한 뒤, 교사 또는 동료의 후속 질문 2개에 영어로 적절히 답하기',
      taskSteps:
        '1) 다양한 문화 소개 영상·텍스트를 듣고 핵심 내용과 문화적 배경 분석하기\n2) 청중과 목적에 맞는 소개 주제 선정 및 도입-전개-마무리 발표 개요 작성(형성평가)\n3) 발음·억양 및 비언어적 단서(시선, 제스처) 연습 후 녹음 기반 동료 피드백 교환\n4) 개인 구술 발표 및 교사 질의응답(상호작용) 수행평가 실시 및 성찰',
      rubric: getGeneralRubricPreset('oral', 'middle'),
      lessonPlans: [
        {
          id: 'mo-l1',
          session: '1~2차시',
          methods: '탐구 학습, 시청각 자료 분석',
          focus: '단원 핵심 개념(의사소통·맥락·문화) 및 말하기 채점 기준 안내, 문화 소개 영상 속 언어적·비언어적 단서 분석',
          wheretoTags: ['W', 'H', 'E'],
        },
        {
          id: 'mo-l2',
          session: '3~4차시',
          methods: '모둠 협력 학습, 형성평가',
          focus: '도입-전개-마무리 발표 구조 및 전환 표현(First, For example, In short 등) 학습, [형성평가] 발표 개요서 개별 피드백 및 문장 틀(개별화) 제공',
          wheretoTags: ['E', 'T', 'O'],
        },
        {
          id: 'mo-l3',
          session: '5~6차시',
          methods: '짝 활동, 동료 피드백',
          focus: '말하기 전·중·후 전략(메모 활용, 쉬운 말 대체, 억양 조절) 연습 및 녹음 후 동료 체크리스트 피드백·수정',
          wheretoTags: ['R', 'E2'],
        },
        {
          id: 'mo-l4',
          session: '7~8차시',
          methods: '구술 수행평가, 자기 성찰',
          focus: '[구술 수행평가] 시각 자료 활용 발표 및 교사 질의응답 실시, 평가 요소별 개별 피드백 및 자기 성찰 일지 작성',
          wheretoTags: ['E2', 'R'],
        },
      ],
    },
  },
  {
    id: 'ex-high-written',
    label: '고등학교 공통영어 · 서답형(서논술형) 공식 예시',
    badge: 'PDF 부록6 원문',
    sourceNote: '고등학교 대구미래역량교육과정 공통영어1·2 (고시 제2026-4호) 부록 6 (p.111~114)',
    schoolLevel: 'high',
    subjectId: 'high_common2',
    domain: 'production',
    format: 'written',
    plan: {
      schoolLevel: 'high',
      subjectId: 'high_common2',
      schoolName: '대구미래고등학교',
      grade: '1학년',
      domain: 'production',
      format: 'written',
      title: '청소년에 관한 의견 에세이 작성하기',
      unitName: 'Make Your Voice Heard',
      competencies: ['창의융합적 사고 역량', '공감 소통 역량'],
      coreConcepts: ['의사소통', '목적', '대상', '맥락', '구조', '유형', '전략'],
      commandTerms: ['조직하다', '주장하다', '전달하다', '요약하다', '활용하다'],
      achievementCodes: [
        '[10공영2-02-02]',
        '[10공영2-02-04]',
        '[10공영2-02-05]',
        '[10공영2-02-07]',
        '[10공영2-02-08]',
      ],
      coreIdeas2022:
        '• 목적과 맥락에 맞게 자신의 생각이나 감정을 표현하거나 전달하는 활동은 자신과 타인을 이해하고 서로 소통하며 배우는 삶의 바탕이 된다.\n• 다양한 말하기 또는 쓰기 전략의 활용은 표현 내용을 효과적으로 전달하거나 공유할 수 있도록 한다.\n• 효과적으로 표현하고 의미를 전달하는 활동은 배려와 공감을 바탕으로 협력적으로 상호 소통하려는 적극적인 태도를 길러준다.',
      reconstructedCoreIdeas:
        '• 글을 잘 쓰는 사람은 효과적인 의사소통을 위해 글의 목적, 대상, 맥락을 고려하여 의미를 전달한다.\n• 다양한 문장 구조와 어휘를 사용하면 의미와 의도를 명확하게 전달하고 독자의 흥미를 유지할 수 있다.\n• 언어 규범의 준수 여부는 글의 가독성과 신뢰도에 영향을 준다.\n• 주장은 논리적으로 조직된 다양한 근거가 함께 제시될 때 설득력을 갖는다.',
      essentialQuestions: {
        factual: '이 글의 대상과 목적을 고려할 때 어떤 구조(OREO)와 어조를 사용해야 하는가?',
        conceptual: '글을 잘 쓰는 사람은 어떻게 독자의 관심을 사로잡고 유지하는가? 풍부한 어휘 및 문법 지식은 메시지 전달에 어떤 영향을 주는가?',
        debatable: '사람들은 어떤 주장에 귀를 기울일까? 어법은 반드시 정확하게 사용해야 하는가?',
      },
      contentElements: {
        knowledge:
          '[언어] 의견 전달·교환이나 주장 목적의 글(논설문/의견 에세이), 부사·부사구·부사절, 담화표지 및 응집장치, 영어 표기법(문단 형식·문장부호·대소문자)\n[맥락] 청소년 관련 사회 현안 및 일상·민주시민 소재, 격식(formality)과 어조(tone)',
        process:
          'RAFTs 모형으로 상황·목적·대상 분석 / OREO 전략 기반 논리적 조직 / 자료 인용·요약·Paraphrase / 어휘·표현 점검 및 수정(Revising & Editing)',
        attitude: '배경이나 관점이 다른 독자와 열린 마음으로 소통하는 태도 / 학업 윤리(출처 표기·표절 예방) 및 정보 윤리 실천 의식',
      },
      taskDescription:
        '[논술형 평가] 주어진 상황에 가장 적절한 글의 갈래(의견 에세이)를 선정하고, 대상(학교 영자신문 독자)·맥락·목적을 고려하여 청소년 관련 주제에 대한 자신의 주장과 논리적 근거를 영어 에세이로 작성하시오.',
      taskSteps:
        '1) 수행과제 분석 및 핵심 개념(상황, 목적, 대상 — RAFTs) 이해\n2) 의견 에세이 작성법(OREO, Topic sentence, Supporting details, Hook, Final comment)을 배우며 공통 주제로 한 문단 작성(형성평가)\n3) 개인별 자율 주제로 의견 에세이 초고 작성 및 동료 점검·교사 피드백 반영 수정본 완성(형성평가)\n4) 평가 당일 노출되지 않은 새 주제로 의견 에세이 작성 논술형 시험 실시(단원 총괄평가)',
      rubric: getGeneralRubricPreset('written', 'high'),
      lessonPlans: [
        {
          id: 'hw-l1',
          session: '1차시',
          methods: '사례학습, 탐구학습, 모둠 협력학습',
          focus: '단원·평가 기준 안내 및 과제 분석: RAFTs 모형으로 글쓰기 상황·목적·대상 분석, 글의 격식과 어조 선정',
          wheretoTags: ['W', 'H'],
        },
        {
          id: 'hw-l2',
          session: '2~4차시',
          methods: '형성평가, 탐구학습, 시범 후 연습',
          focus:
            '멘토 텍스트 분석 및 OREO 전략 이해, 효과적 Topic sentence 작성(부사·부사구·부사절), [피드백] 주제 적절성·문법 점검, [개별화] 세부 주제 선택권 및 문장 틀 제공',
          wheretoTags: ['E', 'T', 'O'],
        },
        {
          id: 'hw-l3',
          session: '5~8차시',
          methods: '형성평가, 강의, 글쓰기',
          focus:
            'Supporting details(증거 유형·자료 인용·요약) 및 Concluding sentence & Paraphrase 학습 / [형성평가] 인용·재진술 연습 및 개별 피드백',
          wheretoTags: ['E', 'R', 'T'],
        },
        {
          id: 'hw-l4',
          session: '9~12차시',
          methods: '형성평가, 탐구학습, 동료 상호점검',
          focus:
            'Hook & Final comment 작성 연습, Editing(문단 형식·문장부호·대소문자 규칙) 학습 및 공통 주제 에세이 학생 상호 점검(동료 피드백)',
          wheretoTags: ['E', 'R', 'E2'],
        },
        {
          id: 'hw-l5',
          session: '13~16차시',
          methods: '형성평가, 글쓰기, 모둠 협력학습',
          focus:
            '개인 주제 에세이 초고 작성 → 응집장치(담화표지)·문장 구조 다양성 개선 → Revising & Editing 수정본 완성 및 채점 기준표 기반 개별 피드백',
          wheretoTags: ['R', 'E2', 'T'],
        },
        {
          id: 'hw-l6',
          session: '17차시',
          methods: '단원 총괄평가, 자기평가',
          focus: '노출되지 않은 새 주제로 의견 에세이 논술형 평가 실시(세부 주제 선택권·수준별 문항 제공) 및 자기평가 성찰',
          wheretoTags: ['E2', 'O'],
        },
      ],
    },
  },
  {
    id: 'ex-high-oral',
    label: '고등학교 공통영어 · 구술형 공식 예시',
    badge: 'PDF 부록5 원문',
    sourceNote: '고등학교 대구미래역량교육과정 공통영어1·2 부록 5 1. 말하기 평가 예시 및 채점 기준 (p.106~108)',
    schoolLevel: 'high',
    subjectId: 'high_common1',
    domain: 'integrated',
    format: 'oral',
    plan: {
      schoolLevel: 'high',
      subjectId: 'high_common1',
      schoolName: '대구미래고등학교',
      grade: '1학년',
      domain: 'integrated',
      format: 'oral',
      title: '시각 자료 기반 영어권 문화 묘사 및 의견 발표·질의응답',
      unitName: 'Connecting Cultures Through Visuals',
      competencies: ['공감 소통 역량', '창의융합적 사고 역량'],
      coreConcepts: ['의사소통', '문화', '맥락', '대상', '목적', '연결'],
      commandTerms: ['묘사하다', '설명하다', '전달하다', '상호작용하다'],
      achievementCodes: ['[10공영1-01-03]', '[10공영1-01-08]', '[10공영1-02-01]', '[10공영1-02-04]', '[10공영1-02-08]'],
      coreIdeas2022:
        '[이해] 배경지식을 활용하여 다양한 말이나 글의 맥락적 의미를 파악하는 활동은 소통과 새로운 지식 정보를 습득하는 바탕이 된다.\n[표현] 목적과 맥락에 맞게 자신의 생각이나 감정을 표현하거나 전달하는 활동은 자신과 타인을 이해하고 서로 소통하며 배우는 삶의 바탕이 된다.',
      reconstructedCoreIdeas:
        '해당 문화에 대한 풍부한 배경지식이 있으면 의미를 더 정교하게 이해할 수 있으며, 목적·대상·맥락을 고려한 표현과 능동적 상호작용이 효과적인 의사소통을 이끈다.',
      essentialQuestions: {
        factual: '주어진 시각 자료에서 영어권 문화적 특징을 나타내는 핵심 단서는 무엇인가?',
        conceptual: '언어와 문화는 서로 어떤 관계에 있으며, 청중과 목적에 따라 말하기 전략(억양·비언어적 단서)은 어떻게 달라지는가?',
        debatable: '문화적 배경에 따른 의미 차이는 세계화 시대에 문제일까, 기회일까?',
      },
      contentElements: {
        knowledge:
          '[언어] 실물·그림·사진 묘사 표현, 의견·감상 표현 의사소통 기능, 전환 표현(transition markers), 강세·억양·휴지(pause)\n[맥락] 우리 문화와 영어권 문화의 생활 양식·관습·가치 비교, 격식과 어조',
        process:
          '시각 자료 분석 및 문화적 의미 연결 / 도입-전개-마무리 논리적 발표 구성 / 의미 협상·우회 표현 등 말하기 전략 적용 / 교사 후속 질문에 능동적 응답',
        attitude: '다양한 관점과 타문화에 대한 포용적 태도 / 실수를 두려워하지 않고 언어 예절을 갖추어 자신감 있게 소통하는 태도',
      },
      taskDescription:
        '[개인 구술 평가] “주어진 (시각) 자료를 영어권 문화와 관련지어 묘사하고 자신의 의견을 설명하시오. 그런 다음 교사의 질문에 적절하게 답하시오.”',
      taskSteps:
        '1) 영어권 문화 관련 시각 자료(사진·인포그래픽·포스터) 해석 및 문화적 맥락 분석\n2) 준비 시간(3~5분) 동안 발표 메모(도입-묘사-문화 연결-의견-마무리) 작성(형성평가)\n3) 모의 발표 녹음 및 동료·교사 피드백 반영 수정\n4) 개인 구술 발표(1분 30초~2분) 및 교사와의 후속 질의응답(1~2문항) 총괄평가 실시',
      rubric: getGeneralRubricPreset('oral', 'high'),
      lessonPlans: [
        {
          id: 'ho-l1',
          session: '1~2차시',
          methods: '탐구 학습, 사례 분석',
          focus: '시각 자료 속 문화적 맥락 읽기(보기/viewing), 평가 목표 및 말하기 일반적 채점 기준표(내용·언어사용·상호작용) 안내',
          wheretoTags: ['W', 'H', 'E'],
        },
        {
          id: 'ho-l2',
          session: '3~4차시',
          methods: '시범 후 연습, 모둠 협력 학습',
          focus: '사진·도표 묘사 표현 및 전환 표현(transition markers) 학습, 도입-전개-마무리 구술 발표 구조화 연습 및 개별 표현 틀 지원',
          wheretoTags: ['E', 'T', 'O'],
        },
        {
          id: 'ho-l3',
          session: '5~6차시',
          methods: '형성평가, 동료 피드백',
          focus: '[형성평가] 의미 협상·우회 표현·억양(강약·높낮이·침묵) 및 비언어적 단서 훈련, 모의 구술 인터뷰 녹음 후 점검표 기반 동료 피드백',
          wheretoTags: ['R', 'E2'],
        },
        {
          id: 'ho-l4',
          session: '7~8차시',
          methods: '개인 구술 총괄평가, 자기평가',
          focus: '[개인 구술 평가] 시각 자료 묘사·의견 발표 및 교사 질의응답 실시, 채점 기준표 기반 개별 피드백 및 자기 성찰',
          wheretoTags: ['E2', 'R'],
        },
      ],
    },
  },
];
