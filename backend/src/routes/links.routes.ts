import { Router, type Response } from 'express';
import { authenticate, AuthRequest } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  spotifyAuthSchema,
  letterboxdConnectSchema,
  letterboxdImportSchema,
  bookFavoritesSchema,
} from '../schemas/links.schema';
import { prisma } from '../lib/prisma';
import {
  LinkError,
  completarGenerosSpotify,
  connectSpotify,
  getSpotifyAuth,
  isSpotifyConfigured,
  syncSpotifyTaste,
} from '../services/spotify.service';
import {
  connectLetterboxd,
  importLetterboxdCsv,
  importacaoEmAndamento,
  importarHistoricoCompleto,
  syncLetterboxd,
} from '../services/letterboxd.service';
import { recalculateUserEstimates } from '../services/estimate.service';
import { saveTasteEntries } from '../services/taste.service';

const router = Router();

function responderErro(res: Response, error: unknown, mensagem: string) {
  if (error instanceof LinkError) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error(error);
  return res.status(500).json({ error: mensagem });
}

/** O diário (RSS) responde na hora; o histórico completo chega depois e refaz as estimativas. */
function importarHistoricoEmSegundoPlano(userId: string, username: string) {
  void importarHistoricoCompleto(userId, username)
    .then((total) => (total ? recalculateUserEstimates(userId) : undefined))
    .catch((error) => console.error('Histórico completo do Letterboxd:', error));
}

router.get('/status', authenticate, async (req: AuthRequest, res) => {
  try {
    const links = await prisma.linkAccount.findMany({ where: { userId: req.userId! } });
    const spotify = links.find(({ provider }) => provider === 'SPOTIFY');
    const letterboxd = links.find(({ provider }) => provider === 'LETTERBOXD');
    return res.json({
      spotify: {
        available: isSpotifyConfigured(),
        // Conexões do antigo modo de demonstração não são contas reais.
        connected: Boolean(spotify?.accessToken && !spotify.accessToken.startsWith('mock_')),
      },
      letterboxd: {
        username: letterboxd?.providerId ?? null,
        importando: importacaoEmAndamento(req.userId!),
      },
    });
  } catch (error) {
    return responderErro(res, error, 'Erro ao consultar suas conexões');
  }
});

/** Desvincula a conta e apaga os gostos importados dela. */
router.delete('/:provider(spotify|letterboxd)', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const provider = req.params.provider.toUpperCase();
    await prisma.$transaction([
      prisma.linkAccount.deleteMany({ where: { userId, provider } }),
      prisma.tasteEntry.deleteMany({ where: { userId, source: provider } }),
    ]);
    await recalculateUserEstimates(userId);
    return res.json({ success: true });
  } catch (error) {
    return responderErro(res, error, 'Erro ao desconectar a conta');
  }
});

// --- Spotify ---

router.get('/spotify/url', authenticate, (req: AuthRequest, res) => {
  try {
    return res.json(getSpotifyAuth(req.userId!));
  } catch (error) {
    return responderErro(res, error, 'Erro ao iniciar a conexão com o Spotify');
  }
});

router.post(
  '/spotify/exchange',
  authenticate,
  validate(spotifyAuthSchema),
  async (req: AuthRequest, res) => {
    try {
      await connectSpotify(req.userId!, req.body.code, req.body.state);
      return res.json({ connected: true });
    } catch (error) {
      return responderErro(res, error, 'Erro ao conectar o Spotify');
    }
  }
);

router.post('/spotify/sync', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!;
    const { synced, artistas } = await syncSpotifyTaste(userId);
    await recalculateUserEstimates(userId);
    // Os gêneros vêm do Deezer aos poucos: as dicas melhoram assim que terminar.
    void completarGenerosSpotify(userId, artistas)
      .then((atualizadas) => (atualizadas > 0 ? recalculateUserEstimates(userId) : undefined))
      .catch((error) => console.error('Gêneros do Spotify:', error));
    return res.json({ synced });
  } catch (error) {
    return responderErro(res, error, 'Não foi possível sincronizar o Spotify');
  }
});

// --- Livros ---

router.post(
  '/books',
  authenticate,
  validate(bookFavoritesSchema),
  async (req: AuthRequest, res) => {
    try {
      const entries = req.body.items.map(
        (book: { title: string; author?: string; genres: string[] }) => ({
          externalId: `${book.title.trim().toLowerCase()}::${book.author?.trim().toLowerCase() ?? ''}`,
          itemType: 'BOOK' as const,
          title: book.title.trim(),
          creator: book.author?.trim() || undefined,
          genres: book.genres,
        })
      );
      const saved = await saveTasteEntries(req.userId!, 'BOOK', entries);
      return res.json({ saved });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Não foi possível salvar os favoritos de livros' });
    }
  }
);

// --- Letterboxd ---

router.post(
  '/letterboxd/connect',
  authenticate,
  validate(letterboxdConnectSchema),
  async (req: AuthRequest, res) => {
    try {
      const result = await connectLetterboxd(req.userId!, req.body.username);
      await recalculateUserEstimates(req.userId!);
      importarHistoricoEmSegundoPlano(req.userId!, result.username);
      return res.json(result);
    } catch (error) {
      return responderErro(res, error, 'Erro ao conectar o Letterboxd');
    }
  }
);

router.post('/letterboxd/sync', authenticate, async (req: AuthRequest, res) => {
  try {
    const { username, synced } = await syncLetterboxd(req.userId!);
    await recalculateUserEstimates(req.userId!);
    importarHistoricoEmSegundoPlano(req.userId!, username);
    return res.json({ synced });
  } catch (error) {
    return responderErro(res, error, 'Não foi possível sincronizar o Letterboxd');
  }
});

router.post(
  '/letterboxd/import',
  authenticate,
  validate(letterboxdImportSchema),
  async (req: AuthRequest, res) => {
    try {
      const synced = await importLetterboxdCsv(req.userId!, req.body.data);
      await recalculateUserEstimates(req.userId!);
      return res.json({ synced });
    } catch (error) {
      return responderErro(res, error, 'Erro ao importar o histórico do Letterboxd');
    }
  }
);

export default router;
