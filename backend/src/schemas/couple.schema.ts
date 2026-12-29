import { z } from 'zod';

export const pairSchema = z.object({
  code: z.string().min(1, 'Código de convite é obrigatório'),
});