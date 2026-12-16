import { beforeEach, describe, expect, it, vi } from 'vitest';

const mem = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) });

const { left, leftText, noteLeft, noteUse, refreshLeft, inWelcome } = await import('./aiUsage');

describe('restam X: o número do servidor', () => {
  beforeEach(() => mem.clear());
  it('as boas-vindas só começam no primeiro uso da IA', () => {
    expect(inWelcome()).toBe(true);
    expect(mem.size).toBe(0);
    noteUse('coach');
    expect(inWelcome()).toBe(true);
    expect(mem.get('nefesh-ia-inicio')).toBeTruthy();
  });
  it('sem resposta do servidor usa a conta do aparelho; depois usa o servidor', async () => {
    expect(left('coach', true)).toMatchObject({ limit: 20, per: 'hoje' });
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ tier: 'gratis', coach: { remaining: 2, limit: 3, per: 'hoje' }, foto: { remaining: 1, limit: 3, per: 'esta semana' } }) })));
    await refreshLeft(true);
    expect(leftText('coach', false)).toBe('Restam 2 mensagens hoje');
    expect(leftText('foto', false)).toBe('Restam 1 foto esta semana');
    noteLeft('coach', 1);
    expect(leftText('coach', false)).toBe('Restam 1 mensagem hoje');
    expect(left('coach', false).limit).toBe(3);
  });
});
