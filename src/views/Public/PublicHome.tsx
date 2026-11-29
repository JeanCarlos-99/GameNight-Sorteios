import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Gift, Trophy, ShieldAlert, ArrowLeft, CalendarDays, PartyPopper, Camera } from 'lucide-react';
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

const isAvailable = (p: Prize) => p.status === 'available' && p.quantity > 0;

// Página aberta a qualquer visitante. Só consulta dados feitos para serem públicos:
// eventos, prêmios, fotos e a galeria de ganhadores. Nunca toca na tabela de participantes.
export const PublicHome: React.FC<PublicHomeProps> = ({ isAdmin, onLoginClick, onBackToPanel }) => {
  const { events, activeEvent, selectEvent, loading: loadingEvents } = useEvent();
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [showcase, setShowcase] = useState<WinnerShowcase[]>([]);
  const [photos, setPhotos] = useState<EventPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);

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

  // Carrossel: fotos escolhidas pelo admin; se não houver, usa fotos de prêmios e ganhadores
  const slides: CarouselSlide[] = useMemo(() => {
    if (photos.length > 0) return photos.map(p => ({ url: p.photo_url, caption: p.caption }));
    const fromWinners = showcase.filter(w => w.photo_url).map(w => ({ url: w.photo_url as string, caption: `${w.winner_name}${w.prize_name ? ' — ' + w.prize_name : ''}` }));
    const fromPrizes = prizes.filter(p => p.image_url).map(p => ({ url: p.image_url as string, caption: p.name }));
    return [...fromWinners, ...fromPrizes];
  }, [photos, showcase, prizes]);

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const renderPrizeCard = (p: Prize, done: boolean) => {
    const winners = winnersByPrize[p.id] || [];
    return (
      <article key={p.id} className={`gn-card ${done ? 'gn-card-done' : ''}`}>
        <div
          className="gn-card-photo"
          onClick={() => p.image_url && setZoom(p.image_url)}
          style={{ cursor: p.image_url ? 'zoom-in' : 'default' }}
        >
          {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" /> : <Gift size={44} className="gn-card-placeholder" />}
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
          <Sparkles size={26} className="neon-icon-pink" />
          <div>
            <h1>GAMENIGHT</h1>
            <span>Sorteios</span>
          </div>
        </div>

        {activeEvent && (
          <nav className="gn-public-nav" aria-label="Seções">
            <button onClick={() => scrollTo('premios')}>Prêmios</button>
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
          <div className="gn-public-empty">Carregando...</div>
        ) : !activeEvent ? (
          <div className="gn-public-empty">
            <Trophy size={40} style={{ opacity: 0.3 }} />
            <h3>Nenhum evento disponível no momento</h3>
          </div>
        ) : (
          <>
            <section className="gn-hero">
              <span className="gn-hero-kicker"><PartyPopper size={14} /> Bem-vindo à GameNight</span>
              <h2>{activeEvent.name}</h2>
              <p>Veja os prêmios que estão em jogo e quem já levou o seu para casa.</p>

              <div className="gn-stats">
                <div className="gn-stat"><strong>{available.length}</strong><span>Disponíveis</span></div>
                <div className="gn-stat"><strong>{drawn.length}</strong><span>Já sorteados</span></div>
                <div className="gn-stat"><strong>{showcase.length}</strong><span>Ganhadores</span></div>
              </div>

              <div className="gn-hero-actions">
                <button className="btn btn-primary" onClick={() => scrollTo('premios')}><Gift size={16} /> Ver prêmios</button>
                <button className="btn btn-secondary" onClick={() => scrollTo('ganhadores')}><Trophy size={16} /> Ver ganhadores</button>
              </div>
            </section>

            {error && <div className="alert-box error" style={{ marginBottom: '1.5rem' }}><span>{error}</span></div>}

            {slides.length > 0 && (
              <section className="gn-section">
                <h3 className="gn-section-title"><Camera size={20} className="neon-icon-cyan" /> Momentos GameNight</h3>
                <PhotoCarousel slides={slides} intervalMs={3000} />
              </section>
            )}

            <section className="gn-section" id="premios">
              <h3 className="gn-section-title"><Gift size={20} className="neon-icon-pink" /> Prêmios disponíveis <em>{available.length}</em></h3>
              {available.length === 0 ? (
                <div className="gn-public-empty">
                  {prizes.length === 0 ? 'Os prêmios serão divulgados em breve.' : 'Todos os prêmios já foram sorteados!'}
                </div>
              ) : (
                <div className="gn-card-grid">{available.map(p => renderPrizeCard(p, false))}</div>
              )}
            </section>

            {drawn.length > 0 && (
              <section className="gn-section">
                <h3 className="gn-section-title"><CalendarDays size={20} className="neon-icon-yellow" /> Prêmios já sorteados <em>{drawn.length}</em></h3>
                <div className="gn-card-grid">{drawn.map(p => renderPrizeCard(p, true))}</div>
              </section>
            )}

            <section className="gn-section" id="ganhadores">
              <h3 className="gn-section-title"><Trophy size={20} className="neon-icon-yellow" /> Ganhadores <em>{showcase.length}</em></h3>
              {showcase.length === 0 ? (
                <div className="gn-public-empty">Os ganhadores aparecerão aqui depois dos sorteios.</div>
              ) : (
                <div className="gn-card-grid">
                  {showcase.map(w => (
                    <article key={w.id} className="gn-card gn-card-winner">
                      <div
                        className="gn-card-photo"
                        onClick={() => w.photo_url && setZoom(w.photo_url)}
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
          </>
        )}
      </main>

      <footer className="gn-public-footer">GameNight &middot; Boa sorte e bons jogos!</footer>

      {zoom && (
        <div className="gn-lightbox" onClick={() => setZoom(null)} role="dialog" aria-modal="true">
          <img src={zoom} alt="Foto ampliada" />
        </div>
      )}
    </div>
  );
};

export default PublicHome;
