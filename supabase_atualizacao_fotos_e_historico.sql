-- Atualização curta e SEGURA de rodar mais de uma vez.
-- Use se o envio de fotos acusar "Bucket not found" ou se a publicação pelo Histórico der erro de coluna.
-- Supabase > SQL Editor > cole tudo > Run.  (Requer que o supabase_setup.sql já tenha sido rodado antes.)

-- 1) Bucket de fotos (público para leitura, sem limite de tamanho no bucket)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('gallery', 'gallery', true, NULL, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
    SET public = true,
        file_size_limit = NULL,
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

-- 2) Publicação de sorteios a partir do Histórico
ALTER TABLE public.winner_showcase ADD COLUMN IF NOT EXISTS raffle_id UUID REFERENCES public.raffles(id) ON DELETE CASCADE;
ALTER TABLE public.winner_showcase ADD COLUMN IF NOT EXISTS drawn_at TIMESTAMP WITH TIME ZONE;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_showcase_raffle ON public.winner_showcase(raffle_id) WHERE raffle_id IS NOT NULL;

-- 3) Tabela de fotos do carrossel (caso ainda não exista)
CREATE TABLE IF NOT EXISTS public.event_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    photo_url TEXT NOT NULL,
    caption TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_photos_event ON public.event_photos(event_id);
ALTER TABLE public.event_photos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Público lê fotos do carrossel" ON public.event_photos;
DROP POLICY IF EXISTS "Admin gerencia fotos do carrossel" ON public.event_photos;
CREATE POLICY "Público lê fotos do carrossel" ON public.event_photos FOR SELECT USING (true);
CREATE POLICY "Admin gerencia fotos do carrossel" ON public.event_photos
    FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
