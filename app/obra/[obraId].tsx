import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Banner, Button, Card, Chips, DISPLAY, Heading, Input, Loading, Muted, Screen, Stat, ThemeToggle, usePalette } from '@/components/ui/kit';
import { useAuth } from '@/contexts/auth-context';
import { type DiarioObra, aprovarDiario, deleteDiarioObra, devolverDiario, getDiariosByObraId, getObraById } from '@/services/diario-rdos';
import { addMembroObra, arquivarObra, excluirObra } from '@/services/obras';
import { STATUS_LABEL, dataBr, gerarCsv, resumoObra, totalPessoas } from '@/services/rdo-model';
import { exportDiarioToPdf, exportarCsv } from '@/services/rdo-pdf';
import { getUsuarioPerfilByUid } from '@/services/usuarios';

const FILTROS = [
  { key: 'todos', label: 'Todos' },
  { key: 'enviado', label: 'Aguardando' },
  { key: 'devolvido', label: 'Devolvidos' },
  { key: 'aprovado', label: 'Aprovados' },
] as const;

type Aviso = { tone: 'danger' | 'success' | 'warning'; text: string };

const dataDoRdo = (rdo: DiarioObra) =>
  rdo.dados ? dataBr(rdo.dados.dataRef) : rdo.dataRegistroIso ? new Date(rdo.dataRegistroIso).toLocaleDateString('pt-BR') : 'Sem data';

