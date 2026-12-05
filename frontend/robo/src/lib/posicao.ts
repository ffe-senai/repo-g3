import type { PosicaoCartesiana } from '@smart40/contracts';
import { LIMITES, SUAVIZACAO } from '../config/envelope';

/** Média móvel exponencial (amortecimento do "ponteiro do velocímetro"). */
export function suavizar(novo: number, anterior: number, fator = SUAVIZACAO.fator): number {
  return anterior + (novo - anterior) * fator;
}

export function suavizarPosicao(nova: PosicaoCartesiana, anterior: PosicaoCartesiana, fator = SUAVIZACAO.fator): PosicaoCartesiana {
  return { x: suavizar(nova.x, anterior.x, fator), y: suavizar(nova.y, anterior.y, fator), z: suavizar(nova.z, anterior.z, fator) };
}

/** Verdadeiro se algum eixo mudou mais que o limiar (evita renderização inútil). */
export function mudouAcimaDoLimiar(a: PosicaoCartesiana, b: PosicaoCartesiana, limiar = SUAVIZACAO.limiarMm): boolean {
  return Math.abs(a.x - b.x) > limiar || Math.abs(a.y - b.y) > limiar || Math.abs(a.z - b.z) > limiar;
}

/** Falso quando qualquer eixo sai do envelope de trabalho (Sprint 3, atividade 6.4). */
export function posicaoValida(p: { x: number; y: number; z: number }): boolean {
  return p.x >= LIMITES.x.min && p.x <= LIMITES.x.max
    && p.y >= LIMITES.y.min && p.y <= LIMITES.y.max
    && p.z >= LIMITES.z.min && p.z <= LIMITES.z.max;
}

/** Eixos fora da faixa, para o alerta dizer qual valor está errado. */
export function eixosForaDeFaixa(p: PosicaoCartesiana): Array<'x' | 'y' | 'z'> {
  return (['x', 'y', 'z'] as const).filter((e) => p[e] < LIMITES[e].min || p[e] > LIMITES[e].max);
}

/**
 * Valor inválido ≠ valor fora de faixa: inválido é o que nem é número
 * (NaN, texto, campo trocado); fora de faixa é número legível porém
 * fisicamente implausível para a bancada.
 */
export function posicaoBemFormada(p: unknown): p is PosicaoCartesiana {
  if (!p || typeof p !== 'object') return false;
  const o = p as Record<string, unknown>;
  return [o.x, o.y, o.z].every((v) => typeof v === 'number' && Number.isFinite(v));
}
