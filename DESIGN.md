# 🌸 Design System — Romeu & Julieta

## Identidade Visual
O aplicativo se chama **Romeu & Julieta**. A estética é romântica, fofo, delicada e voltada para casais, inspirada em cartões vintage, convites de casamento e papelaria floral.

## Paleta de Cores (extraída da referência)

| Nome | Hex | Uso |
|------|-----|-----|
| Rosa suave | `#FFB7C5` | Fundo de cards primários, botões secundários |
| Rosa profundo | `#E96479` | Títulos, botões principais, destaques |
| Verde azeitona | `#6B8E23` | Fundo alternativo, seções de "ele" / contraste |
| Verde escuro | `#556B2F` | Texto em fundos verdes, bordas |
| Creme / off-white | `#FDF5E6` | Fundo de textos, áreas de leitura |
| Amarelo pastel | `#FFE156` | Destaques, ícones, elementos decorativos |
| Lilás suave | `#C3B1E1` | Elementos de "ela", suavidade |
| Pêssego / laranja claro | `#FF9F6B` | Botões terciários, tags |

> Os tons podem ser usados em gradientes suaves (ex: rosa → creme → verde) para fundos de tela.

## Tipografia
- **Títulos e logomarca:** Fonte serif romântica / vintage (ex: *Playfair Display*, *Cormorant Garamond* ou *Great Vibes* para script). Letras com contraste alto, curvas elegantes.
- **Corpo e interface:** Fonte sans-serif arredondada e amigável (ex: *Quicksand*, *Nunito* ou *Poppins*). Leitura fácil em mobile.
- **Destaques decorativos:** Fonte manuscrita/cursiva para palavras como "amor", "bem-vinda".

## Elementos Gráficos (baseado na imagem anexa)
- **Bordas scalloped / onduladas:** em cards e rótulos (borda tipo "concha" ou renda).
- **Flores estilizadas:** margaridas, rosas simples, flores de cinco pétalas com centro amarelo.
- **Círculos pastéis:** ícones dentro de círculos coloridos (flor, infinito, coração, estrela).
- **Letra ornamental grande:** inicial maiúscula decorada com flores (ex: "C" da imagem).
- **Listras finas:** pano de fundo em cards (listras verticais rosa/creme).
- **Padrão floral repetido:** fundo de seções ou tela de boas-vindas.
- **Corações e símbolos de infinito:** para representar o casal e a conexão.

## Componentes Principais (mobile)

| Componente | Descrição visual |
|------------|------------------|
| **CardFlorido** | Card com fundo creme/rosa, borda scalloped, florzinha no canto, sombra suave |
| **BotãoRomantico** | Botão arredondado (border-radius grande), gradiente rosa/creme, texto serif ou sans arredondado |
| **ChipTipo** | Círculo colorido com ícone (filme, série, livro, música) |
| **PercentualAfinidade** | Número grande em fonte serif dentro de um círculo pastel, com flor ao lado |
| **CardItemBoard** | Item do "Ver Depois": foto/placeholder, título, % dele, % dela, score do casal, justificativa curta em rótulo arredondado |
| **TelaEspera** | Fundo floral, animação suave de coração batendo, mensagem "aguardando seu par..." |
| **CardCompatibilidade** | Score do casal grande no centro, duas metades (ele/ela) com cores complementares |

## Telas e Fluxo (UX romântica)

1. **Boas-vindas:** tela floral com "Romeu & Julieta", convite para criar conta.
2. **Cadastro/Login:** campos em cards creme, botão rosa, link "já tem um casal?".
3. **Pareamento:** criar código de convite (ex: rosa com laço) ou digitar código do parceiro.
4. **Aguardando par:** tela de espera fofa com coração animado e mensagem carinhosa.
5. **Teste de personalidade:** perguntas com opções ilustradas (flores/cores), barra de progresso romântica.
6. **Perfil do casal:** score de compatibilidade grande, traços de cada um lado a lado.
7. **Board "Ver Depois":** lista de cards floridos com % estimado para cada parceiro.
8. **Me Recomende:** botão grande de sorteio com animação de pétalas caindo, resultado revelado com confete suave.
9. **Conexões (Spotify/Letterboxd):** cards de link com ícones de música/filme e flores.

## Backend (ajustes de nome)
- Nome do serviço exibido no `/health`: `Romeu & Julieta API`
- Container Docker: `romeujulieta-db`, `romeujulieta-api`
- Deep link / callback Spotify: `romeujulieta://auth/spotify/success`
