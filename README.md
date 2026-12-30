# 🌸 Romeu & Julieta

Aplicativo para casais compartilharem uma lista de "Ver Depois", calcularem % de afinidade com base em teste de personalidade, usarem o "Me Recomende" e vincularem histórico do Spotify e Letterboxd.

## 🏗 Arquitetura

| Camada | Tecnologia |
|--------|------------|
| Mobile | React Native + Expo (TypeScript) + Expo Router |
| Backend | Node.js + TypeScript + Express (REST) |
| Banco | PostgreSQL + Prisma ORM |
| Validação | Zod |
| Testes | Vitest |
| Autenticação | JWT (access token) |
| OAuth | Spotify (Redirect URI: `romeujulieta://links`) |
| Letterboxd | Nome de usuário (diário público via RSS) ou CSV |

## 📂 Estrutura do repositório

```
matcherCulture/
├── README.md                 # Este arquivo (guia de hospedagem)
├── DESIGN.md                 # Sistema de design Romeu & Julieta
├── .gitignore
├── docker-compose.yml        # PostgreSQL + API (local)
├── backend/                  # API Node.js + TypeScript + Prisma
│   ├── prisma/schema.prisma  # Modelo de dados
│   ├── src/                  # Rotas, serviços, middlewares, lib
│   ├── .env.example
│   ├── Dockerfile
│   ├── package.json
│   └── vitest.config.ts      # Testes de domínio
└── mobile/                   # App Expo + Expo Router
    ├── app/                  # Telas (Expo Router)
    ├── components/           # Componentes românticos
    ├── constants/            # Cores e fontes
    ├── lib/                  # API, Zustand store, Query client
    ├── .env.example
    ├── app.json
    └── README.md             # Guia específico do mobile
```

---

## 🖥 Parte 1 — Backend e Banco de Dados

### Rodando localmente com Docker Compose (recomendado)

```powershell
# Na raiz do projeto
docker-compose up --build
```

Isso sobe:
- **PostgreSQL** na porta `5432` (usuário: `romeujulieta`, senha: `romeujulieta123`, banco: `romeujulieta`)
- **API** na porta `3333` (executa `prisma migrate deploy` + `npm run dev`)

Acesse: `http://localhost:3333/health`

### Rodando localmente sem Docker

Pré-requisitos: Node.js 20+, PostgreSQL instalado.

```powershell
cd backend
cp .env.example .env
# Edite o .env com sua DATABASE_URL local

npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

---

## ☁ Parte 2 — Hospedagem na Nuvem

### 1. Banco de dados PostgreSQL na nuvem

Escolha um provedor e crie um banco PostgreSQL:

| Provedor | Link |
|----------|------|
| **Render** | https://render.com (PostgreSQL) |
| **Neon** | https://neon.tech (serverless Postgres) |
| **Supabase** | https://supabase.com (PostgreSQL) |
| **Railway** | https://railway.app (PostgreSQL) |
| **ElephantSQL** | https://elephantsql.com |

Após criar, anote a **connection string** (DATABASE_URL), no formato:
```
postgresql://usuario:senha@host:porta/banco?schema=public
```

### 2. API (backend) na nuvem

Escolha um provedor que suporte Node.js/Docker:

| Provedor | Tipo |
|----------|------|
| **Render** | Web Service |
| **Railway** | Deploy via GitHub ou Docker |
| **Fly.io** | Docker |
| **Koyeb** | Web Service |

#### Passos gerais (exemplo Render/Railway):

1. Conecte seu repositório GitHub ao provedor.
2. Aponte para a pasta `backend/` como diretório de build (ou use o `Dockerfile`).
3. Defina as **variáveis de ambiente** no provedor:

```env
DATABASE_URL=<connection_string_do_banco_nuvem>
JWT_SECRET=<chave_secreta_forte>
JWT_EXPIRES_IN=7d
PORT=3333
NODE_ENV=production
SPOTIFY_CLIENT_ID=<seu_id_opcional>
SPOTIFY_CLIENT_SECRET=<seu_secret_opcional>
```

4. Execute as migrations no primeiro deploy:
   ```powershell
   npx prisma migrate deploy
   ```
   (O `Dockerfile` já faz isso automaticamente no comando de start.)

5. Anote a **URL da API** implantada (ex: `https://romeujulieta-api.onrender.com`).

---

## 📱 Parte 3 — Testando o app no celular

### Pré-requisitos
- Celular com iOS ou Android
- App **Expo Go** instalado (App Store / Google Play)
- Celular e computador na **mesma rede Wi-Fi**

### Passos

1. Na pasta `mobile/`, instale as dependências:
   ```powershell
   cd mobile
   npm install
   ```

2. Copie e ajuste o `.env`:
   ```powershell
   cp .env.example .env
   ```
   Defina `EXPO_PUBLIC_API_URL` para:
   - **Local (mesma Wi-Fi):** `http://192.168.x.x:3333` (IP do seu computador)
   - **Nuvem:** `https://sua-api-dominio.com`

3. Inicie o Expo:
   ```powershell
   npx expo start
   ```

4. No celular, abra o Expo Go e leia o QR code exibido no terminal.

5. O app carregará e apontará para a API configurada no `.env`.

