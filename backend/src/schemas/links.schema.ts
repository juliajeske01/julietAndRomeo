import { z } from 'zod';

export const spotifyAuthSchema = z.object({
  code: z.string().min(1),
  state: z.string().min(1),
});

export const letterboxdConnectSchema = z.object({
  username: z.string().trim().min(1).max(200),
});

export const letterboxdImportSchema = z.object({
  data: z.string().trim().min(1),
});

export const bookFavoritesSchema = z.object({
  items: z.array(z.object({
    title: z.string().trim().min(1).max(160),
    author: z.string().trim().max(120).optional(),
    genres: z.array(z.string().trim().min(1).max(32)).min(1).max(5),
  })).min(1).max(50),
});

export type LetterboxdImportInput = z.infer<typeof letterboxdImportSchema>;