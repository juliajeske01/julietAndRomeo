import { normalizeTitle } from './taste.service';

/**
 * O Spotify não informa mais os gêneros dos artistas para apps no plano gratuito da API.
 * O Deezer informa (por álbum), não pede chave e conhece os gêneros brasileiros.
 * Nomes de https://api.deezer.com/genre; o reconhecimento fica com GENEROS[...].padrao.
 */
const GENEROS_DEEZER: Record<number, string> = {
  132: 'Pop',
  80: 'Sertanejo',
  78: 'MPB',
  472: 'Rap/Funk Brasileiro',
  116: 'Rap/Hip Hop',
  152: 'Rock',
  464: 'Metal',
  113: 'Dance',
  106: 'Electro',
  165: 'R&B',
  169: 'Soul & Funk',
  85: 'Alternativo',
  79: 'Samba/Pagode',
  76: 'Axé/Forró',
  122: 'Reggaeton',
  466: 'Folk',
  144: 'Reggae',
  129: 'Jazz',
  153: 'Blues',
};

const API = 'https://api.deezer.com';
const TIMEOUT_MS = 5_000;
/** O Deezer aceita 50 pedidos a cada 5 s; com folga, para todos os usuários juntos. */
const INTERVALO_MS = 150;
const GENEROS_POR_ARTISTA = 2;
/** Um gênero só entra se aparece em pelo menos metade dos álbuns do principal (remixes enganam). */
const FRACAO_MINIMA = 0.5;

/** "Racionais MC's" e "Racionais MCs" são o mesmo artista. */
const chaveDoNome = (nome: string) => normalizeTitle(nome).replace(/[^\p{L}\p{N}]/gu, '');

const cache = new Map<string, string[]>();
let fila: Promise<unknown> = Promise.resolve();

/** Um pedido por vez, espaçados, para o servidor inteiro não estourar o limite. */
function naFila<T>(tarefa: () => Promise<T>): Promise<T> {
  const vez = fila.then(tarefa);
  fila = vez.catch(() => undefined).then(() => new Promise((ok) => setTimeout(ok, INTERVALO_MS)));
  return vez;
}

async function pedir<T>(caminho: string): Promise<T> {
  const response = await naFila(() => fetch(`${API}${caminho}`, { signal: AbortSignal.timeout(TIMEOUT_MS) }));
  const data = (await response.json()) as T & { error?: unknown };
  // O Deezer responde 200 com { error } quando passa do limite.
  if (!response.ok || data.error) throw new Error(`Deezer ${caminho}: ${response.status}`);
  return data;
}

/**
 * Gêneros mais frequentes nos álbuns do artista. [] se o Deezer não conhece o artista;
 * null se não deu para consultar agora (tenta de novo na próxima sincronização).
 */
export async function generosDoArtista(nome: string): Promise<string[] | null> {
  const chave = chaveDoNome(nome);
  if (!chave) return [];
  const salvo = cache.get(chave);
  if (salvo) return salvo;

  try {
    const busca = await pedir<{ data: { id: number; name: string }[] }>(
      `/search/artist?q=${encodeURIComponent(nome)}&limit=5`
    );
    // Só aceita o nome exato: um artista errado ensinaria um gosto que a pessoa não tem.
    const artista = busca.data.find((item) => chaveDoNome(item.name) === chave);
    let generos: string[] = [];
    if (artista) {
      const albuns = await pedir<{ data: { genre_id?: number }[] }>(`/artist/${artista.id}/albums?limit=25`);
      const contagem = new Map<string, number>();
      for (const { genre_id } of albuns.data) {
        const genero = genre_id != null ? GENEROS_DEEZER[genre_id] : undefined;
        if (genero) contagem.set(genero, (contagem.get(genero) ?? 0) + 1);
      }
      const ordenados = [...contagem].sort((a, b) => b[1] - a[1]);
      generos = ordenados
        .filter(([, total]) => total >= ordenados[0][1] * FRACAO_MINIMA)
        .slice(0, GENEROS_POR_ARTISTA)
        .map(([genero]) => genero);
    }
    cache.set(chave, generos);
    return generos;
  } catch (error) {
    console.warn('Não consegui os gêneros de', nome, error instanceof Error ? error.message : error);
    return null;
  }
}

/** Só para testes. */
export const limparCacheDeezer = () => cache.clear();
