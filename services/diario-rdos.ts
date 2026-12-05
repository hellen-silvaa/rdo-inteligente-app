import { collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore';

import { db } from '@/services/firebase';
import { conteudoDoRdo } from '@/services/rdo-docs';
import type { RdoDados, StatusRdo } from '@/services/rdo-model';

export type DiarioObra = {
  dados: RdoDados | null;
  status: StatusRdo | null;
  aprovadoNome: string | null;
  motivoDevolucao: string | null;
  id: string;
  obraId: string;
  rdoNumero: number;
  atividadesDia: string;
  efetivoEquipe: string | null;
  dataRegistroIso: string | null;
  climaResumo: string | null;
  climaResumoBruto: string | null;
  climaResumoHumanizado: string | null;
  climaLocalizacao: string | null;
  usuarioEmail: string | null;
};

function toIsoDate(value: unknown) {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  return null;
}

export async function getDiariosByObraId(obraId: string): Promise<DiarioObra[]> {
  const diariosRef = collection(db, 'diarios_obras');
  const diariosQueryByObraId = query(diariosRef, where('obra_id', '==', obraId));
  const snapshotByObraId = await getDocs(diariosQueryByObraId);

  const docsByObraId = snapshotByObraId.docs;
  let docs = docsByObraId;

  if (docs.length === 0) {
    const obraRef = doc(db, 'obras', obraId);
    const diariosQueryByObraRef = query(diariosRef, where('obra_ref', '==', obraRef));
    const snapshotByObraRef = await getDocs(diariosQueryByObraRef);
    docs = snapshotByObraRef.docs;
  }

  return docs
    .map((docSnapshot) => {
    const data = docSnapshot.data() as Partial<DiarioObra> & {
      data_registro?: unknown;
      atividades_dia?: string;
      efetivo_equipe?: string | null;
      obra_id?: string;
      rdo_numero?: number;
      clima_resumo?: string | null;
      clima_resumo_bruto?: string | null;
      clima_resumo_humanizado?: string | null;
      clima_localizacao?: string | null;
      usuario_email?: string | null;
    };

      const extra = docSnapshot.data() as { dados?: RdoDados; status?: StatusRdo; aprovado_nome?: string; motivo_devolucao?: string };

      return {
        dados: extra.dados ?? null,
        status: extra.status ?? null,
        aprovadoNome: extra.aprovado_nome ?? null,
        motivoDevolucao: extra.motivo_devolucao ?? null,
        id: docSnapshot.id,
        obraId: data.obra_id ?? obraId,
        rdoNumero: data.rdo_numero ?? 0,
        atividadesDia: data.atividades_dia ?? '',
        efetivoEquipe: data.efetivo_equipe ?? null,
        dataRegistroIso: toIsoDate(data.data_registro),
        climaResumoBruto: data.clima_resumo_bruto ?? null,
        climaResumoHumanizado: data.clima_resumo_humanizado ?? null,
        climaResumo: data.clima_resumo_humanizado ?? data.clima_resumo_bruto ?? data.clima_resumo ?? null,
        climaLocalizacao: data.clima_localizacao ?? null,
        usuarioEmail: data.usuario_email ?? null,
      };
    })
    .sort((a, b) => {
      const timeA = a.dataRegistroIso ? new Date(a.dataRegistroIso).getTime() : 0;
      const timeB = b.dataRegistroIso ? new Date(b.dataRegistroIso).getTime() : 0;

      if (timeA !== timeB) {
        return timeA - timeB;
      }

      return a.rdoNumero - b.rdoNumero;
    });
}

/** Editar um RDO devolvido o coloca de novo na fila de aprovação. */
export async function updateDiarioObra(diarioId: string, dados: RdoDados, editorUid: string) {
  await updateDoc(doc(db, 'diarios_obras', diarioId), {
    ...conteudoDoRdo(dados),
    status: 'enviado',
    editado_em: serverTimestamp(),
    editado_por: editorUid,
  });
}

export async function aprovarDiario(diarioId: string, uid: string, nome: string) {
  await updateDoc(doc(db, 'diarios_obras', diarioId), {
    status: 'aprovado',
    aprovado_por: uid,
    aprovado_nome: nome,
    aprovado_em: serverTimestamp(),
  });
}

export async function devolverDiario(diarioId: string, motivo: string) {
  await updateDoc(doc(db, 'diarios_obras', diarioId), { status: 'devolvido', motivo_devolucao: motivo.trim() });
}

// A numeração é oficial: excluir não renumera os demais (fica a lacuna, que serve de rastro).
export async function deleteDiarioObra(diarioId: string) {
  const fotos = await getDocs(collection(db, 'diarios_obras', diarioId, 'fotos'));
  const batch = writeBatch(db);
  fotos.docs.forEach((foto) => batch.delete(foto.ref));
  batch.delete(doc(db, 'diarios_obras', diarioId));
  await batch.commit();
}

export async function getObraById(obraId: string) {
  const snapshot = await getDoc(doc(db, 'obras', obraId));
  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data() as {
    nome_obra?: string;
    ultimo_rdo_numero?: number;
    arquivada?: boolean;
  };

  return {
    arquivada: data.arquivada === true,
    id: snapshot.id,
    nome_obra: data.nome_obra ?? 'Obra sem nome',
    ultimo_rdo_numero: data.ultimo_rdo_numero ?? 0,
  };
}