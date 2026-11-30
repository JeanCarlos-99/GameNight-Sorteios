import React, { useEffect, useMemo, useState } from 'react';
import { Gamepad2, Gift, Trophy, ShieldAlert, ArrowLeft, PartyPopper, Camera, CalendarDays, ExternalLink, MessageCircle, AtSign, X } from 'lucide-react';
import { useEvent } from '../../context/EventContext';
import { dbManager } from '../../services/database';
import type { EventPhoto, Prize, WinnerShowcase } from '../../services/database';
import PhotoCarousel from '../../components/PhotoCarousel';
import type { CarouselSlide } from '../../components/PhotoCarousel';

interface PublicHomeProps {
  isAdmin: boolean;
  onLoginClick: () => void;
  onBackToPanel: () => void;
}

// Links do evento (iguais aos do site gamenight018.lovable.app)
const LINKS = {
  evento: 'https://gamenight018.lovable.app/',
  campeonatos: 'https://gamenightcomp.netlify.app/',
  instagram: 'https://www.instagram.com/game_night018/',
  whatsapp: 'https://wa.me/18997459460?text=' + encodeURIComponent('Olá! Tudo bem? Tenho interesse em participar do evento GameNight 🎮!')
};

// Tempo de cada foto no carrossel (em milissegundos). 3000 = 3 segundos; para trocar a cada 1 segundo, use 1000.
const CAROUSEL_INTERVAL_MS = 3000;

const isAvailable = (p: Prize) => p.status === 'available' && p.quantity > 0;
const num = (n: number) => String(n).padStart(2, '0');

