import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { RdoChat } from '@/components/rdo-chat';
import { Banner, Button, Card, Chips, DISPLAY, Heading, Input, Label, Loading, Muted, Screen, Stepper, ThemeToggle, usePalette } from '@/components/ui/kit';
import { useAuth } from '@/contexts/auth-context';
import { useDraft } from '@/hooks/use-draft';
import { useRecorder } from '@/hooks/use-recorder';
import { useWeather } from '@/hooks/use-weather';
import { checkAiHealth, generateRdoText, transcribeAudio } from '@/services/ai';
import { getDiariosByObraId, getObraById, updateDiarioObra } from '@/services/diario-rdos';
import { createDiarioObra } from '@/services/diarios-obras';
import { type Foto, MAX_FOTOS, listarFotos, obterFoto, salvarFotos } from '@/services/fotos';
import {
  CONDICOES, EQUIPAMENTOS, FUNCOES, NOMES_TURNO, type NomeTurno, type RdoDados, SITUACOES_ATIVIDADE, SITUACOES_EQUIPAMENTO, TIPOS_OCORRENCIA,
  comporTexto, dataBr, hojeLocal, homemHora, novoRdo, parseDataBr, totalPessoas, validarRdo,
} from '@/services/rdo-model';

const PASSOS = ['Dia', 'Equipe', 'Serviços', 'Eventos', 'Revisão'] as const;
type Rascunho = { dados: RdoDados; dataTexto: string; relato: string };

const rascunhoDe = (dados: RdoDados): Rascunho => ({ dados, dataTexto: dataBr(dados.dataRef), relato: '' });
const mensagem = (error: unknown, padrao: string) => (error instanceof Error && error.message ? error.message : padrao);
const chaves = (lista: readonly string[]) => lista.map((item) => ({ key: item, label: item }));
const trocar = <T,>(lista: T[], i: number, patch: Partial<T>) => lista.map((item, indice) => (indice === i ? { ...item, ...patch } : item));
const sem = <T,>(lista: T[], i: number) => lista.filter((_, indice) => indice !== i);
const novaAtividade = (descricao: string) => ({ descricao, local: '', progresso: 0, situacao: 'andamento' as const });

