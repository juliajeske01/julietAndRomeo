import { prisma } from '../lib/prisma';
import { CATALOGO, type TituloCatalogo } from '../data/catalogo';
import { GENEROS } from '../data/generos';
import { estimarTitulo, montarPerfil, type Dimension, type PerfilGosto } from './estimate.service';
import { normalizeTitle } from './taste.service';

/** Sorteia entre os mais compatíveis, para a dica variar sem perder a afinidade. */
const TAMANHO_SORTEIO = 8;

const MOTIVOS: Record<Dimension, { alto: string; baixo: string }> = {
  aventura: {
    alto: 'Tem a dose de aventura que combina com vocês.',
    baixo: 'Perfeito para um momento tranquilo, do jeito que vocês gostam.',
  },
  social: {
    alto: 'Ótimo para curtir com a turma, como vocês gostam.',
    baixo: 'Combina com um momento só de vocês dois.',
  },
  planejamento: {
    alto: 'Pede dedicação, ideal para quem gosta de tudo bem pensado.',
    baixo: 'Leve e sem compromisso, para deixar rolar.',
  },
  abertura: {
    alto: 'Foge do óbvio, para quem ama descobrir coisas novas.',
    baixo: 'Um queridinho sem erro, do tipo que vocês já curtem.',
  },
};

type PerfilNomeado = PerfilGosto & { nome: string };

function explicar(titulo: TituloCatalogo, perfis: PerfilNomeado[]): string {
  if (perfis.length > 1) {
    const emComum = titulo.generos.find((id) => perfis.every(({ gosta }) => gosta.has(id)));
    if (emComum) return `Tem ${GENEROS[emComum].label}, um favorito de vocês dois.`;
  }
  for (const { nome, gosta } of perfis) {
    const favorito = titulo.generos.find((id) => gosta.has(id));
    if (favorito) return `Tem ${GENEROS[favorito].label}, que ${nome} adora.`;
  }

  const dimensoes = Object.keys(MOTIVOS) as Dimension[];
  const diferenca = (dim: Dimension) =>
    perfis.reduce((soma, perfil) => soma + Math.abs(perfil.scores[dim] - titulo.traits[dim]), 0);
  const melhor = dimensoes.reduce((a, b) => (diferenca(b) < diferenca(a) ? b : a));
  return MOTIVOS[melhor][titulo.traits[melhor] >= 50 ? 'alto' : 'baixo'];
}

/**
 * Recomenda um título novo do catálogo com base no quiz de personalidade do casal.
 * Ficam de fora os títulos já salvos e os que alguém do casal já viu, leu ou ouviu.
 * Se só uma pessoa respondeu o quiz, usa as respostas dela.
 */
export async function recommendFromQuiz(coupleId: string, type?: string, excludeId?: string) {
  const members = await prisma.coupleMember.findMany({
    where: { coupleId },
    include: {
      user: {
        include: {
          personality: true,
          tasteEntries: { select: { itemType: true, title: true, creator: true, genres: true, rating: true } },
        },
      },
    },
  });

  const perfis = members.flatMap(({ user }) =>
    user.personality ? [{ nome: user.name, ...montarPerfil(user.personality.scores, user.tasteEntries) }] : []
  );
  if (perfis.length === 0) {
    return {
      item: null,
      needsQuiz: true,
      reason: 'Respondam o quiz para eu conhecer o gosto de vocês.',
    };
  }

  const salvos = await prisma.boardItem.findMany({
    where: { coupleId },
    select: { type: true, title: true },
  });
  const chave = (tipo: string, titulo: string) => `${tipo}:${normalizeTitle(titulo)}`;
  const conhecidos = new Set([
    ...salvos.map((item) => chave(item.type, item.title)),
    ...members.flatMap(({ user }) =>
      user.tasteEntries.map((entry) => chave(entry.itemType, entry.title))
    ),
  ]);

  const disponiveis = CATALOGO.filter((titulo) => {
    if (type && titulo.type !== type) return false;
    // Nas músicas o catálogo usa "Nome — Artista"; o Spotify importa só o nome.
    const nomes = [titulo.title, titulo.originalTitle, titulo.title.split(' — ')[0]];
    return !nomes.some((nome) => nome && conhecidos.has(chave(titulo.type, nome)));
  });
  // Preferências, não regras: cada filtro só vale se ainda sobrar alguma opção.
  const preferir = (lista: TituloCatalogo[], filtro: (titulo: TituloCatalogo) => boolean) => {
    const filtrada = lista.filter(filtro);
    return filtrada.length > 0 ? filtrada : lista;
  };
  const semEvitados = preferir(
    disponiveis,
    (titulo) => !titulo.generos.some((id) => perfis.some(({ evita }) => evita.has(id)))
  );
  const candidatos = preferir(semEvitados, (titulo) => titulo.id !== excludeId);

  const melhores = candidatos
    .map((titulo) => {
      const total = perfis.reduce(
        (soma, perfil) => soma + estimarTitulo(perfil, { type: titulo.type, externalId: titulo.id }).pct,
        0
      );
      return { titulo, score: Math.round(total / perfis.length) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, TAMANHO_SORTEIO);

  if (melhores.length === 0) {
    return {
      item: null,
      needsQuiz: false,
      reason: 'Vocês já conhecem todas as minhas dicas desse tipo!',
    };
  }

  const { titulo, score } = melhores[Math.floor(Math.random() * melhores.length)];
  const pendente = members.find(({ user }) => !user.personality)?.user.name;
  const aviso = pendente ? ` Quando ${pendente} fizer o quiz, a dica fica ainda melhor.` : '';

  return {
    item: { id: titulo.id, type: titulo.type, title: titulo.title },
    scoreCasais: score,
    needsQuiz: false,
    reason: explicar(titulo, perfis) + aviso,
  };
}
