'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { v4 as uuidv4 } from 'uuid';
import { compressVideo } from '@/utils/videoCompression';
import imageCompression from 'browser-image-compression';
import { Video, UploadCloud, Save, Loader2, CheckCircle, AlertCircle, Image as ImageIcon, Trash2 } from 'lucide-react';
import type { ArtisanVideoConfig } from '@/components/ArtisanVideoSection';

const SETTING_KEY = 'SYS_ARTISAN_VIDEO';

const DEFAULT_CONFIG: ArtisanVideoConfig = {
  active: true,
  heading: 'Crafted by our Artisans',
  video_url: '',
  poster_url: '',
  aspect: 'square',
};

export const AdminArtisanVideoConfig = () => {
  const [config, setConfig] = useState<ArtisanVideoConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [compressBeforeUpload, setCompressBeforeUpload] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' | '' }>({ text: '', type: '' });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', SETTING_KEY)
          .maybeSingle();
        if (data?.value && typeof data.value === 'object') {
          setConfig({ ...DEFAULT_CONFIG, ...(data.value as ArtisanVideoConfig) });
        }
      } catch (err) {
        console.error('Failed to load artisan video setting:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const flash = (text: string, type: 'success' | 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 4500);
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      flash('Please select a valid video file (MP4, WebM, MOV).', 'error');
      return;
    }

    setUploadingVideo(true);
    setProgress(0);
    try {
      let fileToUpload: File = file;

      // Only compress if user explicitly opted in (keeps original crisp quality by default)
      if (compressBeforeUpload && file.size > 5 * 1024 * 1024) {
        fileToUpload = await compressVideo(file, (p) => setProgress(Math.round(p * 100)));
      }

      const ext = fileToUpload.name.split('.').pop() || 'mp4';
      const fileName = `artisan-video/${uuidv4()}.${ext}`;

      const { error } = await supabase.storage
        .from('product-images')
        .upload(fileName, fileToUpload, {
          cacheControl: '31536000',
          upsert: false,
          contentType: fileToUpload.type || 'video/mp4',
        });

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from('product-images')
        .getPublicUrl(fileName);

      setConfig((prev) => ({ ...prev, video_url: publicUrl }));
      const mb = (fileToUpload.size / (1024 * 1024)).toFixed(1);
      flash(`Video uploaded (${mb} MB). Click "Save & Publish" to show it on the homepage.`, 'success');
    } catch (err: any) {
      console.error('Video upload error:', err);
      flash(err?.message || 'Video upload failed', 'error');
    } finally {
      setUploadingVideo(false);
      setProgress(0);
      e.target.value = '';
    }
  };

  const handlePosterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPoster(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.4,
        maxWidthOrHeight: 1080,
        useWebWorker: true,
        fileType: 'image/webp',
      });
      const fileName = `artisan-video/poster-${uuidv4()}.webp`;
      const { error } = await supabase.storage
        .from('product-images')
        .upload(fileName, compressed, { cacheControl: '31536000', upsert: false, contentType: 'image/webp' });
      if (error) throw error;
      const { data: { publicUrl } } = supabase.storage
        .from('product-images')
        .getPublicUrl(fileName);
      setConfig((prev) => ({ ...prev, poster_url: publicUrl }));
      flash('Cover thumbnail uploaded.', 'success');
    } catch (err: any) {
      console.error('Poster upload error:', err);
      flash(err?.message || 'Thumbnail upload failed', 'error');
    } finally {
      setUploadingPoster(false);
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/admin/site-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          key: SETTING_KEY,
          value: {
            active: Boolean(config.active),
            heading: (config.heading || 'Crafted by our Artisans').trim(),
            video_url: (config.video_url || '').trim(),
            poster_url: (config.poster_url || '').trim(),
            aspect: config.aspect || 'square',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save video settings');
      flash('Saved! Live on the homepage within 60 seconds.', 'success');
    } catch (err: any) {
      flash(err?.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-zinc-200 p-10 flex items-center justify-center text-zinc-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading Craft Video settings...
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5">
        <div>
          <h3 className="text-xl font-serif font-bold text-zinc-900 flex items-center gap-2">
            <Video className="w-5 h-5 text-brand-600" /> Homepage Craft Video
          </h3>
          <p className="text-xs text-zinc-500 mt-1">
            Displays right below Shop by Category. Lazy-loaded so it has zero impact on homepage speed.
          </p>
        </div>
        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
          <span className="text-xs font-bold text-zinc-700">
            {config.active ? 'Visible on Homepage' : 'Hidden'}
          </span>
          <input
            type="checkbox"
            checked={Boolean(config.active)}
            onChange={(e) => setConfig((prev) => ({ ...prev, active: e.target.checked }))}
            className="w-4 h-4 accent-brand-600"
          />
        </label>
      </div>

      {message.text && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-semibold ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {message.type === 'success' ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Controls */}
        <div className="space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
              Section Heading
            </label>
            <input
              type="text"
              value={config.heading || ''}
              onChange={(e) => setConfig((prev) => ({ ...prev, heading: e.target.value }))}
              placeholder="Crafted by our Artisans"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-brand-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
              Frame Shape
            </label>
            <div className="flex gap-2">
              {(['square', 'portrait', 'landscape'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, aspect: opt }))}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold capitalize border transition-colors ${
                    (config.aspect || 'square') === opt
                      ? 'bg-[#33202E] text-white border-[#33202E]'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-zinc-50 border border-dashed border-zinc-300 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-zinc-800">Upload Video (MP4 / WebM / MOV)</span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={compressBeforeUpload}
                  onChange={(e) => setCompressBeforeUpload(e.target.checked)}
                  className="accent-brand-600"
                />
                Optimize to 720p
              </label>
            </div>
            <p className="text-[11px] text-zinc-500">
              Tip: Keep &ldquo;Optimize to 720p&rdquo; <b>unchecked</b> to preserve full crisp quality if your video is already under 12 MB.
            </p>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer transition-colors">
              {uploadingVideo ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {progress > 0 ? `Optimizing ${progress}%...` : 'Uploading...'}
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" /> Choose Video File
                </>
              )}
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={handleVideoUpload}
                disabled={uploadingVideo}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
              Or Paste Direct Video URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={config.video_url || ''}
                onChange={(e) => setConfig((prev) => ({ ...prev, video_url: e.target.value }))}
                placeholder="https://...video.mp4"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-zinc-300 text-xs focus:outline-none focus:border-brand-600"
              />
              {config.video_url && (
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, video_url: '' }))}
                  className="px-3 rounded-xl border border-zinc-200 text-zinc-500 hover:text-red-600 hover:bg-red-50"
                  title="Clear video"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1.5">
              Optional Cover Thumbnail (Instant First Frame)
            </label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-bold text-zinc-700 cursor-pointer">
                {uploadingPoster ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                Upload Thumbnail
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePosterUpload}
                  disabled={uploadingPoster}
                  className="hidden"
                />
              </label>
              {config.poster_url && (
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, poster_url: '' }))}
                  className="text-xs text-red-600 hover:underline font-semibold"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save &amp; Publish
          </button>
        </div>

        {/* Live Preview */}
        <div className="bg-[#FBF7F0] rounded-2xl border border-[#E5DFD3] p-6 flex flex-col items-center justify-center">
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-3">Live Preview</p>
          <h4 className="text-xl font-sans font-extrabold text-[#33202E] mb-4 text-center">
            {config.heading || 'Crafted by our Artisans'}
          </h4>
          {config.video_url ? (
            <div
              className={`w-full rounded-2xl overflow-hidden shadow-lg bg-zinc-200 ${
                config.aspect === 'portrait'
                  ? 'aspect-[4/5] max-w-[260px]'
                  : config.aspect === 'landscape'
                  ? 'aspect-[16/9] max-w-[380px]'
                  : 'aspect-square max-w-[300px]'
              }`}
            >
              <video
                src={config.video_url}
                poster={config.poster_url || undefined}
                autoPlay
                muted
                loop
                playsInline
                controls
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-full max-w-[280px] aspect-square rounded-2xl border-2 border-dashed border-zinc-300 flex flex-col items-center justify-center text-zinc-400 gap-2 p-6 text-center">
              <Video className="w-8 h-8" />
              <p className="text-xs font-medium">Upload a video or paste a URL to preview it here</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