/** Linha removível de uma lista (atividade, ocorrência, material...). */
function Item({ titulo, onRemove, children }: { titulo: string; onRemove: () => void; children: ReactNode }) {
  const palette = usePalette();
  return (
    <View style={[styles.item, { borderColor: palette.border, backgroundColor: palette.background }]}>
      <View style={styles.row}>
        <Text style={[styles.itemTitle, { color: palette.text }]}>{titulo}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Remover ${titulo}`} onPress={onRemove} hitSlop={10}>
          <Ionicons name="close" size={20} color={palette.textMuted} />
        </Pressable>
      </View>
      {children}
    </View>
  );
}

export default function RdoScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { user, loading } = useAuth();
  const { obraId, rdoId } = useLocalSearchParams<{ obraId: string; rdoId?: string }>();
  const weather = useWeather();
  const recorder = useRecorder();

  const [obraNome, setObraNome] = useState('');
  const [anterior, setAnterior] = useState<RdoDados | null>(null);
  const [passo, setPasso] = useState(0);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [fotosSalvas, setFotosSalvas] = useState<Foto[]>([]);
  const [outro, setOutro] = useState('');
  const [ia, setIa] = useState({ texto: false, voz: false });
  const [busy, setBusy] = useState<'audio' | 'ia' | 'salvar' | null>(null);
  const [aviso, setAviso] = useState<{ tone: 'danger' | 'success' | 'warning'; text: string } | null>(null);

  const chave = user && obraId ? `@rdo/v2/${user.uid}/${obraId}/${rdoId ?? 'novo'}` : null;
  const { draft, falhou, update, clear } = useDraft<Rascunho>(chave, async () => {
    if (!rdoId) return rascunhoDe(novoRdo());
    const rdo = (await getDiariosByObraId(obraId)).find((item) => item.id === rdoId);
    if (!rdo) throw new Error('RDO não encontrado.');
    // Registros antigos só têm texto: ele vira observação para não se perder.
    return rascunhoDe(rdo.dados ?? { ...novoRdo(rdo.dataRegistroIso?.slice(0, 10)), observacoes: rdo.atividadesDia });
  });

  useEffect(() => {
    if (!obraId || !user) return;
    void getObraById(obraId).then((obra) => setObraNome(obra?.nome_obra ?? '')).catch(() => undefined);
    void getDiariosByObraId(obraId)
      .then((lista) => setAnterior([...lista].reverse().find((item) => item.dados && item.id !== rdoId)?.dados ?? null))
      .catch(() => undefined);
    if (rdoId) void listarFotos(rdoId).then(setFotosSalvas).catch(() => undefined);
    void checkAiHealth().then(setIa);
  }, [obraId, rdoId, user]);

  if (loading) return <Loading />;
  if (!user) return <Redirect href="/login" />;
  if (!user.emailVerified) return <Redirect href="/verify-email" />;

  const voltar = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  if (falhou) {
    return (
      <Screen>
        <Banner tone="danger">Não foi possível abrir este RDO.</Banner>
        <Button title="Voltar" onPress={voltar} />
      </Screen>
    );
  }
  if (!draft) return <Loading />;

  const dados = draft.dados;
  const mudar = (patch: Partial<RdoDados>) => update((atual) => ({ dados: { ...atual.dados, ...patch } }));

  const quantidade = (funcao: string) => dados.efetivo.find((item) => item.funcao === funcao)?.quantidade ?? 0;
  const definirEfetivo = (funcao: string, valor: number) => {
    const resto = dados.efetivo.filter((item) => item.funcao !== funcao);
    mudar({ efetivo: valor === 0 ? resto : quantidade(funcao) ? dados.efetivo.map((item) => (item.funcao === funcao ? { ...item, quantidade: valor } : item)) : [...resto, { funcao, quantidade: valor }] });
  };
  const funcoes = [...new Set<string>([...FUNCOES, ...dados.efetivo.map((item) => item.funcao)])];

  // Sugestão a partir da previsão do local; a pessoa confere antes de salvar.
  const preencherClima = () => {
    const [manha, tarde, noite] = (weather.summary?.periods ?? []).map((periodo) => {
      const texto = periodo.condition;
      const condicao = /trovoada|pancada/.test(texto) ? 'chuva_forte' : /chuv/.test(texto) ? 'chuva_fraca' : /limpo|parcialmente/.test(texto) ? 'sol' : 'nublado';
      return { condicao, praticavel: condicao !== 'chuva_forte' } as const;
    });
    if (manha && tarde && noite) mudar({ clima: { manha, tarde, noite } });
  };

  const gravar = async () => {
    setAviso(null);
    if (!recorder.recording) {
      await recorder.start().catch((error) => setAviso({ tone: 'danger', text: mensagem(error, 'Não foi possível gravar.') }));
      return;
    }
    setBusy('audio');
    try {
      const texto = await transcribeAudio(await recorder.stop());
      update((atual) => ({ relato: `${atual.relato}\n${texto}`.trim() }));
      setAviso({ tone: 'success', text: 'Transcrito. Confira o texto antes de usar.' });
    } catch (error) {
      setAviso({ tone: 'danger', text: mensagem(error, 'Falha ao transcrever. Digite o relato.') });
    } finally {
      setBusy(null);
    }
  };

  // A IA organiza o relato em atividades; a pessoa revisa cada linha.
  const organizar = async () => {
    setBusy('ia');
    setAviso({ tone: 'warning', text: 'Organizando o relato no seu computador. Pode levar alguns minutos.' });
    try {
      const texto = await generateRdoText(draft.relato.trim());
      const [atividades = '', observacoes = ''] = texto.split(/OBSERVA[ÇC][ÕO]ES:?/i);
      const linhas = atividades.split('\n').map((l) => l.trim()).filter((l) => l && !/^ATIVIDADES/i.test(l)).map((l) => l.replace(/^[-•*]\s*/, ''));
      const obs = observacoes.replace(/^\s*[-•*]\s*/gm, '').trim();
      update((atual) => ({
        relato: '',
        dados: {
          ...atual.dados,
          atividades: [...atual.dados.atividades, ...linhas.filter(Boolean).map(novaAtividade)],
          observacoes: [atual.dados.observacoes, /^sem observa/i.test(obs) ? '' : obs].filter(Boolean).join('\n'),
        },
      }));
      setAviso({ tone: 'success', text: 'Pronto. Revise cada atividade: a IA pode errar.' });
    } catch (error) {
      setAviso({ tone: 'danger', text: mensagem(error, 'A IA não respondeu.') });
    } finally {
      setBusy(null);
    }
  };

  const vagas = Math.max(0, MAX_FOTOS - fotosSalvas.length);

  const adicionarFoto = async (origem: 'camera' | 'galeria') => {
    try {
      const imagem = await obterFoto(origem);
      if (imagem) setFotos((atual) => [...atual, { imagem, legenda: '' }].slice(0, vagas));
    } catch (error) {
      setAviso({ tone: 'danger', text: mensagem(error, 'Não foi possível adicionar a foto.') });
    }
  };

  const salvar = async () => {
    const final = { ...dados, dataRef: parseDataBr(draft.dataTexto) ?? '' };
    const erros = validarRdo(final);
    if (erros.length > 0 || !user.email) {
      setAviso({ tone: 'danger', text: erros.join(' ') || 'Sessão sem e-mail.' });
      return;
    }

    setBusy('salvar');
    setAviso(null);
    try {
      let id: string;
      if (rdoId) {
        await updateDiarioObra(rdoId, final, user.uid);
        id = rdoId;
      } else {
        // Clima automático só para o dia de hoje; em lançamento retroativo ele seria falso.
        const clima = final.dataRef === hojeLocal() && weather.summary ? { resumo: weather.summary.summaryText, local: weather.summary.locationLabel } : null;
        id = (await createDiarioObra({ obraId, dados: final, userEmail: user.email, userUid: user.uid, clima })).diarioId;
      }
      // O RDO já está salvo: falha em foto não pode gerar um RDO duplicado numa nova tentativa.
      const falhaFotos = await salvarFotos(id, user.uid, fotos).then(() => false, () => true);
      await clear();
      router.replace({ pathname: '/obra/[obraId]', params: { obraId, aviso: falhaFotos ? 'fotos' : 'salvo' } });
    } catch {
      setAviso({ tone: 'danger', text: 'Falha ao salvar. O rascunho continua no aparelho: tente de novo quando houver conexão.' });
      setBusy(null);
    }
  };

  const ocupado = busy !== null || recorder.recording;

  return (
    <View style={styles.flex}>
    <Screen>
      <View style={styles.row}>
        <Button title="Voltar" variant="ghost" icon="arrow-back" onPress={voltar} disabled={ocupado} />
        <ThemeToggle />
      </View>
      <Heading title={rdoId ? 'Corrigir RDO' : 'Novo RDO'} subtitle={obraNome} />

      <View style={styles.steps}>
        {PASSOS.map((nome, i) => (
          <Pressable key={nome} accessibilityRole="tab" accessibilityState={{ selected: i === passo }} onPress={() => setPasso(i)} style={styles.stepTab}>
            <View style={[styles.bar, { backgroundColor: i <= passo ? palette.accent : palette.border }]} />
            <Text style={[styles.stepName, { color: i === passo ? palette.text : palette.textMuted }]} numberOfLines={1}>{nome}</Text>
          </Pressable>
        ))}
      </View>

      {aviso ? <Banner tone={aviso.tone}>{aviso.text}</Banner> : null}

      {passo === 0 ? (
        <Card>
          <Input label="Data do relato (dia/mês/ano)" value={draft.dataTexto} onChangeText={(dataTexto) => update({ dataTexto })} placeholder="dd/mm/aaaa" maxLength={10} />
          {weather.summary && draft.dataTexto === dataBr(hojeLocal()) ? (
            <Button title="Preencher com o clima do local" variant="secondary" icon="partly-sunny" onPress={preencherClima} />
          ) : null}
          {(Object.keys(NOMES_TURNO) as NomeTurno[]).map((turno) => (
            <View key={turno} style={styles.block}>
              <Label>{NOMES_TURNO[turno]}</Label>
              <Chips options={CONDICOES} value={dados.clima[turno].condicao} onChange={(condicao) => mudar({ clima: { ...dados.clima, [turno]: { ...dados.clima[turno], condicao } } })} />
              <Chips
                options={[{ key: 'sim', label: 'Praticável' }, { key: 'nao', label: 'Impraticável' }]}
                value={dados.clima[turno].praticavel ? 'sim' : 'nao'}
                onChange={(value) => mudar({ clima: { ...dados.clima, [turno]: { ...dados.clima[turno], praticavel: value === 'sim' } } })}
              />
            </View>
          ))}
          <Muted>{weather.summary ? `Clima automático (só para hoje): ${weather.summary.locationLabel}.` : 'Buscando o clima automático...'}</Muted>
        </Card>
      ) : null}

      {passo === 1 ? (
        <>
          <Card>
            <Heading title={`${totalPessoas(dados)} pessoas`} subtitle={`${homemHora(dados)} homem-hora`} />
            {anterior ? (
              <Button title="Repetir equipe do último RDO" variant="secondary" icon="copy-outline" onPress={() => mudar({ efetivo: anterior.efetivo, equipamentos: anterior.equipamentos, jornadaHoras: anterior.jornadaHoras })} />
            ) : null}
            <View style={styles.row}>
              <Text style={[styles.itemTitle, { color: palette.text }]}>Jornada (horas)</Text>
              <Stepper label="jornada" value={dados.jornadaHoras} min={1} max={24} onChange={(jornadaHoras) => mudar({ jornadaHoras })} />
            </View>
            {funcoes.map((funcao) => (
              <View key={funcao} style={styles.row}>
                <Text style={[styles.flex, { color: quantidade(funcao) ? palette.text : palette.textMuted, fontWeight: '600' }]}>{funcao}</Text>
                <Stepper label={funcao} value={quantidade(funcao)} onChange={(valor) => definirEfetivo(funcao, valor)} />
              </View>
            ))}
            <Input value={outro} onChangeText={setOutro} placeholder="Outra função (ex.: Topógrafo)" maxLength={40} />
            <Button title="Incluir função" variant="secondary" disabled={!outro.trim()} onPress={() => { if (!quantidade(outro.trim())) definirEfetivo(outro.trim(), 1); setOutro(''); }} />
          </Card>
          <Card>
            <Label>Equipamentos (toque para incluir)</Label>
            <Chips
              options={chaves(EQUIPAMENTOS)}
              value=""
              onChange={(nome) => { if (!dados.equipamentos.some((e) => e.nome === nome)) mudar({ equipamentos: [...dados.equipamentos, { nome, quantidade: 1, situacao: 'operando' }] }); }}
            />
            {dados.equipamentos.map((item, i) => (
              <Item key={item.nome} titulo={item.nome} onRemove={() => mudar({ equipamentos: sem(dados.equipamentos, i) })}>
                <Stepper label={item.nome} value={item.quantidade} min={1} onChange={(q) => mudar({ equipamentos: trocar(dados.equipamentos, i, { quantidade: q }) })} />
                <Chips options={SITUACOES_EQUIPAMENTO} value={item.situacao} onChange={(situacao) => mudar({ equipamentos: trocar(dados.equipamentos, i, { situacao }) })} />
              </Item>
            ))}
          </Card>
        </>
      ) : null}

      {passo === 2 ? (
        <>
          <Card>
            <Input label="Fale ou digite o que foi feito" value={draft.relato} onChangeText={(relato) => update({ relato })} multiline maxLength={6000} placeholder="Ex.: concretamos a laje do 2º pavimento, faltou cimento à tarde..." />
            <Button
              title={busy === 'audio' ? 'Transcrevendo...' : recorder.recording ? 'Parar gravação' : 'Gravar áudio'}
              variant={recorder.recording ? 'danger' : 'secondary'}
              icon={recorder.recording ? 'stop' : 'mic'}
              loading={busy === 'audio'}
              disabled={!recorder.recording && (busy !== null || !ia.voz)}
              onPress={() => void gravar()}
            />
            <Button title="Adicionar como atividade" variant="secondary" icon="add" disabled={!draft.relato.trim() || ocupado} onPress={() => update((a) => ({ relato: '', dados: { ...a.dados, atividades: [...a.dados.atividades, novaAtividade(a.relato.trim())] } }))} />
            <Button title="Organizar com IA" loading={busy === 'ia'} disabled={!ia.texto || !draft.relato.trim() || ocupado} onPress={() => void organizar()} />
            {!ia.texto ? <Muted>{ia.voz ? 'Gravação disponível. “Organizar com IA” liga quando o modelo de texto terminar de baixar.' : 'IA local desligada: digite e use “Adicionar como atividade”.'}</Muted> : null}
          </Card>
          {dados.atividades.map((item, i) => (
            <Card key={i}>
              <Item titulo={`Atividade ${i + 1}`} onRemove={() => mudar({ atividades: sem(dados.atividades, i) })}>
                <Input value={item.descricao} onChangeText={(descricao) => mudar({ atividades: trocar(dados.atividades, i, { descricao }) })} multiline placeholder="Descrição da atividade" style={styles.short} />
                <Input value={item.local} onChangeText={(local) => mudar({ atividades: trocar(dados.atividades, i, { local }) })} placeholder="Local (pavimento, eixo, estaca, km)" />
                <Chips options={SITUACOES_ATIVIDADE} value={item.situacao} onChange={(situacao) => mudar({ atividades: trocar(dados.atividades, i, { situacao, ...(situacao === 'concluida' ? { progresso: 100 } : {}) }) })} />
                <Label>Avanço: {item.progresso}%</Label>
                <Chips options={chaves(['0', '25', '50', '75', '100'])} value={String(item.progresso)} onChange={(v) => mudar({ atividades: trocar(dados.atividades, i, { progresso: Number(v) }) })} />
              </Item>
            </Card>
          ))}
          <Button title="Atividade em branco" variant="ghost" icon="add" onPress={() => mudar({ atividades: [...dados.atividades, novaAtividade('')] })} />
        </>
      ) : null}

      {passo === 3 ? (
        <>
          <Card>
            <Label>Registrar ocorrência (toque no tipo)</Label>
            <Chips options={TIPOS_OCORRENCIA} value="" onChange={(tipo) => mudar({ ocorrencias: [...dados.ocorrencias, { tipo, descricao: '' }] })} />
            {dados.ocorrencias.map((item, i) => (
              <Item key={i} titulo={TIPOS_OCORRENCIA.find((t) => t.key === item.tipo)?.label ?? item.tipo} onRemove={() => mudar({ ocorrencias: sem(dados.ocorrencias, i) })}>
                <Input value={item.descricao} onChangeText={(descricao) => mudar({ ocorrencias: trocar(dados.ocorrencias, i, { descricao }) })} multiline placeholder="O que aconteceu e a providência" style={styles.short} />
              </Item>
            ))}
          </Card>
          <Card>
            <Label>Materiais recebidos</Label>
            {dados.materiais.map((item, i) => (
              <Item key={`${dados.materiais.length}-${i}`} titulo={`Material ${i + 1}`} onRemove={() => mudar({ materiais: sem(dados.materiais, i) })}>
                <Input value={item.nome} onChangeText={(nome) => mudar({ materiais: trocar(dados.materiais, i, { nome }) })} placeholder="Material (ex.: Concreto fck 30)" />
                <Input defaultValue={item.quantidade ? String(item.quantidade).replace('.', ',') : ''} onChangeText={(v) => mudar({ materiais: trocar(dados.materiais, i, { quantidade: Number(v.replace(',', '.')) || 0 }) })} keyboardType="decimal-pad" placeholder="Quantidade" />
                <Input value={item.unidade} onChangeText={(unidade) => mudar({ materiais: trocar(dados.materiais, i, { unidade }) })} placeholder="Unidade (m³, sc, t)" />
              </Item>
            ))}
            <Button title="Adicionar material" variant="secondary" icon="cube-outline" onPress={() => mudar({ materiais: [...dados.materiais, { nome: '', quantidade: 0, unidade: '' }] })} />
          </Card>
        </>
      ) : null}

      {passo === 4 ? (
        <>
          <Card>
            <Label>Fotos ({fotosSalvas.length + fotos.length}/{MAX_FOTOS})</Label>
            {fotosSalvas.map((foto, i) => (
              <View key={`salva-${i}`} style={styles.block}>
                <Image source={{ uri: foto.imagem }} style={styles.photo} />
                <Muted>{foto.legenda || 'Foto já salva neste RDO'}</Muted>
              </View>
            ))}
            <View style={styles.row}>
              <Button title="Câmera" variant="secondary" icon="camera" onPress={() => void adicionarFoto('camera')} disabled={fotos.length >= vagas} style={styles.flex} />
              <Button title="Galeria" variant="secondary" icon="images" onPress={() => void adicionarFoto('galeria')} disabled={fotos.length >= vagas} style={styles.flex} />
            </View>
            {fotos.map((foto, i) => (
              <Item key={i} titulo={`Foto ${i + 1}`} onRemove={() => setFotos(sem(fotos, i))}>
                <Image source={{ uri: foto.imagem }} style={styles.photo} />
                <Input value={foto.legenda} onChangeText={(legenda) => setFotos(trocar(fotos, i, { legenda }))} placeholder="Legenda" maxLength={200} />
              </Item>
            ))}
            {fotos.length > 0 ? <Muted>Fotos não ficam no rascunho: salve o RDO antes de sair.</Muted> : null}
          </Card>
          <Card>
            <Input label="Observações" value={dados.observacoes} onChangeText={(observacoes) => mudar({ observacoes })} multiline maxLength={4000} placeholder="Pendências, solicitações à fiscalização..." />
            <Label>Prévia</Label>
            <Text style={{ color: palette.text, lineHeight: 20 }}>{comporTexto(dados) || 'Nada registrado ainda.'}</Text>
            <Button title={rdoId ? 'Salvar correção' : 'Fechar o dia'} icon="checkmark" loading={busy === 'salvar'} disabled={ocupado} onPress={() => void salvar()} />
          </Card>
        </>
      ) : null}

      <View style={styles.row}>
        <Button title="Anterior" variant="secondary" disabled={passo === 0 || ocupado} onPress={() => setPasso(passo - 1)} style={styles.flex} />
        {passo < PASSOS.length - 1 ? <Button title="Próximo" disabled={ocupado} onPress={() => setPasso(passo + 1)} style={styles.flex} /> : null}
      </View>
    </Screen>
    <RdoChat dados={dados} onDados={(novos) => update({ dados: novos })} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  block: { gap: 8 },
  steps: { flexDirection: 'row', gap: 6 },
  stepTab: { flex: 1, gap: 6, paddingVertical: 4 },
  bar: { height: 4 },
  stepName: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  item: { borderWidth: 1, borderRadius: 6, padding: 12, gap: 10 },
  itemTitle: { fontSize: 18, fontFamily: DISPLAY, textTransform: 'uppercase' },
  short: { minHeight: 60 },
  photo: { width: '100%', height: 200, borderRadius: 4 },
});
