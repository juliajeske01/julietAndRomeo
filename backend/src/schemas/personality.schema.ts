import { z } from 'zod';
import { IDS_GENEROS } from '../data/generos';

const listaGeneros = z.array(z.enum(IDS_GENEROS)).max(IDS_GENEROS.length);

export const personalitySchema = z.object({
  responses: z
    .array(
      z.object({
        questionId: z.string(),
        value: z.number().min(0).max(5),
      })
    )
    .min(1, 'Informe ao menos uma resposta'),
  generos: z.object({ gosta: listaGeneros, evita: listaGeneros }).optional(),
});

export type PersonalityInput = z.infer<typeof personalitySchema>;