import { describe, expect, it } from 'vitest';
import { eixosForaDeFaixa, mudouAcimaDoLimiar, posicaoBemFormada, posicaoValida, suavizar, suavizarPosicao } from './posicao';

describe('suavizar (atividade 6.1)', () => {
  it('aplica anterior + (novo − anterior) × 0,3', () => {
    expect(suavizar(100, 0)).toBeCloseTo(30);
    expect(suavizar(450.2, 440)).toBeCloseTo(443.06);
  });
  it('converge para o valor medido em poucos ciclos', () => {
    let p = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 20; i++) p = suavizarPosicao({ x: 450.2, y: -120.5, z: 310 }, p);
    expect(p.x).toBeCloseTo(450.2, 0);
    expect(p.z).toBeCloseTo(310, 0);
  });
  it('detecta mudança acima do limiar', () => {
    expect(mudouAcimaDoLimiar({ x: 1, y: 1, z: 1 }, { x: 1.01, y: 1, z: 1 })).toBe(false);
    expect(mudouAcimaDoLimiar({ x: 1, y: 1, z: 1 }, { x: 1.2, y: 1, z: 1 })).toBe(true);
  });
});

describe('posicaoValida (atividade 6.4)', () => {
  it('aceita posição dentro do envelope', () => {
    expect(posicaoValida({ x: 450.2, y: -120.5, z: 310 })).toBe(true);
    expect(posicaoValida({ x: -500, y: 500, z: 0 })).toBe(true);
  });
  it('recusa qualquer eixo fora da faixa', () => {
    expect(posicaoValida({ x: 812.4, y: 0, z: 100 })).toBe(false);
    expect(posicaoValida({ x: 0, y: -501, z: 100 })).toBe(false);
    expect(posicaoValida({ x: 0, y: 0, z: -0.1 })).toBe(false);
    expect(eixosForaDeFaixa({ x: 812.4, y: 0, z: 700 })).toEqual(['x', 'z']);
  });
  it('separa valor inválido (não numérico) de valor fora de faixa', () => {
    expect(posicaoBemFormada({ x: 812.4, y: 0, z: 1 })).toBe(true);
    expect(posicaoBemFormada({ x: '812', y: 0, z: 1 })).toBe(false);
    expect(posicaoBemFormada({ x: Number.NaN, y: 0, z: 1 })).toBe(false);
    expect(posicaoBemFormada(null)).toBe(false);
  });
});
