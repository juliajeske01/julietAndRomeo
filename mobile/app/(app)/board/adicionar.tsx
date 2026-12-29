import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/Texto';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import ChipTipo from '@/components/ChipTipo';
import { alerta } from '@/lib/alerta';
import { colors } from '@/constants/colors';

type BoardItemType = 'MOVIE' | 'SERIE' | 'BOOK' | 'MUSIC';

const tipos: BoardItemType[] = ['MOVIE', 'SERIE', 'BOOK', 'MUSIC'];

export default function AdicionarItemBoardScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [tipo, setTipo] = useState<BoardItemType>('MOVIE');
  const [titulo, setTitulo] = useState('');

  const mutation = useMutation({
    mutationFn: async () => {
      await api.post('/board', { type: tipo, title: titulo.trim() });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['board'] });
      router.back();
    },
    onError: (error: any) => {
      alerta.erro(
        'Não foi possível adicionar',
        error?.response?.data?.error || 'Tente novamente.'
      );
    },
  });

  const adicionar = () => {
    if (!titulo.trim()) {
      alerta.aviso('Título obrigatório', 'Informe o nome do filme, série, livro ou música.');
      return;
    }
    mutation.mutate();
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.conteudo}>
        <Text style={styles.titulo}>Adicionar aos Salvos</Text>

        <Text style={styles.rotulo}>Tipo</Text>
        <View style={styles.tipos}>
          {tipos.map((itemTipo) => (
            <TouchableOpacity
              key={itemTipo}
              style={[
                styles.tipo,
                tipo === itemTipo && styles.tipoSelecionado,
              ]}
              onPress={() => setTipo(itemTipo)}
              accessibilityRole="button"
            >
              <ChipTipo tipo={itemTipo} tamanho="pequeno" />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.rotulo}>Título</Text>
        <TextInput
          style={styles.input}
          value={titulo}
          onChangeText={setTitulo}
          placeholder="Ex: Meu filme favorito"
          placeholderTextColor={colors.cinzaMedio}
          autoCapitalize="sentences"
          returnKeyType="done"
          onSubmitEditing={adicionar}
        />

        <TouchableOpacity
          style={[styles.botao, mutation.isPending && styles.botaoDesabilitado]}
          onPress={adicionar}
          disabled={mutation.isPending}
        >
          <Text style={styles.textoBotao}>
            {mutation.isPending ? 'Adicionando...' : 'Adicionar'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.botaoCancelar}
          onPress={() => router.back()}
          disabled={mutation.isPending}
        >
          <Text style={styles.textoCancelar}>Cancelar</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.creme,
  },
  conteudo: {
    padding: 20,
  },
  titulo: {
    marginBottom: 24,
    fontSize: 28,
    fontWeight: '800',
    color: colors.rosaProfundo,
  },
  rotulo: {
    marginBottom: 8,
    fontSize: 16,
    fontWeight: '700',
    color: colors.cinzaEscuro,
  },
  tipos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  tipo: {
    padding: 4,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tipoSelecionado: {
    borderColor: colors.rosaProfundo,
  },
  input: {
    minHeight: 52,
    marginBottom: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cinzaClaro,
    backgroundColor: colors.branco,
    paddingHorizontal: 14,
    color: colors.cinzaEscuro,
  },
  botao: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
    backgroundColor: colors.rosaProfundo,
  },
  botaoDesabilitado: {
    opacity: 0.6,
  },
  textoBotao: {
    color: colors.branco,
    fontSize: 16,
    fontWeight: '800',
  },
  botaoCancelar: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  textoCancelar: {
    color: colors.cinzaEscuro,
    fontWeight: '700',
  },
});
