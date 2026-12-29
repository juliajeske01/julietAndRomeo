import { prisma } from '../lib/prisma';

type Dimension = 'aventura' | 'social' | 'planejamento' | 'abertura';

interface PersonalityScores {
  aventura: number;
  social: number;
  planejamento: number;
  abertura: number;
}

function normalizeScores(scores: any): PersonalityScores {
  const defaults: PersonalityScores = {
    aventura: 0,
    social: 0,
    planejamento: 0,
    abertura: 0,
  };
  if (!scores || typeof scores !== 'object') return defaults;

  const dims: Dimension[] = ['aventura', 'social', 'planejamento', 'abertura'];
  const result: PersonalityScores = { ...defaults };

  for (const dim of dims) {
    const raw = scores[dim];
    const num = Number(raw);
    result[dim] = Number.isFinite(num) ? Math.min(100, Math.max(0, num)) : 0;
  }
  return result;
}

function cosineSimilarity(a: PersonalityScores, b: PersonalityScores): number {
  const dims: Dimension[] = ['aventura', 'social', 'planejamento', 'abertura'];
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const dim of dims) {
    const av = a[dim];
    const bv = b[dim];
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return dot / denom;
}

/**
 * Calcula a compatibilidade do casal (0-100) com base na similaridade dos perfis.
 * Salva/atualiza CoupleCompatibility e retorna o score.
 */
export async function calculateCoupleCompatibility(coupleId: Promise<string>) {
  const cid = await coupleId;

  const members = await prisma.coupleMember.findMany({
    where: { coupleId: cid },
    include: {
      user: {
        include: { personality: true },
      },
    },
  });

  if (members.length < 2) {
    throw new Error('Casal precisa de pelo menos 2 membros com perfil de personalidade');
  }

  const scores = members.map((m) => {
    if (!m.user.personality) {
      throw new Error(`Usuário ${m.user.id} não tem perfil de personalidade`);
    }
    return normalizeScores(m.user.personality.scores);
  });

  const sim = cosineSimilarity(scores[0], scores[1]); // -1 a 1
  // Mapeia similaridade do cosseno para 0-100
  const score = Math.round(((sim + 1) / 2) * 100);

  const factors = {
    dimensao: [
      { nome: 'aventura', diferenca: Math.abs(scores[0].aventura - scores[1].aventura) },
      { nome: 'social', diferenca: Math.abs(scores[0].social - scores[1].social) },
      { nome: 'planejamento', diferenca: Math.abs(scores[0].planejamento - scores[1].planejamento) },
      { nome: 'abertura', diferenca: Math.abs(scores[0].abertura - scores[1].abertura) },
    ],
    similaridadeCosseno: sim,
  };

  const compatibility = await prisma.coupleCompatibility.upsert({
    where: { coupleId: cid },
    update: { score, factors, updatedAt: new Date() },
    create: { coupleId: cid, score, factors },
  });

  return { score: compatibility.score, factors: compatibility.factors };
}