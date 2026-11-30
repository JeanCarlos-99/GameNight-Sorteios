-- Script de Configuração do Supabase para GameNight - Sorteios
-- Cole este script no editor SQL do seu projeto Supabase.
-- É SEGURO rodar de novo em um banco que já existe: ele cria o que falta e
-- SUBSTITUI as políticas antigas (que deixavam os cadastros públicos) pelas novas.

-- 1. Tabela de Eventos
CREATE TABLE IF NOT EXISTS public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Tabela de Participantes
CREATE TABLE IF NOT EXISTS public.participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    registration_number TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    cpf TEXT,
    registration_date TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    status TEXT DEFAULT 'active' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_event_registration UNIQUE (event_id, registration_number)
);

-- Indexadores para busca rápida
CREATE INDEX IF NOT EXISTS idx_participants_event ON public.participants(event_id);
CREATE INDEX IF NOT EXISTS idx_participants_search ON public.participants(name, registration_number);

-- 3. Tabela de Prêmios
CREATE TABLE IF NOT EXISTS public.prizes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    image_url TEXT,
    quantity INTEGER DEFAULT 1 NOT NULL,
    status TEXT DEFAULT 'available' NOT NULL CHECK (status IN ('available', 'drawn')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prizes_event ON public.prizes(event_id);

-- 4. Tabela de Sorteios
CREATE TABLE IF NOT EXISTS public.raffles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    prize_id UUID NOT NULL REFERENCES public.prizes(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    description TEXT,
    settings JSONB DEFAULT '{}'::jsonb NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_raffles_event ON public.raffles(event_id);

-- 5. Tabela de Participantes Elegíveis no Sorteio (Histórico / Auditoria)
CREATE TABLE IF NOT EXISTS public.raffle_participants (
    raffle_id UUID NOT NULL REFERENCES public.raffles(id) ON DELETE CASCADE,
    participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    PRIMARY KEY (raffle_id, participant_id)
);

-- 6. Tabela de Ganhadores
CREATE TABLE IF NOT EXISTS public.winners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    raffle_id UUID NOT NULL REFERENCES public.raffles(id) ON DELETE CASCADE,
    participant_id UUID NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    prize_id UUID NOT NULL REFERENCES public.prizes(id) ON DELETE CASCADE,
    drawn_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_raffle_winner UNIQUE (raffle_id, participant_id)
);

CREATE INDEX IF NOT EXISTS idx_winners_raffle ON public.winners(raffle_id);
CREATE INDEX IF NOT EXISTS idx_winners_participant ON public.winners(participant_id);

-- 7. Galeria pública de ganhadores (somente o que o admin escolhe publicar)
-- Esta tabela NÃO tem ligação com a tabela de participantes: guarda apenas o
-- nome de exibição, a foto e o prêmio, digitados pelo administrador.
CREATE TABLE IF NOT EXISTS public.winner_showcase (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    prize_id UUID REFERENCES public.prizes(id) ON DELETE SET NULL,
    prize_name TEXT,
    winner_name TEXT NOT NULL,
    photo_url TEXT,
    caption TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_showcase_event ON public.winner_showcase(event_id);

-- Publicação a partir do Histórico: guarda de qual sorteio veio e quando foi sorteado
ALTER TABLE public.winner_showcase ADD COLUMN IF NOT EXISTS raffle_id UUID REFERENCES public.raffles(id) ON DELETE CASCADE;
ALTER TABLE public.winner_showcase ADD COLUMN IF NOT EXISTS drawn_at TIMESTAMP WITH TIME ZONE;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_showcase_raffle ON public.winner_showcase(raffle_id) WHERE raffle_id IS NOT NULL;

-- 7b. Fotos do carrossel da página inicial (escolhidas pelo admin)
CREATE TABLE IF NOT EXISTS public.event_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    photo_url TEXT NOT NULL,
    caption TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_event_photos_event ON public.event_photos(event_id);

-- 8. Administradores
-- Só quem está nesta tabela é "admin". Estar logado NÃO basta.
CREATE TABLE IF NOT EXISTS public.admins (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid());
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- ==============================================================================
-- SEGURANÇA (Row Level Security)
-- Público (sem login): só enxerga eventos, prêmios e a galeria de ganhadores.
-- Cadastros (nome, telefone, CPF, e-mail), sorteios e ganhadores reais: só admin.
-- ==============================================================================
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prizes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raffles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raffle_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.winners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.winner_showcase ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;  -- sem políticas = ninguém acessa pela API

-- Remover políticas antigas (as que liberavam leitura de tudo para qualquer pessoa)
DROP POLICY IF EXISTS "Leitura livre de eventos" ON public.events;
DROP POLICY IF EXISTS "Leitura livre de participantes" ON public.participants;
DROP POLICY IF EXISTS "Leitura livre de prêmios" ON public.prizes;
DROP POLICY IF EXISTS "Leitura livre de sorteios" ON public.raffles;
DROP POLICY IF EXISTS "Leitura livre de participantes do sorteio" ON public.raffle_participants;
DROP POLICY IF EXISTS "Leitura livre de ganhadores" ON public.winners;
DROP POLICY IF EXISTS "Modificação de eventos por administradores" ON public.events;
DROP POLICY IF EXISTS "Modificação de participantes por administradores" ON public.participants;
DROP POLICY IF EXISTS "Modificação de prêmios por administradores" ON public.prizes;
DROP POLICY IF EXISTS "Modificação de sorteios por administradores" ON public.raffles;
DROP POLICY IF EXISTS "Modificação de participantes do sorteio por administradores" ON public.raffle_participants;
DROP POLICY IF EXISTS "Modificação de ganhadores por administradores" ON public.winners;

-- Também limpa as novas, para o script poder ser executado várias vezes
DROP POLICY IF EXISTS "Público lê eventos" ON public.events;
DROP POLICY IF EXISTS "Admin gerencia eventos" ON public.events;
DROP POLICY IF EXISTS "Público lê prêmios" ON public.prizes;
DROP POLICY IF EXISTS "Admin gerencia prêmios" ON public.prizes;
DROP POLICY IF EXISTS "Público lê galeria de ganhadores" ON public.winner_showcase;
DROP POLICY IF EXISTS "Admin gerencia galeria de ganhadores" ON public.winner_showcase;
DROP POLICY IF EXISTS "Público lê fotos do carrossel" ON public.event_photos;
DROP POLICY IF EXISTS "Admin gerencia fotos do carrossel" ON public.event_photos;
DROP POLICY IF EXISTS "Admin gerencia participantes" ON public.participants;
DROP POLICY IF EXISTS "Admin gerencia sorteios" ON public.raffles;
DROP POLICY IF EXISTS "Admin gerencia participantes do sorteio" ON public.raffle_participants;
DROP POLICY IF EXISTS "Admin gerencia ganhadores" ON public.winners;

-- Leitura pública: apenas o que é feito para ser visto
CREATE POLICY "Público lê eventos" ON public.events FOR SELECT USING (true);
CREATE POLICY "Público lê prêmios" ON public.prizes FOR SELECT USING (true);
CREATE POLICY "Público lê galeria de ganhadores" ON public.winner_showcase FOR SELECT USING (true);
CREATE POLICY "Público lê fotos do carrossel" ON public.event_photos FOR SELECT USING (true);

-- Tudo (leitura e escrita) somente para administradores
CREATE POLICY "Admin gerencia eventos" ON public.events
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin gerencia prêmios" ON public.prizes
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin gerencia galeria de ganhadores" ON public.winner_showcase
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin gerencia fotos do carrossel" ON public.event_photos
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin gerencia participantes" ON public.participants
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin gerencia sorteios" ON public.raffles
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin gerencia participantes do sorteio" ON public.raffle_participants
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin gerencia ganhadores" ON public.winners
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ==============================================================================
-- FOTOS (Supabase Storage) — bucket público para leitura, upload só de admin
-- ==============================================================================
-- file_size_limit NULL = sem limite no bucket. As fotos já chegam aqui reduzidas pelo site
-- (poucas centenas de KB), então o único teto que sobra é o "Upload file size limit" global
-- do projeto (Supabase > Storage > Settings; o plano gratuito permite até 50 MB por arquivo).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('gallery', 'gallery', true, NULL, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
    SET public = true,
        file_size_limit = EXCLUDED.file_size_limit,
        allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Admin envia fotos" ON storage.objects;
DROP POLICY IF EXISTS "Admin altera fotos" ON storage.objects;
DROP POLICY IF EXISTS "Admin remove fotos" ON storage.objects;

CREATE POLICY "Admin envia fotos" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = 'gallery' AND public.is_admin());
CREATE POLICY "Admin altera fotos" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = 'gallery' AND public.is_admin());
CREATE POLICY "Admin remove fotos" ON storage.objects
    FOR DELETE TO authenticated USING (bucket_id = 'gallery' AND public.is_admin());

-- ==============================================================================
-- PASSO FINAL (OBRIGATÓRIO): cadastrar VOCÊ como administrador
-- 1) Supabase > Authentication > Users > "Add user" (e-mail + senha, marque "Auto Confirm")
-- 2) Troque o e-mail abaixo pelo e-mail desse usuário e rode a linha:
--
--    INSERT INTO public.admins (user_id, email)
--    SELECT id, email FROM auth.users WHERE email = 'SEU_EMAIL_AQUI'
--    ON CONFLICT (user_id) DO NOTHING;
--
-- 3) Supabase > Authentication > Sign In / Providers > desligue "Allow new users to sign up"
--    (assim ninguém consegue criar conta por conta própria).
-- ==============================================================================

-- ==============================================================================
-- ATUALIZAÇÃO / MIGRAÇÃO PARA BANCOS JÁ EXISTENTES:
-- Se o seu banco já foi criado anteriormente com RESTRICT, execute o comando abaixo
-- no SQL Editor do Supabase para permitir a exclusão em cascata de participantes e prêmios sorteados:
-- ==============================================================================
ALTER TABLE public.winners DROP CONSTRAINT IF EXISTS winners_participant_id_fkey;
ALTER TABLE public.winners 
    ADD CONSTRAINT winners_participant_id_fkey 
    FOREIGN KEY (participant_id) REFERENCES public.participants(id) ON DELETE CASCADE;

ALTER TABLE public.winners DROP CONSTRAINT IF EXISTS winners_prize_id_fkey;
ALTER TABLE public.winners 
    ADD CONSTRAINT winners_prize_id_fkey 
    FOREIGN KEY (prize_id) REFERENCES public.prizes(id) ON DELETE CASCADE;
