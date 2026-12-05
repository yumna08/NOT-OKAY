import type { ReactNode } from "react";

/**
 * Shared angular corner brackets matching the /cases cyber-investigation frame.
 */
export function CornerBrackets({
  size = "h-3.5 w-3.5",
  color = "border-[#BA88AE]",
}: {
  size?: string;
  color?: string;
}) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-0 ${size} border-t-2 border-l-2 ${color}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 right-0 ${size} border-t-2 border-r-2 ${color}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 left-0 ${size} border-b-2 border-l-2 ${color}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 right-0 ${size} border-b-2 border-r-2 ${color}`}
      />
    </>
  );
}

/**
 * Subtle #160F1D grid and ambient mauve glow backdrop for inner app & redirect routes.
 */
export function CyberBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden"
    >
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(91,55,101,0.34) 1px, transparent 1px), linear-gradient(to bottom, rgba(91,55,101,0.34) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-[360px]"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, rgba(158,104,153,0.16), transparent 65%)",
        }}
      />
    </div>
  );
}

/**
 * Outer page shell matching /cases deep plum cyber-investigation aesthetic.
 */
export function CyberPageShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#160F1D] text-[#FBF7FA]">
      <CyberBackdrop />
      <div className="relative z-10 flex min-h-screen flex-col">{children}</div>
    </div>
  );
}
