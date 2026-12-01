"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";

interface SafeImageProps {
  src: string | null;
  alt: string;
  className?: string;
  imageClassName?: string;
}

export function SafeImage({
  src,
  alt,
  className = "",
  imageClassName = "h-56 w-full object-cover sm:h-64",
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-[#475569] ${className}`.trim()}
      >
        <ImageOff className="h-5 w-5 text-[#94A3B8]" />
        <span>Gambar tidak tersedia atau gagal dimuat</span>
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F8FAFC] ${className}`.trim()}
    >
      <Image
        src={src}
        alt={alt}
        width={800}
        height={450}
        unoptimized
        onError={() => setHasError(true)}
        className={imageClassName}
      />
    </div>
  );
}
