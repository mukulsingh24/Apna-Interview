import styles from "./room.module.css";

export default function Interviewer({
  state,
}: {
  state: "thinking" | "speaking" | "listening" | "waiting" | "muted";
}) {
  return (
    <svg
      viewBox="0 0 340 206"
      className={styles.avatar}
      data-state={state}
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <g className={styles.sparks} strokeWidth="3">
        <path
          d="M64 41q-1 16-14 18 13 1 14 15 3-13 14-15-13-3-14-18Z"
          fill="#ffcf74"
          stroke="#ffcf74"
        />
        <path
          d="M279 129q1 13-10 15 11 1 11 12 2-10 12-12-12-2-13-15Z"
          stroke="#99f6dc"
        />
        <path
          d="M253 28l5 10m10-19-1 14m15-3-7 8M77 156l-13 10m21 0-4 13"
          stroke="#a5b4fc"
        />
        <circle cx="93" cy="28" r="4" stroke="#a7f3d0" />
        <circle cx="302" cy="111" r="3" fill="#ffce72" />
        <path
          d="M20 126c45 13 40-24 26-13-12 10 14 28 35 12M291 88c20-2 33-12 35-27"
          stroke="#9fa9f8"
          strokeDasharray="5 7"
        />
      </g>
      <ellipse cx="170" cy="191" rx="64" ry="7" fill="#080f30" opacity=".48" />
      <g className={styles.bot} stroke="#0c1738" strokeWidth="4">
        <path d="M124 178q7-46 45-44t48 44q-43 18-93 0Z" fill="#c9d4ff" />
        <path d="M148 161q24 10 46 0" stroke="#839af5" />
        <path d="M157 172h25" stroke="#354778" strokeWidth="7" />
        <path d="M159 172h11" stroke="#71f6d0" strokeWidth="4" />
        <path d="M169 48q6-14 2-22" stroke="#b4c6ff" strokeWidth="6" />
        <circle cx="169" cy="20" r="9" fill="#ffce72" />
        <path d="M92 99q-2-65 77-65t79 65" stroke="#93a4fa" strokeWidth="9" />
        <rect x="98" y="45" width="144" height="107" rx="46" fill="#c6d5ff" />
        <rect
          x="101"
          y="47"
          width="138"
          height="95"
          rx="44"
          fill="#fffdf2"
          stroke="none"
        />
        <rect x="112" y="62" width="116" height="73" rx="33" fill="#142748" />
        <path d="M127 86q4-12 19-14" stroke="#334b72" />
        <g className={styles.eyes} stroke="#85ffe4" strokeWidth="9">
          <path d="M146 90v10m48-10v10" />
        </g>
        <path d="M134 110h6m60 0h6" stroke="#fcaaa9" strokeWidth="5" />
        {state === "thinking" ? (
          <path
            d="M160 114h.1m10 0h.1m10 0h.1"
            stroke="#d6ecff"
            strokeWidth="5"
          />
        ) : (
          <path
            className={styles.smile}
            d="M160 111q10 11 20 0"
            stroke="#96ffe9"
          />
        )}
        <rect x="82" y="83" width="21" height="43" rx="10" fill="#9baafa" />
        <rect x="237" y="83" width="21" height="43" rx="10" fill="#9baafa" />
        <path d="M248 122q0 22-38 20" stroke="#8097e7" strokeWidth="6" />
        <rect x="195" y="136" width="21" height="12" rx="6" fill="#81f7d6" />
      </g>
      <g className={styles.sound} stroke="#8efadd" strokeWidth="4">
        <path d="M67 94q-6 10 0 20m-10-26q-10 16 0 32m216-26q6 10 0 20m10-26q10 16 0 32" />
      </g>
    </svg>
  );
}