// Página aberta a qualquer visitante. Só consulta dados feitos para serem públicos:
// eventos, prêmios, fotos e a galeria de ganhadores. Nunca toca na tabela de participantes.
export const PublicHome: React.FC<PublicHomeProps> = ({ isAdmin, onLoginClick, onBackToPanel }) => {
  const { events, activeEvent, selectEvent, loading: loadingEvents } = useEvent();
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [showcase, setShowcase] = useState<WinnerShowcase[]>([]);
  const [photos, setPhotos] = useState<EventPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<{ url: string; caption?: string | null } | null>(null);

  useEffect(() => {
    if (!activeEvent) {
      setPrizes([]);
      setShowcase([]);
      setPhotos([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const db = dbManager.db;
        const [p, w, ph] = await Promise.all([
          db.listPrizes(activeEvent.id),
          db.listShowcase(activeEvent.id),
          db.listEventPhotos(activeEvent.id)
        ]);
        if (!cancelled) {
          setPrizes(p);
          setShowcase(w);
          setPhotos(ph);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setError('Não foi possível carregar as informações agora. Tente novamente em instantes.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeEvent]);

  // Esc fecha a foto ampliada
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZoom(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);

  const available = useMemo(() => prizes.filter(isAvailable), [prizes]);

  // Sorteios publicados pelo admin (Histórico → Publicar), do mais recente para o mais antigo.
  // A foto vem do cadastro do prêmio (image_url).
  const results = useMemo(() => {
    const byId = new Map(prizes.map(p => [p.id, p]));
    return showcase
      .map(w => ({
        id: w.id,
        winner: w.winner_name,
        prizeName: w.prize_name || (w.prize_id ? byId.get(w.prize_id)?.name : '') || 'Prêmio',
        image: (w.prize_id ? byId.get(w.prize_id)?.image_url : undefined) || w.photo_url || null,
        when: w.drawn_at || w.created_at,
        caption: w.caption
      }))
      .sort((x, y) => y.when.localeCompare(x.when));
  }, [showcase, prizes]);

  const formatWhen = (iso: string) => {
    const d = new Date(iso);
    const date = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `${date} às ${time}`;
  };

  // Carrossel = fotos das entregas que o admin anexou (+ fotos avulsas de ganhadores, se houver).
  // Os prêmios que ainda vão ser sorteados aparecem na seção de prêmios, com a foto do cadastro.
  const slides: CarouselSlide[] = useMemo(() => {
    const list: CarouselSlide[] = photos.map(p => ({ url: p.photo_url, caption: p.caption }));
    showcase.forEach(w => {
      if (w.photo_url) {
        list.push({ url: w.photo_url, caption: `${w.winner_name}${w.prize_name ? ' — ' + w.prize_name : ''}` });
      }
    });
    const seen = new Set<string>();
    return list.filter(s => (seen.has(s.url) ? false : (seen.add(s.url), true)));
  }, [photos, showcase]);

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const renderPrizeCard = (p: Prize, i: number) => (
    <article key={p.id} className="gn-card">
      <div
        className="gn-card-photo"
        onClick={() => p.image_url && setZoom({ url: p.image_url, caption: p.name })}
        style={{ cursor: p.image_url ? 'zoom-in' : 'default' }}
      >
        {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" /> : <Gift size={44} className="gn-card-placeholder" />}
        <span className="gn-card-num">{num(i + 1)}</span>
        <span className="gn-card-badge open">Disponível</span>
      </div>
      <div className="gn-card-body">
        <h4>{p.name}</h4>
        {p.description && <p>{p.description}</p>}
        <span className="gn-card-meta">
          <Gift size={13} /> {p.quantity} {p.quantity === 1 ? 'unidade' : 'unidades'}
        </span>
      </div>
    </article>
  );

  return (
    <div className="gn-public">
      <div className="gn-bg-glow" aria-hidden="true" />

      <header className="gn-public-header">
        <div className="gn-public-brand">
          <Gamepad2 size={28} className="neon-icon-pink" />
          <div>
            <h1>GAME NIGHT</h1>
            <span>Sorteios</span>
          </div>
        </div>

        {activeEvent && (
          <nav className="gn-public-nav" aria-label="Seções">
            <button onClick={() => scrollTo('premios')}>Prêmios</button>
            <button onClick={() => scrollTo('sorteios')}>Sorteios</button>
            {slides.length > 0 && <button onClick={() => scrollTo('fotos')}>Fotos</button>}
          </nav>
        )}

        <div className="gn-public-header-actions">
          {events.length > 1 && (
            <select
              className="form-control gn-event-select"
              value={activeEvent?.id || ''}
              onChange={e => selectEvent(e.target.value)}
              aria-label="Evento"
            >
              {events.map(ev => (
                <option key={ev.id} value={ev.id}>{ev.name}</option>
              ))}
            </select>
          )}
          <a className="btn btn-secondary btn-sm gn-hide-mobile" href={LINKS.evento} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} /> O evento
          </a>
          {isAdmin ? (
            <button className="btn btn-secondary btn-sm" onClick={onBackToPanel}>
              <ArrowLeft size={14} /> Voltar ao painel
            </button>
          ) : (
            <button className="btn btn-secondary btn-sm" onClick={onLoginClick}>
              <ShieldAlert size={14} /> Acesso Restrito
            </button>
          )}
        </div>
      </header>

      <main className="gn-public-main">
        {loadingEvents || loading ? (
          <div className="gn-public-empty gn-loading">LOADING...</div>
        ) : !activeEvent ? (
          <div className="gn-public-empty">
            <Trophy size={40} style={{ opacity: 0.3 }} />
            <h3>Nenhum evento disponível no momento</h3>
          </div>
        ) : (
          <>
            <section className="gn-hero">
              <span className="gn-hero-kicker"><PartyPopper size={14} /> Press start</span>
              <p className="gn-hero-eyebrow">// Sorteios Game Night</p>
              <h2>{activeEvent.name}</h2>
              <p>Veja os prêmios que estão em jogo e os resultados dos sorteios que já aconteceram.</p>

              <div className="gn-stats">
                <div className="gn-stat"><strong>{num(available.length)}</strong><span>Prêmios em jogo</span></div>
                <div className="gn-stat"><strong>{num(results.length)}</strong><span>Sorteios realizados</span></div>
              </div>

              <div className="gn-hero-actions">
                <button className="btn btn-primary" onClick={() => scrollTo('premios')}><Gift size={16} /> Ver prêmios</button>
                <button className="btn btn-secondary" onClick={() => scrollTo('sorteios')}><Trophy size={16} /> Ver sorteios realizados</button>
              </div>
            </section>

            {error && <div className="alert-box error" style={{ marginBottom: '1.5rem' }}><span>{error}</span></div>}

            <section className="gn-section" id="premios">
              <p className="gn-eyebrow">// Player 1 ready</p>
              <h3 className="gn-section-title"><Gift size={20} className="neon-icon-pink" /> Prêmios em jogo <em>{available.length}</em></h3>
              {available.length === 0 ? (
                <div className="gn-public-empty">
                  {prizes.length === 0 ? 'Os prêmios serão divulgados em breve.' : 'Todos os prêmios já foram sorteados!'}
                </div>
              ) : (
                <div className="gn-card-grid">{available.map((p, i) => renderPrizeCard(p, i))}</div>
              )}
            </section>

            <section className="gn-section" id="sorteios">
              <p className="gn-eyebrow">// Resultados</p>
              <h3 className="gn-section-title"><Trophy size={20} className="neon-icon-yellow" /> Sorteios realizados <em>{results.length}</em></h3>
              {results.length === 0 ? (
                <div className="gn-public-empty">Os resultados aparecem aqui depois de cada sorteio.</div>
              ) : (
                <div className="gn-card-grid">
                  {results.map(r => (
                    <article key={r.id} className="gn-card gn-card-winner">
                      <div
                        className="gn-card-photo"
                        onClick={() => r.image && setZoom({ url: r.image, caption: r.prizeName })}
                        style={{ cursor: r.image ? 'zoom-in' : 'default' }}
                      >
                        {r.image ? <img src={r.image} alt={r.prizeName} loading="lazy" /> : <Gift size={44} className="gn-card-placeholder" />}
                        <span className="gn-card-badge winner"><Trophy size={11} /> Sorteado</span>
                      </div>
                      <div className="gn-card-body">
                        <h4>{r.prizeName}</h4>
                        <span className="gn-result-winner"><Trophy size={14} /> {r.winner}</span>
                        <span className="gn-result-when"><CalendarDays size={13} /> {formatWhen(r.when)}</span>
                        {r.caption && <p>{r.caption}</p>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {slides.length > 0 && (
              <section className="gn-section" id="fotos">
                <p className="gn-eyebrow">// Replay</p>
                <h3 className="gn-section-title"><Camera size={20} className="neon-icon-cyan" /> Fotos das entregas <em>{slides.length}</em></h3>
                <PhotoCarousel
                  slides={slides}
                  intervalMs={CAROUSEL_INTERVAL_MS}
                  onSlideClick={s => setZoom({ url: s.url, caption: s.caption })}
                />
              </section>
            )}

            <section className="gn-cta">
              <p className="gn-eyebrow">// Ready for the next round?</p>
              <h3>Seu lugar na próxima Game Night</h3>
              <p>Chame a gente no WhatsApp para reservar seu ingresso e concorrer aos próximos prêmios.</p>
              <div className="gn-hero-actions">
                <a className="btn btn-primary" href={LINKS.whatsapp} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={16} /> Reservar meu ingresso
                </a>
                <a className="btn btn-secondary" href={LINKS.campeonatos} target="_blank" rel="noopener noreferrer">
                  <Gamepad2 size={16} /> Lives e campeonatos
                </a>
                <a className="btn btn-secondary" href={LINKS.instagram} target="_blank" rel="noopener noreferrer">
                  <AtSign size={16} /> Instagram
                </a>
              </div>
            </section>
          </>
        )}
      </main>

      <div className="gn-marquee" aria-hidden="true">
        <div className="gn-marquee-track">
          {[0, 1].map(k => (
            <span key={k}>JOGUE ✦ COMPITA ✦ CONECTE-SE ✦ DIVIRTA-SE ✦ REPITA ✦&nbsp;</span>
          ))}
        </div>
      </div>

      <footer className="gn-public-footer">
        <strong>GAME NIGHT</strong> &middot; Dracena &middot; SP
        <br />
        &copy; {new Date().getFullYear()} Game Night. Continue jogando.
      </footer>

      {zoom && (
        <div className="gn-lightbox" onClick={() => setZoom(null)} role="dialog" aria-modal="true" aria-label="Foto ampliada">
          <button className="gn-lightbox-close" onClick={() => setZoom(null)} aria-label="Fechar"><X size={22} /></button>
          <figure onClick={e => e.stopPropagation()}>
            <img src={zoom.url} alt={zoom.caption || 'Foto ampliada'} />
            {zoom.caption && <figcaption>{zoom.caption}</figcaption>}
          </figure>
        </div>
      )}
    </div>
  );
};

export default PublicHome;
