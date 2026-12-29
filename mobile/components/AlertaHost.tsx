import ModalConfirmacao from '@/components/ModalConfirmacao';
import { useAlertaStore } from '@/lib/alerta';

/** Exibe os alertas de lib/alerta. Deve existir uma única vez, no layout raiz. */
export default function AlertaHost() {
  const atual = useAlertaStore((state) => state.fila[0]);
  const fecharAtual = useAlertaStore((state) => state.fecharAtual);

  if (!atual) return null;

  return (
    <ModalConfirmacao
      key={atual.id}
      titulo={atual.titulo}
      mensagem={atual.mensagem}
      icone={atual.icone}
      textoConfirmar={atual.textoConfirmar}
      textoCancelar={atual.textoCancelar}
      onConfirmar={() => {
        fecharAtual();
        atual.onConfirmar?.();
      }}
      onCancelar={fecharAtual}
    />
  );
}
