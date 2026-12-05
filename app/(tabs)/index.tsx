import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Banner, Button, Card, Chips, DISPLAY, Heading, Input, Label, Muted, Screen, ThemeToggle, usePalette } from '@/components/ui/kit';
import { WeatherCard } from '@/components/weather-card';
import { useAuth } from '@/contexts/auth-context';
import { useWeather } from '@/hooks/use-weather';
import { createObra, getObrasByUserEmail, type Obra } from '@/services/obras';
import { TIPOS_OBRA } from '@/services/rdo-model';

const TIPOS = TIPOS_OBRA.map((tipo) => ({ key: tipo, label: tipo }));

export default function ObrasScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { user } = useAuth();
  const weather = useWeather();
  const desktop = useWindowDimensions().width >= 1100;

  const [obras, setObras] = useState<Obra[]>([]);
  const [fetching, setFetching] = useState(true);
  const [busca, setBusca] = useState('');
  const [verArquivadas, setVerArquivadas] = useState(false);
  const [formAberto, setFormAberto] = useState(false);
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<string>('Residencial');
  const [endereco, setEndereco] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!user?.email) return;
    try {
      const result = await getObrasByUserEmail(user.email);
      setObras(result.sort((a, b) => a.nome_obra.localeCompare(b.nome_obra, 'pt-BR')));
      setErro(null);
    } catch {
      setErro('Não foi possível carregar as obras. Puxe para atualizar.');
    } finally {
      setFetching(false);
    }
  }, [user?.email]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  const criar = async () => {
    if (!nome.trim() || !user?.email) {
      setErro('Informe o nome da obra.');
      return;
    }

    setSalvando(true);
    setErro(null);
    try {
      await createObra(nome, user.email, tipo, endereco);
      setNome('');
      setEndereco('');
      setFormAberto(false);
      await carregar();
    } catch {
      setErro('Não foi possível criar a obra. Somente Engenheiro, Gerente ou Adm podem criar.');
    } finally {
      setSalvando(false);
    }
  };

  const filtro = busca.trim().toLowerCase();
  const arquivadas = obras.filter((obra) => obra.arquivada).length;
  const mostrarArquivadas = verArquivadas && arquivadas > 0;
  const visiveis = obras.filter((obra) => obra.arquivada === mostrarArquivadas).filter((obra) => `${obra.nome_obra} ${obra.tipo ?? ''} ${obra.endereco ?? ''}`.toLowerCase().includes(filtro));
  const local = weather.origem?.tipo === 'gps' ? weather.summary : null;

  return (
    <Screen wide refreshControl={<RefreshControl refreshing={false} onRefresh={() => void carregar()} />}>
      <Heading title="Hoje na obra" subtitle={new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} right={<ThemeToggle />} />
      {erro ? <Banner tone="danger">{erro}</Banner> : null}

      <View style={[styles.layout, desktop && styles.layoutDesktop]}>
        <View style={desktop ? styles.side : undefined}>
          <WeatherCard weather={weather} />
        </View>

        <View style={[styles.list, desktop && styles.flex]}>
          {obras.length > 3 ? <Input value={busca} onChangeText={setBusca} placeholder="Buscar obra" /> : null}
          {fetching ? <ActivityIndicator size="large" color={palette.accent} /> : null}
          {!fetching && obras.length === 0 ? <Muted>Nenhuma obra vinculada ao seu e-mail ainda.</Muted> : null}

          {visiveis.map((obra) => (
            <Card key={obra.id}>
              <View style={styles.row}>
                <View style={[styles.marker, { backgroundColor: palette.accent }]} />
                <View style={styles.flex}>
                  <Text style={[styles.tag, { color: palette.textMuted }]}>{obra.tipo ?? 'Obra'}</Text>
                  <Text style={[styles.name, { color: palette.text }]}>{obra.nome_obra}</Text>
                  {obra.endereco ? <Muted>{obra.endereco}</Muted> : null}
                </View>
                <View style={styles.count}>
                  <Text style={[styles.countValue, { color: palette.text }]}>{obra.ultimo_rdo_numero}</Text>
                  <Text style={[styles.tag, { color: palette.textMuted }]}>Último RDO</Text>
                </View>
              </View>
              <View style={styles.row}>
                {obra.arquivada ? null : (
                  <Button title="Novo RDO" icon="add" onPress={() => router.push({ pathname: '/rdo/[obraId]', params: { obraId: obra.id } })} style={styles.flex} />
                )}
                <Button title="Painel" variant="secondary" icon="stats-chart" onPress={() => router.push({ pathname: '/obra/[obraId]', params: { obraId: obra.id } })} style={styles.flex} />
              </View>
            </Card>
          ))}

          {arquivadas > 0 ? (
            <Button title={mostrarArquivadas ? 'Voltar às obras ativas' : `Ver arquivadas (${arquivadas})`} variant="ghost" icon="archive-outline" onPress={() => setVerArquivadas(!mostrarArquivadas)} />
          ) : null}
          <Button title={formAberto ? 'Cancelar' : 'Cadastrar obra'} variant="ghost" icon={formAberto ? 'close' : 'business'} onPress={() => setFormAberto((value) => !value)} />
          {formAberto ? (
            <Card>
              <Input label="Nome da obra" value={nome} onChangeText={setNome} placeholder="Ex.: Residencial Aurora - Bloco B" maxLength={120} />
              <Label>Tipo</Label>
              <Chips options={TIPOS} value={tipo} onChange={setTipo} />
              <Input label="Endereço" value={endereco} onChangeText={setEndereco} placeholder="Rua, número, cidade ou trecho" maxLength={300} />
              {local ? (
                <Button title="Usar minha localização" variant="ghost" icon="navigate" onPress={() => setEndereco(`${local.locationLabel} (${local.latitude.toFixed(5)}, ${local.longitude.toFixed(5)})`)} />
              ) : null}
              <Button title="Criar obra" onPress={() => void criar()} loading={salvando} />
            </Card>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  layout: { gap: 16 },
  layoutDesktop: { flexDirection: 'row', alignItems: 'flex-start' },
  side: { width: 440 },
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  marker: { width: 4, alignSelf: 'stretch' },
  tag: { fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  name: { fontSize: 24, lineHeight: 26, fontFamily: DISPLAY, textTransform: 'uppercase' },
  count: { alignItems: 'flex-end' },
  countValue: { fontSize: 36, lineHeight: 38, fontFamily: DISPLAY },
});
