# GameNight — Sorteios

React + TypeScript + Vite, banco e login no Supabase, hospedagem no Netlify.

## O que cada pessoa vê

| Quem | O que acessa |
|---|---|
| Visitante (sem login) | Página pública: prêmios (com foto) e galeria de ganhadores (foto + nome de exibição + prêmio) |
| Administrador (login + senha) | Painel completo: participantes (nome, telefone, CPF, e-mail), sorteios, histórico, prêmios, galeria pública |

A proteção real está no banco (`supabase_setup.sql`, regras RLS): os cadastros só são
entregues a quem estiver na tabela `admins`. Esconder telas no site não bastaria.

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
