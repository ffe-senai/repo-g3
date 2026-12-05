// Tipos do gerador de telemetria (packages/simulador, escrito em JavaScript).
declare module '@smart40/simulador' {
  import type { TelemetriaGlobal } from '@smart40/contracts';
  export type TipoInjecao = 'fora-de-faixa' | 'temperatura' | 'emergencia' | 'congelar' | 'ruido' | 'sem-juntas';
  export interface Simulador {
    cfg: { perfil: 'completo' | 'bancada'; velocidadePercent: number; unidade: string; origem: string; semente: number; ruidoMm: number };
    injecoes: Record<TipoInjecao, boolean>;
    passo(dtSegundos: number): void;
    pacote(agora?: Date): TelemetriaGlobal;
    injetar(tipo: string, ligado?: boolean): boolean;
    info(): { pedidos: number; falhasIk: number; perfil: string; velocidadePercent: number };
  }
  export function criarSimulador(opcoes?: Partial<Simulador['cfg']>): Simulador;
  export const ROTINAS_SMART40: Record<number, string>;
}
