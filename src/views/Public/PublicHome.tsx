import React, { useEffect, useMemo, useState } from 'react';
import { Gamepad2, Gift, Trophy, ShieldAlert, ArrowLeft, Camera, CalendarDays, Crown, X } from 'lucide-react';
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

  const latest = results[0];
  const olderResults = results.slice(1);
  const status = !activeEvent ? 'Aguardando evento' : available.length > 0 ? 'Sorteios abertos' : results.length > 0 ? 'Sorteios encerrados' : 'Em breve';
  const statusClass = available.length > 0 ? 'live' : 'idle';

  return (
    <div className="gn-public">
      {/* Foto de fundo: coloque o arquivo em public/wallpaper.jpg (veja public/LEIA-ME-wallpaper.txt) */}
      <div className="gn-wallpaper" aria-hidden="true" />

      <header className="gn-public-header">
        <button className="gn-public-brand" onClick={() => scrollTo('inicio')} aria-label="Ir para o início">
          <Gamepad2 size={28} className="neon-icon-pink" />
          <div>
            <span className="gn-brand-name">GAME NIGHT</span>
            <span className="gn-brand-sub">Sorteios</span>
          </div>
        </button>

        {activeEvent && (
          <nav className="gn-public-nav" aria-label="Seções">
            <button onClick={() => scrollTo('premios')}>Em jogo</button>
            <button onClick={() => scrollTo('resultados')}>Ganhadores</button>
            {slides.length > 0 && <button onClick={() => scrollTo('fotos')}>Entregas</button>}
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
        {/* Abertura: título + placar */}
        <section className="gn-hero" id="inicio">
          <div className="gn-hero-copy">
            <span className={`gn-status ${statusClass}`}><i /> {status}</span>
            <h2>Quem leva o prêmio?</h2>
            <p>
              {activeEvent
                ? <>Todos os sorteios do <strong>{activeEvent.name}</strong> ficam aqui: o que ainda está em jogo e quem já levou o seu.</>
                : 'Os sorteios do evento aparecem aqui assim que forem abertos.'}
            </p>
            {activeEvent && (
              <div className="gn-hero-actions">
                <button className="btn btn-primary" onClick={() => scrollTo('premios')}><Gift size={16} /> Ver prêmios em jogo</button>
                <button className="btn btn-secondary" onClick={() => scrollTo('resultados')}><Trophy size={16} /> Ver ganhadores</button>
              </div>
            )}
          </div>

          <div className="gn-board" aria-label="Placar dos sorteios">
            <div className="gn-board-in">
              <div className="gn-board-head">{activeEvent ? activeEvent.name : 'Game Night'}</div>
              <div className="gn-board-score">
                <div>
                  <strong>{num(available.length)}</strong>
                  <span>Em jogo</span>
                </div>
                <i aria-hidden="true" />
                <div>
                  <strong>{num(results.length)}</strong>
                  <span>Sorteados</span>
                </div>
              </div>
              <div className="gn-board-last">
                {latest ? (
                  <>
                    <Crown size={16} />
                    <div>
                      <span>Último ganhador</span>
                      <b>{latest.winner}</b>
                      <em>{latest.prizeName}</em>
                    </div>
                  </>
                ) : (
                  <>
                    <Crown size={16} />
                    <div>
                      <span>Último ganhador</span>
                      <em>Ainda não houve sorteio</em>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {error && <div className="alert-box error" style={{ marginBottom: '1.5rem' }}><span>{error}</span></div>}

        {loadingEvents || loading ? (
          <div className="gn-public-empty gn-loading">LOADING...</div>
        ) : !activeEvent ? (
          <div className="gn-public-empty">
            <Trophy size={40} style={{ opacity: 0.3 }} />
            <h3>Nenhum sorteio disponível no momento</h3>
          </div>
        ) : (
          <>
            {/* Prêmios em jogo */}
            <section className="gn-section" id="premios">
              <h3 className="gn-section-title"><Gift size={20} className="neon-icon-pink" /> Em jogo <em>{available.length}</em></h3>
              {available.length === 0 ? (
                <div className="gn-public-empty">
                  {prizes.length === 0 ? 'Os prêmios serão divulgados em breve.' : 'Todos os prêmios já foram sorteados!'}
                </div>
              ) : (
                <ol className="gn-lineup">
                  {available.map((p, i) => (
                    <li key={p.id} className="gn-row">
                      <span className="gn-row-num">{num(i + 1)}</span>
                      <button
                        className="gn-row-thumb"
                        onClick={() => p.image_url && setZoom({ url: p.image_url, caption: p.name })}
                        disabled={!p.image_url}
                        aria-label={p.image_url ? `Ampliar foto de ${p.name}` : undefined}
                      >
                        {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" /> : <Gift size={26} />}
                      </button>
                      <div className="gn-row-body">
                        <h4>{p.name}</h4>
                        {p.description && <p>{p.description}</p>}
                      </div>
                      <span className="gn-row-qty">{p.quantity} {p.quantity === 1 ? 'unidade' : 'unidades'}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* Ganhadores */}
            <section className="gn-section" id="resultados">
              <h3 className="gn-section-title"><Trophy size={20} className="neon-icon-yellow" /> Ganhadores <em>{results.length}</em></h3>
              {results.length === 0 ? (
                <div className="gn-public-empty">Os resultados aparecem aqui depois de cada sorteio.</div>
              ) : (
                <>
                  {latest && (
                    <article className="gn-feature">
                      <button
                        className="gn-feature-photo"
                        onClick={() => latest.image && setZoom({ url: latest.image, caption: latest.prizeName })}
                        disabled={!latest.image}
                      >
                        {latest.image ? <img src={latest.image} alt={latest.prizeName} /> : <Gift size={52} />}
                      </button>
                      <div className="gn-feature-body">
                        <span className="gn-feature-tag"><Crown size={14} /> Sorteio mais recente</span>
                        <h4>{latest.winner}</h4>
                        <p className="gn-feature-prize">{latest.prizeName}</p>
                        <span className="gn-result-when"><CalendarDays size={13} /> {formatWhen(latest.when)}</span>
                        {latest.caption && <p className="gn-feature-caption">{latest.caption}</p>}
                      </div>
                    </article>
                  )}

                  {olderResults.length > 0 && (
                    <ul className="gn-feed">
                      {olderResults.map(r => (
                        <li key={r.id} className="gn-feed-row">
                          <button
                            className="gn-row-thumb small"
                            onClick={() => r.image && setZoom({ url: r.image, caption: r.prizeName })}
                            disabled={!r.image}
                          >
                            {r.image ? <img src={r.image} alt={r.prizeName} loading="lazy" /> : <Gift size={20} />}
                          </button>
                          <div className="gn-feed-main">
                            <b>{r.winner}</b>
                            <span>{r.prizeName}</span>
                          </div>
                          <span className="gn-result-when"><CalendarDays size={13} /> {formatWhen(r.when)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </section>

            {/* Fotos das entregas */}
            {slides.length > 0 && (
              <section className="gn-section" id="fotos">
                <h3 className="gn-section-title"><Camera size={20} className="neon-icon-cyan" /> Entregas <em>{slides.length}</em></h3>
                <PhotoCarousel
                  slides={slides}
                  intervalMs={CAROUSEL_INTERVAL_MS}
                  onSlideClick={s => setZoom({ url: s.url, caption: s.caption })}
                />
              </section>
            )}
          </>
        )}
      </main>

      <footer className="gn-public-footer">
        <strong>GAME NIGHT</strong> &middot; Sorteios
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
