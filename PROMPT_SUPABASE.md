# Prompt pronto para configurar o Supabase com o ChatGPT

> **Importante:** um chat comum do ChatGPT não consegue entrar na sua conta do Supabase. Para ele *executar* a configuração, use um modo com acesso ao navegador (ChatGPT Agent/Operator, com você logado no Supabase) ou um conector/MCP do Supabase. Em um chat comum, o prompt faz o ChatGPT devolver o passo a passo e esperar você colar os resultados.
>
> A chave que o ChatGPT vai devolver é a **chave pública** (`anon`/`publishable`). Ela pode ir para o `.env.local`, para os Secrets do GitHub Actions e para o bundle do site. **Nunca** use a `service_role`/secret key no frontend.

Copie **todo** o conteúdo abaixo (da linha "Você é um agente..." até o final) e cole no ChatGPT:

---

Você é um agente com acesso ao navegador (ChatGPT Agent/Operator) logado no painel do Supabase do usuário (`dashboard.supabase.com`). Sua tarefa é deixar um projeto Supabase pronto para o app **Noite Juntos** e devolver as credenciais públicas para configurá-lo. Responda sempre em português do Brasil.

## Contexto do app

- Frontend estático em React + TypeScript + Vite (publicado no GitHub Pages). Não há backend próprio.
- O Supabase é usado para:
  - login anônimo (`auth.signInAnonymously`);
  - tabelas `public.rooms` e `public.room_members` (somente leitura para membros, via RLS);
  - RPCs `security definer`: `create_room`, `join_room`, `leave_room`, `close_room`;
  - canais **Realtime privados** cujo tópico é o UUID da sala, autorizados por RLS em `realtime.messages`.
- O frontend usa **somente a chave pública** (`anon key` ou `publishable key`).

## Regras de segurança (obrigatórias)

- **NUNCA** peça, copie, exiba ou use a chave `service_role` / secret key, a senha do banco, o JWT secret ou a connection string com senha. Se alguma delas aparecer na tela, não reproduza.
- Se precisar criar o projeto, peça para o usuário digitar a senha do banco diretamente no campo (ou oriente a guardá-la no gerenciador de senhas) sem mostrá-la no chat.
- Não altere o SQL abaixo, exceto se ocorrer erro; nesse caso, mostre a mensagem exata, explique e faça a correção mínima necessária.
- Não ative billing, não faça upgrade de plano e não crie nada além do pedido sem perguntar.
- Não desative RLS, não crie políticas permissivas do tipo `using (true)` e não exponha tabelas.

## O que fazer

1. Se ainda não existir um projeto para o app, peça confirmação ao usuário e crie um projeto novo chamado `noite-juntos` (plano gratuito; região South America (São Paulo), se disponível — senão `us-east-1`). Se já existir, use o que o usuário indicar.
2. No **SQL Editor → New query**, execute **todo** o SQL abaixo de uma vez e reporte se houve algum erro ou aviso.
3. Verifique no painel (ou via SQL Editor) e reporte o resultado de cada item:
   a. As tabelas `public.rooms` e `public.room_members` existem e estão com RLS habilitado.
   b. Existem as políticas RLS: `rooms_select_members` e `room_members_select_members` em `public`; `noite_juntos_room_receive` e `noite_juntos_room_send` em `realtime.messages`.
   c. As funções `create_room`, `join_room`, `leave_room`, `close_room`, `is_room_member` e `can_access_room_topic` existem e são executáveis apenas por `authenticated`; `cleanup_expired_rooms` não tem execute para `anon`/`authenticated`.
   d. Rode estes testes no SQL Editor e cole os resultados:
      ```sql
      select public.can_access_room_topic('nao-e-uuid'); -- esperado: false
      select public.can_access_room_topic('00000000-0000-0000-0000-000000000000'); -- esperado: false
      select public.create_room('teste'); -- esperado: erro NOT_AUTHENTICATED (auth.uid() é nulo no SQL Editor)
      select tablename, rowsecurity from pg_tables where schemaname = 'public' and tablename in ('rooms', 'room_members');
      select policyname, schemaname, tablename from pg_policies where (schemaname = 'public' and tablename in ('rooms', 'room_members')) or (schemaname = 'realtime' and tablename = 'messages');
      select relrowsecurity from pg_class where oid = 'realtime.messages'::regclass;
      ```
4. Em **Authentication → Sign In / Providers** (ou **Authentication → Providers**): ative **Anonymous Sign-Ins** (mantenha ligada a opção de permitir novos usuários, se existir) e salve. Não é preciso configurar e-mail/senha, OAuth ou templates de e-mail.
5. Em **Project Settings → Realtime** (Realtime Settings): desative **"Allow public access to channels"**. Se a opção não existir nessa versão do painel, apenas informe.
6. **Opcional** (somente se o usuário quiser): crie um Cron Job diário em **Database → Cron Jobs** executando `select public.cleanup_expired_rooms();`. Pergunte antes; se não for possível, informe que é opcional.
7. Pegue em **Project Settings → Data API / API** a **Project URL** e em **Project Settings → API Keys** a chave pública (**anon key** ou **publishable key**). Nunca a `service_role`/secret.
8. Entregue no final, em um bloco de código:
   ```env
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
   ```
   e uma lista de conferência do que foi feito, avisos e eventuais diferenças de rótulos do painel. Se algo falhar, traga a mensagem exata e o que o usuário deve fazer manualmente.