export default function PainelObraScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { user, loading } = useAuth();
  const { obraId, aviso: avisoInicial } = useLocalSearchParams<{ obraId: string; aviso?: string }>();

  const [obraNome, setObraNome] = useState('');
  const [obraInfo, setObraInfo] = useState({ ultimoNumero: 0, arquivada: false });
  const [removendoObra, setRemovendoObra] = useState(false);
  const [rdos, setRdos] = useState<DiarioObra[] | null>(null);
  const [perfil, setPerfil] = useState<{ cargo: string; nome: string } | null>(null);
  const [filtro, setFiltro] = useState<string>('todos');
  const [busca, setBusca] = useState('');
  const [membro, setMembro] = useState('');
  const [devolvendo, setDevolvendo] = useState<DiarioObra | null>(null);
  const [motivo, setMotivo] = useState('');
  const [excluindo, setExcluindo] = useState<DiarioObra | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(
    avisoInicial === 'salvo'
      ? { tone: 'success', text: 'RDO salvo.' }
      : avisoInicial === 'fotos'
        ? { tone: 'warning', text: 'RDO salvo, mas alguma foto não foi enviada.' }
        : null,
  );

  const carregar = useCallback(async () => {
    if (!user) return;
    try {
      const [obra, lista, dadosPerfil] = await Promise.all([getObraById(obraId), getDiariosByObraId(obraId), getUsuarioPerfilByUid(user.uid)]);
      setObraNome(obra?.nome_obra ?? 'Obra');
      setObraInfo({ ultimoNumero: obra?.ultimo_rdo_numero ?? 0, arquivada: obra?.arquivada ?? false });
      setRdos(lista);
      setPerfil(dadosPerfil);
    } catch {
      setRdos((atual) => atual ?? []);
      setAviso({ tone: 'danger', text: 'Não foi possível carregar os RDOs desta obra.' });
    }
  }, [obraId, user]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  if (loading) return <Loading />;
  if (!user) return <Redirect href="/login" />;
  if (!user.emailVerified) return <Redirect href="/verify-email" />;
  if (!rdos) return <Loading />;

  const cargo = perfil?.cargo ?? '';
  const edita = cargo === 'Engenheiro' || cargo === 'Gerente';
  const aprova = cargo === 'Gerente' || cargo === 'Fiscal';
  const exclui = cargo === 'Adm';
  const resumo = resumoObra(rdos.map((rdo) => ({ dados: rdo.dados, status: rdo.status })));

  const termo = busca.trim().toLowerCase();
  const visiveis = [...rdos]
    .reverse()
    .filter((rdo) => filtro === 'todos' || rdo.status === filtro)
    .filter((rdo) => `${rdo.rdoNumero} ${dataDoRdo(rdo)} ${rdo.atividadesDia}`.toLowerCase().includes(termo));

  const fecharModal = () => {
    setDevolvendo(null);
    setExcluindo(null);
  };

  const executar = async (acao: () => Promise<void>, sucesso: string, falha: string) => {
    setOcupado(true);
    setAviso(null);
    try {
      await acao();
      await carregar();
      setAviso({ tone: 'success', text: sucesso });
    } catch {
      setAviso({ tone: 'danger', text: falha });
    } finally {
      setOcupado(false);
      fecharModal();
    }
  };

  const convidar = () => {
    const email = membro.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAviso({ tone: 'danger', text: 'Informe um e-mail válido.' });
      return;
    }
    void executar(
      async () => {
        await addMembroObra(obraId, email);
        setMembro('');
      },
      `${email} agora tem acesso a esta obra.`,
      'Não foi possível adicionar à equipe.',
    );
  };

  const csv = () =>
    void exportarCsv(
      'rdos.csv',
      gerarCsv(rdos.map((rdo) => ({ numero: rdo.rdoNumero, dados: rdo.dados, status: rdo.status, texto: rdo.atividadesDia }))),
    ).catch(() => setAviso({ tone: 'danger', text: 'Não foi possível exportar.' }));

  const temHistorico = obraInfo.ultimoNumero > 0;
  const removerObra = async () => {
    setOcupado(true);
    try {
      await (temHistorico ? arquivarObra(obraId, true) : excluirObra(obraId));
      router.replace('/(tabs)');
    } catch {
      setAviso({ tone: 'danger', text: 'Não foi possível concluir. Verifique seu cargo e a conexão.' });
      setRemovendoObra(false);
    } finally {
      setOcupado(false);
    }
  };

  const corStatus = { enviado: palette.warning, aprovado: palette.success, devolvido: palette.danger };

  return (
    <Screen refreshControl={<RefreshControl refreshing={false} onRefresh={() => void carregar()} />}>
      <View style={styles.row}>
        <Button title="Obras" variant="ghost" icon="arrow-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} />
        <ThemeToggle />
      </View>
      <Heading title={obraNome} subtitle="Painel da obra" />
      {aviso ? <Banner tone={aviso.tone}>{aviso.text}</Banner> : null}

      <View style={styles.stats}>
        <Stat value={resumo.rdos} label="RDOs" />
        <Stat value={resumo.pendentes} label="Pendentes" accent={resumo.pendentes > 0} />
        <Stat value={resumo.homemHora} label="Homem-hora" />
        <Stat value={resumo.diasImpraticaveis} label="Dias impraticáveis" />
        <Stat value={resumo.acidentes} label="Acidentes" accent={resumo.acidentes > 0} />
      </View>

      {obraInfo.arquivada ? (
        <>
          <Banner tone="warning">Obra arquivada: não recebe novos RDOs.</Banner>
          {edita || exclui ? (
            <Button title="Reativar obra" icon="refresh" loading={ocupado} onPress={() => void executar(() => arquivarObra(obraId, false), 'Obra reativada.', 'Não foi possível reativar.')} />
          ) : null}
        </>
      ) : (
        <Button title="Novo RDO" icon="add" onPress={() => router.push({ pathname: '/rdo/[obraId]', params: { obraId } })} />
      )}

      <Chips options={FILTROS} value={filtro} onChange={setFiltro} />
      <Input value={busca} onChangeText={setBusca} placeholder="Buscar por número, data ou palavra" />

      {visiveis.length === 0 ? <Muted>{rdos.length === 0 ? 'Nenhum RDO nesta obra ainda.' : 'Nenhum RDO com esse filtro.'}</Muted> : null}

      {visiveis.map((rdo) => (
        <Card key={rdo.id}>
          <View style={styles.row}>
            <Text style={[styles.numero, { color: palette.text }]}>RDO #{rdo.rdoNumero}</Text>
            {rdo.status ? <Text style={[styles.status, { color: corStatus[rdo.status], borderColor: corStatus[rdo.status] }]}>{STATUS_LABEL[rdo.status]}</Text> : null}
          </View>
          <Muted>
            {dataDoRdo(rdo)}
            {rdo.dados ? ` · ${totalPessoas(rdo.dados)} pessoas` : ''}
            {rdo.status === 'aprovado' && rdo.aprovadoNome ? ` · aprovado por ${rdo.aprovadoNome}` : ''}
          </Muted>
          {rdo.status === 'devolvido' && rdo.motivoDevolucao ? <Banner tone="danger">Devolvido: {rdo.motivoDevolucao}</Banner> : null}
          <Text style={[styles.texto, { color: palette.text }]} numberOfLines={8}>{rdo.atividadesDia}</Text>

          <View style={styles.actions}>
            <Button title="PDF" variant="secondary" icon="document-text-outline" onPress={() => void exportDiarioToPdf(obraNome, rdo).catch(() => setAviso({ tone: 'danger', text: 'Não foi possível gerar o PDF.' }))} />
            {edita && rdo.status !== 'aprovado' ? (
              <Button title="Editar" variant="secondary" icon="create-outline" onPress={() => router.push({ pathname: '/rdo/[obraId]', params: { obraId, rdoId: rdo.id } })} />
            ) : null}
            {aprova && rdo.status && rdo.status !== 'aprovado' ? (
              <>
                <Button title="Aprovar" icon="checkmark" disabled={ocupado} onPress={() => void executar(() => aprovarDiario(rdo.id, user.uid, perfil?.nome || user.email || 'Aprovador'), `RDO #${rdo.rdoNumero} aprovado.`, 'Não foi possível aprovar.')} />
                <Button title="Devolver" variant="ghost" icon="return-up-back" onPress={() => { setMotivo(''); setDevolvendo(rdo); }} />
              </>
            ) : null}
            {exclui && rdo.status !== 'aprovado' ? <Button title="Excluir" variant="ghost" icon="trash-outline" onPress={() => setExcluindo(rdo)} /> : null}
          </View>
        </Card>
      ))}

      {rdos.length > 0 ? <Button title="Exportar planilha (CSV)" variant="ghost" icon="download-outline" onPress={csv} /> : null}

      {edita || exclui ? (
        <Card>
          <Input label="Convidar para a equipe" value={membro} onChangeText={setMembro} autoCapitalize="none" keyboardType="email-address" placeholder="colega@empresa.com" />
          <Button title="Adicionar" variant="secondary" icon="person-add-outline" onPress={convidar} disabled={ocupado} />
        </Card>
      ) : null}

      {(edita || exclui) && !obraInfo.arquivada ? (
        <Button title={temHistorico ? 'Arquivar obra' : 'Excluir obra'} variant="ghost" icon={temHistorico ? 'archive-outline' : 'trash-outline'} onPress={() => setRemovendoObra(true)} />
      ) : null}

      <Modal transparent visible={removendoObra} animationType="fade" onRequestClose={() => setRemovendoObra(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.modal, { backgroundColor: palette.surface }]}>
            <Text style={[styles.numero, { color: palette.text }]}>{temHistorico ? 'Arquivar obra?' : 'Excluir obra?'}</Text>
            <Muted>
              {temHistorico
                ? `"${obraNome}" sai da lista. Os RDOs ficam guardados e você pode reativar depois.`
                : `"${obraNome}" nunca teve RDO e será apagada de forma permanente.`}
            </Muted>
            <Button title="Cancelar" variant="secondary" onPress={() => setRemovendoObra(false)} />
            <Button title={temHistorico ? 'Sim, arquivar' : 'Sim, excluir'} variant="danger" loading={ocupado} onPress={() => void removerObra()} />
          </View>
        </View>
      </Modal>

      <Modal transparent visible={Boolean(devolvendo || excluindo)} animationType="fade" onRequestClose={fecharModal}>
        <View style={styles.backdrop}>
          <View style={[styles.modal, { backgroundColor: palette.surface }]}>
            <Text style={[styles.numero, { color: palette.text }]}>{devolvendo ? `Devolver RDO #${devolvendo.rdoNumero}` : `Excluir RDO #${excluindo?.rdoNumero}?`}</Text>
            {devolvendo ? (
              <Input label="O que precisa ser corrigido" value={motivo} onChangeText={setMotivo} multiline maxLength={500} placeholder="Motivo da devolução" />
            ) : (
              <Muted>Apaga o relatório e as fotos de forma permanente. O número fica vago; os demais não mudam.</Muted>
            )}
            <Button title="Cancelar" variant="secondary" onPress={fecharModal} />
            {devolvendo ? (
              <Button title="Confirmar devolução" loading={ocupado} disabled={!motivo.trim()} onPress={() => void executar(() => devolverDiario(devolvendo.id, motivo), 'RDO devolvido para correção.', 'Não foi possível devolver.')} />
            ) : (
              <Button title="Sim, excluir" variant="danger" loading={ocupado} onPress={() => excluindo && void executar(() => deleteDiarioObra(excluindo.id), `RDO #${excluindo.rdoNumero} excluído.`, 'Não foi possível excluir.')} />
            )}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  numero: { fontSize: 24, fontFamily: DISPLAY, textTransform: 'uppercase' },
  status: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, borderWidth: 1.5, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  texto: { fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modal: { width: '100%', maxWidth: 400, borderRadius: 8, padding: 20, gap: 12 },
});
