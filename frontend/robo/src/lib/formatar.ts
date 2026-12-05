/** Texto padrão para dado que a bancada não fornece (Sprint 3, atividade 6.5). */
export const NAO_DISPONIVEL = 'não disponível na configuração atual';
/** Travessão exibido no lugar do número quando não há dado (nunca zero). */
export const TRAVESSAO = '—';

export function numeroOuTravessao(v: number | null | undefined, casas = 1): string {
  return typeof v === 'number' && Number.isFinite(v) ? v.toFixed(casas) : TRAVESSAO;
}

/** Horário local hh:mm:ss.mmm de um ISO 8601. */
export function horaCurta(iso: string | null | undefined): string {
  if (!iso) return TRAVESSAO;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return TRAVESSAO;
  return d.toLocaleTimeString('pt-BR', { hour12: false }) + '.' + String(d.getMilliseconds()).padStart(3, '0');
}
