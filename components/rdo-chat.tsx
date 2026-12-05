import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, DISPLAY, Input, Muted, usePalette } from '@/components/ui/kit';
import { useRecorder } from '@/hooks/use-recorder';
import { chatRdo, checkAiHealth, transcribeAudio } from '@/services/ai';
import { aplicarRespostaChat, type Assunto, oQueFalta } from '@/services/rdo-chat';
import type { RdoDados } from '@/services/rdo-model';

type Mensagem = { autor: 'voce' | 'bot'; texto: string };

const OLA: Mensagem = {
  autor: 'bot',
  texto: 'Oi! Me conte o dia do seu jeito que eu preencho o RDO. Ex.: "3 pedreiros e 2 serventes, concretamos a laje, choveu à tarde".',
};

/** Botão flutuante que abre a conversa para preencher o RDO. Nada é salvo sozinho. */
export function RdoChat({ dados, onDados }: { dados: RdoDados; onDados: (dados: RdoDados) => void }) {
  const palette = usePalette();
  const recorder = useRecorder();
  const lista = useRef<ScrollView>(null);
  const informados = useRef(new Set<Assunto>());

  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState<Mensagem[]>([OLA]);
  const [entrada, setEntrada] = useState('');
  const [ocupado, setOcupado] = useState<'ia' | 'audio' | null>(null);
  const [ia, setIa] = useState({ texto: false, voz: false });

  const dizer = (autor: Mensagem['autor'], texto: string) => setMensagens((atual) => [...atual, { autor, texto }]);
  const erro = (e: unknown) => dizer('bot', e instanceof Error && e.message ? e.message : 'Algo deu errado. Tente de novo.');

  const abrir = () => {
    setAberto(true);
    void checkAiHealth().then(setIa);
  };

  const enviar = async () => {
    const pergunta = entrada.trim();
    if (!pergunta || ocupado) return;
    setEntrada('');
    dizer('voce', pergunta);
    setOcupado('ia');
    try {
      // Só a última pergunta vai junto: com a conversa toda o modelo repete e sobrescreve o que já foi ajustado.
      const falava = mensagens.at(-1)?.texto.split('\n\n').at(-1) ?? '';
      const bruto = await chatRdo(pergunta, [{ autor: 'bot', texto: falava }]);
      const r = aplicarRespostaChat(dados, bruto, pergunta);
      r.informados.forEach((assunto) => informados.current.add(assunto));
      onDados(r.dados);
      const falta = oQueFalta(r.dados, informados.current);
      dizer(
        'bot',
        [
          r.preenchidos.length ? `Preenchi:\n${r.preenchidos.map((item) => `• ${item}`).join('\n')}` : r.resposta || 'Não identifiquei nada para preencher.',
          falta.length ? `Ainda falta saber ${falta.join('; ')}.` : 'Parece completo. Confira na etapa Revisão antes de salvar.',
        ].join('\n\n'),
      );
    } catch (e) {
      setEntrada(pergunta);
      erro(e);
    } finally {
      setOcupado(null);
    }
  };

  const gravar = async () => {
    try {
      if (!recorder.recording) {
        await recorder.start();
        return;
      }
      setOcupado('audio');
      const falado = await transcribeAudio(await recorder.stop());
      // Vai para a caixa de texto: a pessoa corrige antes de enviar.
      setEntrada((atual) => `${atual} ${falado}`.trim());
    } catch (e) {
      erro(e);
    } finally {
      setOcupado(null);
    }
  };

  const fechar = () => {
    if (recorder.recording) void recorder.stop().catch(() => undefined);
    setAberto(false);
  };

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Abrir assistente" onPress={abrir} style={[styles.fab, { backgroundColor: palette.accent }]}>
        <Ionicons name="chatbubble-ellipses" size={26} color="#FFFFFF" />
      </Pressable>

      <Modal visible={aberto} transparent animationType="slide" onRequestClose={fechar}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: palette.background, borderColor: palette.border }]}>
            <View style={styles.row}>
              <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>Assistente do RDO</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Fechar assistente" onPress={fechar} hitSlop={12}>
                <Ionicons name="close" size={24} color={palette.text} />
              </Pressable>
            </View>

            <ScrollView ref={lista} style={styles.flex} contentContainerStyle={styles.messages} onContentSizeChange={() => lista.current?.scrollToEnd()}>
              {mensagens.map((m, i) => (
                <View key={i} style={[styles.bubble, m.autor === 'voce' ? [styles.mine, { backgroundColor: palette.primary }] : { backgroundColor: palette.surfaceSoft }]}>
                  <Text selectable style={{ color: m.autor === 'voce' ? palette.primaryText : palette.text, lineHeight: 20 }}>{m.texto}</Text>
                </View>
              ))}
              {ocupado ? <Muted>{ocupado === 'ia' ? 'Pensando... no computador pode levar um minuto.' : 'Transcrevendo...'}</Muted> : null}
            </ScrollView>

            {!ia.texto ? <Muted>O modelo de texto (Qwen) ainda não está disponível. Feche e abra o assistente para verificar de novo.</Muted> : null}
            <Input value={entrada} onChangeText={setEntrada} multiline maxLength={2000} placeholder="Escreva ou grave..." style={styles.input} />
            <View style={styles.row}>
              <Button
                title={recorder.recording ? 'Parar' : 'Gravar'}
                variant={recorder.recording ? 'danger' : 'secondary'}
                icon={recorder.recording ? 'stop' : 'mic'}
                disabled={!recorder.recording && (ocupado !== null || !ia.voz)}
                onPress={() => void gravar()}
                style={styles.flex}
              />
              <Button title="Enviar" icon="send" loading={ocupado === 'ia'} disabled={!ia.texto || !entrada.trim() || ocupado !== null || recorder.recording} onPress={() => void enviar()} style={styles.flex} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fab: { position: 'absolute', right: 20, bottom: 24, width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end', alignItems: 'flex-end' },
  sheet: { width: '100%', maxWidth: 440, height: '85%', borderWidth: 1, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 22, fontFamily: DISPLAY, textTransform: 'uppercase' },
  messages: { gap: 8, paddingVertical: 4 },
  bubble: { maxWidth: '88%', alignSelf: 'flex-start', borderRadius: 12, padding: 12 },
  mine: { alignSelf: 'flex-end' },
  input: { minHeight: 64 },
});
