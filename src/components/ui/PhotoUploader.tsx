'use client';

import React, { useRef, useState, useEffect } from 'react';
import { Camera, Trash2, Upload, ZoomIn, Check } from 'lucide-react';
import { Modal } from './Modal';

interface PhotoUploaderProps {
  value: string | null;
  onChange: (fileId: string | null) => void;
  label?: string;
  required?: boolean;
}

export function PhotoUploader({
  value,
  onChange,
  label = 'Profile Photo',
  required = false,
}: PhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [imgObj, setImgObj] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be smaller than 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const image = new Image();
      image.onload = () => {
        setImgObj(image);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
        setCropSrc(dataUrl);
      };
      image.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  useEffect(() => {
    if (!cropSrc || !imgObj || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 280;
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#EBEBD8';
    ctx.fillRect(0, 0, size, size);

    const scaleBase = Math.max(size / imgObj.width, size / imgObj.height);
    const drawW = imgObj.width * scaleBase * zoom;
    const drawH = imgObj.height * scaleBase * zoom;
    const x = (size - drawW) / 2 + offsetX;
    const y = (size - drawH) / 2 + offsetY;

    ctx.drawImage(imgObj, x, y, drawW, drawH);

    ctx.save();
    ctx.fillStyle = 'rgba(38, 48, 28, 0.45)';
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    ctx.arc(size / 2, size / 2, size / 2 - 10, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.strokeStyle = '#EBEBD8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }, [cropSrc, imgObj, zoom, offsetX, offsetY]);

  const handleCropAndUpload = async () => {
    if (!imgObj) return;
    setUploading(true);
    setError(null);
    try {
      const out = document.createElement('canvas');
      const size = 400;
      out.width = size;
      out.height = size;
      const ctx = out.getContext('2d')!;
      const scaleBase = Math.max(size / imgObj.width, size / imgObj.height);
      const drawW = imgObj.width * scaleBase * zoom;
      const drawH = imgObj.height * scaleBase * zoom;
      const factor = size / 280;
      ctx.drawImage(imgObj, (size - drawW) / 2 + offsetX * factor, (size - drawH) / 2 + offsetY * factor, drawW, drawH);

      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/jpeg', 0.9));
      if (!blob) throw new Error('Failed to crop image.');

      const formData = new FormData();
      formData.append('file', new File([blob], 'profile-photo.jpg', { type: 'image/jpeg' }));
      formData.append('category', 'PROFILE_PHOTO');

      const res = await fetch('/api/files/upload', { method: 'POST', body: formData });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Upload failed.');
      }

      onChange(json.data.id);
      setCropSrc(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <label className="dd-label">
        {label} {required && <span className="text-status-error">*</span>}
      </label>
      <div className="flex items-center gap-4 p-3 rounded-xl border border-border-olive bg-cream-off/70">
        {value ? (
          <img
            src={`/api/files/${value}`}
            alt="Profile preview"
            className="h-16 w-16 rounded-full object-cover border-2 border-olive shrink-0"
          />
        ) : (
          <div className="h-16 w-16 rounded-full bg-olive-light border-2 border-dashed border-olive-muted flex items-center justify-center text-olive shrink-0">
            <Camera className="h-6 w-6" />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="dd-btn-secondary py-1.5 px-3 text-xs"
            >
              <Upload className="h-3.5 w-3.5" />
              {value ? 'Change Photo' : 'Upload Photo'}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-status-error hover:bg-red-100 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-ink-secondary">
            JPG, PNG or WebP · Max 5 MB · Circular crop preview included
          </p>
          {error && <p className="mt-1 text-xs font-medium text-status-error">{error}</p>}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFileSelect}
      />

      <Modal
        open={Boolean(cropSrc)}
        onClose={() => !uploading && setCropSrc(null)}
        title="Crop Profile Photo"
        subtitle="Adjust zoom and position inside the circle before saving"
        size="sm"
      >
        <div className="flex flex-col items-center gap-4">
          <canvas ref={canvasRef} className="rounded-xl border border-border-olive shadow-sm" />

          <div className="w-full space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs text-ink-secondary mb-1">
                <span className="inline-flex items-center gap-1"><ZoomIn className="h-3.5 w-3.5" /> Zoom</span>
                <span>{zoom.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-[#455230]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] text-ink-secondary">Horizontal</span>
                <input
                  type="range"
                  min={-120}
                  max={120}
                  value={offsetX}
                  onChange={(e) => setOffsetX(Number(e.target.value))}
                  className="w-full accent-[#455230]"
                />
              </div>
              <div>
                <span className="text-[11px] text-ink-secondary">Vertical</span>
                <input
                  type="range"
                  min={-120}
                  max={120}
                  value={offsetY}
                  onChange={(e) => setOffsetY(Number(e.target.value))}
                  className="w-full accent-[#455230]"
                />
              </div>
            </div>
          </div>

          {error && <p className="text-xs text-status-error">{error}</p>}

          <div className="flex items-center justify-end gap-3 w-full pt-2">
            <button type="button" onClick={() => setCropSrc(null)} className="dd-btn-secondary" disabled={uploading}>
              Cancel
            </button>
            <button type="button" onClick={handleCropAndUpload} className="dd-btn-primary" disabled={uploading}>
              <Check className="h-4 w-4" />
              {uploading ? 'Uploading...' : 'Crop & Save Photo'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
