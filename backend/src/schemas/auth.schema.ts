import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres'),
  name: z.string().min(1, 'Nome é obrigatório'),
});

export const loginSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Senha é obrigatória'),
});

export const googleLoginSchema = z.object({
  idToken: z.string().min(1, 'Token Google é obrigatório'),
});

export const profileUpdateSchema = z.object({
  avatarUrl: z.string().max(700_000).nullable().optional().refine(
    (value) => value == null
      || value.startsWith('https://')
      || /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value),
    'Imagem inválida; use HTTPS ou uma imagem JPEG, PNG ou WebP'
  ),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, 'A nova senha deve ter pelo menos 6 caracteres').optional(),
}).refine(
  (data) => data.avatarUrl !== undefined || data.newPassword !== undefined,
  'Informe uma foto ou uma nova senha'
);