import { useId } from "react";
export default function VoiceArt() {
  const id = useId().replaceAll(":", "");
  const paint = (name: string) => "url(#" + id + name + ")";
  return (
    <svg className="mic-art" viewBox="0 0 550 410" fill="none" aria-hidden>
      <defs>
        {Object.entries({
          metal: [
            "#7183aa",
            "#f1f4ff",
            "#bacef2",
            "#fefeff",
            "#93a8d4",
            "#485c8c",
          ],
          ceramic: [
            "#a6bce6",
            "#eef6ff",
            "#ffffff",
            "#e8edff",
            "#a4bce8",
            "#516698",
          ],
          rim: ["#182753", "#48609c", "#172752", "#081333"],
          blue: ["#81ddff", "#315aff", "#1233c0"],
        }).map(([name, colors]) => (
          <linearGradient key={name} id={id + name}>
            {colors.map((c, i) => (
              <stop key={i} offset={i / (colors.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id={id + "disc"} cx=".32" cy=".25" r=".84">
          <stop stopColor="#608eff" />
          <stop offset=".62" stopColor="#2953ff" />
          <stop offset="1" stopColor="#1034c3" />
        </radialGradient>
        <pattern
          id={id + "mesh"}
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1.4" fill="#060f25" />
        </pattern>
      </defs>
      <circle cx="276" cy="212" r="192" fill={paint("disc")} />
      {Array.from({ length: 16 }, (_, i) => (
        <ellipse
          key={i}
          cx="275"
          cy="210"
          rx={193 + i * 4}
          ry={47 + i * 8.6}
          transform="rotate(-23 275 210)"
          stroke="#8cbfff"
          opacity={0.49 - i * 0.017}
        />
      ))}
      <g transform="rotate(14 276 218)">
        <rect x="261" y="265" width="33" height="112" fill={paint("metal")} />
        <rect
          x="253"
          y="275"
          width="49"
          height="38"
          rx="9"
          fill={paint("rim")}
        />
        <path
          d="M177 157v41a100 100 0 0 0 200 0v-41"
          stroke="#152451"
          strokeWidth="23"
        />
        <path
          d="M177 157v41a100 100 0 0 0 200 0v-41"
          stroke={paint("metal")}
          strokeWidth="15"
        />
        <rect
          x="158"
          y="151"
          width="239"
          height="27"
          rx="11"
          fill={paint("rim")}
        />
        <rect
          x="200"
          y="36"
          width="155"
          height="230"
          rx="77"
          fill={paint("rim")}
        />
        <rect
          x="200"
          y="33"
          width="151"
          height="224"
          rx="75"
          fill={paint("ceramic")}
        />
        <rect
          x="207"
          y="43"
          width="137"
          height="142"
          rx="62"
          fill={paint("rim")}
        />
        <rect
          x="207"
          y="43"
          width="137"
          height="142"
          rx="62"
          fill={paint("mesh")}
        />
        {[45, 32, 28, 27, 29, 39].map((edge, i) => (
          <rect
            key={i}
            x={179 + edge}
            y={59 + i * 20}
            width={193 - 2 * edge}
            height="10"
            rx="5"
            fill={paint("metal")}
          />
        ))}
        <rect
          x="262"
          y="42"
          width="19"
          height="143"
          rx="9"
          fill={paint("metal")}
        />
        <circle cx="274" cy="219" r="22" fill={paint("metal")} />
        <circle cx="274" cy="219" r="18" fill={paint("rim")} />
        <circle cx="274" cy="219" r="12" fill={paint("blue")} />
        <path stroke="#fff" strokeWidth="3" d="m274 219 6-7" />
      </g>
      <g transform="translate(30 201) rotate(-10)">
        <rect
          width="136"
          height="74"
          rx="23"
          fill="#14214a"
          opacity=".15"
          y="6"
        />
        <rect width="136" height="74" rx="23" fill="#c9ff80" />
        {[10, 21, 36, 18, 48, 33, 20, 39, 23, 12, 7].map((h, i) => (
          <rect
            className="beat"
            key={i}
            style={{ animationDelay: -i * 0.21 + "s" }}
            x={15 + i * 10}
            y={37 - h / 2}
            width="6"
            height={h}
            rx="3"
            fill="#122553"
          />
        ))}
      </g>
      <g transform="translate(398 63) rotate(11)">
        <path
          fill="#ff865a"
          d="M0 18A18 18 0 0 1 18 0h68a18 18 0 0 1 18 18v39a18 18 0 0 1-18 18H44L18 94V75A18 18 0 0 1 0 57Z"
        />
        {[30, 52, 74].map((x) => (
          <circle key={x} cx={x} cy="38" r="6" fill="#192449" />
        ))}
      </g>
      <path
        fill="#ff865a"
        d="M109 37Q110 69 142 70Q110 71 109 104Q108 71 76 70Q108 69 109 37"
      />
      <path
        fill="#c9ff80"
        d="M397 232Q398 264 430 265Q398 266 397 299Q396 266 364 265Q396 264 397 232"
      />
    </svg>
  );
}
