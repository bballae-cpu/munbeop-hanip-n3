import { useSyncExternalStore } from 'react';
import { getSyncStatus, subscribeSync } from '../lib/cloudSync';

const TEXT = {
  connecting: '기기 간 동기화 연결 중…',
  synced: '휴대폰·PC 기록 동기화됨',
  saving: '기록 저장 중…',
  offline: '이 화면에서는 동기화를 쓸 수 없어 이 기기에만 저장됩니다.',
  error: '동기화에 연결하지 못했습니다. 기록은 이 기기에 저장됩니다.'
};

export function SyncStatus() {
  const s = useSyncExternalStore(subscribeSync, getSyncStatus);
  const ok = s === 'synced';
  return (
    <p role="status" className="mx-4 mt-3 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${ok ? 'bg-emerald-500' : s === 'error' || s === 'offline' ? 'bg-rose-500' : 'bg-amber-400'}`} />
      {TEXT[s]}
    </p>
  );
}
