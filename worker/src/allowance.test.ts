import { describe, expect, it } from 'vitest';
import { AI_LIMITS } from '../../src/domain/aiLimits';
import { coachQuota, fotoQuota, tierOf } from './allowance';

const base = { device: 15, ip: 45, global: 200 };

describe('limites da IA por plano', () => {
  it('o plano de cada pessoa', () => {
    expect(tierOf({ gated: false, premium: true, trial: false, welcome: false })).toBe('aberto');
    expect(tierOf({ gated: true, premium: true, trial: false, welcome: false })).toBe('premium');
    expect(tierOf({ gated: true, premium: true, trial: true, welcome: false })).toBe('trial');
    expect(tierOf({ gated: true, premium: false, trial: false, welcome: true })).toBe('boasvindas');
    expect(tierOf({ gated: true, premium: false, trial: false, welcome: false })).toBe('gratis');
  });
  it('assistente: quem paga tem o limite do Premium (não o do grátis)', () => {
    expect(coachQuota('premium').limits.device).toBe(AI_LIMITS.coach.premium);
    expect(coachQuota('aberto').limits.device).toBe(AI_LIMITS.coach.premium);
    expect(coachQuota('trial').limits.device).toBe(AI_LIMITS.coach.trial);
    expect(coachQuota('boasvindas').limits.device).toBe(AI_LIMITS.coach.trial);
    expect(coachQuota('gratis').limits.device).toBe(AI_LIMITS.coach.free);
  });
  it('foto do prato: grátis por semana, os outros por dia, com os números da app', () => {
    expect(fotoQuota('gratis', base)).toMatchObject({ limits: { device: AI_LIMITS.foto.freeWeek }, scope: 'fw', period: 'semana' });
    expect(fotoQuota('premium', base)).toMatchObject({ limits: { device: AI_LIMITS.foto.premium }, scope: '', period: 'dia' });
    expect(fotoQuota('trial', base).limits.device).toBe(AI_LIMITS.foto.trial);
    expect(fotoQuota('boasvindas', base).limits.device).toBe(AI_LIMITS.foto.trial);
    expect(fotoQuota('aberto', base).limits.device).toBe(15);
  });
});
