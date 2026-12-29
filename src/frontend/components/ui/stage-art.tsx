/**
 * The picture for a page with nothing to show: an empty stage under a searching spotlight, or a curtain that
 * got stuck when something failed. It moves once and then rests.
 */
export function StageArt({ kind }: { kind: "empty" | "error" }) {
  return (
    <svg viewBox="0 0 120 84" className="stage-art mb-3 h-36 w-auto overflow-visible sm:h-44" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="stage-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.06" />
        </linearGradient>
        <clipPath id="stage-frame"><path d="M8 8h104v64H8z" /></clipPath>
      </defs>
      <path d="M8 8h104v64H8z" fill="#141414" />
      <path d="M8 60h104v12H8z" fill="#262626" />
      <g clipPath="url(#stage-frame)">
        {kind === "empty" && (
          <g className="stage-spot">
            <path d="M57 6h6l17 60H40z" fill="url(#stage-beam)" />
            <ellipse cx="60" cy="66" rx="20" ry="3.5" fill="#fff" opacity="0.28" />
          </g>
        )}
        <g fill="#3a3a3a">
          <path d="M8 8h20c-1 22-6 38-13 64H8z" />
          <path d="M112 8H92c1 22 6 38 13 64h7z" />
        </g>
        <g fill="none" stroke="#5a5a5a" strokeWidth="1.5" opacity="0.7">
          <path d="M14 8c0 24-1 42-3 64M21 8c-1 24-4 40-9 64M106 8c0 24 1 42 3 64M99 8c1 24 4 40 9 64" />
        </g>
        {kind === "error" && (
          <g className="stage-stuck">
            <path d="M24 -24h72v66q-6 7-12 0-6 7-12 0-6 7-12 0-6 7-12 0-6 7-12 0-6 7-12 0z" fill="#4a4a4a" />
            <path d="M36-24v68M48-24v68M60-24v68M72-24v68M84-24v68" stroke="#2e2e2e" strokeWidth="2" />
          </g>
        )}
      </g>
      <rect x="4" y="4" width="112" height="6" rx="3" fill="#fff" />
    </svg>
  );
}
