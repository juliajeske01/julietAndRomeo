# 📱 Romeu & Julieta — Mobile

Aplicativo móvel para casais compartilharem uma lista "Ver Depois", calcularem afinidade, usarem o "Me Recomende" e vincularem histórico do Spotify e Letterboxd.

## 🛠 Stack
- **React Native + Expo** (TypeScript)
- **Expo Router** (navegação baseada em arquivos)
- **Zustand** (sessão/auth)
- **TanStack Query** (cache/sincronização com API)
- **Axios** (cliente HTTP)
- **react-native-svg** (flores e elementos decorativos)
- **expo-linear-gradient** (botões românticos)
- **expo-secure-store** (armazenamento de tokens)
- **expo-linking** (deep link Spotify)

## 📦 Instalação

```powershell
# Na pasta mobile
cd mobile

# Instale as dependências
npm install

# Copie o arquivo de variáveis de ambiente
cp .env.example .env
# Edite o .env com a URL da sua API (ex: http://192.168.15.10:3333)
```

### Login com Google (Android)

Usa o login nativo (`@react-native-google-signin/google-signin`). O Google não aceita mais retorno por scheme próprio no Android.

1. No Google Cloud, crie um client ID do tipo **Aplicativo da Web** e outro do tipo **Android**, no mesmo projeto.
2. No do Android, informe o pacote `com.romeujulieta.app` e o SHA-1 da chave que assina o app. Cada chave exige um client ID Android próprio:
   - build pelo EAS: `npx eas-cli credentials -p android`
   - build local: `keytool -list -v -keystore android/app/debug.keystore -storepass android`
3. Coloque o client ID **Web** em `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (`mobile/.env`) e em `GOOGLE_CLIENT_ID` (`backend/.env`).
4. Gere e instale o app de novo. Não funciona no Expo Go. No iOS ainda não está configurado.

## 🚀 Execução local

```powershell
# Inicie o Metro (Expo)
npx expo start

# No celular, instale o app "Expo Go" (iOS/Android) e leia o QR code
# Ou pressione:
#   a → Android emulator
#   i → iOS simulator
#   w → navegador web
```

### Apontando para a API local
No `.env`, defina `EXPO_PUBLIC_API_URL` para o IP do seu computador na rede Wi-Fi:
- Dispositivo físico: `http://192.168.x.x:3333`
- Emulador Android: `http://10.0.2.2:3333`
- iOS Simulator: `http://localhost:3333`

O backend precisa estar rodando (veja o README da raiz ou da pasta `backend/`).

## 🗂 Estrutura de pastas

```
mobile/
├── app.json                  # Config Expo + deep link romeujulieta://
├── .env.example              # Variáveis de ambiente
├── package.json
├── tsconfig.json
├── app/
│   ├── _layout.tsx           # Root (providers + gradiente romântico)
│   ├── (auth)/               # Grupo sem autenticação
│   │   ├── _layout.tsx       # Stack navigator
│   │   ├── welcome.tsx       # Boas-vindas floral
│   │   ├── signup.tsx        # Cadastro
│   │   ├── login.tsx         # Login
│   │   ├── pair.tsx          # Pareamento (criar/digitar código)
│   │   └── waiting.tsx       # Tela de espera (coração animado)
│   └── (app)/                # Grupo autenticado (tabs)
│       ├── _layout.tsx       # Bottom tabs
│       ├── index.tsx         # Board "Ver Depois"
│       ├── personality.tsx   # Teste de personalidade
│       ├── couple.tsx        # Perfil do casal + compatibilidade
│       ├── recommend.tsx     # Me Recomende (sorteio ponderado)
│       └── links.tsx         # Conexões Spotify / Letterboxd
├── components/
│   ├── FlorDecorativa.tsx
│   ├── BordaScalloped.tsx
│   ├── CardFlorido.tsx
│   ├── BotaoRomantico.tsx
│   ├── ChipTipo.tsx
│   ├── PercentualAfinidade.tsx
│   └── CardItemBoard.tsx
├── constants/
│   ├── colors.ts             # Paleta romântica (rosa, verde, creme, amarelo, lilás)
│   └── fonts.ts              # Títulos serif + corpo sans arredondado
├── lib/
│   ├── api.ts                # Axios + SecureStore (JWT)
│   ├── store.ts              # Zustand (sessão + casal)
│   └── query.ts              # TanStack Query client
└── README.md
```

## 🎨 Design (Romeu & Julieta)

- **Cores:** rosa suave `#FFB7C5`, rosa profundo `#E96479`, verde azeitona `#6B8E23`, creme `#FDF5E6`, amarelo `#FFE156`, lilás `#C3B1E1`
- **Elementos:** bordas scalloped, flores estilizadas, círculos pastéis, corações, símbolo do infinito
- **Telas românticas:** boas-vindas floral, tela de espera com coração animado, teste de personalidade com opções ilustradas, score do casal em círculo grande

## 🔗 Deep link (Spotify OAuth)

No painel do Spotify, cadastre o Redirect URI `romeujulieta://links`. O Spotify devolve o código direto para o app, que o envia ao backend em `POST /links/spotify/exchange`.

## 📋 Telas e fluxo

1. **Welcome** → criar conta ou entrar
2. **Pair** → criar código de convite ou digitar código do parceiro
3. **Waiting** → aguarda o parceiro aceitar (coração batendo)
4. **Personality** → questionário de 4 perguntas, gera perfil e compatibilidade
5. **Casal** → score de compatibilidade + traços de cada um
6. **Ver Depois** → board compartilhado com % dele / % dela / score do casal
7. **Me Recomende** → sorteio ponderado com animação de pétalas
8. **Conexões** → vincular Spotify (OAuth) e Letterboxd (nome de usuário ou CSV)

## 🧪 Testes

```powershell
npm run test
```