/** 휴대폰·PC 간 학습 기록 동기화 (본인 전용 저장 공간, 항목 단위 3-way 병합) */
import { get, set } from 'idb-keyval';
import { useAppStore, DEFAULT_SETTINGS } from '../store/useAppStore';

type Items = Record<string, any>;
type Docs = Record<string, Items>;
export type SyncStatus = 'connecting' | 'synced' | 'saving' | 'offline' | 'error';

const BASE_KEY = 'munbeop-hanip-n3-sync-base';
const SRS_SHARDS = 4;
const VOCAB_SHARDS = 12;

let status: SyncStatus = 'connecting';
const listeners = new Set<() => void>();
export const getSyncStatus = () => status;
export const subscribeSync = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const setStatus = (s: SyncStatus) => {
  if (s !== status) {
    status = s;
    listeners.forEach((f) => f());
  }
};

// 키 순서와 undefined 차이를 무시하는 비교
const stable = (v: any): any =>
  Array.isArray(v)
    ? v.map(stable)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, stable(v[k])]))
      : v;
const str = (v: any) => (v === undefined ? '' : JSON.stringify(stable(v)));
const same = (a: any, b: any) => str(a) === str(b);

const hash = (s: string, n: number) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % n;
};

const DOC_IDS = [
  ...Array.from({ length: SRS_SHARDS }, (_, i) => `srs-${i}`),
  ...Array.from({ length: VOCAB_SHARDS }, (_, i) => `vocab-${i}`),
  'daily',
  'misc'
];

function toDocs(): Docs {
  const s = useAppStore.getState();
  const d: Docs = Object.fromEntries(DOC_IDS.map((id) => [id, {}]));
  for (const [k, v] of Object.entries(s.srsMap)) d[`srs-${hash(k, SRS_SHARDS)}`][k] = v;
  for (const [k, v] of Object.entries(s.vocabMap)) d[`vocab-${hash(k, VOCAB_SHARDS)}`][k] = v;
  Object.assign(d.daily, s.dailyRecords);
  for (const k of s.bookmarks) d.misc[`bookmark/${k}`] = true;
  for (const k of s.wrongGrammarIds) d.misc[`wrong/${k}`] = true;
  for (const [k, v] of Object.entries(s.quizBestScores)) d.misc[`quiz/${k}`] = v;
  for (const [k, v] of Object.entries(s.settings)) d.misc[`setting/${k}`] = v;
  return d;
}

function applyDocs(d: Docs) {
  const group = (p: string) => {
    const o: Items = {};
    for (const [k, v] of Object.entries(d.misc)) if (k.startsWith(p)) o[k.slice(p.length)] = v;
    return o;
  };
  const merge = (p: string) =>
    Object.assign({}, ...DOC_IDS.filter((id) => id.startsWith(p)).map((id) => d[id]));
  useAppStore.setState({
    srsMap: merge('srs-'),
    vocabMap: merge('vocab-'),
    dailyRecords: { ...d.daily },
    bookmarks: Object.keys(group('bookmark/')),
    wrongGrammarIds: Object.keys(group('wrong/')),
    quizBestScores: group('quiz/'),
    settings: { ...DEFAULT_SETTINGS, ...group('setting/') } as typeof DEFAULT_SETTINGS
  });
}

/** 양쪽 기기에서 모두 바뀐 항목 처리 */
function resolve(doc: string, key: string, b: any, l: any, r: any) {
  if (l === undefined || r === undefined) return l ?? r; // 한쪽 삭제·한쪽 수정이면 수정본 보존
  if (doc === 'daily') {
    const out: any = { date: r.date ?? key };
    for (const f of ['clozeSolved', 'clozeCorrect', 'mcqSolved', 'mcqCorrect', 'vocabReviewed'])
      out[f] = Math.max(0, (l[f] ?? 0) + (r[f] ?? 0) - (b?.[f] ?? 0));
    return out;
  }
  if (key.startsWith('setting/')) return b === undefined ? r : l;
  const t = (x: any) => x.lastReviewedAt ?? x.updatedAt ?? x.createdAt ?? 0;
  return t(r) > t(l) ? r : l;
}

function merge3(doc: string, base: Items, local: Items, remote: Items): Items {
  const out: Items = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const b = base[k], l = local[k], r = remote[k];
    const v = same(l, r) || same(l, b) ? r : same(r, b) ? l : resolve(doc, k, b, l, r);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function startCloudSync() {
  const claude = (window as any).claude;
  if (!claude?.use) return setStatus('offline');
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const uid = user ? await user.id() : null;
  if (!db || !uid) return setStatus('offline');

  if (!useAppStore.persist.hasHydrated())
    await new Promise<void>((ok) => {
      const off = useAppStore.persist.onFinishHydration(() => (off(), ok()));
    });

  let base: Docs = {};
  try {
    base = (await get<Docs>(BASE_KEY)) ?? {};
  } catch {
    /* 저장소를 못 쓰면 빈 기준으로 시작 */
  }
  let remote: Docs | null = null;
  let running = false;
  let again = false;
  let dead = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const col = db.collection(`data/users/${uid}`);

  const reconcile = async () => {
    if (!remote || dead) return;
    if (running) return void (again = true);
    running = true;
    try {
      do {
        again = false;
        const local = toDocs();
        const merged: Docs = {};
        for (const id of DOC_IDS) merged[id] = merge3(id, base[id] ?? {}, local[id], remote[id] ?? {});
        const dirty = DOC_IDS.filter((id) => !same(merged[id], remote![id] ?? {}));
        for (const id of DOC_IDS) if (!dirty.includes(id)) base[id] = merged[id];
        if (!same(local, merged)) applyDocs(merged);
        if (dirty.length) setStatus('saving');
        for (const id of dirty) {
          await col.doc(id).set({ items: JSON.parse(JSON.stringify(merged[id])) });
          base[id] = merged[id];
          remote = { ...remote, [id]: merged[id] };
        }
        await set(BASE_KEY, base).catch(() => {});
      } while (again);
      setStatus('synced');
    } catch (e: any) {
      console.error('sync', e?.code ?? e?.message ?? e);
      setStatus('error');
      if (e?.code === 'unavailable' || e?.code === 'resource_exhausted') schedule(15000);
    } finally {
      running = false;
    }
  };
  const schedule = (ms = 800) => {
    clearTimeout(timer);
    timer = setTimeout(reconcile, ms);
  };

  const slow = setTimeout(() => remote || setStatus('error'), 10000);
  col.onSnapshot(
    (snap: any) => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      clearTimeout(slow);
      remote = Object.fromEntries(snap.docs.map((x: any) => [x.id, x.data()?.items ?? {}]));
      schedule(0);
    },
    () => {
      clearTimeout(slow);
      dead = true;
      setStatus('error');
    }
  );
  let prev = useAppStore.getState();
  useAppStore.subscribe((s) => {
    const changed =
      s.srsMap !== prev.srsMap || s.vocabMap !== prev.vocabMap || s.dailyRecords !== prev.dailyRecords ||
      s.bookmarks !== prev.bookmarks || s.wrongGrammarIds !== prev.wrongGrammarIds ||
      s.quizBestScores !== prev.quizBestScores || s.settings !== prev.settings;
    prev = s;
    if (changed) schedule();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') schedule(0);
  });
}
