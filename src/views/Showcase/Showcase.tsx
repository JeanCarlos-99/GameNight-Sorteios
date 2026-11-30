import React, { useEffect, useState } from 'react';
import { Trophy, Plus, Trash2, Check, AlertCircle, Eye, Camera } from 'lucide-react';
import { useEvent } from '../../context/EventContext';
import { dbManager } from '../../services/database';
import type { EventPhoto, Prize, RaffleWithDetails, WinnerShowcase } from '../../services/database';
import ImageUploader from '../../components/ImageUploader';
import MultiPhotoUploader from '../../components/MultiPhotoUploader';

interface ShowcaseProps {
  setView: (view: string) => void;
}

// Por privacidade, sugere só "Nome S." a partir do nome completo do cadastro.
// O admin pode editar antes de publicar.
const suggestPublicName = (full: string): string => {
  const clean = full.replace(/"[^"]*"/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = clean.split(' ');
  if (parts.length <= 1) return clean;
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
};

const emptyForm = { winner_name: '', prize_id: '', prize_name: '', photo_url: '', caption: '' };

export const Showcase: React.FC<ShowcaseProps> = ({ setView }) => {
  const { activeEvent } = useEvent();
  const [items, setItems] = useState<WinnerShowcase[]>([]);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [raffles, setRaffles] = useState<RaffleWithDetails[]>([]);
  const [photos, setPhotos] = useState<EventPhoto[]>([]);
  const [batchCaption, setBatchCaption] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const notify = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const load = async () => {
    if (!activeEvent) return;
    try {
      setLoading(true);
      const db = dbManager.db;
      const [list, prizeList, raffleList, photoList] = await Promise.all([
        db.listShowcase(activeEvent.id),
        db.listPrizes(activeEvent.id),
        db.listRaffles(activeEvent.id),
        db.listEventPhotos(activeEvent.id)
      ]);
      setPhotos(photoList);
      setItems(list);
      setPrizes(prizeList);
      setRaffles(raffleList.filter(r => r.winner));
    } catch (err) {
      console.error(err);
      notify('error', 'Erro ao carregar a galeria: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [activeEvent]);

  if (!activeEvent) {
    return (
      <div className="card text-center" style={{ padding: '3rem', marginTop: '2rem' }}>
        <h2>Nenhum Evento Selecionado</h2>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
          Selecione ou crie um evento no menu lateral.
        </p>
      </div>
    );
  }

  const openModal = () => {
    setForm(emptyForm);
    setFormError(null);
    setShowModal(true);
  };

  const fillFromRaffle = (raffleId: string) => {
    const r = raffles.find(x => x.id === raffleId);
    if (!r || !r.winner) return;
    setForm(f => ({
      ...f,
      winner_name: suggestPublicName(r.winner!.participant.name),
      prize_id: r.prize_id,
      prize_name: r.prize?.name || f.prize_name
    }));
  };

  const handlePrizeChange = (prizeId: string) => {
    const p = prizes.find(x => x.id === prizeId);
    setForm(f => ({ ...f, prize_id: prizeId, prize_name: p ? p.name : f.prize_name }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.winner_name.trim()) {
      setFormError('Informe o nome que vai aparecer no site.');
      return;
    }
    setSaving(true);
    try {
      await dbManager.db.addShowcase({
        event_id: activeEvent.id,
        winner_name: form.winner_name.trim(),
        prize_id: form.prize_id || null,
        prize_name: form.prize_name.trim() || null,
        photo_url: form.photo_url || null,
        caption: form.caption.trim() || null
      });
      setShowModal(false);
      notify('success', 'Ganhador publicado na página pública!');
      load();
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // Salva cada foto no carrossel assim que o envio dela termina
  // (se alguma falhar, as que já subiram continuam salvas).
  const handleUploadedPhoto = async (url: string) => {
    await dbManager.db.addEventPhoto({
      event_id: activeEvent.id,
      photo_url: url,
      caption: batchCaption.trim() || null
    });
  };

  const handleBatchFinished = ({ ok, failed }: { ok: number; failed: number }) => {
    if (ok > 0) {
      notify(
        failed > 0 ? 'error' : 'success',
        failed > 0
          ? `${ok} foto(s) adicionada(s). ${failed} com erro: use o botão de tentar de novo.`
          : `${ok} foto(s) adicionada(s) ao carrossel!`
      );
      load();
    } else if (failed > 0) {
      notify('error', 'Nenhuma foto foi enviada. Veja o motivo na lista abaixo.');
    }
  };

  const handleDeletePhoto = async (id: string) => {
    if (!window.confirm('Remover esta foto do carrossel?')) return;
    try {
      await dbManager.db.deleteEventPhoto(id);
      load();
    } catch (err) {
      notify('error', 'Erro ao remover foto: ' + (err as Error).message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Remover este ganhador da página pública?')) return;
    try {
      await dbManager.db.deleteShowcase(id);
      notify('success', 'Removido da página pública.');
      load();
    } catch (err) {
      notify('error', 'Erro ao remover: ' + (err as Error).message);
    }
  };

  return (
    <div className="prizes-container">
      {notification && (
        <div className={`toast ${notification.type === 'success' ? 'badge-green' : 'badge-red'}`}>
          {notification.type === 'success' ? <Check size={16} /> : <AlertCircle size={16} />}
          <span>{notification.message}</span>
        </div>
      )}

      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Trophy size={26} className="neon-icon-yellow" /> Galeria Pública ({items.length})
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Ganhadores que aparecem para os visitantes. Só o que você cadastrar aqui fica visível — telefone, CPF e e-mail nunca são exibidos.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={() => setView('public')}>
            <Eye size={16} /> Ver página pública
          </button>
          <button className="btn btn-primary" onClick={openModal}>
            <Plus size={16} /> Publicar Ganhador
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '2rem' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
          <Camera size={18} className="neon-icon-cyan" /> Fotos dos prêmios entregues ({photos.length})
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1rem' }}>
          Essas fotos passam sozinhas, como um carrossel, na página inicial. Os prêmios que ainda vão ser sorteados
          aparecem automaticamente com a foto do cadastro de prêmios.
        </p>

        <div className="form-group" style={{ maxWidth: 420 }}>
          <label className="form-label">Legenda para as próximas fotos (opcional)</label>
          <input
            type="text"
            className="form-control"
            placeholder="Ex: Entrega dos prêmios da GameNight de Novembro"
            value={batchCaption}
            maxLength={120}
            onChange={e => setBatchCaption(e.target.value)}
          />
        </div>

        <MultiPhotoUploader onUploaded={handleUploadedPhoto} onBatchFinished={handleBatchFinished} />

        {photos.length > 0 && (
          <>
            <h4 style={{ margin: '1.5rem 0 0.25rem', fontSize: '0.95rem' }}>Já no carrossel</h4>
            <div className="gn-thumb-row">
              {photos.map(ph => (
                <div key={ph.id} className="gn-thumb" title={ph.caption || undefined}>
                  <img src={ph.photo_url} alt={ph.caption || 'Foto do carrossel'} loading="lazy" />
                  <button type="button" onClick={() => handleDeletePhoto(ph.id)} aria-label="Remover foto" title="Remover">&times;</button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {loading ? (
        <div className="loading-spinner">Carregando...</div>
      ) : items.length === 0 ? (
        <div className="card text-center" style={{ padding: '4rem' }}>
          <Trophy size={40} style={{ opacity: 0.3, marginBottom: '1rem' }} />
          <h3>Nenhum ganhador publicado</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
            Depois de entregar um prêmio, publique aqui a foto de quem ganhou.
          </p>
        </div>
      ) : (
        <div className="gn-card-grid">
          {items.map(w => (
            <article key={w.id} className="gn-card gn-card-winner">
              <div className="gn-card-photo">
                {w.photo_url ? <img src={w.photo_url} alt={w.winner_name} loading="lazy" /> : <Trophy size={40} style={{ opacity: 0.35 }} />}
              </div>
              <div className="gn-card-body">
                <h4>{w.winner_name}</h4>
                {w.prize_name && <span className="gn-card-prize">{w.prize_name}</span>}
                {w.caption && <p>{w.caption}</p>}
                <button className="btn btn-secondary btn-sm text-danger" style={{ marginTop: '0.75rem' }} onClick={() => handleDelete(w.id)}>
                  <Trash2 size={12} /> Remover
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Publicar Ganhador</h3>
              <button className="close-btn" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                {formError && <div className="alert-box error" style={{ marginBottom: '1rem' }}><span>{formError}</span></div>}

                {raffles.length > 0 && (
                  <div className="form-group">
                    <label className="form-label">Preencher a partir de um sorteio realizado (opcional)</label>
                    <select className="form-control" defaultValue="" onChange={e => e.target.value && fillFromRaffle(e.target.value)}>
                      <option value="">Selecione...</option>
                      {raffles.map(r => (
                        <option key={r.id} value={r.id}>{r.name} — {r.prize?.name}</option>
                      ))}
                    </select>
                    <small style={{ color: 'var(--text-muted)' }}>Usa só o primeiro nome e a inicial do sobrenome. Você pode editar abaixo.</small>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Nome que aparece no site</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ex: João S."
                    value={form.winner_name}
                    onChange={e => setForm({ ...form, winner_name: e.target.value })}
                    maxLength={80}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Prêmio</label>
                  <select className="form-control" value={form.prize_id} onChange={e => handlePrizeChange(e.target.value)}>
                    <option value="">Outro / digitar abaixo</option>
                    {prizes.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <input
                    type="text"
                    className="form-control"
                    style={{ marginTop: '0.5rem' }}
                    placeholder="Nome do prêmio exibido"
                    value={form.prize_name}
                    onChange={e => setForm({ ...form, prize_name: e.target.value })}
                    maxLength={120}
                  />
                </div>

                <ImageUploader
                  label="Foto do ganhador com o prêmio"
                  value={form.photo_url}
                  onChange={url => setForm({ ...form, photo_url: url })}
                />

                <div className="form-group">
                  <label className="form-label">Legenda (opcional)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ex: Entrega do prêmio na GameNight de Novembro"
                    value={form.caption}
                    onChange={e => setForm({ ...form, caption: e.target.value })}
                    maxLength={160}
                  />
                </div>

                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Publique a foto somente com a autorização da pessoa.
                </p>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)} disabled={saving}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Publicando...' : 'Publicar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Showcase;
