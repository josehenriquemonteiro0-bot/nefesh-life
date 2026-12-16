import { useEffect, useSyncExternalStore } from 'react';
import { leftSnapshot, refreshLeft, subscribeLeft } from '../domain/aiUsage';

/** Quantas mensagens e fotos restam (pergunta ao servidor ao abrir; atualiza-se depois de cada uso). */
export function useAiLeft() {
  useEffect(() => { void refreshLeft(); }, []);
  return useSyncExternalStore(subscribeLeft, leftSnapshot);
}
