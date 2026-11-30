import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface CarouselSlide {
  url: string;
  caption?: string | null;
}

interface PhotoCarouselProps {
  slides: CarouselSlide[];
  intervalMs?: number; // tempo de cada foto (padrão 3 s)
  onSlideClick?: (slide: CarouselSlide) => void;
}

const pad = (n: number) => String(n).padStart(3, '0');

// Troca de foto sozinho (pausa com o mouse em cima ou ao tocar); também dá para usar
// as setas do site, as setas do teclado ou deslizar o dedo. Só as fotos próximas da
// atual são carregadas, então funciona bem mesmo com dezenas de fotos.
export const PhotoCarousel: React.FC<PhotoCarouselProps> = ({ slides, intervalMs = 3000, onSlideClick }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;

  const go = useCallback(
    (next: number) => {
      if (count === 0) return;
      setIndex(((next % count) + count) % count);
    },
    [count]
  );

  // Se a lista mudar (troca de evento ou fotos novas), volta para a primeira foto
  useEffect(() => {
    setIndex(0);
  }, [count]);

  // Depende de `index`: qualquer troca manual reinicia a contagem
  useEffect(() => {
    if (paused || count < 2) return;
    const t = window.setTimeout(() => go(index + 1), intervalMs);
    return () => window.clearTimeout(t);
  }, [index, paused, count, intervalMs, go]);

  if (count === 0) return null;

  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0].clientX;
    setPaused(true);
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current !== null) {
      const dx = e.changedTouches[0].clientX - touchX.current;
      if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
    }
    touchX.current = null;
    setPaused(false);
  };

  // Distância circular até a foto atual (para decidir quais carregar)
  const near = (i: number) => {
    const d = Math.abs(i - index);
    return Math.min(d, count - d) <= 2;
  };

  return (
    <div
      className="gn-carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onKeyDown={e => {
        if (e.key === 'ArrowLeft') go(index - 1);
        if (e.key === 'ArrowRight') go(index + 1);
      }}
      tabIndex={0}
      role="region"
      aria-roledescription="carrossel"
      aria-label="Fotos dos prêmios entregues"
    >
      <span className="gn-corner tl" aria-hidden="true" />
      <span className="gn-corner tr" aria-hidden="true" />
      <span className="gn-corner bl" aria-hidden="true" />
      <span className="gn-corner br" aria-hidden="true" />

      {slides.map((s, i) => (
        <figure
          key={s.url + i}
          className={`gn-carousel-slide ${i === index ? 'active' : ''}`}
          aria-hidden={i !== index}
          onClick={() => i === index && onSlideClick?.(s)}
          style={{ cursor: onSlideClick ? 'zoom-in' : 'default' }}
        >
          {near(i) && (
            <>
              {/* Fundo desfocado + foto inteira por cima: fotos em pé ou deitadas nunca ficam cortadas */}
              <img className="gn-slide-bg" src={s.url} alt="" aria-hidden="true" draggable={false} />
              <img className="gn-slide-img" src={s.url} alt={s.caption || `Foto ${i + 1}`} draggable={false} />
            </>
          )}
          {s.caption && <figcaption>{s.caption}</figcaption>}
        </figure>
      ))}

      <div className="gn-carousel-counter" aria-hidden="true">
        REPLAY / {pad(index + 1)} <span>de {pad(count)}</span>
      </div>

      {count > 1 && (
        <>
          <button className="gn-carousel-arrow left" onClick={() => go(index - 1)} aria-label="Foto anterior">
            <ChevronLeft size={26} />
          </button>
          <button className="gn-carousel-arrow right" onClick={() => go(index + 1)} aria-label="Próxima foto">
            <ChevronRight size={26} />
          </button>
          {!paused && <div key={index} className="gn-carousel-progress" style={{ animationDuration: `${intervalMs}ms` }} />}
        </>
      )}
    </div>
  );
};

export default PhotoCarousel;
