import { CategoryId } from '../types/grammar';

export interface CategoryMeta {
  id: CategoryId;
  order: number;
  title: string;
  shortTitle: string;
  description: string;
  iconName: string;
  accentColor: string;
  badgeClass: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'time',
    order: 1,
    title: '01. 시간·순서',
    shortTitle: '시간·순서',
    description: '~하는 동안에, ~하자마자, ~을 계기로 등 시점과 전후 관계',
    iconName: 'Clock',
    accentColor: 'indigo',
    badgeClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
  },
  {
    id: 'reason',
    order: 2,
    title: '02. 이유·원인',
    shortTitle: '이유·원인',
    description: '~덕분에, ~탓에, ~로 인해, ~이므로 등 긍정·부정·객관적 원인',
    iconName: 'Lightbulb',
    accentColor: 'amber',
    badgeClass: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
  },
  {
    id: 'condition',
    order: 3,
    title: '03. 조건·가정',
    shortTitle: '조건·가정',
    description: '~하기만 하면, 설령 ~하더라도, 만일 ~라면 등 가정과 필수 조건',
    iconName: 'GitBranch',
    accentColor: 'emerald',
    badgeClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
  },
  {
    id: 'contrast',
    order: 4,
    title: '04. 역접·대조',
    shortTitle: '역접·대조',
    description: '~주제에, ~에 비해, ~이기는 하지만, 오히려 등 대조와 반전',
    iconName: 'ArrowLeftRight',
    accentColor: 'rose',
    badgeClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
  },
  {
    id: 'guess',
    order: 5,
    title: '05. 추측·판단',
    shortTitle: '추측·판단',
    description: '~인 것 같다, ~임에 틀림없다, ~일 리가 없다 등 확신과 추량',
    iconName: 'SearchCheck',
    accentColor: 'violet',
    badgeClass: 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300'
  },
  {
    id: 'will',
    order: 6,
    title: '06. 의지·희망·권유',
    shortTitle: '의지·희망·권유',
    description: '~하려고 하다, ~해 주었으면 좋겠다, ~하는 편이 낫다 등 의도와 바람',
    iconName: 'Flame',
    accentColor: 'orange',
    badgeClass: 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300'
  },
  {
    id: 'degree',
    order: 7,
    title: '07. 정도·한정',
    shortTitle: '정도·한정',
    description: '~할 정도로, ~뿐만 아니라, ~에 한해서, ~뿐이다 등 범위와 강조',
    iconName: 'SlidersHorizontal',
    accentColor: 'cyan',
    badgeClass: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-300'
  },
  {
    id: 'state',
    order: 8,
    title: '08. 상태·변화',
    shortTitle: '상태·변화',
    description: '~한 채로, 점점 ~해지다, 완전히 ~하다, ~투성이 등 진행과 결과 상태',
    iconName: 'Sparkles',
    accentColor: 'teal',
    badgeClass: 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300'
  },
  {
    id: 'target',
    order: 9,
    title: '09. 대상·기준',
    shortTitle: '대상·기준',
    description: '~에 대해, ~에 관해, ~에 따라, ~을 비롯하여 등 대상과 관점',
    iconName: 'Target',
    accentColor: 'blue',
    badgeClass: 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
  },
  {
    id: 'keigo',
    order: 10,
    title: '10. 경어·회화 표현',
    shortTitle: '경어·회화',
    description: '존경·겸양 핵심 표현과 실제 일본인이 매일 쓰는 구어·축약·강조 패턴',
    iconName: 'MessageCircleHeart',
    accentColor: 'fuchsia',
    badgeClass: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/70 dark:text-fuchsia-300'
  }
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = CATEGORIES.reduce(
  (acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  },
  {} as Record<CategoryId, CategoryMeta>
);

export const QUIZ_UNLOCK_THRESHOLD = 0.8; // 80% 이상 진도 달성 시 4지선다 해금
