/**
 * usePosicaoRobo · Sprint 3, atividade 6.1 (hook de posição com suavização).
 *
 * - escuta 'smart40:telemetria' publicado pelo App Shell;
 * - guarda a última posição exibida em um useRef;
 * - aplica valorNovo = anterior + (medido − anterior) × 0.3;
 * - só atualiza o estado se a mudança passar do limiar mínimo;
 * - remove o listener no retorno do useEffect;
 * - devolve também se a posição está disponível na telemetria.
 *
 * Duas decisões além do código de referência:
 *  1. o primeiro pacote é exibido como veio (a referência parte de 0,0,0 e
 *     mostraria números "subindo do zero" que nunca existiram);
 *  2. valor fora do envelope NÃO é suavizado nem descartado: é exibido
 *     bruto, com alerta, para diagnóstico (atividade 6.4).
 */
import { useEffect, useRef, useState } from 'react';
import { EVENTOS, type PosicaoCartesiana, type TelemetriaGlobal } from '@smart40/contracts';
import { mudouAcimaDoLimiar, posicaoBemFormada, posicaoValida, suavizarPosicao } from './lib/posicao';

export interface EstadoPosicao {
  /** Posição suavizada (mm). Só tem significado quando disponivel = true. */
  posicao: PosicaoCartesiana;
  /** Última posição recebida, sem suavização (mm). */
  bruta: PosicaoCartesiana | null;
  /** A telemetria trouxe posição numérica neste ciclo. */
  disponivel: boolean;
  /** A posição está dentro do envelope de trabalho. */
  valida: boolean;
}

export function usePosicaoRobo(): EstadoPosicao {
  const [posicao, setPosicao] = useState<PosicaoCartesiana>({ x: 0, y: 0, z: 0 });
  const [bruta, setBruta] = useState<PosicaoCartesiana | null>(null);
  const [disponivel, setDisponivel] = useState(false);
  const [valida, setValida] = useState(true);
  const anterior = useRef<PosicaoCartesiana | null>(null);

  useEffect(() => {
    const aoReceber = (evento: Event) => {
      const t = (evento as CustomEvent<TelemetriaGlobal>).detail;
      const dados = t?.roboUR?.posicaoCartesiana;
      if (!posicaoBemFormada(dados)) {
        // ausência (null/undefined) ou campo não numérico: nunca vira zero
        anterior.current = null;
        setDisponivel(false);
        setBruta(null);
        return;
      }
      const dentro = posicaoValida(dados);
      setBruta(dados);
      setValida(dentro);
      setDisponivel(true);
      if (!dentro) {
        anterior.current = null; // ao voltar para a faixa, recomeça sem herdar o valor errado
        return;
      }
      const prev = anterior.current;
      const nova = prev ? suavizarPosicao(dados, prev) : { ...dados };
      anterior.current = nova;
      if (!prev || mudouAcimaDoLimiar(nova, prev)) setPosicao(nova);
    };
    window.addEventListener(EVENTOS.telemetria, aoReceber);
    return () => window.removeEventListener(EVENTOS.telemetria, aoReceber);
  }, []);

  return { posicao, bruta, disponivel, valida };
}
