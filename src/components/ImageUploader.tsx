import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Upload, X } from 'lucide-react';
import { dbManager } from '../services/database';
import { prepareImage } from '../services/image';

interface ImageUploaderProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ label, value, onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const blob = await prepareImage(file);
      const url = await dbManager.db.uploadImage(blob);
      onChange(url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div className="image-uploader">
        <div className="image-uploader-preview">
          {value ? <img src={value} alt="Pré-visualização" /> : <ImageIcon size={28} style={{ opacity: 0.4 }} />}
        </div>
        <div className="image-uploader-actions">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFile}
            style={{ display: 'none' }}
          />
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => inputRef.current?.click()}>
            <Upload size={14} /> {busy ? 'Enviando...' : value ? 'Trocar foto' : 'Escolher foto'}
          </button>
          {value && (
            <button type="button" className="btn btn-secondary btn-sm text-danger" disabled={busy} onClick={() => onChange('')}>
              <X size={14} /> Remover
            </button>
          )}
        </div>
      </div>
      {error && <div className="alert-box error" style={{ marginTop: '0.5rem' }}><span>{error}</span></div>}
    </div>
  );
};

export default ImageUploader;
