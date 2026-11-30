import React, { useEffect, useMemo, useState } from 'react';
import { Gamepad2, Gift, Trophy, ShieldAlert, ArrowLeft, PartyPopper, Camera, ExternalLink, MessageCircle, AtSign, X } from 'lucide-react';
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
  const drawn = useMemo(() => prizes.filter(p => !isAvailable(p)), [prizes]);

  // Ganhador publicado para cada prêmio já sorteado (quando houver)
  const winnersByPrize = useMemo(() => {
    const map: Record<string, WinnerShowcase[]> = {};
    showcase.forEach(w => {
      if (w.prize_id) (map[w.prize_id] ||= []).push(w);
    });
    return map;
  }, [showcase]);

  // Carrossel = fotos dos prêmios JÁ ENTREGUES: as que o admin anexou + as fotos dos ganhadores publicados.
  // (Os prêmios que ainda vão ser sorteados aparecem na seção de prêmios, com a foto do cadastro.)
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

  const renderPrizeCard = (p: Prize, done: boolean, i: number) => {
    const winners = winnersByPrize[p.id] || [];
    return (
      <article key={p.id} className={`gn-card ${done ? 'gn-card-done' : ''}`}>
        <div
          className="gn-card-photo"
          onClick={() => p.image_url && setZoom({ url: p.image_url, caption: p.name })}
          style={{ cursor: p.image_url ? 'zoom-in' : 'default' }}
        >
          {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" /> : <Gift size={44} className="gn-card-placeholder" />}
          <span className="gn-card-num">{num(i + 1)}</span>
          <span className={`gn-card-badge ${done ? 'done' : 'open'}`}>{done ? 'Já sorteado' : 'Disponível'}</span>
        </div>
        <div className="gn-card-body">
          <h4>{p.name}</h4>
          {p.description && <p>{p.description}</p>}
          {!done && (
            <span className="gn-card-meta">
              <Gift size={13} /> {p.quantity} {p.quantity === 1 ? 'unidade restante' : 'unidades restantes'}
            </span>
          )}
          {done && winners.length > 0 && (
            <span className="gn-card-prize"><Trophy size={13} /> Ganhou: {winners.map(w => w.winner_name).join(', ')}</span>
          )}
        </div>
      </article>
    );
  };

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
            {slides.length > 0 && <button onClick={() => scrollTo('entregues')}>Entregues</button>}
            <button onClick={() => scrollTo('ganhadores')}>Ganhadores</button>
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
              <p>A sorte também faz parte do jogo. Veja os prêmios que estão em jogo e quem já levou o seu para casa.</p>

              <div className="gn-stats">
                <div className="gn-stat"><strong>{num(available.length)}</strong><span>Em jogo</span></div>
                <div className="gn-stat"><strong>{num(drawn.length)}</strong><span>Já sorteados</span></div>
                <div className="gn-stat"><strong>{num(showcase.length)}</strong><span>Ganhadores</span></div>
              </div>

              <div className="gn-hero-actions">
                <button className="btn btn-primary" onClick={() => scrollTo('premios')}><Gift size={16} /> Ver prêmios</button>
                {slides.length > 0 ? (
                  <button className="btn btn-secondary" onClick={() => scrollTo('entregues')}><Camera size={16} /> Ver entregas</button>
                ) : (
                  <button className="btn btn-secondary" onClick={() => scrollTo('ganhadores')}><Trophy size={16} /> Ver ganhadores</button>
                )}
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
                <div className="gn-card-grid">{available.map((p, i) => renderPrizeCard(p, false, i))}</div>
              )}
            </section>

            {slides.length > 0 && (
              <section className="gn-section" id="entregues">
                <p className="gn-eyebrow">// Replay</p>
                <h3 className="gn-section-title"><Camera size={20} className="neon-icon-cyan" /> Prêmios já entregues <em>{slides.length}</em></h3>
                <PhotoCarousel
                  slides={slides}
                  intervalMs={CAROUSEL_INTERVAL_MS}
                  onSlideClick={s => setZoom({ url: s.url, caption: s.caption })}
                />
              </section>
            )}

            {drawn.length > 0 && (
              <section className="gn-section">
                <p className="gn-eyebrow">// Game over (para eles)</p>
                <h3 className="gn-section-title"><Trophy size={20} className="neon-icon-yellow" /> Prêmios já sorteados <em>{drawn.length}</em></h3>
                <div className="gn-card-grid">{drawn.map((p, i) => renderPrizeCard(p, true, i))}</div>
              </section>
            )}

            <section className="gn-section" id="ganhadores">
              <p className="gn-eyebrow">// Hall da fama</p>
              <h3 className="gn-section-title"><Trophy size={20} className="neon-icon-yellow" /> Ganhadores <em>{showcase.length}</em></h3>
              {showcase.length === 0 ? (
                <div className="gn-public-empty">Os ganhadores aparecerão aqui depois dos sorteios.</div>
              ) : (
                <div className="gn-card-grid">
                  {showcase.map(w => (
                    <article key={w.id} className="gn-card gn-card-winner">
                      <div
                        className="gn-card-photo"
                        onClick={() => w.photo_url && setZoom({ url: w.photo_url, caption: w.winner_name })}
                        style={{ cursor: w.photo_url ? 'zoom-in' : 'default' }}
                      >
                        {w.photo_url ? <img src={w.photo_url} alt={`Ganhador: ${w.winner_name}`} loading="lazy" /> : <Trophy size={44} className="gn-card-placeholder" />}
                        <span className="gn-card-badge winner"><Trophy size={11} /> Ganhador</span>
                      </div>
                      <div className="gn-card-body">
                        <h4>{w.winner_name}</h4>
                        {w.prize_name && <span className="gn-card-prize"><Gift size={13} /> {w.prize_name}</span>}
                        {w.caption && <p>{w.caption}</p>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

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
