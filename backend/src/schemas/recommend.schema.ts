import { z } from 'zod';

export const recommendQuerySchema = z.object({
  type: z.enum(['MOVIE', 'SERIE', 'BOOK', 'MUSIC']).optional(),
  exclude: z.string().max(200).optional(),
});

export type RecommendQuery = z.infer<typeof recommendQuerySchema>;