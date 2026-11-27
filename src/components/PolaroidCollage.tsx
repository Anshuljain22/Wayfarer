import { useState } from "react";
import { motion } from "framer-motion";
import { Image as ImageIcon, ZoomIn } from "lucide-react";
import { usePhotoUrl } from "../photos";

interface PolaroidItemProps {
  id: string;
  index: number;
  total: number;
  caption?: string;
  rotation: number;
  onClick: () => void;
}

function PolaroidItem({ id, index, total, caption, rotation, onClick }: PolaroidItemProps) {
  const url = usePhotoUrl(id);
  const [hovered, setHovered] = useState(false);
  const [hasError, setHasError] = useState(false);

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
        <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-white/5">
          {url && !hasError ? (
            <img
              src={url}
              alt={caption || "Trip photo"}
              loading="lazy"
              onError={() => setHasError(true)}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/30">
              <ImageIcon size={24} className={url ? "" : "animate-pulse"} />
            </div>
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

  // Predefined organic rotation angles for aesthetic tilt
  const angles = [-3.5, 2.5, -1.8, 3.2, -2.2];

  // If single photo
  if (photos.length === 1) {
    return (
      <div className="mt-5 max-w-[420px] mx-auto">
        <PolaroidItem
          id={photos[0]}
          index={0}
          total={1}
          caption={title}
          rotation={-1.5}
          onClick={() => onPhotoClick(0)}
        />
      </div>
    );
  }

  // Multi-photo collage
  const displayPhotos = photos.slice(0, 4);
  const containerHeight = displayPhotos.length === 2 ? 300 : displayPhotos.length === 3 ? 340 : 380;

  return (
    <div className="relative mt-5 mb-6 max-w-[440px] mx-auto w-full" style={{ height: `${containerHeight}px` }}>
      {displayPhotos.map((pid, idx) => (
        <PolaroidItem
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
          onClick={() => onPhotoClick(4)}
          className="absolute bottom-2 right-2 z-40 px-3 py-1.5 rounded-full glass text-[11px] font-medium text-white/80 hover:text-white hover:bg-white/15 transition-all shadow-lg flex items-center gap-1.5"
        >
          +{photos.length - 4} more photos
        </button>
      )}
    </div>
  );
}
