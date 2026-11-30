import { useState } from "react";

function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

const SIZES = {
  sm: "h-7 w-7 text-[10px]",
  md: "h-9 w-9 text-xs",
};

// "onAccent": para usar sobre fundo laranja (ex.: conversa selecionada). Cores
// sólidas, fora do remapeamento do tema escuro, para as iniciais não sumirem.
const VARIANTS = {
  default: "bg-orange-100 text-orange-500",
  onAccent: "bg-orange-700 text-white ring-2 ring-white/70",
};

/** Foto de perfil redonda; sem foto (ou se a imagem falhar), mostra as iniciais. */
export default function UserAvatar({
  name,
  src,
  size = "md",
  variant = "default",
}: {
  name: string | null | undefined;
  src: string | null | undefined;
  size?: keyof typeof SIZES;
  variant?: keyof typeof VARIANTS;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !!src && src !== failedSrc;

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold ${VARIANTS[variant]} ${SIZES[size]}`}
    >
      {showImage ? (
        <img src={src} alt={name ?? ""} className="h-full w-full object-cover" onError={() => setFailedSrc(src)} />
      ) : (
        initials(name)
      )}
    </div>
  );
}
