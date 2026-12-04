import { BadgeCheck } from "lucide-react";
import type { VerificationStatus } from "@/features/echo/types/echo.types";

interface EchoAvatarProps {
  src: string;
  alt: string;
  size?: "sm" | "md" | "lg" | "xl";
  verificationStatus?: VerificationStatus;
}

const SIZE_CLASSES: Record<NonNullable<EchoAvatarProps["size"]>, string> = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
  xl: "h-20 w-20",
};

export function EchoAvatar({
  src,
  alt,
  size = "md",
  verificationStatus,
}: EchoAvatarProps) {
  return (
    <div className="relative inline-flex shrink-0">
      {/* Local static SVG assets from /public/images/echo/ */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className={`${SIZE_CLASSES[size]} rounded-full border border-slate-700/80 bg-slate-800 object-cover`}
      />
      {verificationStatus === "verified" && (
        <span
          title="Verified fictional account"
          aria-label="Verified fictional account"
          className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-950 text-sky-400 ring-1 ring-slate-800"
        >
          <BadgeCheck className="h-3.5 w-3.5" />
        </span>
      )}
    </div>
  );
}
