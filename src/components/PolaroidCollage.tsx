import { useState } from "react";
import { motion } from "framer-motion";
import { ZoomIn } from "lucide-react";
import { usePhotoUrl } from "../photos";

interface PolaroidItemProps {
  id: string;
  index: number;
  total: number;
  caption?: string;
  rotation: number;
  onClick: () => void;
}

function DesktopPolaroidItem({ id, index, total, caption, rotation, onClick }: PolaroidItemProps) {
  const url = usePhotoUrl(id);
  const [hovered, setHovered] = useState(false);

  // Stagger overlapping positions
  const offsets = [
    { x: "0%", y: "0%" },
    { x: "18%", y: "6%" },
    { x: "-14%", y: "12%" },
    { x: "12%", y: "18%" },
  ];
  const offset = offsets[index % offsets.length];

  return (
    <motion.div
      onClick={onClick}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      style={{
        rotate: hovered ? 0 : rotation,
        zIndex: hovered ? 30 : index + 1,
      }}
      className={`group relative cursor-pointer select-none transition-all duration-300 ease-out ${
        total > 1 ? "absolute inset-x-2 sm:inset-x-6 top-0" : "relative w-full"
      }`}
    >
      <div
        className="bg-[#121629] p-2.5 pb-4 sm:p-3 sm:pb-6 rounded-xl border border-white/15 shadow-[0_14px_35px_rgba(0,0,0,0.7)] group-hover:shadow-[0_20px_45px_rgba(255,178,91,0.25)] group-hover:border-[#ffb25b]/50 transition-all duration-300"
        style={{
          transform: total > 1 ? `translate(${offset.x}, ${offset.y})` : undefined,
        }}
      >
        <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#0d1330]">
          {url && (
            <img
              src={url}
              alt={caption || "Trip photo"}
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          )}
          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <span className="p-2 rounded-full bg-black/60 text-white backdrop-blur-sm scale-90 group-hover:scale-100 transition-transform">
              <ZoomIn size={16} />
            </span>
          </div>
        </div>
        {caption && (
          <div className="mt-2 text-center text-[10px] sm:text-[11px] font-display italic text-white/60 tracking-wider truncate px-1">
            {caption}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function ThumbnailItem({
  id,
  index,
  isLast,
  extraCount,
  onClick,
}: {
  id: string;
  index: number;
  isLast: boolean;
  extraCount: number;
  onClick: () => void;
}) {
  const url = usePhotoUrl(id);
  return (
    <div
      onClick={onClick}
      className="relative w-20 h-20 rounded-xl overflow-hidden bg-[#121629] border border-white/15 shrink-0 cursor-pointer active:scale-95 transition-all shadow-md"
    >
      {url && (
        <img
          src={url}
          alt=""
          loading="eager"
          decoding="async"
          className="w-full h-full object-cover"
        />
      )}
      {isLast && (
        <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex items-center justify-center text-xs font-bold text-white">
          +{extraCount}
        </div>
      )}
    </div>
  );
}

export default function PolaroidCollage({
  photos,
  title,
  onPhotoClick,
}: {
  photos: string[];
  title: string;
  onPhotoClick: (index: number) => void;
}) {
  if (!photos.length) return null;

  const angles = [-3.5, 2.5, -1.8, 3.2, -2.2];
  const coverUrl = usePhotoUrl(photos[0]);

  return (
    <div className="mt-5 mb-4">
      {/* ---------------- MOBILE GALLERY VIEW (sm:hidden) ---------------- */}
      <div className="sm:hidden">
        {/* Main Cover Photo Card */}
        <div
          onClick={() => onPhotoClick(0)}
          className="group relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#121629] border border-white/15 shadow-[0_12px_35px_rgba(0,0,0,0.7)] cursor-pointer active:scale-[0.99] transition-all"
        >
          {coverUrl && (
            <img
              src={coverUrl}
              alt={title || "Trip photo"}
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end justify-between p-3">
            <span className="text-xs font-display italic text-white font-medium truncate drop-shadow-md max-w-[70%]">
              {title}
            </span>
            <span className="text-[10px] bg-black/70 backdrop-blur-md px-2 py-0.5 rounded-full border border-white/15 text-white/80 shrink-0 flex items-center gap-1">
              <ZoomIn size={10} /> {photos.length} {photos.length === 1 ? "photo" : "photos"}
            </span>
          </div>
        </div>

        {/* Thumbnail Row for Additional Photos */}
        {photos.length > 1 && (
          <div className="flex items-center gap-2 mt-2.5 overflow-x-auto no-scrollbar py-1">
            {photos.slice(1, 5).map((pid, idx) => (
              <ThumbnailItem
                key={pid}
                id={pid}
                index={idx + 1}
                isLast={idx === 3 && photos.length > 5}
                extraCount={photos.length - 4}
                onClick={() => onPhotoClick(idx + 1)}
              />
            ))}
          </div>
        )}
      </div>

      {/* ---------------- DESKTOP POLAROID VIEW (hidden sm:block) ---------------- */}
      <div className="hidden sm:block">
        {photos.length === 1 ? (
          <div className="max-w-[420px] mx-auto">
            <DesktopPolaroidItem
              id={photos[0]}
              index={0}
              total={1}
              caption={title}
              rotation={-1.5}
              onClick={() => onPhotoClick(0)}
            />
          </div>
        ) : (
          (() => {
            const displayPhotos = photos.slice(0, 4);
            const containerHeight = displayPhotos.length === 2 ? 300 : displayPhotos.length === 3 ? 340 : 380;
            return (
              <div className="relative max-w-[440px] mx-auto w-full" style={{ height: `${containerHeight}px` }}>
                {displayPhotos.map((pid, idx) => (
                  <DesktopPolaroidItem
                    key={pid}
                    id={pid}
                    index={idx}
                    total={displayPhotos.length}
                    caption={idx === 0 ? title : undefined}
                    rotation={angles[idx % angles.length]}
                    onClick={() => onPhotoClick(idx)}
                  />
                ))}
                {photos.length > 4 && (
                  <button
                    type="button"
                    onClick={() => onPhotoClick(4)}
                    className="absolute bottom-2 right-2 z-40 px-3 py-1.5 rounded-full glass text-[11px] font-medium text-white/80 hover:text-white hover:bg-white/15 transition-all shadow-lg flex items-center gap-1.5"
                  >
                    +{photos.length - 4} more photos
                  </button>
                )}
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
}
