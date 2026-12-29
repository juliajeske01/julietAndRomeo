import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/Texto';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { isAxiosError } from 'axios';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore, type Couple, type User } from '@/lib/store';
import FlorDecorativa from '@/components/FlorDecorativa';
import { useConexoes } from '@/lib/conexoes';
import { alerta } from '@/lib/alerta';
import { colors } from '@/constants/colors';

function messageFromError(error: unknown, fallback: string): string {
  return isAxiosError<{ error?: string }>(error)
    ? error.response?.data?.error ?? fallback
    : fallback;
}

export default function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const coupleStore = useAuthStore((state) => state.couple);
  const setUser = useAuthStore((state) => state.setUser);
  const setCouple = useAuthStore((state) => state.setCouple);
  const clearCouple = useAuthStore((state) => state.clearCouple);
  const logout = useAuthStore((state) => state.logout);

  const { data: conexoes } = useConexoes();

  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [avatarChanged, setAvatarChanged] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [removingPartner, setRemovingPartner] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      const response = await api.get<{ user: User }>('/auth/profile');
      return response.data.user;
    },
    enabled: Boolean(token && user?.id),
    retry: false,
  });

  const coupleQuery = useQuery({
    queryKey: ['couple', user?.id ?? 'current'],
    queryFn: async () => {
      const response = await api.get<{ couple: Couple }>('/couple');
      return response.data.couple;
    },
    enabled: Boolean(token && user?.id),
    retry: false,
  });

  useEffect(() => {
    if (profileQuery.data) {
      setUser(profileQuery.data);
      setAvatarUrl(profileQuery.data.avatarUrl ?? null);
      setAvatarChanged(false);
    }
  }, [profileQuery.data, setUser]);

  useEffect(() => {
    if (coupleQuery.data) setCouple(coupleQuery.data);
    if (isAxiosError(coupleQuery.error) && coupleQuery.error.response?.status === 404) {
      clearCouple();
    }
  }, [clearCouple, coupleQuery.data, coupleQuery.error, setCouple]);

  const couple = coupleQuery.data ?? coupleStore;
  const partner = couple?.members.find((member) => member.userId !== user?.id);

  const chooseAvatar = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        alerta.aviso('Permissão necessária', 'Permita o acesso às fotos para escolher um avatar.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
        base64: true,
        exif: false,
        selectionLimit: 1,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset.base64) {
        alerta.erro('Foto indisponível', 'Não foi possível preparar essa foto. Escolha outra imagem.');
        return;
      }
      const mimeType = asset.mimeType ?? 'image/jpeg';
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        alerta.aviso('Formato não compatível', 'Escolha uma imagem JPEG, PNG ou WebP.');
        return;
      }

      const dataUrl = `data:${mimeType};base64,${asset.base64}`;
      if (dataUrl.length > 700_000) {
        alerta.aviso('Imagem muito grande', 'Escolha uma foto menor para usar como avatar.');
        return;
      }

      setAvatarUrl(dataUrl);
      setAvatarChanged(true);
    } catch (error) {
      console.error(error);
      alerta.erro('Erro', 'Não foi possível abrir suas fotos.');
    }
  };

  const saveProfile = async () => {
    if (newPassword && newPassword.length < 6) {
      alerta.aviso('Senha muito curta', 'A nova senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    if (!avatarChanged && !newPassword) {
      alerta.aviso('Nada para salvar', 'Escolha uma nova foto ou informe uma nova senha.');
      return;
    }

    setSaving(true);
    try {
      const response = await api.patch<{ user: User }>('/auth/profile', {
        ...(avatarChanged ? { avatarUrl } : {}),
        ...(newPassword
          ? {
              currentPassword: currentPassword || undefined,
              newPassword,
            }
          : {}),
      });
      setUser(response.data.user);
      setAvatarUrl(response.data.user.avatarUrl ?? null);
      setAvatarChanged(false);
      setCurrentPassword('');
      setNewPassword('');
      await queryClient.invalidateQueries({ queryKey: ['profile', user?.id] });
      alerta.sucesso('Perfil atualizado', 'Suas alterações foram salvas.');
    } catch (error) {
      alerta.erro('Não foi possível salvar', messageFromError(error, 'Tente novamente.'));
    } finally {
      setSaving(false);
    }
  };

  const removePartner = () => {
    if (!partner) return;

    alerta.confirmar({
      titulo: 'Desvincular o casal?',
      mensagem: `${partner.user.name} perderá acesso ao casal. Sua conta e o board compartilhado ficam com você; o código antigo será invalidado.`,
      icone: 'heart-dislike',
      textoConfirmar: 'Remover parceiro',
      onConfirmar: () => void confirmRemovePartner(),
    });
  };

  const confirmRemovePartner = async () => {
    setRemovingPartner(true);
    try {
      const response = await api.delete<{ couple: Couple }>('/couple/partner');
      setCouple(response.data.couple);
      queryClient.setQueryData(['couple', user?.id ?? 'current'], response.data.couple);
      await queryClient.invalidateQueries({ queryKey: ['couple-taste'] });
      alerta.sucesso(
        'Parceiro removido',
        'Sua conta e seu board foram mantidos. Você pode criar um novo convite quando quiser.'
      );
    } catch (error) {
      alerta.erro('Não foi possível remover', messageFromError(error, 'Tente novamente.'));
    } finally {
      setRemovingPartner(false);
    }
  };

  const avatarSource = avatarUrl
    ? { uri: avatarUrl }
    : null;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.conteudo}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cabecalho}>
          <FlorDecorativa cor={colors.amareloPastel} tamanho={28} />
          <Text style={styles.titulo}>Meu perfil</Text>
          <Text style={styles.subtitulo}>Suas informações e seu casal</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.avatarArea}>
            {avatarSource ? (
              <Image source={avatarSource} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarVazio]}>
                <Text style={styles.avatarInicial}>
                  {user?.name?.trim().charAt(0).toUpperCase() ?? '?'}
                </Text>
              </View>
            )}
            <TouchableOpacity style={styles.botaoFoto} onPress={() => void chooseAvatar()}>
              <Text style={styles.textoBotaoFoto}>
                {avatarUrl ? 'Trocar foto' : 'Adicionar foto'}
              </Text>
            </TouchableOpacity>
            {avatarUrl && (
              <TouchableOpacity
                onPress={() => {
                  setAvatarUrl(null);
                  setAvatarChanged(true);
                }}
              >
                <Text style={styles.linkRemoverFoto}>Remover foto</Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.nome}>{user?.name ?? 'Minha conta'}</Text>
          <Text style={styles.email}>{user?.email}</Text>

          {profileQuery.isLoading && (
            <ActivityIndicator style={styles.indicador} color={colors.rosaProfundo} />
          )}
          {profileQuery.error && (
            <Text style={styles.erro}>
              {messageFromError(profileQuery.error, 'Não foi possível atualizar os dados do perfil.')}
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.tituloCard}>Alterar senha</Text>
          <Text style={styles.descricao}>
            Para contas com senha, informe a senha atual. Contas Google podem criar uma senha sem essa etapa.
          </Text>
          <TextInput
            style={styles.input}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Senha atual"
            placeholderTextColor={colors.cinzaMedio}
            secureTextEntry
            autoComplete="current-password"
          />
          <TextInput
            style={styles.input}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Nova senha (mínimo 6 caracteres)"
            placeholderTextColor={colors.cinzaMedio}
            secureTextEntry
            autoComplete="new-password"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.tituloCard}>Nosso casal</Text>
          {coupleQuery.isLoading ? (
            <ActivityIndicator color={colors.rosaProfundo} />
          ) : partner ? (
            <>
              <Text style={styles.parceiro}>
                Em um casal com {partner.user.name}
              </Text>
              <TouchableOpacity
                style={[styles.botaoDesvincular, removingPartner && styles.desabilitado]}
                onPress={removePartner}
                disabled={removingPartner}
              >
                <Text style={styles.textoDesvincular}>
                  {removingPartner ? 'Removendo...' : 'Remover parceiro'}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.descricao}>
                Convide seu namorado para compartilhar um board e descobrir gostos em comum.
              </Text>
              <TouchableOpacity
                style={styles.botaoPrincipal}
                onPress={() => router.push('/(auth)/pair')}
              >
                <Text style={styles.textoBotaoPrincipal}>
                  {couple ? 'Criar convite para meu namorado' : 'Adicionar meu namorado'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.tituloCard}>Quiz de gostos</Text>
          <Text style={styles.descricao}>
            {partner
              ? `Mudou de gosto? Você e ${partner.user.name} podem refazer o quiz quando quiserem, cada um no seu perfil. As novas respostas substituem as antigas e atualizam as recomendações.`
              : 'Mudou de gosto? Refaça o quiz quando quiser. As novas respostas substituem as antigas e atualizam as recomendações.'}
          </Text>
          <TouchableOpacity
            style={styles.botaoPrincipal}
            onPress={() => router.navigate('/(app)/personality')}
            accessibilityRole="button"
          >
            <Text style={styles.textoBotaoPrincipal}>Refazer quiz</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.tituloCard}>Contas conectadas</Text>
          <Text style={styles.descricao}>
            Letterboxd: {conexoes?.letterboxd.username ? `@${conexoes.letterboxd.username}` : 'não conectado'}
            {'\n'}
            Spotify: {conexoes?.spotify.connected ? 'conectado' : 'não conectado'}
          </Text>
          <TouchableOpacity
            style={styles.botaoPrincipal}
            onPress={() => router.navigate('/(app)/links')}
            accessibilityRole="button"
          >
            <Text style={styles.textoBotaoPrincipal}>Gerenciar conexões</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.botaoSalvar}
          onPress={() => void saveProfile()}
          disabled={saving}
        >
          <Text style={styles.textoBotaoSalvar}>
            {saving ? 'Salvando...' : 'Salvar alterações'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.botaoSair}
          onPress={() =>
            alerta.confirmar({
              titulo: 'Sair da conta?',
              mensagem: 'Você poderá entrar novamente quando quiser.',
              icone: 'log-out-outline',
              textoConfirmar: 'Sair',
              onConfirmar: () => {
                logout();
                router.replace('/(auth)/login');
              },
            })
          }
        >
          <Text style={styles.textoSair}>Sair da conta</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.creme,
  },
  conteudo: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 32,
  },
  cabecalho: {
    alignItems: 'center',
    marginBottom: 20,
  },
  titulo: {
    marginTop: 6,
    color: colors.rosaProfundo,
    fontSize: 30,
    fontWeight: '800',
  },
  subtitulo: {
    color: colors.cinzaEscuro,
    fontSize: 14,
  },
  card: {
    width: '100%',
    padding: 18,
    marginBottom: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.cinzaClaro,
    backgroundColor: colors.branco,
  },
  avatarArea: {
    alignItems: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    marginBottom: 10,
  },
  avatarVazio: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.rosaSuave,
  },
  avatarInicial: {
    color: colors.rosaProfundo,
    fontSize: 42,
    fontWeight: '800',
  },
  botaoFoto: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: colors.rosaSuave,
  },
  textoBotaoFoto: {
    color: colors.rosaProfundo,
    fontSize: 13,
    fontWeight: '800',
  },
  linkRemoverFoto: {
    marginTop: 10,
    color: colors.cinzaEscuro,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  nome: {
    color: colors.preto,
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
  },
  email: {
    marginTop: 4,
    color: colors.cinzaEscuro,
    fontSize: 14,
    textAlign: 'center',
  },
  indicador: {
    marginTop: 12,
  },
  tituloCard: {
    marginBottom: 8,
    color: colors.rosaProfundo,
    fontSize: 18,
    fontWeight: '800',
  },
  descricao: {
    marginBottom: 12,
    color: colors.cinzaEscuro,
    fontSize: 13,
    lineHeight: 19,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: colors.cinzaClaro,
    borderRadius: 13,
    backgroundColor: colors.creme,
    color: colors.preto,
    fontSize: 14,
  },
  parceiro: {
    marginBottom: 14,
    color: colors.cinzaEscuro,
    fontSize: 15,
    fontWeight: '700',
  },
  botaoPrincipal: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: colors.rosaProfundo,
  },
  textoBotaoPrincipal: {
    color: colors.branco,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  botaoDesvincular: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#B3261E',
    borderRadius: 23,
  },
  desabilitado: {
    opacity: 0.6,
  },
  textoDesvincular: {
    color: '#B3261E',
    fontWeight: '800',
  },
  botaoSalvar: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    borderRadius: 26,
    backgroundColor: colors.rosaProfundo,
  },
  textoBotaoSalvar: {
    color: colors.branco,
    fontSize: 15,
    fontWeight: '800',
  },
  botaoSair: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  textoSair: {
    color: colors.cinzaEscuro,
    fontWeight: '700',
  },
  erro: {
    marginTop: 10,
    color: '#B3261E',
    fontSize: 13,
  },
});