### Gerar APK/IPA de produção (opcional)

```powershell
# Instale o EAS CLI
npm install -g eas-cli

# Faça login
eas login

# Build para Android
eas build -p android --profile preview

# Build para iOS
eas build -p ios --profile preview
```

---

## 🔐 Variáveis de ambiente resumidas

### Backend (`.env`)
```
DATABASE_URL=postgresql://...
JWT_SECRET=chave_secreta
JWT_EXPIRES_IN=7d
PORT=3333
```

### Mobile (`.env`)
```
EXPO_PUBLIC_API_URL=http://192.168.x.x:3333
```

---

## ✅ Funcionalidades

1. **Conta e pareamento obrigatório** — cadastro/login, código de convite, tela de espera até o parceiro aceitar.
2. **Teste de personalidade** — questionário que gera perfil normalizado e compatibilidade do casal.
3. **Board "Ver Depois"** — filmes, séries, livros e músicas com % estimado para cada parceiro + score do casal + justificativa.
4. **Me Recomende** — sorteio ponderado pelo perfil combinado, filtrável por tipo, respeitando itens já vistos.
5. **Spotify e Letterboxd** — Spotify por OAuth; Letterboxd pelo nome de usuário ou CSV. Alimentam as recomendações.

---

## ⚠ Limitações conhecidas das integrações

Regras do Spotify e do Letterboxd consultadas em dezembro de 2026.

### Spotify: exige uma conta Premium

- **O dono do app precisa ter Spotify Premium.** É a conta que cria o app em <https://developer.spotify.com/dashboard>. É uma regra do Spotify para o plano inicial da API ("Personal"), não do nosso código. A regra não pede Premium dos demais usuários.
- **Limite de pessoas:** o dono e até 5 usuários, adicionados um a um em *User Management*. Para abrir ao público, é preciso ampliar o acesso com o Spotify.
- **Situação atual:** desativado. Sem credenciais válidas no `backend/.env`, a tela Conexões mostra "Em breve" e as dicas de música usam só os estilos escolhidos no quiz.

Para ativar, com uma conta Premium:

1. Crie o app no painel do Spotify e cadastre o Redirect URI `romeujulieta://links`.
2. Preencha `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET` no `backend/.env` e reinicie o backend. Não versione o Secret.
3. Adicione as contas que vão usar o app em *User Management*.

**O que o app lê:** as mais ouvidas das últimas 4 semanas, dos últimos 6 meses e de sempre, e as 50 últimas tocadas (permissões `user-top-read` e `user-read-recently-played`). Quem conectou antes da segunda permissão precisa desconectar e conectar de novo para que as tocadas recentemente entrem.

**Gêneros:** o Spotify não informa mais os gêneros dos artistas nesse plano da API. Depois de cada sincronização, o backend consulta o Deezer (API pública, sem chave) e grava os gêneros aos poucos, respeitando o limite de pedidos do Deezer. As dicas de música melhoram quando essa etapa termina.

Referência: [níveis de acesso da API do Spotify](https://developer.spotify.com/documentation/web-api/concepts/access-tiers).

### Letterboxd: histórico completo por scraping

O Letterboxd não tem API aberta. Ao conectar pelo nome de usuário, o app faz duas leituras:

1. **Na hora:** o diário público (RSS), com as atividades recentes. Os gêneros vêm da página de cada filme.
2. **Em segundo plano:** todos os filmes do perfil (`/usuario/films/`, 72 por página, até 50 páginas), com as notas. Os gêneros vêm das grades filtradas do próprio perfil (`/usuario/films/genre/horror/`, etc.), que são umas dezenas de páginas, em vez de uma por filme. A tela Conexões mostra o andamento.

- **Bloqueio anti-robô:** as páginas do perfil ficam atrás de uma verificação do Cloudflare que recusa o `fetch` comum. O backend usa a biblioteca open source [got-scraping](https://github.com/apify/got-scraping) (Apify, Apache-2.0), que imita os cabeçalhos e a assinatura TLS de um navegador. O pacote é só ESM; por isso o `tsconfig` usa `"module": "node16"`, que mantém o `import()` dinâmico no CommonJS.
- **Ritmo:** um pedido a cada 0,5 s, um por vez para o servidor inteiro. Um perfil com ~2.600 filmes leva alguns minutos.
- **Fragilidade:** scraping depende do HTML do site e da verificação anti-robô; se o Letterboxd mudar um dos dois, a leitura para de funcionar até o parser ser ajustado. Os termos de uso do Letterboxd restringem a coleta automatizada; o app só lê o perfil público que a própria pessoa informou.
- **Alternativa por CSV**, se a leitura automática falhar:
  1. No site do Letterboxd, exporte seus dados nas configurações da conta e extraia o arquivo baixado.
  2. No app, abra **Conexões → Importar por arquivo (CSV)**.
  3. Cole o conteúdo de `ratings.csv` (filmes com nota) ou `watched.csv` (todos os vistos).
- Os filmes importados contam como gosto e deixam de ser sugeridos; não entram nos Salvos.

---

## 🧪 Testes de domínio (backend)

```powershell
cd backend
npm install
npm run test   # Vitest: compatibilidade, % por item, sorteio ponderado, parsers
```