import { ActivityIndicator, Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/Texto';
import { colors } from '@/constants/colors';

export interface ModalConfirmacaoProps {
  titulo: string;
  mensagem: string;
  textoConfirmar: string;
  /** null esconde o botão de cancelar. */
  textoCancelar?: string | null;
  icone?: keyof typeof Ionicons.glyphMap;
  carregando?: boolean;
  erro?: string | null;
  onConfirmar: () => void;
  onCancelar: () => void;
}

export default function ModalConfirmacao({
  titulo,
  mensagem,
  textoConfirmar,
  textoCancelar = 'Cancelar',
  icone = 'heart-dislike',
  carregando = false,
  erro,
  onConfirmar,
  onCancelar,
}: ModalConfirmacaoProps) {
  const fechar = () => {
    if (!carregando) onCancelar();
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={fechar}>
      <View style={styles.tela}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.fundo]}
          onPress={fechar}
          accessible={false}
        />
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.icone}>
            <Ionicons name={icone} size={26} color={colors.rosaProfundo} />
          </View>
          <Text style={styles.titulo} accessibilityRole="header">{titulo}</Text>
          <Text style={styles.mensagem} selectable>{mensagem}</Text>
          {erro && (
            <Text style={styles.erro} accessibilityLiveRegion="polite">{erro}</Text>
          )}

          <View style={styles.botoes}>
            {textoCancelar !== null && (
              <TouchableOpacity
                style={[styles.botao, styles.botaoCancelar, carregando && styles.desabilitado]}
                onPress={fechar}
                disabled={carregando}
                accessibilityRole="button"
              >
                <Text style={styles.textoCancelar}>{textoCancelar}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.botao, styles.botaoConfirmar]}
              onPress={onConfirmar}
              disabled={carregando}
              accessibilityRole="button"
              accessibilityLabel={textoConfirmar}
              accessibilityState={{ busy: carregando, disabled: carregando }}
            >
              {carregando ? (
                <ActivityIndicator color={colors.branco} />
              ) : (
                <Text style={styles.textoConfirmar}>{textoConfirmar}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  tela: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fundo: {
    backgroundColor: 'rgba(74, 63, 59, 0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    padding: 24,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#F3E4D3',
    backgroundColor: '#FFFAF1',
  },
  icone: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
    backgroundColor: '#FFE7E5',
  },
  titulo: {
    marginTop: 16,
    fontSize: 22,
    fontWeight: '700',
    color: '#C9405A',
    textAlign: 'center',
  },
  mensagem: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 21,
    color: '#4A3F3B',
    textAlign: 'center',
  },
  erro: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#A8324A',
    textAlign: 'center',
  },
  botoes: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  botao: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 23,
  },
  botaoCancelar: {
    backgroundColor: '#FFE7E5',
  },
  botaoConfirmar: {
    backgroundColor: colors.rosaProfundo,
  },
  desabilitado: {
    opacity: 0.6,
  },
  textoCancelar: {
    fontSize: 15,
    fontWeight: '700',
    color: '#A8324A',
    textAlign: 'center',
  },
  textoConfirmar: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.branco,
    textAlign: 'center',
  },
});
