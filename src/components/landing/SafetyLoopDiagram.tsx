export function SafetyLoopDiagram() {
  return (
    <div
      role="img"
      aria-label="Three-step Not Okay learning progression: Recognize early signals, Verify simulated evidence, and Act with clarity"
      className="rounded-xl border border-[#63476A]/75 bg-[#211629]/95 px-4 py-5 sm:px-6"
    >
      <div className="mb-4 flex items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#BA88AE]">
        <span>Mission Loop</span>
        <span>3 Interactive Stages</span>
      </div>

      <svg
        viewBox="0 0 640 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-auto w-full"
      >
        {/* Connecting horizontal baseline */}
        <line
          x1="88"
          y1="44"
          x2="552"
          y2="44"
          stroke="#63476A"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Node 1: Observe */}
        <g>
          <circle
            cx="88"
            cy="44"
            r="22"
            fill="#160F1D"
            stroke="#BA88AE"
            strokeWidth="1.75"
          />
          <circle cx="88" cy="44" r="6" fill="#F3CCDE" />
          <text
            x="88"
            y="88"
            textAnchor="middle"
            fill="#FBF7FA"
            fontSize="12"
            fontWeight="600"
          >
            1. Investigate
          </text>
          <text
            x="88"
            y="105"
            textAnchor="middle"
            fill="#B7A6B8"
            fontSize="10.5"
          >
            Spot hidden clues
          </text>
        </g>

        {/* Node 2: Verify */}
        <g>
          <circle
            cx="320"
            cy="44"
            r="22"
            fill="#2D1D35"
            stroke="#D6A8C4"
            strokeWidth="1.75"
          />
          <path
            d="M312 44L317.5 49.5L328.5 38.5"
            stroke="#F3CCDE"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="320"
            y="88"
            textAnchor="middle"
            fill="#FBF7FA"
            fontSize="12"
            fontWeight="600"
          >
            2. Solve Puzzles
          </text>
          <text
            x="320"
            y="105"
            textAnchor="middle"
            fill="#B7A6B8"
            fontSize="10.5"
          >
            Verify what happened
          </text>
        </g>

        {/* Node 3: Protect */}
        <g>
          <circle
            cx="552"
            cy="44"
            r="22"
            fill="#5B3765"
            stroke="#F3CCDE"
            strokeWidth="1.75"
          />
          <path
            d="M552 33L543 36.6V43C543 48.8 546.8 53.6 552 55.4C557.2 53.6 561 48.8 561 43V36.6L552 33Z"
            stroke="#F3CCDE"
            strokeWidth="1.6"
          />
          <text
            x="552"
            y="88"
            textAnchor="middle"
            fill="#FBF7FA"
            fontSize="12"
            fontWeight="600"
          >
            3. Unlock Next
          </text>
          <text
            x="552"
            y="105"
            textAnchor="middle"
            fill="#B7A6B8"
            fontSize="10.5"
          >
            Score &amp; safety badges
          </text>
        </g>
      </svg>
    </div>
  );
}
