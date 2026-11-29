import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface CarouselSlide {
  url: string;
  caption?: string | null;
}

interface PhotoCarouselProps {
  slides: CarouselSlide[];
  intervalMs?: number;
}

// Troca de foto sozinho a cada 3 s (pausa com o mouse em cima ou ao tocar),
// e o visitante pode usar as setas, os pontinhos ou deslizar o dedo.
export const PhotoCarousel: React.FC<PhotoCarouselProps> = ({ slides, intervalMs = 3000 }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;

  const go = useCallback((next: number) => {
    if (count === 0) return;
    setIndex(((next % count) + count) % count);
  }, [count]);

  // Se a lista mudar (troca de evento), volta para a primeira foto
  useEffect(() => {
    setIndex(0);
  }, [count]);

  // Depende de `index`: qualquer troca manual reinicia a contagem dos 3 s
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

  return (
    <div
      className="gn-carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      role="region"
      aria-roledescription="carrossel"
      aria-label="Fotos do evento"
    >
      <div className="gn-carousel-track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((s, i) => (
          <figure key={s.url + i} className="gn-carousel-slide" aria-hidden={i !== index}>
            <img src={s.url} alt={s.caption || `Foto ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} draggable={false} />
            {s.caption && <figcaption>{s.caption}</figcaption>}
          </figure>
        ))}
      </div>

      {count > 1 && (
        <>
          <button className="gn-carousel-arrow left" onClick={() => go(index - 1)} aria-label="Foto anterior">
            <ChevronLeft size={26} />
          </button>
          <button className="gn-carousel-arrow right" onClick={() => go(index + 1)} aria-label="Próxima foto">
            <ChevronRight size={26} />
          </button>
          <div className="gn-carousel-dots">
            {slides.map((_, i) => (
              <button
                key={i}
                className={`gn-dot ${i === index ? 'active' : ''}`}
                onClick={() => go(i)}
                aria-label={`Ir para a foto ${i + 1}`}
              />
            ))}
          </div>
          {!paused && (
            <div key={index} className="gn-carousel-progress" style={{ animationDuration: `${intervalMs}ms` }} />
          )}
        </>
      )}
    </div>
  );
};

export default PhotoCarousel;
