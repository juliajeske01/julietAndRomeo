import { z } from 'zod';

export const boardItemSchema = z.object({
  type: z.enum(['MOVIE', 'SERIE', 'BOOK', 'MUSIC']),
  externalId: z.string().optional(),
  title: z.string().min(1, 'Título é obrigatório'),
});

export const itemEstimateSchema = z.object({
  boardItemId: z.string().uuid('ID do item inválido'),
  estimatedLikePct: z.number().int().min(0).max(100),
  justification: z.string().optional(),
});

export type BoardItemInput = z.infer<typeof boardItemSchema>;
export type ItemEstimateInput = z.infer<typeof itemEstimateSchema>;