/**
 * Correspondência entre o número da rotina enviado pelo CLP e a função do
 * programa do robô.
 *
 * Fonte: tabela de funções do programa Smart40.urp (pasta "Robô UR" da
 * documentação da bancada). Atividade 6.3: mapear só o que estiver
 * documentado. Qualquer número fora desta tabela aparece como número bruto,
 * sem descrição inventada.
 * Situação: aguardando a confirmação do instrutor de que a bancada roda esta
 * versão do programa.
 */
export const FONTE_ROTINAS = 'Smart40.urp · tabela de funções (pasta Robô UR)';

export const ROTINAS_DOCUMENTADAS: Readonly<Record<number, string>> = {
  1: 'Esteira para posição 1 [B1]',
  2: 'Esteira para posição 2 [B2]',
  3: 'Esteira para posição 3 [B3]',
  4: 'Coleta de lâmina · processo 1',
  5: 'Coleta de lâmina · processo 2',
  6: 'Coleta de lâmina · processo 3',
  7: 'Foto da lâmina (câmera MVISIA)',
  8: 'Descarte da lâmina (aguarda operador)',
  9: 'Bloco 1 · lâmina 1',
  10: 'Bloco 1 · lâmina 3',
  11: 'Bloco 1 · lâmina 2',
  12: 'Bloco 2 · lâmina 1',
  13: 'Bloco 2 · lâmina 3',
  14: 'Bloco 2 · lâmina 2',
  15: 'Bloco 3 · lâmina 1',
  16: 'Bloco 3 · lâmina 3',
  17: 'Bloco 3 · lâmina 2',
  18: 'Posição 3 + tampa',
  19: 'Empilhando 2 andares',
  20: 'Empilhando 3 andares',
  21: 'Retirada da posição 3',
  22: 'Retirada da posição 1',
  23: 'Rampa para esteira',
  24: 'Home',
  25: 'Coleta de lâmina · local 1',
  26: 'Coleta de lâmina · local 2',
  27: 'Coleta de lâmina · local 3',
};

export function descreverRotina(n: number | null | undefined): string | null {
  if (typeof n !== 'number') return null;
  return ROTINAS_DOCUMENTADAS[n] ?? null;
}
