/**
 * 졸업(Master 제외)이 없는 영구 순환형 망각곡선 간격 반복(SRS) 주기 설계
 *
 * - 단어와 문법은 안 쓰면 반드시 잊어버리므로 '영구 졸업'을 두지 않습니다.
 * - 대신 최고 단계(Stage 9)에 도달한 뒤에도 설정된 최대 한도(기본 180일 = 6개월)마다
 *   주기적으로 다시 복습 큐에 돌아와 장기 기억을 평생 유지시켜 줍니다.
 * - 복습에서 틀리면 즉시 Stage 0(1시간 뒤)으로 돌아가 당일·단기 기억부터 다시 다집니다.
 */

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

export interface SrsStageMeta {
  stage: number;
  label: string;
  shortLabel: string;
  intervalMs: number;
  intervalText: string;
  description: string;
}

export const SRS_STAGES: SrsStageMeta[] = [
  {
    stage: 0,
    label: 'Stage 0 · 단기 재확인',
    shortLabel: '1시간 주기',
    intervalMs: 1 * HOUR_MS,
    intervalText: '1시간 뒤',
    description: '방금 틀렸거나 처음 막힌 문항 — 1시간 뒤 바로 재점검'
  },
  {
    stage: 1,
    label: 'Stage 1 · 1일차 기억',
    shortLabel: '1일 주기',
    intervalMs: 1 * DAY_MS,
    intervalText: '1일 뒤',
    description: '하루 뒤 첫 망각 시점에 기억 인출'
  },
  {
    stage: 2,
    label: 'Stage 2 · 초기 정착',
    shortLabel: '2일 주기',
    intervalMs: 2 * DAY_MS,
    intervalText: '2일 뒤',
    description: '이틀 간격으로 단기 기억 강화'
  },
  {
    stage: 3,
    label: 'Stage 3 · 단기 강화',
    shortLabel: '4일 주기',
    intervalMs: 4 * DAY_MS,
    intervalText: '4일 뒤',
    description: '나흘 뒤 인출 연습으로 주간 기억 전환 준비'
  },
  {
    stage: 4,
    label: 'Stage 4 · 주간 정착',
    shortLabel: '7일 주기',
    intervalMs: 7 * DAY_MS,
    intervalText: '7일(1주) 뒤',
    description: '일주일 간격 복습으로 중기 기억 진입'
  },
  {
    stage: 5,
    label: 'Stage 5 · 격주 유지',
    shortLabel: '14일 주기',
    intervalMs: 14 * DAY_MS,
    intervalText: '14일(2주) 뒤',
    description: '2주 뒤에도 접속 형태와 뉘앙스가 떠오르는지 확인'
  },
  {
    stage: 6,
    label: 'Stage 6 · 월간 기억',
    shortLabel: '30일 주기',
    intervalMs: 30 * DAY_MS,
    intervalText: '30일(1개월) 뒤',
    description: '한 달 주기 장기 기억 안착 단계'
  },
  {
    stage: 7,
    label: 'Stage 7 · 격월 심화',
    shortLabel: '60일 주기',
    intervalMs: 60 * DAY_MS,
    intervalText: '60일(2개월) 뒤',
    description: '두 달 뒤에도 반사적으로 입력 가능한 장기 기억'
  },
  {
    stage: 8,
    label: 'Stage 8 · 분기 유지',
    shortLabel: '90일 주기',
    intervalMs: 90 * DAY_MS,
    intervalText: '90일(3개월) 뒤',
    description: '분기별 점검으로 망각 방지'
  },
  {
    stage: 9,
    label: 'Stage 9 · 반기 영구 순환',
    shortLabel: '180일 상한',
    intervalMs: 180 * DAY_MS,
    intervalText: '180일(6개월)마다 반복',
    description: '졸업 없음! 최대 주기 한도(기본 6개월)마다 영구 순환 복습'
  }
];

export const MAX_SRS_STAGE = SRS_STAGES.length - 1; // 9 (졸업 없이 Stage 9에서 최대 주기로 영구 반복)
export const DEFAULT_MAX_SRS_INTERVAL_DAYS = 180 as const;

/**
 * 자주 틀리는 단어장(취약 단어) 판정 상수
 * 1) 수동 취약 표시(manualWeakFlag === true) 이거나,
 * 2) 최근 연속 정답(consecutiveCorrect)이 3회 미만인 상태에서:
 *    - 누적 오답(wrongCount) >= 2회, 또는
 *    - 총 3회 이상 풀이 중 오답률 >= 40% (0.4)
 */
export const WEAK_VOCAB_MIN_WRONG_COUNT = 2;
export const WEAK_VOCAB_MIN_ATTEMPTS_FOR_RATE = 3;
export const WEAK_VOCAB_ERROR_RATE_THRESHOLD = 0.4;
export const WEAK_VOCAB_RECOVERY_STREAK = 3;
