'use client';

import React, { useRef, useState } from 'react';
import {
  Upload,
  Link as LinkIcon,
  Star,
  Trash2,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Plus
} from 'lucide-react';

export interface GalleryImageEntry {
  id?: string;
  imageUrl: string;
  storageKey?: string | null;
  originalFilename?: string | null;
  altText?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  sortOrder: number;
  isPrimary: boolean;
  sourceType: string;
}

interface ProductImageManagerProps {
  images: GalleryImageEntry[];
  onChange: (nextImages: GalleryImageEntry[]) => void;
  productName?: string;
  folder?: string;
  maxImages?: number;
}

export function normalizeGalleryState(list: GalleryImageEntry[]): GalleryImageEntry[] {
  const deduped: GalleryImageEntry[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const url = String(item.imageUrl || '').trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    deduped.push({ ...item, imageUrl: url });
  }
  if (deduped.length === 0) return [];
  const primaryIdx = deduped.findIndex((i) => i.isPrimary);
  const activePrimary = primaryIdx >= 0 ? primaryIdx : 0;
  return deduped.map((item, idx) => ({
    ...item,
    sortOrder: idx,
    isPrimary: idx === activePrimary
  }));
}

export default function ProductImageManager({
  images,
  onChange,
  productName = '',
  folder = 'products',
  maxImages = 12
}: ProductImageManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [importingUrls, setImportingUrls] = useState(false);
  const [urlTextarea, setUrlTextarea] = useState('');
  const [failedFiles, setFailedFiles] = useState<File[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const getToken = () =>
    typeof window !== 'undefined' ? localStorage.getItem('zibonbaba_token') : null;

  const showTempSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const handleUploadFiles = async (fileList: File[], replaceIdx: number | null = null) => {
    if (!fileList.length) return;
    setErrorMsg(null);
    setFailedFiles([]);

    const availableSlots = replaceIdx !== null ? 1 : maxImages - images.length;
    if (availableSlots <= 0) {
      setErrorMsg(`Maximum ${maxImages} images reached for this product.`);
      return;
    }

    const batch = fileList.slice(0, availableSlots);
    setUploading(true);
    setUploadProgressText(`Uploading ${batch.length} image${batch.length > 1 ? 's' : ''}...`);

    try {
      const token = getToken();
      const formData = new FormData();
      formData.append('bucket', 'products');
      formData.append('folder', folder);
      batch.forEach((f) => formData.append('files', f));

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.files?.length) {
        setFailedFiles(batch);
        setErrorMsg(data?.error || 'Image upload failed. Existing images were preserved.');
        return;
      }

      const uploadedEntries: GalleryImageEntry[] = data.files.map((f: any, idx: number) => ({
        imageUrl: f.imageUrl || f.url,
        storageKey: f.storageKey || f.path || null,
        originalFilename: f.originalFilename || f.name || null,
        altText: productName || f.originalFilename || '',
        mimeType: f.mimeType || f.type || null,
        fileSize: f.fileSize || f.size || null,
        sortOrder: images.length + idx,
        isPrimary: images.length === 0 && idx === 0,
        sourceType: 'UPLOAD'
      }));

      if (replaceIdx !== null && uploadedEntries[0]) {
        const copy = [...images];
        const prev = copy[replaceIdx];
        copy[replaceIdx] = {
          ...uploadedEntries[0],
          isPrimary: prev?.isPrimary || false,
          altText: prev?.altText || uploadedEntries[0].altText
        };
        onChange(normalizeGalleryState(copy));
        showTempSuccess('Image replaced successfully.');
      } else {
        onChange(normalizeGalleryState([...images, ...uploadedEntries]));
        showTempSuccess(`Uploaded ${uploadedEntries.length} image(s) permanently.`);
      }

      if (Array.isArray(data.errors) && data.errors.length > 0) {
        setErrorMsg(
          data.errors.map((e: any) => `${e.filename}: ${e.error}`).join(' | ')
        );
      }
    } catch {
      setFailedFiles(batch);
      setErrorMsg('Network error during image upload. Existing images were not modified.');
    } finally {
      setUploading(false);
      setUploadProgressText('');
      setReplacingIndex(null);
    }
  };

  const handleImportUrls = async () => {
    setErrorMsg(null);
    const lines = urlTextarea
      .split(/\r?\n|,/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setErrorMsg('Paste one or more image URLs (one per line).');
      return;
    }

    const existingSet = new Set(images.map((i) => i.imageUrl));
    const uniqueNew = Array.from(new Set(lines)).filter((u) => !existingSet.has(u));
    if (uniqueNew.length === 0) {
      setErrorMsg('All entered URLs are already present in this product gallery.');
      return;
    }

    const availableSlots = maxImages - images.length;
    if (availableSlots <= 0) {
      setErrorMsg(`Maximum ${maxImages} images reached for this product.`);
      return;
    }

    setImportingUrls(true);
    try {
      const token = getToken();
      const res = await fetch('/api/products/import-image-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ urls: uniqueNew.slice(0, availableSlots) })
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !Array.isArray(data?.imported) || data.imported.length === 0) {
        const errText = Array.isArray(data?.errors) && data.errors.length > 0
          ? data.errors.map((e: any) => `${e.url}: ${e.error}`).join(' | ')
          : data?.error || 'Could not validate or import image URLs.';
        setErrorMsg(errText);
        return;
      }

      const importedEntries: GalleryImageEntry[] = data.imported.map((item: any, idx: number) => ({
        imageUrl: item.imageUrl,
        storageKey: item.storageKey || null,
        originalFilename: item.originalFilename || null,
        altText: productName || item.originalFilename || '',
        mimeType: item.mimeType || null,
        fileSize: item.fileSize || null,
        sortOrder: images.length + idx,
        isPrimary: images.length === 0 && idx === 0,
        sourceType: item.sourceType || 'URL_IMPORT'
      }));

      onChange(normalizeGalleryState([...images, ...importedEntries]));
      setUrlTextarea('');
      showTempSuccess(`Imported ${importedEntries.length} validated image URL(s).`);

      if (Array.isArray(data.errors) && data.errors.length > 0) {
        setErrorMsg(data.errors.map((e: any) => `${e.url}: ${e.error}`).join(' | '));
      }
    } catch {
      setErrorMsg('Network error importing image URLs.');
    } finally {
      setImportingUrls(false);
    }
  };

  const setPrimary = (idx: number) => {
    const next = images.map((img, i) => ({ ...img, isPrimary: i === idx }));
    onChange(normalizeGalleryState(next));
  };

  const moveImage = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= images.length) return;
    const copy = [...images];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onChange(normalizeGalleryState(copy));
  };

  const removeImage = (idx: number) => {
    const next = images.filter((_, i) => i !== idx);
    onChange(normalizeGalleryState(next));
  };

  const updateAltText = (idx: number, altText: string) => {
    const copy = [...images];
    copy[idx] = { ...copy[idx], altText };
    onChange(copy);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ImageIcon size={16} className="text-amber-600" />
          <h4 className="text-xs font-black uppercase tracking-wider text-neutral-800">
            Product Image Gallery ({images.length}/{maxImages})
          </h4>
        </div>
        <span className="text-[10px] font-semibold text-neutral-500">
          JPEG, PNG, WebP, GIF, AVIF · Max 10 MB each
        </span>
      </div>

      {/* Drag-and-Drop Multi-File Upload */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = Array.from(e.dataTransfer.files || []);
          handleUploadFiles(dropped, null);
        }}
        className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
          isDragging
            ? 'border-amber-500 bg-amber-50/70'
            : 'border-neutral-300 bg-white hover:border-amber-400'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const chosen = Array.from(e.target.files || []);
            e.target.value = '';
            handleUploadFiles(chosen, null);
          }}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const chosen = Array.from(e.target.files || []);
            e.target.value = '';
            if (chosen.length > 0 && replacingIndex !== null) {
              handleUploadFiles(chosen, replacingIndex);
            }
          }}
        />

        {uploading ? (
          <div className="flex items-center justify-center gap-2 py-2 text-xs font-bold text-amber-700">
            <Loader2 size={16} className="animate-spin" />
            <span>{uploadProgressText || 'Uploading...'}</span>
          </div>
        ) : (
          <div className="space-y-2">
            <Upload size={20} className="mx-auto text-amber-600" />
            <p className="text-xs font-bold text-neutral-800">
              Drag &amp; drop multiple product images here
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={images.length >= maxImages}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FFC107] hover:bg-[#FFB800] disabled:opacity-50 text-neutral-900 text-xs font-bold shadow-2xs"
            >
              <Plus size={13} /> Select Multiple Images
            </button>
          </div>
        )}
      </div>

      {/* Add Images Using URLs */}
      <div className="rounded-xl border border-neutral-200 bg-white p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-black uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
            <LinkIcon size={13} className="text-amber-600" />
            Add Images Using URLs
          </label>
          <span className="text-[10px] text-neutral-400">One URL per line (validated server-side)</span>
        </div>
        <textarea
          rows={3}
          value={urlTextarea}
          onChange={(e) => setUrlTextarea(e.target.value)}
          placeholder={'https://example.com/product-front.jpg\nhttps://example.com/product-side.jpg'}
          className="w-full px-3 py-2 rounded-lg bg-neutral-50 border border-neutral-200 text-xs font-mono text-neutral-800 outline-none focus:border-amber-400 resize-y"
        />
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={importingUrls || !urlTextarea.trim() || images.length >= maxImages}
            onClick={handleImportUrls}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-black disabled:opacity-50 text-white text-xs font-bold"
          >
            {importingUrls ? <Loader2 size={13} className="animate-spin" /> : <LinkIcon size={13} />}
            {importingUrls ? 'Validating & Importing...' : 'Validate & Import URLs'}
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-start justify-between gap-2">
          <span className="flex items-start gap-1.5">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </span>
          {failedFiles.length > 0 && (
            <button
              type="button"
              onClick={() => handleUploadFiles(failedFiles, replacingIndex)}
              className="underline font-bold shrink-0"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {successMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold flex items-center gap-1.5">
          <CheckCircle2 size={14} /> {successMsg}
        </div>
      )}

      {/* Ordered Visual Gallery Grid */}
      {images.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white py-6 text-center text-xs text-neutral-400">
          No images uploaded yet. Upload files or import image URLs above.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {images.map((img, idx) => (
            <div
              key={`${img.imageUrl}-${idx}`}
              className={`rounded-xl border bg-white p-2.5 space-y-2 transition-all ${
                img.isPrimary ? 'border-amber-400 ring-2 ring-amber-200/70' : 'border-neutral-200'
              }`}
            >
              <div className="relative aspect-square rounded-lg bg-neutral-100 overflow-hidden flex items-center justify-center border border-neutral-100">
                <img
                  src={img.imageUrl}
                  alt={img.altText || productName || `Image ${idx + 1}`}
                  className="w-full h-full object-contain"
                />
                {img.isPrimary && (
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-[#FFC107] text-neutral-900 text-[9px] font-black uppercase shadow-xs">
                    Primary
                  </span>
                )}
                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-neutral-900/75 text-white text-[9px] font-mono">
                  #{idx + 1} · {img.sourceType}
                </span>
              </div>

              <input
                type="text"
                value={img.altText || ''}
                onChange={(e) => updateAltText(idx, e.target.value)}
                placeholder="Image alt text..."
                className="w-full px-2 py-1 rounded-md bg-neutral-50 border border-neutral-200 text-[11px] text-neutral-700 outline-none focus:border-amber-400"
              />

              <div className="flex items-center justify-between gap-1 pt-1 border-t border-neutral-100">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveImage(idx, -1)}
                    className="p-1 rounded hover:bg-neutral-100 disabled:opacity-30 text-neutral-600"
                    title="Move earlier"
                  >
                    <ArrowLeft size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === images.length - 1}
                    onClick={() => moveImage(idx, 1)}
                    className="p-1 rounded hover:bg-neutral-100 disabled:opacity-30 text-neutral-600"
                    title="Move later"
                  >
                    <ArrowRight size={12} />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {!img.isPrimary && (
                    <button
                      type="button"
                      onClick={() => setPrimary(idx)}
                      className="p-1 rounded hover:bg-amber-50 text-amber-600"
                      title="Set as Primary Image"
                    >
                      <Star size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setReplacingIndex(idx);
                      replaceInputRef.current?.click();
                    }}
                    className="p-1 rounded hover:bg-blue-50 text-blue-600"
                    title="Replace this image"
                  >
                    <RefreshCw size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    className="p-1 rounded hover:bg-rose-50 text-rose-600"
                    title="Remove this image"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
