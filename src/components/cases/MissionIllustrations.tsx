import type { SVGProps } from "react";

interface MissionIllustrationProps extends SVGProps<SVGSVGElement> {
  missionId: string;
  locked?: boolean;
}

/**
 * Custom cyber-investigation illustrations for the three Not Okay missions,
 * crafted strictly in the Rose / Mauve / Plum visual system.
 */
export function MissionIllustration({
  missionId,
  locked = false,
  className = "",
  ...rest
}: MissionIllustrationProps) {
  if (missionId === "mission-01") {
    return (
      <svg
        viewBox="0 0 320 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
        {...rest}
      >
        <defs>
          <linearGradient id="m1Bg" x1="0" y1="0" x2="320" y2="190" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#160F1D" />
            <stop offset="100%" stopColor="#2D1D35" />
          </linearGradient>
          <linearGradient id="m1Glow" x1="40" y1="30" x2="280" y2="160" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D6A8C4" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#5B3765" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        <rect width="320" height="190" rx="12" fill="url(#m1Bg)" />
        {/* Subtle cyber grid */}
        <path
          d="M0 38H320M0 76H320M0 114H320M0 152H320M64 0V190M128 0V190M192 0V190M256 0V190"
          stroke="#63476A"
          strokeOpacity="0.22"
          strokeWidth="0.75"
        />
        <circle cx="160" cy="95" r="76" fill="url(#m1Glow)" />

        {/* Real Identity Card (Left) */}
        <rect
          x="26"
          y="36"
          width="116"
          height="118"
          rx="10"
          fill="#211629"
          stroke="#BA88AE"
          strokeWidth="1.5"
        />
        <circle cx="54" cy="64" r="14" fill="#5B3765" stroke="#D6A8C4" strokeWidth="1.25" />
        <circle cx="54" cy="60" r="5" fill="#F3CCDE" />
        <path d="M44 73C46 68 62 68 64 73" stroke="#F3CCDE" strokeWidth="1.5" strokeLinecap="round" />
        {/* Verified Shield Mark */}
        <rect x="74" y="54" width="52" height="7" rx="3.5" fill="#FBF7FA" fillOpacity="0.9" />
        <rect x="74" y="66" width="38" height="5" rx="2.5" fill="#BA88AE" fillOpacity="0.7" />
        <rect x="38" y="92" width="92" height="6" rx="3" fill="#63476A" />
        <rect x="38" y="104" width="76" height="6" rx="3" fill="#63476A" fillOpacity="0.7" />
        {/* Authentic Badge */}
        <rect x="38" y="122" width="64" height="18" rx="4" fill="#5B3765" stroke="#D6A8C4" strokeWidth="1" />
        <path d="M46 131L49.5 134.5L56 127.5" stroke="#F3CCDE" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="61" y="129" width="32" height="4" rx="2" fill="#F3CCDE" />

        {/* Connection / Diff Trace */}
        <path
          d="M144 95H176"
          stroke="#F3CCDE"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <circle cx="160" cy="95" r="11" fill="#160F1D" stroke="#D6A8C4" strokeWidth="1.25" />
        <path d="M156 95H164M160 91V99" stroke="#F3CCDE" strokeWidth="1.25" strokeLinecap="round" transform="rotate(45 160 95)" />

        {/* Impostor Spoof Card (Right) */}
        <rect
          x="178"
          y="36"
          width="116"
          height="118"
          rx="10"
          fill="#2D1D35"
          stroke="#F3CCDE"
          strokeDasharray="5 3"
          strokeWidth="1.5"
        />
        <circle cx="206" cy="64" r="14" fill="#160F1D" stroke="#9E6899" strokeWidth="1.25" />
        <circle cx="206" cy="60" r="5" fill="#BA88AE" />
        <path d="M196 73C198 68 214 68 216 73" stroke="#BA88AE" strokeWidth="1.5" strokeLinecap="round" />
        {/* Mimicked Handle with Spoof Highlight */}
        <rect x="226" y="54" width="38" height="7" rx="3.5" fill="#D6A8C4" />
        <rect x="267" y="53" width="12" height="9" rx="2" fill="#9E6899" stroke="#F3CCDE" strokeWidth="1" />
        <rect x="226" y="66" width="46" height="5" rx="2.5" fill="#9E6899" fillOpacity="0.65" />
        <rect x="190" y="92" width="90" height="6" rx="3" fill="#5B3765" />
        <rect x="190" y="104" width="66" height="6" rx="3" fill="#5B3765" fillOpacity="0.8" />
        {/* Warning Triangle Badge */}
        <rect x="190" y="122" width="92" height="18" rx="4" fill="#160F1D" stroke="#F3CCDE" strokeWidth="1" />
        <path
          d="M202 125.5L208.5 136H195.5L202 125.5Z"
          stroke="#F3CCDE"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path d="M202 129.5V132.5" stroke="#F3CCDE" strokeWidth="1.25" strokeLinecap="round" />
        <rect x="215" y="129" width="54" height="4" rx="2" fill="#D6A8C4" />
      </svg>
    );
  }

  if (missionId === "mission-02") {
    return (
      <svg
        viewBox="0 0 320 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
        {...rest}
      >
        <defs>
          <linearGradient id="m2Bg" x1="0" y1="0" x2="320" y2="190" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#160F1D" />
            <stop offset="55%" stopColor="#251830" />
            <stop offset="100%" stopColor="#2D1D35" />
          </linearGradient>
          <radialGradient id="m2Radar" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#D6A8C4" stopOpacity="0.32" />
            <stop offset="70%" stopColor="#9E6899" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#160F1D" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="320" height="190" rx="12" fill="url(#m2Bg)" />
        <path
          d="M0 32H320M0 64H320M0 96H320M0 128H320M0 160H320M48 0V190M104 0V190M160 0V190M216 0V190M272 0V190"
          stroke="#63476A"
          strokeOpacity="0.24"
          strokeWidth="0.75"
        />

        {/* Telemetry Radar Sweep */}
        <circle cx="160" cy="95" r="78" fill="url(#m2Radar)" />
        <circle cx="160" cy="95" r="66" stroke="#9E6899" strokeOpacity="0.4" strokeDasharray="5 4" />
        <circle cx="160" cy="95" r="46" stroke="#BA88AE" strokeOpacity="0.55" />

        {/* Central Device / Exposed Photo Card */}
        <rect
          x="108"
          y="28"
          width="104"
          height="134"
          rx="12"
          fill="#211629"
          stroke="#D6A8C4"
          strokeWidth="1.5"
        />
        <rect x="120" y="42" width="80" height="54" rx="7" fill="#160F1D" stroke="#63476A" />
        {/* GPS Location Pin inside Photo */}
        <path
          d="M160 53C153.9 53 149 57.9 149 64C149 71.7 160 83 160 83C160 83 171 71.7 171 64C171 57.9 166.1 53 160 53Z"
          fill="#5B3765"
          stroke="#F3CCDE"
          strokeWidth="1.5"
        />
        <circle cx="160" cy="64" r="3.5" fill="#F3CCDE" />

        {/* Exposed Metadata Tags */}
        <rect x="120" y="106" width="80" height="12" rx="4" fill="#2D1D35" stroke="#9E6899" strokeWidth="0.9" />
        <rect x="126" y="110" width="38" height="4" rx="2" fill="#D6A8C4" />
        <rect x="174" y="110" width="20" height="4" rx="2" fill="#BA88AE" />

        <rect x="120" y="124" width="80" height="12" rx="4" fill="#2D1D35" stroke="#63476A" strokeWidth="0.9" />
        <rect x="126" y="128" width="52" height="4" rx="2" fill="#BA88AE" fillOpacity="0.7" />

        {/* Satellite / Exposure Nodes */}
        <path d="M108 64L58 46M212 64L262 46M108 124L56 144M212 124L264 144" stroke="#BA88AE" strokeOpacity="0.65" strokeDasharray="3 3" />
        <rect x="26" y="34" width="44" height="22" rx="5" fill="#160F1D" stroke="#BA88AE" />
        <rect x="33" y="43" width="30" height="4" rx="2" fill="#F3CCDE" />
        <rect x="250" y="34" width="44" height="22" rx="5" fill="#160F1D" stroke="#BA88AE" />
        <rect x="257" y="43" width="30" height="4" rx="2" fill="#D6A8C4" />
        <rect x="26" y="134" width="44" height="22" rx="5" fill="#160F1D" stroke="#9E6899" />
        <rect x="33" y="143" width="30" height="4" rx="2" fill="#BA88AE" />
        <rect x="250" y="134" width="44" height="22" rx="5" fill="#160F1D" stroke="#9E6899" />
        <rect x="257" y="143" width="30" height="4" rx="2" fill="#BA88AE" />

        {/* Privacy Trap Aperture Overlay when Locked */}
        {locked && (
          <g>
            <rect
              x="136"
              y="141"
              width="48"
              height="16"
              rx="4"
              fill="#160F1D"
              stroke="#D6A8C4"
              strokeWidth="1"
            />
            <rect x="144" y="147" width="32" height="4" rx="2" fill="#F3CCDE" />
          </g>
        )}
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 190"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      {...rest}
    >
      <defs>
        <linearGradient id="m3Bg" x1="0" y1="0" x2="320" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#160F1D" />
          <stop offset="100%" stopColor="#2D1D35" />
        </linearGradient>
        <linearGradient id="m3Shield" x1="160" y1="36" x2="160" y2="152" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9E6899" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#5B3765" stopOpacity="0.9" />
        </linearGradient>
      </defs>

      <rect width="320" height="190" rx="12" fill="url(#m3Bg)" />
      <path
        d="M0 38H320M0 76H320M0 114H320M0 152H320M64 0V190M128 0V190M192 0V190M256 0V190"
        stroke="#63476A"
        strokeOpacity="0.22"
        strokeWidth="0.75"
      />

      {/* Protective Boundary Barrier Arc */}
      <path
        d="M84 36C66 72 66 118 84 154"
        stroke="#D6A8C4"
        strokeOpacity="0.55"
        strokeWidth="2"
        strokeDasharray="6 4"
      />
      <path
        d="M236 36C254 72 254 118 236 154"
        stroke="#D6A8C4"
        strokeOpacity="0.55"
        strokeWidth="2"
        strokeDasharray="6 4"
      />

      {/* Blocked Coercive Message Vectors (Left) */}
      <rect x="20" y="48" width="46" height="20" rx="5" fill="#211629" stroke="#63476A" />
      <rect x="27" y="56" width="28" height="4" rx="2" fill="#9E6899" />
      <path d="M66 58H80" stroke="#BA88AE" strokeWidth="1.5" />
      <path d="M77 53L83 63M83 53L77 63" stroke="#F3CCDE" strokeWidth="1.5" strokeLinecap="round" />

      <rect x="20" y="122" width="46" height="20" rx="5" fill="#211629" stroke="#63476A" />
      <rect x="27" y="130" width="28" height="4" rx="2" fill="#9E6899" />
      <path d="M66 132H80" stroke="#BA88AE" strokeWidth="1.5" />
      <path d="M77 127L83 137M83 127L77 137" stroke="#F3CCDE" strokeWidth="1.5" strokeLinecap="round" />

      {/* Evidence Archive & Support Nodes (Right) */}
      <rect x="254" y="48" width="46" height="20" rx="5" fill="#211629" stroke="#BA88AE" />
      <circle cx="264" cy="58" r="3" fill="#F3CCDE" />
      <rect x="271" y="56" width="22" height="4" rx="2" fill="#D6A8C4" />

      <rect x="254" y="122" width="46" height="20" rx="5" fill="#211629" stroke="#BA88AE" />
      <circle cx="264" cy="132" r="3" fill="#F3CCDE" />
      <rect x="271" y="130" width="22" height="4" rx="2" fill="#D6A8C4" />

      {/* Central Digital Boundary Shield */}
      <path
        d="M160 34L210 53V95C210 126.5 188.6 151.4 160 159C131.4 151.4 110 126.5 110 95V53L160 34Z"
        fill="url(#m3Shield)"
        stroke="#F3CCDE"
        strokeWidth="1.75"
      />
      <path
        d="M160 47L197 61V94C197 118.2 181 137.7 160 144.2C139 137.7 123 118.2 123 94V61L160 47Z"
        fill="#160F1D"
        stroke="#BA88AE"
        strokeWidth="1"
      />
      {/* Consent Lock & Check Core */}
      <rect x="147" y="88" width="26" height="22" rx="4" fill="#5B3765" stroke="#F3CCDE" strokeWidth="1.35" />
      <path d="M153 88V81C153 77.1 156.1 74 160 74C163.9 74 167 77.1 167 81V88" stroke="#F3CCDE" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M155 99L158.5 102.5L165.5 95.5" stroke="#F3CCDE" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
