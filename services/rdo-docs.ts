// Formato gravado no Firestore. Puro (recebe os valores do SDK), para o app e os testes escreverem igual.
import { type RdoDados, comporTexto, textoEfetivo } from './rdo-model.ts';

export type ClimaAutomatico = { resumo: string; local: string } | null;

export function conteudoDoRdo(dados: RdoDados, textoRevisado?: string) {
  return {
    dados,
    atividades_dia: (textoRevisado?.trim() || comporTexto(dados)).slice(0, 20000),
    efetivo_equipe: textoEfetivo(dados).slice(0, 2000),
  };
}

export function documentoNovo(
  dados: RdoDados,
  extra: { obraId: string; obraRef: unknown; numero: number; email: string; uid: string; agora: unknown; clima: ClimaAutomatico },
) {
  const resumo = extra.clima?.resumo.slice(0, 4000) ?? null;
  return {
    ...conteudoDoRdo(dados),
    status: 'enviado',
    data_registro: extra.agora,
    obra_ref: extra.obraRef,
    obra_id: extra.obraId,
    rdo_numero: extra.numero,
    usuario_email: extra.email,
    usuario_uid: extra.uid,
    clima_resumo: resumo,
    clima_resumo_bruto: resumo,
    clima_resumo_humanizado: resumo,
    clima_localizacao: extra.clima?.local.slice(0, 300) ?? null,
  };
}

/**
 * Duas pessoas salvando ao mesmo tempo disputam o contador: a segunda é recusada pelas regras
 * (número já usado). Repetir a transação lê o contador novo.
 */
export async function comNovaTentativa<T>(operacao: () => Promise<T>, tentativas = 4): Promise<T> {
  for (let i = 1; ; i += 1) {
    try {
      return await operacao();
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (i >= tentativas || (code !== 'permission-denied' && code !== 'aborted' && code !== 'failed-precondition')) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150 * i + Math.random() * 150));
    }
  }
}