9. Se você **não** tiver acesso ao navegador/painel do Supabase, não invente: responda com o passo a passo numerado acima e peça para o usuário executar e colar aqui os resultados (erros, saídas dos testes e os dois valores públicos).

## SQL completo (cole tudo no SQL Editor)

```sql
-- ═══════════════════════════════════════════════════════════════════════════
-- Noite Juntos — esquema do Supabase (Postgres + RLS + Realtime Authorization)
--
-- Como aplicar:
--   1. Abra o projeto no Supabase Dashboard → SQL Editor → New query.
--   2. Cole TODO este arquivo e clique em Run (ou use `supabase db push`).
--   3. Ative Authentication → Sign In / Providers → Anonymous Sign-Ins.
--
-- Segurança:
--   • O frontend usa apenas a chave pública (anon/publishable). Nunca service_role.
--   • Salas e membros não têm escrita direta: tudo passa por funções RPC
--     "security definer" que validam auth.uid(), limite de 2 pessoas, expiração
--     e encerramento.
--   • Canais Realtime privados são autorizados por RLS em realtime.messages.
--   • O código de convite tem 96 bits aleatórios (24 hex) e o id da sala é UUID.
-- ═══════════════════════════════════════════════════════════════════════════

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ── Tabelas ────────────────────────────────────────────────────────────────

create table if not exists public.rooms (
  id uuid primary key default extensions.gen_random_uuid(),
  invite_code text not null unique
    default encode(extensions.gen_random_bytes(12), 'hex')
    check (invite_code ~ '^[0-9a-f]{24}$'),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text check (title is null or char_length(title) <= 80),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '12 hours'),
  closed_at timestamptz
);

create table if not exists public.room_members (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('host', 'guest')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists room_members_user_id_idx on public.room_members (user_id);
create index if not exists rooms_expires_at_idx on public.rooms (expires_at);

-- ── Helpers de autorização ─────────────────────────────────────────────────

-- Só quem é membro de uma sala ativa e não expirada pode acessar.
create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.room_members m
    join public.rooms r on r.id = m.room_id
    where m.room_id = p_room_id
      and m.user_id = auth.uid()
      and r.closed_at is null
      and r.expires_at > now()
  );
$$;

-- O tópico do canal Realtime é o UUID da sala. Retorna false para qualquer
-- outro formato em vez de lançar erro de cast.
create or replace function public.can_access_room_topic(p_topic text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_room_id uuid;
begin
  if p_topic is null
     or p_topic !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  v_room_id := p_topic::uuid;
  return public.is_room_member(v_room_id);
exception
  when others then
    return false;
end;
$$;

revoke all on function public.is_room_member(uuid) from public, anon;
revoke all on function public.can_access_room_topic(text) from public, anon;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.can_access_room_topic(text) to authenticated;

-- ── RLS das tabelas ────────────────────────────────────────────────────────

alter table public.rooms enable row level security;
alter table public.room_members enable row level security;

revoke all on table public.rooms from anon, authenticated;
revoke all on table public.room_members from anon, authenticated;
grant select on table public.rooms to authenticated;
grant select on table public.room_members to authenticated;

drop policy if exists "rooms_select_members" on public.rooms;
create policy "rooms_select_members"
  on public.rooms
  for select
  to authenticated
  using (public.is_room_member(id));

drop policy if exists "room_members_select_members" on public.room_members;
create policy "room_members_select_members"
  on public.room_members
  for select
  to authenticated
  using (public.is_room_member(room_id));

-- ── RPCs ───────────────────────────────────────────────────────────────────

-- Cria uma sala com código aleatório de 96 bits e adiciona quem criou como host.
create or replace function public.create_room(p_title text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_code text;
  v_attempt integer := 0;
  v_title text;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  v_title := nullif(btrim(coalesce(p_title, '')), '');
  if v_title is not null and char_length(v_title) > 80 then
    raise exception 'INVALID_TITLE';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_code := encode(extensions.gen_random_bytes(12), 'hex');
    begin
      insert into public.rooms (invite_code, owner_id, title)
      values (v_code, v_uid, v_title)
      returning * into v_room;
      exit;
    exception
      when unique_violation then
        if v_attempt >= 5 then
          raise;
        end if;
    end;
  end loop;

  insert into public.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'host');

  return jsonb_build_object(
    'id', v_room.id,
    'inviteCode', v_room.invite_code,
    'ownerId', v_room.owner_id,
    'title', v_room.title,
    'role', 'host',
    'expiresAt', v_room.expires_at,
    'joinedAt', now()
  );
end;
$$;

-- Entra em uma sala pelo código. Máximo de 2 membros, garantido com lock na sala.
-- É idempotente para quem já é membro (recarregar a página não consome vaga).
create or replace function public.join_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_room public.rooms%rowtype;
  v_member public.room_members%rowtype;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  v_code := lower(regexp_replace(coalesce(p_code, ''), '[^a-zA-Z0-9]', '', 'g'));
  if v_code !~ '^[0-9a-f]{24}$' then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  select * into v_room
  from public.rooms
  where invite_code = v_code
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;
  if v_room.closed_at is not null then
    raise exception 'ROOM_CLOSED';
  end if;
  if v_room.expires_at <= now() then
    raise exception 'ROOM_EXPIRED';
  end if;

  select * into v_member
  from public.room_members
  where room_id = v_room.id and user_id = v_uid;

  if not found then
    select count(*) into v_count
    from public.room_members
    where room_id = v_room.id;

    if v_count >= 2 then
      raise exception 'ROOM_FULL';
    end if;

    insert into public.room_members (room_id, user_id, role)
    values (v_room.id, v_uid, 'guest')
    returning * into v_member;
  end if;

  return jsonb_build_object(
    'id', v_room.id,
    'inviteCode', v_room.invite_code,
    'ownerId', v_room.owner_id,
    'title', v_room.title,
    'role', v_member.role,
    'expiresAt', v_room.expires_at,
    'joinedAt', v_member.joined_at
  );
end;
$$;

-- Sai da sala. Se quem sair for o host, a sala é encerrada para todos.
create or replace function public.leave_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select owner_id into v_owner from public.rooms where id = p_room_id;
  if not found then
    return;
  end if;

  if v_owner = v_uid then
    update public.rooms
    set closed_at = coalesce(closed_at, now())
    where id = p_room_id;
    delete from public.room_members where room_id = p_room_id;
  else
    delete from public.room_members where room_id = p_room_id and user_id = v_uid;
  end if;
end;
$$;

-- Encerra a sala (somente o host). Remove todos os membros para revogar o acesso.
create or replace function public.close_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if not exists (
    select 1 from public.rooms where id = p_room_id and owner_id = v_uid
  ) then
    raise exception 'NOT_ROOM_OWNER';
  end if;

  update public.rooms
  set closed_at = coalesce(closed_at, now())
  where id = p_room_id;

  delete from public.room_members where room_id = p_room_id;
end;
$$;

revoke all on function public.create_room(text) from public, anon;
revoke all on function public.join_room(text) from public, anon;
revoke all on function public.leave_room(uuid) from public, anon;
revoke all on function public.close_room(uuid) from public, anon;
grant execute on function public.create_room(text) to authenticated;
grant execute on function public.join_room(text) to authenticated;
grant execute on function public.leave_room(uuid) to authenticated;
grant execute on function public.close_room(uuid) to authenticated;

-- ── Realtime Authorization (canais privados) ───────────────────────────────

-- O Supabase já cria realtime.messages com RLS habilitado. O bloco abaixo
-- garante isso em projetos antigos e não falha caso o papel atual não seja
-- dono da tabela (o Supabase permite criar políticas nela mesmo assim).
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'realtime.messages'::regclass) then
    begin
      alter table realtime.messages enable row level security;
    exception
      when insufficient_privilege then
        raise warning 'Não foi possível habilitar RLS em realtime.messages automaticamente. Verifique no painel do Supabase (Database > Policies ou Realtime).';
    end;
  end if;
end;
$$;

-- Recomendado (opcional): em Project Settings > Realtime (Realtime Settings),
-- desative "Allow public access to channels". Assim, somente canais privados
-- autorizados por estas políticas podem ser usados com a chave pública.

drop policy if exists "noite_juntos_room_receive" on realtime.messages;
create policy "noite_juntos_room_receive"
  on realtime.messages
  for select
  to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and public.can_access_room_topic((select realtime.topic()))
  );

drop policy if exists "noite_juntos_room_send" on realtime.messages;
create policy "noite_juntos_room_send"
  on realtime.messages
  for insert
  to authenticated
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and public.can_access_room_topic((select realtime.topic()))
  );

-- ── Limpeza opcional de salas antigas ──────────────────────────────────────
-- Pode ser agendada no Cron do Supabase (Database → Cron Jobs), por exemplo
-- uma vez por dia:  select public.cleanup_expired_rooms();

create or replace function public.cleanup_expired_rooms()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_deleted integer;
begin
  delete from public.rooms
  where (expires_at < now() - interval '1 day')
     or (closed_at is not null and closed_at < now() - interval '1 day');
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_expired_rooms() from public, anon, authenticated;
```

Depois de rodar o SQL, lembre-se de conferir os itens 3 a 7 antes de devolver a resposta final.
