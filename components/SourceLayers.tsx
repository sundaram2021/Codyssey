type SourceLayersProps = { progress?: number; compact?: boolean }

function CodeLines() {
  return (
    <g strokeWidth="4" strokeLinecap="round">
      {Array.from({ length: 10 }, (_, i) => (
        <g key={i} transform={`translate(0 ${i * 18})`}>
          <text x="18" y="0" fontSize="7" fill="var(--film-line)" stroke="none" fontFamily="monospace">
            {String(i + 1).padStart(2, "0")}
          </text>
          <path
            d={`M${i % 3 === 0 ? 43 : 57} -3h${22 + (i % 4) * 8}`}
            stroke={i % 3 === 0 ? "var(--primary)" : "var(--film-line)"}
          />
          <path d={`M${101 + (i % 2) * 10} -3h${30 + (i % 5) * 8}`} stroke="var(--film-line)" opacity=".5" />
          {i % 2 === 0 && <path d="M173 -3h23" stroke="var(--primary)" opacity=".8" />}
        </g>
      ))}
    </g>
  )
}

export function SourceLayers({ progress = 38, compact = false }: SourceLayersProps) {
  const spread = 0.65 + progress / 100
  return (
    <svg
      viewBox="0 0 620 550"
      className="film-art"
      role="img"
      aria-label="Exploded isometric source-code layers becoming a film"
    >
      <defs>
        <pattern
          id={compact ? "grid-small" : "grid-large"}
          width="30"
          height="30"
          patternUnits="userSpaceOnUse"
        >
          <path d="M30 0H0V30" fill="none" stroke="var(--border)" strokeWidth=".6" />
        </pattern>
        <filter id={compact ? "shadow-small" : "shadow-large"} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="15" />
        </filter>
      </defs>
      <ellipse
        cx="320"
        cy="440"
        rx="185"
        ry="47"
        fill="var(--foreground)"
        opacity=".12"
        filter={`url(#${compact ? "shadow-small" : "shadow-large"})`}
      />
      <g transform="translate(300 330) matrix(.866 .5 -.866 .5 0 0)">
        <rect
          x="-210"
          y="-170"
          width="440"
          height="370"
          fill={`url(#${compact ? "grid-small" : "grid-large"})`}
          opacity=".7"
        />
        <path d="M-225 0h465M0 -185v395" stroke="var(--border)" strokeWidth="1" strokeDasharray="4 5" />
      </g>
      <g className="layer" transform={`translate(310 ${375 + spread * 18}) matrix(.866 .5 -.866 .5 0 0)`}>
        <rect x="-165" y="-120" width="330" height="240" rx="5" fill="var(--graphite)" />
        <path d="M-165 114v12l330 0v-12" fill="var(--foreground)" />
        <rect
          x="-150"
          y="-104"
          width="300"
          height="208"
          rx="2"
          fill="none"
          stroke="var(--film-line)"
          strokeWidth="1"
        />
        {Array.from({ length: 14 }, (_, i) => (
          <g key={i}>
            <rect x={-146 + i * 21} y="-114" width="9" height="5" fill="var(--background)" opacity=".65" />
            <rect x={-146 + i * 21} y="109" width="9" height="5" fill="var(--background)" opacity=".65" />
          </g>
        ))}
        <circle r="27" fill="var(--primary)" />
        <path d="m-7 -13 22 13-22 13Z" fill="var(--background)" />
      </g>
      <g className="layer" transform={`translate(310 ${290 - spread * 4}) matrix(.866 .5 -.866 .5 0 0)`}>
        <rect x="-165" y="-120" width="330" height="240" rx="5" fill="var(--primary)" />
        <path d="M-165 114v10h330v-10" fill="var(--primary)" />
        <rect
          x="-150"
          y="-105"
          width="300"
          height="210"
          rx="2"
          fill="none"
          stroke="var(--background)"
          strokeOpacity=".4"
        />
        <g stroke="var(--background)" strokeWidth="1.5" fill="none" opacity=".8">
          <rect x="-120" y="-70" width="87" height="43" />
          <rect x="27" y="-5" width="93" height="43" />
          <rect x="-120" y="53" width="87" height="25" />
          <path d="M-33 -48H0V16H27M0 16v50h-33" />
          <circle cx="0" cy="16" r="4" fill="var(--background)" />
        </g>
        <text x="-118" y="-45" fontFamily="monospace" fontSize="9" fill="var(--background)">
          understand()
        </text>
        <text x="42" y="20" fontFamily="monospace" fontSize="9" fill="var(--background)">
          compose()
        </text>
      </g>
      <g className="layer" transform={`translate(310 ${200 - spread * 22}) matrix(.866 .5 -.866 .5 0 0)`}>
        <rect x="-165" y="-120" width="330" height="240" rx="5" fill="var(--graphite)" />
        <path d="M-165 114v9h330v-9" fill="var(--foreground)" />
        <path d="M-165 -93H165" stroke="var(--film-line)" strokeWidth=".8" />
        <g fill="var(--film-line)">
          <circle cx="-148" cy="-106" r="2.5" />
          <circle cx="-138" cy="-106" r="2.5" />
          <circle cx="-128" cy="-106" r="2.5" />
        </g>
        <text x="-108" y="-103" fontSize="8" fill="var(--background)" opacity=".7" fontFamily="monospace">
          src / walkthrough.tsx
        </text>
        <g transform="translate(-143 -65)">
          <CodeLines />
        </g>
      </g>
      <g fill="#57574e" fontFamily="monospace" fontSize="9" letterSpacing="1.2">
        <path d="M488 190h35v-25" fill="none" stroke="var(--border)" />
        <text x="495" y="152">
          01 / SOURCE
        </text>
        <path d="M499 294h29v-16" fill="none" stroke="var(--border)" />
        <text x="504" y="266">
          02 / STORY
        </text>
        <path d="M482 402h35v27" fill="none" stroke="var(--border)" />
        <text x="481" y="447">
          03 / FILM
        </text>
        <text x="63" y="474" fontSize="8">
          FIG. 001
        </text>
        <text x="63" y="490" fontSize="8">
          THE ANATOMY OF A WALKTHROUGH
        </text>
      </g>
      <path d="M68 92v16M60 100h16M550 475v12M544 481h12" stroke="var(--primary)" strokeWidth="1" />
    </svg>
  )
}
