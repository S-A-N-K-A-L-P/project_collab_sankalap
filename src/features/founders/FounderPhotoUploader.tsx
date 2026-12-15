"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, Link as LinkIcon, Loader2, Trash2, Upload } from "lucide-react";
import { useCloudinaryUpload } from "@/hooks/useCloudinaryUpload";

interface FounderPhotoUploaderProps {
  avatarUrl?: string;
  coverPhotoUrl?: string;
  galleryPhotos?: string[];
  onSavePhotos: (patch: {
    avatarUrl?: string;
    coverPhotoUrl?: string;
    galleryPhotos?: string[];
  }) => Promise<void>;
}

/**
 * Warm-ivory editorial Cloudinary uploader for Founder Dossier portrait, cover banner,
 * and swipe-deck gallery snapshots. Reuses the live `/api/upload` Cloudinary endpoint.
 */
export function FounderPhotoUploader({
  avatarUrl = "",
  coverPhotoUrl = "",
  galleryPhotos = [],
  onSavePhotos,
}: FounderPhotoUploaderProps) {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [urlMode, setUrlMode] = useState<"none" | "avatar" | "cover" | "gallery">("none");
  const [urlValue, setUrlValue] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);

  const avatarUpload = useCloudinaryUpload({
    folder: "sankalp/founders/avatars",
    onSuccess: async (res) => {
      setStatusError(null);
      await onSavePhotos({ avatarUrl: res.url });
    },
    onError: (err) => setStatusError(err),
  });

  const coverUpload = useCloudinaryUpload({
    folder: "sankalp/founders/banners",
    onSuccess: async (res) => {
      setStatusError(null);
      await onSavePhotos({ coverPhotoUrl: res.url });
    },
    onError: (err) => setStatusError(err),
  });

  const galleryUpload = useCloudinaryUpload({
    folder: "sankalp/founders/gallery",
    onSuccess: async (res) => {
      setStatusError(null);
      const next = Array.from(new Set([...galleryPhotos, res.url])).slice(0, 4);
      await onSavePhotos({ galleryPhotos: next });
    },
    onError: (err) => setStatusError(err),
  });

  const applyExternalUrl = async () => {
    const clean = urlValue.trim();
    if (!clean || !/^https?:\/\//i.test(clean)) {
      setStatusError("Enter a valid https:// image URL.");
      return;
    }
    setStatusError(null);
    if (urlMode === "avatar") await onSavePhotos({ avatarUrl: clean });
    if (urlMode === "cover") await onSavePhotos({ coverPhotoUrl: clean });
    if (urlMode === "gallery") {
      const next = Array.from(new Set([...galleryPhotos, clean])).slice(0, 4);
      await onSavePhotos({ galleryPhotos: next });
    }
    setUrlValue("");
    setUrlMode("none");
  };

  return (
    <section className="rounded-2xl border border-[#E9E3D8] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#181A1F]">Founder Photos &amp; Swipe Gallery</h3>
          <p className="mt-0.5 text-xs text-[#565C68]">
            Uploaded securely via Cloudinary. Shows across your Swipe Deck card, Grid card, and Public Dossier.
          </p>
        </div>
        <span className="rounded-full bg-[#E3F4EC] px-2.5 py-1 text-[10.5px] font-bold text-[#157A52]">
          Cloudinary Connected
        </span>
      </div>

      {/* Hidden native file pickers */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) avatarUpload.upload(file);
          e.target.value = "";
        }}
      />
      <input
        ref={coverInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) coverUpload.upload(file);
          e.target.value = "";
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) galleryUpload.upload(file);
          e.target.value = "";
        }}
      />

      {/* Portrait & Cover Row */}
      <div className="mt-4 grid gap-4 sm:grid-cols-[136px_1fr]">
        {/* Portrait Avatar */}
        <div className="space-y-2">
          <div className="relative h-32 w-32 overflow-hidden rounded-2xl border border-[#E9E3D8] bg-[#FAF8F3]">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Founder portrait" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[#868C98]">
                <Camera className="h-6 w-6" />
                <span className="text-[11px] font-medium">Portrait</span>
              </div>
            )}
            {avatarUpload.uploading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-white">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="mt-1 text-[11px] font-semibold">{avatarUpload.progress}%</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={avatarUpload.uploading}
              onClick={() => avatarInputRef.current?.click()}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#8E6B32] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#7B5B27] disabled:opacity-60"
            >
              <Upload className="h-3 w-3" /> {avatarUrl ? "Change" : "Upload"}
            </button>
            <button
              type="button"
              onClick={() => setUrlMode(urlMode === "avatar" ? "none" : "avatar")}
              title="Paste image URL"
              className="rounded-full border border-[#E9E3D8] p-1.5 text-[#565C68] hover:border-[#8E6B32] hover:text-[#8E6B32]"
            >
              <LinkIcon className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Cover Banner */}
        <div className="space-y-2">
          <div className="relative h-32 w-full overflow-hidden rounded-2xl border border-dashed border-[#D9C7A7] bg-[#FAF8F3]">
            {coverPhotoUrl ? (
              <img
                src={coverPhotoUrl}
                alt="Founder cover banner"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-4 text-center text-[#868C98]">
                <ImagePlus className="h-6 w-6 text-[#8E6B32]" />
                <span className="text-xs font-semibold text-[#181A1F]">
                  Hero Card Cover Photo
                </span>
                <span className="text-[11px]">
                  Workspace photo, product demo shot, or founder portrait (max 5 MB)
                </span>
              </div>
            )}
            {coverUpload.uploading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-white">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="mt-1 text-xs font-semibold">{coverUpload.progress}%</span>
              </div>
            )}
            {coverPhotoUrl && !coverUpload.uploading && (
              <button
                type="button"
                onClick={() => onSavePhotos({ coverPhotoUrl: "" })}
                title="Remove cover photo"
                className="absolute right-2 top-2 rounded-full bg-black/55 p-1.5 text-white hover:bg-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={coverUpload.uploading}
              onClick={() => coverInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D9C7A7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#8E6B32] hover:bg-[#FBF7EE] disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              {coverPhotoUrl ? "Replace cover photo" : "Upload cover photo"}
            </button>
            <button
              type="button"
              onClick={() => setUrlMode(urlMode === "cover" ? "none" : "cover")}
              className="inline-flex items-center gap-1 rounded-full border border-[#E9E3D8] px-3 py-1.5 text-xs font-medium text-[#565C68] hover:text-[#181A1F]"
            >
              <LinkIcon className="h-3 w-3" /> Paste URL
            </button>
          </div>
        </div>
      </div>

      {/* Additional Swipe Gallery Snapshots (up to 4) */}
      <div className="mt-4 border-t border-[#F0EBE1] pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#181A1F]">
            Extra Swipe Photos ({galleryPhotos.length}/4)
          </span>
          {galleryPhotos.length < 4 && (
            <button
              type="button"
              disabled={galleryUpload.uploading}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8E6B32] hover:underline disabled:opacity-60"
            >
              {galleryUpload.uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading {galleryUpload.progress}%
                </>
              ) : (
                <>
                  <ImagePlus className="h-3.5 w-3.5" /> Add product / team snapshot
                </>
              )}
            </button>
          )}
        </div>
        {galleryPhotos.length > 0 && (
          <div className="mt-2.5 grid grid-cols-4 gap-2">
            {galleryPhotos.map((url) => (
              <div
                key={url}
                className="group relative aspect-square overflow-hidden rounded-xl border border-[#E9E3D8] bg-[#FAF8F3]"
              >
                <img src={url} alt="Founder gallery snapshot" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() =>
                    onSavePhotos({ galleryPhotos: galleryPhotos.filter((x) => x !== url) })
                  }
                  className="absolute right-1 top-1 rounded-full bg-black/65 p-1 text-white opacity-90 hover:bg-red-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Optional URL Paste Bar */}
      {urlMode !== "none" && (
        <div className="mt-3 flex gap-2 rounded-xl border border-[#D9C7A7] bg-[#FBF7EE] p-2.5">
          <input
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            placeholder={`Paste https:// image URL for ${urlMode}...`}
            className="flex-1 rounded-lg border border-[#E9E3D8] bg-white px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={applyExternalUrl}
            className="rounded-lg bg-[#8E6B32] px-3.5 py-1.5 text-xs font-semibold text-white"
          >
            Apply
          </button>
        </div>
      )}

      {statusError && (
        <p className="mt-2.5 text-xs font-medium text-red-600">{statusError}</p>
      )}
    </section>
  );
}
