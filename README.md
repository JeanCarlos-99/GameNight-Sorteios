# GameNight — Sorteios

React + TypeScript + Vite, banco e login no Supabase, hospedagem no Netlify.

## O que cada pessoa vê

| Quem | O que acessa |
|---|---|
| Visitante (sem login) | Página pública: prêmios em jogo (foto vem do cadastro de prêmios), carrossel automático dos prêmios já entregues e galeria de ganhadores |
| Administrador (login + senha) | Painel completo: participantes (nome, telefone, CPF, e-mail), sorteios, histórico, prêmios, galeria pública |

A proteção real está no banco (`supabase_setup.sql`, regras RLS): os cadastros só são
entregues a quem estiver na tabela `admins`. Esconder telas no site não bastaria.

## Fotos

- **Prêmios em jogo**: a foto é a que você anexa em *Prêmios* (cadastro do prêmio).
- **Prêmios já entregues (carrossel)**: em *Galeria e Fotos* → arraste ou escolha várias fotos de uma vez.
  O site reduz cada foto no navegador antes de enviar, então não há limite de tamanho para a foto original.
  As fotos dos ganhadores publicados também entram no carrossel.
- Tempo de cada foto no carrossel: constante `CAROUSEL_INTERVAL_MS` em `src/views/Public/PublicHome.tsx` (3000 = 3 s).
- Para remover o limite de 5 MB do bucket em um banco já criado, rode `supabase_setup.sql` de novo.

## Publicar sorteios na página pública

Em *Histórico*, cada sorteio com ganhador tem o botão **Publicar** (e **Retirar**). Na página pública ele aparece
em "Sorteios realizados" com a foto do prêmio (do cadastro de prêmios), o nome do ganhador, a data e a hora.
Se der erro de coluna ou de "Bucket not found", rode `supabase_atualizacao_fotos_e_historico.sql` no SQL Editor.

## Configuração do Supabase (uma vez)

1. Supabase → SQL Editor → cole e rode `supabase_setup.sql` (pode rodar em banco já existente).
2. Authentication → Users → **Add user** (e-mail + senha, marque *Auto Confirm*).
3. No SQL Editor rode (com o seu e-mail):
   ```sql
   INSERT INTO public.admins (user_id, email)
   SELECT id, email FROM auth.users WHERE email = 'SEU_EMAIL_AQUI'
   ON CONFLICT (user_id) DO NOTHING;
   ```
4. Authentication → Sign In / Providers → desligue **Allow new users to sign up**.
5. No Netlify defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e faça novo deploy.

## Rodar localmente

```
npm install
npm run dev
```
Sem as variáveis de ambiente o app abre em **modo local de demonstração** (dados só no navegador;
login de teste `admin@gamenight.com` / `gamenight2026`). Em produção, sempre configure o Supabase.
