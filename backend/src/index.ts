import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import coupleRoutes from './routes/couple.routes';
import personalityRoutes from './routes/personality.routes';
import boardRoutes from './routes/board.routes';
import recommendRoutes from './routes/recommend.routes';
import linksRoutes from './routes/links.routes';

const app = express();
const port = Number(process.env.PORT ?? 3333);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Romeu & Julieta API' });
});

app.use('/auth', authRoutes);
app.use('/couple', coupleRoutes);
app.use('/personality', personalityRoutes);
app.use('/board', boardRoutes);
app.use('/recommend', recommendRoutes);
app.use('/links', linksRoutes);

app.listen(port, () => {
  console.log(`Romeu & Julieta API rodando na porta ${port}`);
});

export default app;