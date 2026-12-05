/**
 * Limites e parâmetros do módulo, fora do código dos componentes
 * (Sprint 3, atividade 6.4: "Defina os limites do envelope de trabalho em
 * arquivo de configuração, não no código do componente").
 */

export interface Faixa { min: number; max: number }

/**
 * Envelope de trabalho plausível da ponta da ferramenta (TCP), em mm, na base
 * do robô. Fonte: tabela "Mapeamento Telemétrico do Robô UR3e" da Sprint 3
 * (faixas de operação de posicaoCartesiana). O raio de alcance do UR3e é
 * 500 mm.
 * PENDENTE: substituir pelos limites reais do UR instalado na bancada,
 * informados pelo instrutor, e registrar a fonte aqui e no README.
 */
export const LIMITES: { x: Faixa; y: Faixa; z: Faixa } = {
  x: { min: -500, max: 500 },
  y: { min: -500, max: 500 },
  z: { min: 0, max: 600 },
};
export const FONTE_LIMITES = 'Sprint 3 · Mapeamento Telemétrico do UR3e (faixa de operação). Aguardando limites do UR instalado.';

/** Faixa angular de cada junta mecânica J1..J6 (graus). */
export const LIMITE_JUNTA_GRAUS = 180;

/** Acima disso o painel trava as barras e destaca o alerta (Sprint 3, passo 4). */
export const TEMPERATURA_ALERTA_C = 50;
/** Faixa de operação do sensor de temperatura das juntas (°C). */
export const TEMPERATURA_FAIXA_C: Faixa = { min: 20, max: 65 };

/** Média móvel exponencial: novo = anterior + (medido − anterior) × fator. */
export const SUAVIZACAO = {
  fator: 0.3,
  /** Só re-renderiza se algum eixo mudar mais que isso (mm). */
  limiarMm: 0.05,
};

/** Ciclo da telemetria (Sprint 2: 2 vezes por segundo). */
export const PERIODO_TELEMETRIA_MS = 500;
/** Sem pacote por mais que 3 ciclos → dado vencido (STALE). */
export const STALE_MS = 1500;

/** Garra SCHUNK Co-act EGH: curso máximo aproximado (manual). */
export const CURSO_GARRA_MM = 40;

/** Velocidade reduzida para o primeiro teste com o robô (NR12, Sprint 3). */
export const VELOCIDADE_TESTE_PERCENT = 20;
