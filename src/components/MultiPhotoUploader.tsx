import React, { useCallback, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2, UploadCloud, X, RotateCcw } from 'lucide-react';
import { dbManager } from '../services/database';
import { prepareImage } from '../services/image';

type ItemStatus = 'waiting' | 'working' | 'done' | 'error';

interface QueueItem {
  id: string;
  file: File;
  preview: string;
  status: ItemStatus;
  error?: string;
}

interface MultiPhotoUploaderProps {
  // Chamado uma vez por foto enviada com sucesso (aqui é onde a foto é salva no banco).
  onUploaded: (url: string) => Promise<void>;
  // Chamado quando uma rodada de envio termina (para recarregar a lista).
  onBatchFinished: (summary: { ok: number; failed: number }) => void;
}

const CONCURRENCY = 3; // quantas fotos são processadas/enviadas ao mesmo tempo

// Seleção de várias fotos de uma vez (clicar ou arrastar). Cada foto é reduzida no
// navegador e enviada ao Supabase; se alguma falhar, as outras continuam e a que
// falhou pode ser reenviada com um clique.
export const MultiPhotoUploader: React.FC<MultiPhotoUploaderProps> = ({ onUploaded, onBatchFinished }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [running, setRunning] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const patch = (id: string, changes: Partial<QueueItem>) =>
    setQueue(q => q.map(it => (it.id === id ? { ...it, ...changes } : it)));

  const processItems = useCallback(
    async (items: QueueItem[]) => {
      setRunning(true);
      let ok = 0;
      let failed = 0;
      let next = 0;

      const worker = async () => {
        while (next < items.length) {
          const item = items[next++];
          patch(item.id, { status: 'working', error: undefined });
          try {
            const blob = await prepareImage(item.file);
            const url = await dbManager.db.uploadImage(blob);
            await onUploaded(url);
            ok++;
            patch(item.id, { status: 'done' });
          } catch (err) {
            failed++;
            patch(item.id, { status: 'error', error: (err as Error).message });
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));
      setRunning(false);
      onBatchFinished({ ok, failed });
    },
    [onUploaded, onBatchFinished]
  );

  const addFiles = (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(f => f.type.startsWith('image/'));
    if (files.length === 0) return;
    const items: QueueItem[] = files.map(file => ({
      id: crypto.randomUUID(),
      file,
      preview: URL.createObjectURL(file),
      status: 'waiting'
    }));
    // Mantém na lista só o que ainda interessa (falhas anteriores e novas fotos)
    setQueue(q => [...q.filter(it => it.status === 'error' || it.status === 'working' || it.status === 'waiting'), ...items]);
    void processItems(items);
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(e.target.files);
    e.target.value = '';
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (!running) addFiles(e.dataTransfer.files);
  };

  const retry = (item: QueueItem) => void processItems([item]);

  const dismiss = (item: QueueItem) => {
    URL.revokeObjectURL(item.preview);
    setQueue(q => q.filter(it => it.id !== item.id));
  };

  const clearFinished = () => {
    queue.filter(it => it.status === 'done').forEach(it => URL.revokeObjectURL(it.preview));
    setQueue(q => q.filter(it => it.status !== 'done'));
  };

  const total = queue.length;
  const done = queue.filter(it => it.status === 'done').length;
  const errors = queue.filter(it => it.status === 'error').length;

  return (
    <div className="gn-multi">
      <div
        className={`gn-dropzone ${dragOver ? 'over' : ''} ${running ? 'busy' : ''}`}
        onClick={() => !running && inputRef.current?.click()}
        onDragOver={e => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        role="button"
        tabIndex={0}
        onKeyDown={e => {
          if ((e.key === 'Enter' || e.key === ' ') && !running) inputRef.current?.click();
        }}
        aria-label="Escolher fotos para enviar"
      >
        <input ref={inputRef} type="file" accept="image/*" multiple onChange={onPick} style={{ display: 'none' }} />
        <UploadCloud size={34} className="neon-icon-cyan" />
        <strong>{running ? 'Enviando fotos...' : 'Clique aqui ou arraste as fotos'}</strong>
        <span>Pode escolher várias de uma vez. Sem limite de tamanho: o site reduz cada foto automaticamente.</span>
      </div>

      {total > 0 && (
        <>
          <div className="gn-multi-summary">
            <span>
              {done} de {total} enviadas{errors > 0 ? ` · ${errors} com erro` : ''}
            </span>
            <div className="gn-multi-bar" aria-hidden="true">
              <div style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
            </div>
            {!running && done > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={clearFinished}>
                Limpar concluídas
              </button>
            )}
          </div>

          <ul className="gn-queue">
            {queue.map(it => (
              <li key={it.id} className={`gn-queue-item ${it.status}`}>
                <img src={it.preview} alt="" />
                <div className="gn-queue-info">
                  <span className="gn-queue-name" title={it.file.name}>{it.file.name}</span>
                  <span className="gn-queue-meta">
                    {(it.file.size / 1024 / 1024).toFixed(1)} MB
                    {it.status === 'error' && it.error ? ` · ${it.error}` : ''}
                  </span>
                </div>
                <div className="gn-queue-state">
                  {it.status === 'working' && <Loader2 size={18} className="spin" />}
                  {it.status === 'done' && <CheckCircle2 size={18} style={{ color: 'var(--accent-green)' }} />}
                  {it.status === 'waiting' && <span className="gn-queue-wait">na fila</span>}
                  {it.status === 'error' && (
                    <>
                      <AlertCircle size={18} style={{ color: 'var(--accent-red)' }} />
                      <button type="button" className="gn-icon-btn" onClick={() => retry(it)} disabled={running} title="Tentar de novo" aria-label="Tentar de novo">
                        <RotateCcw size={14} />
                      </button>
                      <button type="button" className="gn-icon-btn" onClick={() => dismiss(it)} title="Descartar" aria-label="Descartar">
                        <X size={14} />
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

export default MultiPhotoUploader;
