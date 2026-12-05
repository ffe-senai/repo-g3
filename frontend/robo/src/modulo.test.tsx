import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { EVENTOS, type TelemetriaGlobal } from '@smart40/contracts';
import { criarSimulador } from '@smart40/simulador';
import { usePosicaoRobo } from './usePosicaoRobo';
import { extrairRobo, useRoboUR } from './useRoboUR';
import { contarOuvintes } from './bus/telemetriaStore';
import { IndicadorGarra } from './components/IndicadorGarra';
import { BarrasJuntas } from './components/BarrasJuntas';
import { MostradorXYZ } from './components/MostradorXYZ';
import { EstadoRotina } from './components/EstadoRotina';

afterEach(cleanup);

let seq = 0;
const pacote = (roboUR: Record<string, unknown> | null): TelemetriaGlobal => ({
  schemaVersion: '1.0.0', eventId: `t-${++seq}`, timestamp: new Date().toISOString(), source: 'mock', roboUR,
});
const enviar = (detail: unknown) => act(() => { window.dispatchEvent(new CustomEvent(EVENTOS.telemetria, { detail })); });

describe('usePosicaoRobo', () => {
  it('primeiro pacote aparece como veio e os seguintes são suavizados', () => {
    const { result } = renderHook(() => usePosicaoRobo());
    expect(result.current.disponivel).toBe(false);
    enviar(pacote({ posicaoCartesiana: { x: 100, y: 0, z: 200 } }));
    expect(result.current.posicao.x).toBe(100);
    enviar(pacote({ posicaoCartesiana: { x: 200, y: 0, z: 200 } }));
    expect(result.current.posicao.x).toBeCloseTo(130);
  });
  it('fora de faixa: mantém o valor bruto e marca inválido', () => {
    const { result } = renderHook(() => usePosicaoRobo());
    enviar(pacote({ posicaoCartesiana: { x: 812.4, y: 0, z: 200 } }));
    expect(result.current.valida).toBe(false);
    expect(result.current.bruta?.x).toBe(812.4);
  });
  it('ausência não vira zero', () => {
    const { result } = renderHook(() => usePosicaoRobo());
    enviar(pacote({ posicaoCartesiana: { x: 1, y: 2, z: 3 } }));
    enviar(pacote({ posicaoCartesiana: null }));
    expect(result.current.disponivel).toBe(false);
    expect(result.current.bruta).toBeNull();
  });
  it('remove o listener ao desmontar', () => {
    const { result, unmount } = renderHook(() => usePosicaoRobo());
    unmount();
    enviar(pacote({ posicaoCartesiana: { x: 9, y: 9, z: 9 } }));
    expect(result.current.disponivel).toBe(false);
  });
});

describe('store do barramento', () => {
  it('um ouvinte por evento enquanto houver inscritos, zero depois', () => {
    const a = renderHook(() => useRoboUR());
    const b = renderHook(() => useRoboUR());
    expect(contarOuvintes()).toBe(2);
    a.unmount();
    b.unmount();
    expect(contarOuvintes()).toBe(0);
  });
  it('payload inválido é contado como descartado sem quebrar', () => {
    const { result } = renderHook(() => useRoboUR());
    const antes = result.current.snapshot.descartados;
    enviar({ lixo: true });
    expect(result.current.snapshot.descartados).toBe(antes + 1);
  });
});

describe('extrairRobo', () => {
  it('temperatura acima de 50 °C trava o painel', () => {
    const d = extrairRobo(pacote({ temperaturaMotores: [30, 31, 56.3, 30, 29, 29] }));
    expect(d.alertaTemperatura).toBe(true);
    expect(d.temperaturaMax).toEqual({ valor: 56.3, junta: 2 });
    expect(d.travado).toBe(true);
  });
  it('emergência trava o painel', () => {
    expect(extrairRobo(pacote({ estado: 'EMERGENCY_STOP' })).travado).toBe(true);
  });
  it('campos com tipo errado viram null', () => {
    const d = extrairRobo(pacote({ posicaoJuntas: [1, 2, 3], garraFechada: 'sim', rotinaEmExecucao: 7.5 }));
    expect(d.juntas).toBeNull();
    expect(d.garraFechada).toBeNull();
    expect(d.rotina).toBeNull();
  });
});

describe('componentes', () => {
  it('garra: verde aberta, laranja fechada e texto por extenso', () => {
    const { rerender } = render(<IndicadorGarra fechada={false} aberturaMm={40} />);
    expect(screen.getByTestId('selo-garra').className).toContain('verde');
    expect(screen.getByText('GARRA ABERTA')).toBeTruthy();
    rerender(<IndicadorGarra fechada aberturaMm={20} />);
    expect(screen.getByTestId('selo-garra').className).toContain('laranja');
    expect(screen.getByText('GARRA FECHADA (RETENDO PEÇA)')).toBeTruthy();
    rerender(<IndicadorGarra fechada={null} aberturaMm={null} />);
    expect(screen.getByText('estado da garra indisponível')).toBeTruthy();
  });
  it('juntas ausentes: travessão e aviso, nunca zero', () => {
    render(<BarrasJuntas juntas={null} temperaturas={null} travado={false} />);
    expect(screen.getByTestId('juntas-indisponiveis').textContent).toContain('não disponível na configuração atual');
    expect(screen.queryByText('0.0°')).toBeNull();
  });
  it('barras travadas mantêm o valor anterior ao alerta', () => {
    const { rerender } = render(<BarrasJuntas juntas={[10, 20, 30, 40, 50, 60]} temperaturas={null} travado={false} />);
    rerender(<BarrasJuntas juntas={[90, 20, 30, 40, 50, 60]} temperaturas={null} travado />);
    expect(screen.getByText('10.0°')).toBeTruthy();
    expect(screen.queryByText('90.0°')).toBeNull();
  });
  it('alerta de faixa com o texto exigido', () => {
    render(<MostradorXYZ posicao={{ x: 0, y: 0, z: 0 }} bruta={{ x: 812.4, y: 1, z: 2 }} disponivel valida={false} congelado={false} />);
    expect(screen.getByTestId('alerta-faixa').textContent).toContain('POSICAO FORA DE FAIXA - verificar origem do dado');
    expect(screen.getByTestId('eixo-x').textContent).toContain('812.4');
  });
  it('rotina sem descrição documentada mostra só o número bruto', () => {
    render(<EstadoRotina rotina={42} executando clpEstado="RUN" velocidadePercent={20} />);
    expect(screen.getByTestId('rotina').textContent).toBe('42');
    expect(screen.getByText(/sem correspondência documentada/)).toBeTruthy();
  });
});

describe('simulador (mesmo gerador do mock)', () => {
  it('perfil bancada só traz rotina, execução e garra', () => {
    const s = criarSimulador({ perfil: 'bancada' });
    s.passo(5);
    const r = s.pacote().roboUR!;
    expect(typeof r.rotinaEmExecucao).toBe('number');
    expect(typeof r.executando).toBe('boolean');
    expect(r.posicaoCartesiana).toBeNull();
    expect(r.posicaoJuntas).toBeNull();
  });
  it('ciclo completo sem falha de cinemática e dentro do envelope', () => {
    const s = criarSimulador({ velocidadePercent: 100, ruidoMm: 0 });
    for (let i = 0; i < 1200; i++) {
      s.passo(0.5);
      const p = s.pacote().roboUR!.posicaoCartesiana!;
      expect(Math.abs(p.x)).toBeLessThanOrEqual(500);
      expect(p.z).toBeGreaterThanOrEqual(0);
    }
    expect(s.info().falhasIk).toBe(0);
  });
});
