# Noite Juntos

Um espaço privado para **duas pessoas assistirem juntas à distância**, cada uma no seu próprio dispositivo. O app é um frontend estático (React + TypeScript + Vite) que usa o Supabase Realtime apenas para presença, sinalização e eventos pequenos; a mídia ao vivo (tela e microfone) passa exclusivamente por WebRTC entre os dois dispositivos. No Android há também um app opcional (Capacitor + captura nativa de tela/áudio) publicado nas Releases do GitHub, com atualização pelo próprio app.

> Interface 100% em português do Brasil, pensada primeiro para celular, com tema escuro por padrão e tema claro opcional. A barra superior fixa traz um menu à direita com o seletor de tema, **Sobre** (`#/sobre`), **Links compatíveis** (`#/links-compativeis`) e **Ajustes** (acessibilidade, nome e atualizações). O APK é publicado nas [Releases do GitHub](https://github.com/LeandroMachado-Tec/NoiteJuntos/releases) com o número da versão e um resumo das novidades.

---

## Sumário

- [Modos de assistir](#modos-de-assistir)
- [Como funciona](#como-funciona)
- [Requisitos](#requisitos)
- [Configuração local](#configuração-local)
- [Configurando o Supabase](#configurando-o-supabase)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [STUN e TURN](#stun-e-turn)
- [Publicando no GitHub Pages](#publicando-no-github-pages)
- [App Android e atualizações pelo GitHub](#app-android-e-atualizações-pelo-github)
- [Scripts](#scripts)
- [Testes](#testes)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Segurança e limites de uso](#segurança-e-limites-de-uso)
- [Limitações conhecidas](#limitações-conhecidas)
- [Solução de problemas](#solução-de-problemas)

---

## Modos de assistir

### 1. Vídeo sincronizado

Cada pessoa reproduz a própria mídia no próprio dispositivo — nada de vídeo trafega entre vocês. O app sincroniza **play, pausa, avanço (seek) e, no YouTube, a velocidade de reprodução** com:

- tipo de ação (`play`, `pause`, `seek`, `state`, `tick`),
- posição em segundos,
- horário de referência e estimativa de diferença entre os relógios dos dois dispositivos,
- velocidade de reprodução (1 = normal; ausente equivale a 1),
- número de sequência (eventos antigos são descartados; uma nova sessão de quem envia reinicia a sequência).

A correção de desvio é conservadora: pequenos atrasos **não** alternam play/pause. Só há `seek` quando a diferença passa do limite (0,75 s para comandos explícitos, 0,9 s para o batimento periódico do líder, 0,2 s para um seek explícito), com espera mínima de 1,5 s entre correções — exceto em desvios grandes (> 3 s), que são corrigidos na hora. O batimento (`tick`) nunca muda play/pause. O volume é sempre local e fica salvo no navegador.

Players suportados:

| Tipo de endereço | Player | Observação |
| --- | --- | --- |
| YouTube (`youtube.com`, `youtu.be`, `youtube-nocookie.com`) | IFrame Player API oficial | Carregado de `youtube-nocookie.com` |
| Vimeo (`vimeo.com`, `player.vimeo.com`) | `@vimeo/player` (SDK oficial) | Respeita a privacidade/incorporação configurada pelo criador |
| Arquivo direto (`.mp4`, `.webm`, `.m3u8`, etc.) | `<video>` nativo com controles próprios | Sujeito ao CORS e ao suporte de codecs do navegador |
| Outros sites | — | Use o modo **Escolher link** |

Se o arquivo direto falhar (CORS, codec, endereço fora do ar), o player mostra um aviso compreensível em vez de tentar contornar o problema.

**Opções do YouTube**

Quando a mídia atual é um vídeo do YouTube, a barra de controles (no celular, no computador e em tela cheia) ganha o botão **Opções do YouTube**, com:

- **Qualidade do vídeo** — **só neste dispositivo**. A escolha é uma sugestão para o player oficial; o YouTube pode ajustar sozinho conforme a conexão e o tamanho do player, e a qualidade não é sincronizada com a outra pessoa.
- **Legendas (CC)** — **só neste dispositivo**, com liga/desliga e escolha de idioma quando o vídeo lista faixas. Cada pessoa escolhe as suas; faixas automáticas podem variar.
- **Velocidade de reprodução** — **para os dois**. Mudar a velocidade altera o player das duas pessoas e entra no cálculo de sincronização (a posição avança proporcionalmente à velocidade); ao trocar de vídeo, ela volta a 1×. As velocidades disponíveis vêm do player do YouTube.

O painel também tem o atalho **Abrir no YouTube** e indica em cada opção se ela vale só no seu dispositivo ou para os dois participantes.

**Fila de vídeos**

- Dá para montar uma fila de vídeos (YouTube, Vimeo ou mídia direta) para tocar em sequência. A fila é replicada em tempo real entre os dois participantes.
- Quando o vídeo atual termina, o próximo da fila começa automaticamente (no líder de sincronização, que avisa o outro).
- **Votação para pular**: os dois precisam votar para pular o vídeo atual para o próximo da fila. Se só uma pessoa estiver na sala, o voto dela já basta.
- **Forçar skip**: somente o anfitrião pode pular o vídeo atual na hora quando há outro vídeo na fila.
- Sem vídeo atual, o botão **“Reproduzir primeiro da fila”** começa pelo primeiro item.

**Histórico de vistos na sala**

- Os vídeos sincronizados que começam a ser vistos ficam registrados no painel **“Vistos na sala”**, com título, provedor, quem estava assistindo e o horário.
- Cada item do histórico tem o botão **“Voltar para a fila”**, que adiciona o vídeo de volta ao fim da fila (fica indisponível se ele já estiver na fila ou tocando no momento).
- O histórico fica salvo **enquanto a sala existir** (inclusive se alguém recarregar a página ou entrar depois) e é **apagado junto com a sala** quando o anfitrião encerra ou a sala expira e é limpa pelo servidor.
- O registro guarda apenas os metadados necessários (título, URL do vídeo, provedor, horário e nome de exibição de quem assistiu) — nunca o conteúdo da mídia.

### 2. Compartilhar tela

- Usa `navigator.mediaDevices.getDisplayMedia()` para a tela (ou janela/aba, conforme o navegador oferecer) e `getUserMedia()` para o microfone, separados.
- O áudio da tela e o microfone são mixados com WebAudio (`AudioContext` + `MediaStreamDestination`) em uma única faixa enviada por WebRTC. Assim o microfone pode ser mutado/reativado sem renegociar a conexão, e o som local nunca volta em eco.
- Quem compartilha é sempre quem oferece a conexão (offer); a outra pessoa responde (answer). Candidatos ICE antecipados ficam em buffer para acelerar a conexão.
- Se o navegador encerrar o compartilhamento (botão “Parar compartilhamento” do próprio navegador), o app detecta, avisa a outra pessoa e limpa os recursos.
- A pessoa que recebe tem um único `<video>` com áudio e controles locais de volume e mudo. O volume/mudo fica salvo no navegador.
- O app mostra se o caminho é **direto** ou **via relay (TURN)** usando `RTCPeerConnection.getStats()`.
- A compatibilidade de compartilhar tela e, principalmente, **compartilhar áudio da tela varia por navegador e sistema operacional** (é mais limitada em celulares). O app verifica o que o navegador oferece e mostra avisos específicos em vez de prometer suporte universal.

### 3. Escolher link

- Você informa um **título opcional** e uma **URL** (`http://` ou `https://`).
- YouTube e Vimeo viram players oficiais no modo Vídeo Sincronizado.
- Mídia direta (arquivo de vídeo/áudio) vira player nativo sincronizado.
- Qualquer outro site vira um cartão com o título, o domínio e um botão **“Abrir link”** para cada pessoa abrir no próprio navegador — com um aviso claro de que o Noite Juntos **não controla nem sincroniza** o player desse site — e um atalho para **“Usar compartilhamento de tela”** caso vocês prefiram dividir a tela.

### Chat e sala

- A sala tem no máximo **2 pessoas** (anfitrião + convidado).
- Convite por **código numérico aleatório de 10 dígitos** ou pelo link com `#/sala/<codigo>`. Códigos legados de 24 hex foram descontinuados e não são mais aceitos.
- Estados da conexão: `aguardando`, `conectando`, `conectado`, `reconectando`, `desconectado`, com mensagens em português para sala cheia, sala expirada, sala encerrada ou sem conexão.
- Chat de texto opcional, só em memória (não é gravado).
- Histórico de vídeos sincronizados vistos na sala, guardado enquanto a sala existir e apagado quando ela é encerrada.
- O convite expira em **12 horas**. O anfitrião pode encerrar a sala para os dois; o convidado pode sair e liberar a vaga.

---

## Como funciona

```
Navegador A (anfitrião)                         Navegador B (convidado)
┌─────────────────────────┐                    ┌─────────────────────────┐
│ React + Vite (estático) │                    │ React + Vite (estático) │
│  • player local         │                    │  • player local         │
│  • WebRTC (tela/mic)    │◄──── WebRTC ──────►│  • WebRTC (recebe)      │
└───────────┬─────────────┘   (mídia ao vivo)  └───────────┬─────────────┘
            │ presença, sinalização e eventos pequenos      │
            └──────────────► Supabase Realtime ◄───────────┘
                     (canais privados, RLS por sala)
```

- **Frontend estático**: não há servidor Node próprio em produção. O `dist/` pode ser servido por qualquer hospedagem estática (incluindo GitHub Pages).
- **Supabase**:
  - `auth.signInAnonymously()` cria uma sessão anônima para cada visitante.
  - Tabelas `public.rooms`, `public.room_members` e `public.room_watch_history` guardam salas, membros e o histórico de vídeos vistos na sala; não há escrita direta (nem leitura fora das próprias salas).
  - Funções RPC `create_room`, `join_room`, `leave_room`, `close_room`, `list_room_watch_history` e `record_room_watch_history` concentram toda a regra (limite de 2 pessoas com lock na linha da sala, expiração, encerramento e histórico da sala).
  - Canais Realtime **privados** (`private: true`) têm como tópico o UUID da sala; o acesso é autorizado por políticas RLS em `realtime.messages`.
- **WebRTC**: sinalização (offer/answer/ICE) viaja como eventos no canal Realtime da sala; a mídia vai direto (ou via TURN, se configurado).
- **Códigos de erro**: o frontend traduz os códigos retornados pelo Supabase (`ROOM_FULL`, `ROOM_CLOSED`, `ROOM_EXPIRED`, `ROOM_NOT_FOUND`, `NOT_AUTHENTICATED`, etc.) em mensagens amigáveis.

---

## Requisitos

- **Node.js 22+** (recomendado; o workflow usa Node 22) e npm.
- Um projeto **Supabase** gratuito ou pago.
- Navegador moderno com WebRTC (Chrome/Edge, Firefox, Safari recentes). Para compartilhar tela em celular, o suporte depende do navegador/SO.

---

## Configuração local

```bash
# 1. Instale as dependências
npm install

# 2. Crie seu arquivo de ambiente a partir do exemplo
cp .env.example .env.local      # no PowerShell: Copy-Item .env.example .env.local

# 3. Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (veja abaixo)

# 4. Rode em desenvolvimento
npm run dev
```

Abra o endereço mostrado pelo Vite (normalmente `http://localhost:5173`).

> Sem as variáveis do Supabase, a interface carrega e mostra um aviso de “Configuração necessária” no lugar de criar/entrar em salas.

---

## Configurando o Supabase

### 1. Crie o projeto

1. Acesse [supabase.com](https://supabase.com) e crie um projeto.
2. Em **Project Settings → Data API** (ou **API**), copie a **Project URL** → `VITE_SUPABASE_URL`.
3. Em **Project Settings → API Keys**, copie a chave pública (**anon key** legada ou **publishable key**) → `VITE_SUPABASE_ANON_KEY`.

> **Nunca** use a chave `service_role` no frontend. O app inspeciona a chave no carregamento e, se detectar uma `service_role`, mostra “Configuração necessária” em vez de conectar. Tudo que começa com `VITE_` é embutido no bundle e visível para qualquer visitante.

### 2. Aplique o esquema SQL

1. No painel do Supabase, abra **SQL Editor → New query**.
2. Cole **todo** o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.

O script (idempotente, pode ser rodado de novo) cria:

- Extensão `pgcrypto` no schema `extensions` (para `gen_random_bytes`).
- Tabelas `public.rooms`, `public.room_members` e `public.room_watch_history` com índices.
- Funções auxiliares `public.is_room_member(uuid)`, `public.can_access_room_topic(text)` e `public.watch_history_item_json(public.room_watch_history)`.
- RLS habilitado nas tabelas, com `select` apenas para membros da sala ativa e sem privilégios de escrita direta para `anon`/`authenticated`.
- RPCs `security definer`: `create_room(p_title)`, `join_room(p_code)`, `leave_room(p_room_id)`, `close_room(p_room_id)`, `list_room_watch_history(p_room_id)`, `record_room_watch_history(p_room_id, p_media, p_watched_by_name)`.
- Políticas RLS em `realtime.messages` para `broadcast` e `presence` nos tópicos das salas ativas (`noite_juntos_room_receive`, `noite_juntos_room_send`).
- Função opcional `public.cleanup_expired_rooms()` (agendável no Cron do Supabase).

Assinaturas (todas retornam `jsonb` exceto onde indicado):

| RPC | Retorno | Regras |
| --- | --- | --- |
| `create_room(p_title text default null)` | `{ id, inviteCode, ownerId, title, role: 'host', expiresAt, joinedAt }` | Cria sala com código numérico aleatório de 10 dígitos, expira em 12 h; título até 80 caracteres. |
| `join_room(p_code text)` | `{ id, inviteCode, ownerId, title, role, expiresAt, joinedAt }` | Aceita somente código numérico de 10 dígitos (o frontend já envia normalizado, sem separadores). Erros: `ROOM_NOT_FOUND`, `ROOM_CLOSED`, `ROOM_EXPIRED`, `ROOM_FULL`, `NOT_AUTHENTICATED`. **Idempotente** para quem já é membro (recarregar a página não consome vaga). |
| `leave_room(p_room_id uuid)` | `void` | Convidado sai e libera a vaga. Se quem sai for o anfitrião, a sala é encerrada (`closed_at`), o histórico de vídeos da sala é apagado e todos os membros são removidos. |
| `close_room(p_room_id uuid)` | `void` | Só o anfitrião; marca `closed_at`, apaga o histórico de vídeos da sala e remove todos os membros (revoga o acesso ao canal). |
| `list_room_watch_history(p_room_id uuid)` | `jsonb` (lista) | Só membros da sala ativa; retorna os vídeos vistos, do mais recente para o mais antigo. |
| `record_room_watch_history(p_room_id uuid, p_media jsonb, p_watched_by_name text)` | `jsonb` (item) | Só membros da sala ativa; insere ou atualiza o vídeo pelo `media_key` (um registro por vídeo), com validação de provedor/URL. |

Detalhe de segurança do código: o `join_room` faz `select ... for update` na linha da sala, serializando entradas simultâneas para que nunca passem de 2 membros.

### 3. Ative o login anônimo

Em **Authentication → Sign In / Providers** (em algumas versões: **Authentication → Providers**), ative **Anonymous Sign-Ins**.

Sem isso, o app mostra um erro de autenticação ao criar ou entrar em uma sala.

### 4. Realtime

- O esquema já cria as políticas em `realtime.messages`. Em projetos atuais o Realtime já vem com RLS habilitado nessa tabela.
- **Recomendado**: em **Project Settings → Realtime → Realtime Settings**, desative **“Allow public access to channels”**. Com isso, somente canais privados autorizados pelas políticas podem ser assinados com a chave pública.
- O bloco `do $$ ... $$` do SQL tenta habilitar RLS em `realtime.messages` caso ainda não esteja; se o papel do SQL Editor não tiver permissão, o script apenas emite um aviso. Nesse caso:
  1. Confirme em **Database → Policies** (ou na tabela `realtime.messages`) que RLS está habilitado.
  2. Se não estiver, habilite pelo painel (ou rode `alter table realtime.messages enable row level security;` como `postgres`).

### 5. (Opcional) Limpeza automática

Salas expiradas há mais de 1 dia ou encerradas há mais de 1 dia podem ser apagadas com:

```sql
select public.cleanup_expired_rooms();
```

Agende no **Database → Cron Jobs** do Supabase (por exemplo, uma vez ao dia). A função é revogada de `anon` e `authenticated`; só roda pelo banco/painel.

---

## Variáveis de ambiente

Copie [`.env.example`](.env.example) para `.env.local`. Todas as variáveis são de build (lidas por `import.meta.env` no Vite).

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Sim | URL do projeto: `https://SEU-PROJETO.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Sim | Chave pública (`anon`/`publishable`). `VITE_SUPABASE_PUBLISHABLE_KEY` também é aceita como alternativa. |
| `VITE_BASE_PATH` | Não | Caminho base do Vite. Padrão `./` (caminhos relativos). Use, por exemplo, `/noite-juntos/` se preferir caminhos absolutos em página de projeto. |
| `VITE_STUN_URLS` | Não | Sobrescreve a lista padrão de STUN (separadas por vírgula). Padrão: `stun:stun.l.google.com:19302,stun:stun.cloudflare.com:3478`. |
| `VITE_TURN_URLS` | Não | Uma ou mais URLs TURN (`turn:`/`turns:`), separadas por vírgula. Vazio = sem TURN. |
| `VITE_TURN_USERNAME` | Não | Usuário do TURN (se o provedor exigir). |
| `VITE_TURN_CREDENTIAL` | Não | Senha/credencial do TURN. |

> ⚠️ **Atenção às credenciais TURN**: mesmo em `VITE_TURN_*`, elas vão para o bundle e ficam visíveis no navegador do usuário. Use, de preferência, um provedor com **credenciais temporárias** (por exemplo, coturn com `use-auth-secret` e geração de credencial de curta duração por um endpoint próprio) ou aceite o risco de uma credencial estática de baixo privilégio. **Nunca** coloque `service_role`, senha do banco ou chaves secretas em variáveis `VITE_`.
>
> O app **não inventa credenciais**: se você não configurar um TURN, ele usa apenas STUN e mostra claramente quando não foi possível conectar em redes restritas.

---

## STUN e TURN

- **STUN** (padrão, já configurado): descobre o endereço público de cada lado e permite conexão **direta** (P2P) na maioria das redes domésticas.
- **TURN** (opcional): retransmite a mídia quando uma das redes bloqueia conexões diretas (NAT simétrico, firewall corporativo, algumas redes móveis). Sem TURN, esses casos podem não conectar.
- O app indica na interface se a conexão está **direta** ou **via relay (TURN)**, lido de `RTCPeerConnection.getStats()`.
- Se a conexão cair, o app tenta reconectar (inclusive ICE restart / pedido de reinício) antes de mostrar o estado desconectado.

Você pode hospedar seu próprio TURN (por exemplo, [coturn](https://github.com/coturn/coturn)) ou usar um provedor gerenciado (Cloudflare Calls, Metered, Twilio NTS, etc.). Configure `VITE_TURN_URLS`, `VITE_TURN_USERNAME` e `VITE_TURN_CREDENTIAL` com os dados do seu provedor.

---

## Publicando no GitHub Pages

O repositório inclui o workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), que roda testes, gera o build e publica `dist/` no Pages a cada push na branch `main` (ou manualmente em **Actions → Executar workflow**).

1. Envie o projeto para um repositório no GitHub (branch `main`).
2. Em **Settings → Pages**, escolha **Source: GitHub Actions**.
3. Em **Settings → Secrets and variables → Actions**:
   - **Secrets**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e, se houver TURN, `VITE_TURN_USERNAME` e `VITE_TURN_CREDENTIAL`.
   - **Variables** (opcionais): `VITE_BASE_PATH`, `VITE_STUN_URLS`, `VITE_TURN_URLS`.
4. Faça push na `main` e acompanhe o workflow em **Actions**.

Detalhes importantes:

- O Vite está configurado com `base: './'` (sobrescrito por `VITE_BASE_PATH`). Os assets são gerados com caminhos relativos, então o mesmo build funciona tanto em `https://usuario.github.io/` quanto em `https://usuario.github.io/repo/`.
- O roteamento usa `HashRouter` (`https://usuario.github.io/repo/#/sala/<codigo>`). Isso evita erros 404 em rotas profundas no Pages, que não tem fallback de SPA por padrão. O `public/.nojekyll` também é incluído no build.
- O build de produção é validado pelo teste local: `npm run build` e `npm run preview`.

### Em outra hospedagem estática

Qualquer serviço que sirva arquivos estáticos funciona (Netlify, Cloudflare Pages, Vercel como static, S3 + CloudFront, etc.): rode `npm run build` com as variáveis de ambiente e publique a pasta `dist/`.

---

## App Android e atualizações pelo GitHub

O projeto nativo fica em `android/` **somente na máquina local** (a pasta está no `.gitignore` e não é enviada ao GitHub). O APK é compilado e publicado localmente nas Releases do repositório:

1. Ajuste a versão em `android/app/build.gradle` e `package.json` seguindo o [`VERSIONING.md`](VERSIONING.md).
2. Escreva um resumo público e simples em `releases/<versão>.md`.
3. Faça commit e push na `main`.
4. Rode `npm run release:android` (detalhes e opções em [`VERSIONING.md`](VERSIONING.md)).

O script gera o site, sincroniza o Capacitor, compila o APK de release, cria a tag `v<versão>`, publica a Release **Noite Juntos <versão>** com o resumo e anexa o arquivo **`NoiteJuntos <versão>.apk`**. O token vem de `GITHUB_TOKEN`/`GH_TOKEN` ou da credencial do GitHub já salva pelo Git Credential Manager.

No app Android:

- Ao abrir (e pelo botão **Ajustes → Verificar atualização**), o app consulta a última Release pública do GitHub e compara a versão com a instalada.
- Se houver uma versão mais nova com APK anexado, mostra as novidades e o botão **Atualizar agora**. O download é feito em segundo plano e o instalador do Android é aberto; o sistema sempre pede a confirmação do usuário.
- O APK baixado é conferido (mesmo aplicativo e versão mais nova) antes de abrir o instalador.
- O APK de release é assinado com a keystore configurada em `android/keystore.properties` ou, na falta dela, com a chave de debug — mantenha a mesma assinatura entre versões para que a atualização seja aceita por cima da instalação anterior.
- A partir da 3.5.2 o verificador já vem no app; quem tiver uma versão anterior (como a 3.5.1) precisa instalar a 3.5.2 manualmente uma vez.

---

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento do Vite. |
| `npm run build` | `tsc --noEmit` + build de produção em `dist/`. |
| `npm run preview` | Serve o build de `dist/` localmente. |
| `npm test` | Roda os testes unitários uma vez (Vitest). |
| `npm run test:watch` | Testes em modo watch. |
| `npm run typecheck` | Checagem de tipos com TypeScript. |
| `npm run release:android` | Compila o APK de release e publica a versão nas Releases do GitHub (ver `VERSIONING.md`). |

---

## Testes

Os testes unitários cobrem a lógica crítica sem precisar de navegador nem de credenciais:

- `src/lib/sync.test.ts` — estimativa de diferença entre relógios, escolha da melhor amostra, cálculo da posição alvo e plano de correção de desvio (limites de seek/tick, cooldown, nunca alternar play/pause por pequenos desvios).
- `src/lib/events.test.ts` — validação/normalização de envelopes e payloads de eventos (inclusive fila e histórico), descarte de duplicados/antigos, ordenação e reset de sequência por sessão.
- `src/lib/media.test.ts` — classificação de links (YouTube, Vimeo, mídia direta, externo), normalização de URLs e rejeição de esquemas perigosos como `javascript:`.
- `src/lib/queue.test.ts` — fila de vídeos, votação de skip e avanço idempotente.
- `src/lib/history.test.ts` — mescla, ordenação, deduplicação e limite do histórico de vídeos vistos.
- `src/lib/format.test.ts` — normalização e formatação do convite numérico de 10 dígitos, incluindo a rejeição de códigos legados de 24 hex.
- `src/lib/zoom.test.ts` — limites de zoom, deslocamento e porcentagem exibida na tela cheia.
- `src/lib/settings.test.ts` — normalização das preferências de acessibilidade.
- `src/lib/appMeta.test.ts` — comparação de versões e leitura das notas de versão públicas.

```bash
npm test
```

---

## Estrutura de pastas

```
.
├─ .env.example                 # variáveis públicas de build
├─ .github/workflows/deploy.yml # CI + deploy no GitHub Pages
├─ index.html
├─ public/                      # favicon e .nojekyll
├─ releases/                    # resumos públicos de cada versão (usados nas Releases do GitHub)
├─ scripts/publish-release.mjs  # build + publicação do APK nas Releases do GitHub
├─ supabase/schema.sql          # tabelas, RLS, RPCs e políticas do Realtime
├─ src/
│  ├─ main.tsx / App.tsx        # entrada e rotas (HashRouter)
│  ├─ types.ts                  # tipos compartilhados
│  ├─ pages/
│  │  ├─ HomePage.tsx           # criar sala, entrar por código
│  │  ├─ RoomPage.tsx           # carrega/cria a sala, erros e estados
│  │  ├─ AboutPage.tsx          # página Sobre (/#/sobre)
│  │  └─ CompatibleLinksPage.tsx # guia de links e plataformas compatíveis (/#/links-compativeis)
│  ├─ components/
│  │  ├─ RoomView.tsx           # casca da sala: menu, convite, abas, modal, toast
│  │  ├─ SiteHeader.tsx         # barra superior fixa (marca + ações + menu)
│  │  ├─ SiteMenu.tsx           # menu à direita: tema, Sobre e Links compatíveis
│  │  ├─ SiteFooter.tsx         # rodapé com links do site
│  │  ├─ WatchMode.tsx          # vídeo sincronizado + controles locais
│  │  ├─ QueuePanel.tsx         # fila de vídeos, votação e skip do anfitrião
│  │  ├─ HistoryPanel.tsx       # histórico de vídeos vistos na sala
│  │  ├─ ScreenShareMode.tsx    # compartilhar tela (iniciar/parar, mic, volume)
│  │  ├─ LinkMode.tsx           # escolher link/site
│  │  ├─ ChatPanel.tsx / Participants.tsx / Brand.tsx / ConfigNotice.tsx
│  │  └─ players/               # DirectPlayer, YouTubePlayer, VimeoPlayer
│  ├─ hooks/
│  │  ├─ useRoomSession.ts      # presença, eventos, chat, modo, mídia/link, fila e histórico
│  │  ├─ useTheme.ts            # tema claro/escuro persistido em localStorage
│  │  ├─ usePeerMedia.ts        # WebRTC: offer/answer/ICE, reconexão, caminho relay
│  │  ├─ useVoiceChat.ts        # conexão WebRTC separada para o microfone
│  │  └─ useControlsVisibility.ts / useFullscreen.ts
│  ├─ services/
│  │  ├─ auth.ts                # login anônimo
│  │  ├─ rooms.ts               # chamadas RPC create/join/leave/close
│  │  ├─ watchHistory.ts        # RPCs de leitura/registro do histórico da sala
│  │  ├─ RoomChannel.ts         # canal Realtime privado + presença
│  │  └─ audioMixer.ts          # mixagem WebAudio (tela + microfone)
│  ├─ lib/
│  │  ├─ env.ts                 # leitura/validação de variáveis e ICE servers
│  │  ├─ supabase.ts            # cliente Supabase
│  │  ├─ events.ts              # envelope, EventGate, validação de payloads
│  │  ├─ sync.ts                # relógio, posição alvo, correção de drift
│  │  ├─ media.ts               # classificação de links e mídia direta
│  │  ├─ queue.ts               # estado da fila, votação e avanço
│  │  ├─ history.ts             # mescla e ordenação do histórico da sala
│  │  ├─ errors.ts / format.ts  # tradução de erros e formatação
│  │  └─ *.test.ts              # testes unitários
│  └─ styles/                   # tokens, componentes e páginas (CSS)
├─ package.json
└─ vite.config.ts
```

---

## Segurança e limites de uso

O Noite Juntos foi desenhado para assistir a conteúdo **ao qual vocês já têm acesso legítimo**, cada um na própria conta/dispositivo:

- **Não** raspa sites, **não** contorna DRM, paywall, login ou bloqueio de incorporação.
- **Não** lê nem controla iframes de outras origens. Players de terceiros (YouTube/Vimeo) só são usados pelas APIs/SDKs oficiais e públicas; o restante dos sites é apenas um link para abrir no navegador.
- **Não** usa proxies nem retransmite conteúdo protegido: em Vídeo Sincronizado cada navegador reproduz a própria mídia; em Compartilhar Tela o que trafega é a captura da tela/microfone via WebRTC, de par para par.
- Não há gravação de vídeo, áudio ou chat no servidor. O chat existe apenas na memória dos dois navegadores.
- O histórico de vídeos da sala grava somente metadados (título, URL, provedor, horário e nome de exibição de quem assistiu), fica disponível apenas para os membros da sala ativa e é apagado no encerramento.
- O Supabase não recebe mídia, apenas pequenos eventos JSON (presença, sincronização, sinalização WebRTC, fila, link/mídia escolhidos e mensagens de chat enquanto a sala está aberta) e os metadados do histórico de vídeos vistos.

Proteções implementadas:

- Sem chaves secretas no frontend; a chave pública é validada e o app recusa `service_role`.
- Código de convite numérico aleatório de 10 dígitos (10 bilhões de combinações) gerado no Postgres com bytes criptográficos; ID interno da sala é UUID, usado como tópico do canal privado. Códigos legados de 24 hex foram descontinuados e não são aceitos pelo banco nem pelo frontend.
- RLS nas tabelas e em `realtime.messages`; nenhuma escrita direta em tabelas (somente RPCs). O histórico só é acessível por membros da sala ativa e é apagado ao encerrar a sala (e por `on delete cascade` quando a sala é removida na limpeza).
- `join_room` serializado por lock e limitado a 2 membros; expiração de 12 h; encerramento revoga o acesso removendo os membros.
- Links aceitos apenas com `http:`/`https:`; títulos são exibidos como texto (sem HTML).
- Eventos do canal são validados (sala certa, remetente conhecido, duplicados/antigos descartados).

---

## Limitações conhecidas

- **Fechar a aba do anfitrião não encerra a sala na hora**: o convidado vê a sala como “aguardando”/desconectada e a sala continua válida até expirar (12 h) ou até o anfitrião voltar e encerrar. Salas expiradas/encerradas podem ser limpas com `cleanup_expired_rooms()`.
- **Sem TURN configurado**, redes muito restritivas (NAT simétrico, alguns 4G corporativos, firewalls) podem não conseguir estabelecer WebRTC. O app avisa quando não consegue conectar.
- **Compartilhar tela e áudio**: o suporte varia por navegador e sistema operacional. Em vários celulares o compartilhamento de tela não existe ou não inclui áudio do sistema; o app mostra avisos conforme o que o navegador oferece, mas não consegue contornar essas limitações.
- **Sincronização de vídeo é aproximada**: envolve players de terceiros com buffers e relógios diferentes. A correção evita saltos por pequenos desvios, mas pode haver diferença de frações de segundo ou pequenas pausas para realinhar em seeks grandes.
- **Vídeo direto (`.mp4`, `.m3u8`, etc.)** depende de CORS e de codecs suportados pelo navegador; alguns servidores bloqueiam reprodução em outra origem.
- **YouTube/Vimeo**: vídeos com incorporação bloqueada, restrição de idade, DRM ou região não tocam — o player mostra o erro. O app não tenta contornar.
- **Chat**: sem histórico e sem persistência; mensagens muito antigas não são reenviadas a quem entra depois. Cada mensagem é limitada a 500 caracteres.
- **Histórico de vídeos**: a lista exibida mantém até 100 itens recentes por sala (um registro por vídeo, do mais recente para o mais antigo) enquanto a sala existir; some ao encerrar a sala e, em salas expiradas sem encerramento manual, quando o servidor limpar a sala. Se a migração SQL do histórico ainda não tiver sido aplicada no Supabase, a lista funciona só em tempo real na sessão e não persiste ao recarregar.
- **Login anônimo**: a identidade é o usuário anônimo do Supabase naquele navegador. Limpar os dados do site ou trocar de navegador/dispositivo cria outra identidade — quem era convidado pode não conseguir voltar se a vaga ainda estiver com a identidade antiga até o convidado sair (ou o anfitrião encerrar).
- **Credenciais TURN estáticas** ficam visíveis no bundle; prefira credenciais temporárias.
- **Sala de 2 pessoas** é um limite rígido do produto e do banco.
- **Sem PWA/offline**: o app precisa de conexão para carregar e para o Realtime; a mídia local em Vídeo Sincronizado pode continuar tocando durante uma queda breve, mas o estado é retomado ao reconectar.
- **Atualização do APK**: o app baixa a nova versão das Releases do GitHub, mas o Android sempre exige a confirmação do usuário para instalar (não há instalação silenciosa). É preciso manter a mesma assinatura do APK entre versões e o aparelho precisa permitir a instalação de apps dessa fonte quando o sistema pedir.

---

## Solução de problemas

| Sintoma | Causa provável / o que fazer |
| --- | --- |
| “Configuração necessária” na home | Faltam `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` no `.env.local` (ou nos Secrets do GitHub Actions). Reinicie o `npm run dev` após alterar. |
| “A chave configurada é uma service_role…” | Você colou a chave errada. Use a chave pública `anon`/`publishable`. Gere uma nova `service_role` no painel se ela vazou. |
| Erro de autenticação ao criar/entrar | Ative **Anonymous Sign-Ins** em Authentication → Providers. |
| “Sala cheia” mesmo com só uma pessoa | A vaga pode estar com a sessão anônima anterior (outro navegador/aba). O anfitrião pode encerrar e criar outra sala, ou o convidado que já estava membro pode entrar novamente pelo mesmo navegador. |
| Canais Realtime não conectam / permissão negada | Confirme que rodou todo o `schema.sql`, que o RLS de `realtime.messages` está habilitado e que as políticas `noite_juntos_room_receive`/`noite_juntos_room_send` existem. Verifique também o toggle “Allow public access to channels” em Realtime Settings. |
| Tela compartilhada não conecta entre redes diferentes | Provavelmente falta TURN. Configure `VITE_TURN_*` e verifique se o provedor está acessível (portas 3478/5349 e faixa de relay). |
| Vídeo do YouTube não toca | O vídeo pode ter incorporação bloqueada ou restrição. Teste abrindo no YouTube; se funcionar lá e não aqui, use Compartilhar tela ou escolha outro link. |
| Arquivo `.mp4` não carrega | O servidor pode não enviar cabeçalhos CORS ou usar codec não suportado pelo navegador. |
| “Convite expirado” | Salas duram 12 h. Crie uma nova sala. |
| Histórico de vídeos não aparece ou não persiste ao recarregar | Aplique novamente todo o `supabase/schema.sql` no SQL Editor: a tabela `room_watch_history` e as RPCs `list_room_watch_history`/`record_room_watch_history` precisam existir. |
| Microfone não sai no compartilhamento | Verifique permissão de microfone do navegador e se o dispositivo está disponível; o botão de microfone só aparece quando há captura ativa. |
| Página em branco no GitHub Pages | Confirme **Settings → Pages → Source: GitHub Actions** e se o último workflow passou; confirme os Secrets `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. |

---

Feito com cuidado para noites de filme à distância. 🍿
