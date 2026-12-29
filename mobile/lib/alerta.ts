import { Keyboard } from 'react-native';
import { create } from 'zustand';
import type { ModalConfirmacaoProps } from '@/components/ModalConfirmacao';

type Icone = ModalConfirmacaoProps['icone'];

interface DadosAlerta {
  titulo: string;
  mensagem: string;
  icone: Icone;
  textoConfirmar: string;
  /** null: alerta com um botão só. */
  textoCancelar: string | null;
  onConfirmar?: () => void;
}

interface AlertaState {
  fila: (DadosAlerta & { id: number })[];
  fecharAtual: () => void;
}

// Fila: um alerta disparado enquanto outro está aberto aparece em seguida, sem substituí-lo.
export const useAlertaStore = create<AlertaState>()((set) => ({
  fila: [],
  fecharAtual: () => set((state) => ({ fila: state.fila.slice(1) })),
}));

let proximoId = 0;

function mostrar(dados: DadosAlerta) {
  Keyboard.dismiss();
  useAlertaStore.setState((state) => ({ fila: [...state.fila, { ...dados, id: proximoId++ }] }));
}

const informar = (icone: Icone) => (titulo: string, mensagem: string) =>
  mostrar({ titulo, mensagem, icone, textoConfirmar: 'OK', textoCancelar: null });

/** Substitui o Alert do react-native com o visual do app. Pode ser chamado fora de componentes. */
export const alerta = {
  erro: informar('alert-circle'),
  aviso: informar('information-circle'),
  sucesso: informar('checkmark-circle'),
  confirmar: ({
    textoCancelar = 'Cancelar',
    ...dados
  }: Omit<DadosAlerta, 'textoCancelar'> & { textoCancelar?: string }) =>
    mostrar({ ...dados, textoCancelar }),
};
