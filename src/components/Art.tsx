// Original line drawing of an imagined business district.
export function Skyline() {
  const towers = [
    [10, 145, 55, 0],
    [80, 100, 53, 1],
    [141, 127, 38, 0],
    [184, 46, 54, 1],
    [235, 82, 58, 0],
    [297, 123, 45, 1],
    [390, 69, 65, 0],
    [460, 23, 52, 1],
    [515, 98, 72, 0],
    [598, 118, 50, 1],
  ]
  return (
    <svg
      aria-hidden="true"
      className="skyline"
      viewBox="0 0 650 230"
      fill="none"
      stroke="#69aaa5"
      strokeWidth=".95"
    >
      <defs>
        <pattern id="windows" width="8" height="10" patternUnits="userSpaceOnUse">
          <path d="M2 1v6h3V1z" stroke="none" fill="#98cfc5" />
        </pattern>
        <pattern id="slats" width="6" height="9" patternUnits="userSpaceOnUse">
          <path d="M2 0v9" />
        </pattern>
        <g id="tree">
          <path fill="#b2ded2" d="M0 0c-21-1-15-18-10-22-2-25 21-27 21 0C22-9 13 0 0 0Z" />
          <path d="M0 12v-38m0 18-7-8m7 3 6-7" />
        </g>
      </defs>
      <circle cx="345" cy="124" r="103" fill="#c6ebe1" stroke="none" />
      <path stroke="#9dcfc5" d="M6 81h100m372-19h161M310 40h82M80 65h70m230 22h180M10 122h116" />
      <path
        fill="#b4ded7"
        stroke="none"
        d="M0 230v-50h63v-46h55V85h46v63h90v-38h30V77h26v58h71V52h31v83h102V74h40v72h96v84"
      />
      {towers.map(([x, y, w, v]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d={`M0 230V0L${w - 14} -10l14 9v231`} fill="#dbf3eb" />
          <rect y="5" width={w - 14} height="220" fill={v ? 'url(#slats)' : 'url(#windows)'} />
          <path d={`M${w - 14}-10v240h14V-1Z`} fill="#a3d6ce" />
          {Array.from({ length: 7 }, (_, i) => (
            <path key={i} d={`M0 ${i * 26 + 9}h${w - 14}`} />
          ))}
        </g>
      ))}
      <g transform="translate(348 0)" fill="#edfaf4" stroke="#559990" strokeWidth="1.3">
        <path d="M0 56V29m-5 22L0 43l5 8v11h-10zM-37 99Q-37 69 0 54q37 15 37 45Z" />
        {[-23, -11, 11, 23].map((x) => (
          <path key={x} d={`M0 54 Q${x} 65 ${x} 99`} />
        ))}
        <path d="M-42 98h84v6h-84zm5 6h74v27h-74zm-12 27h98v9h-98zM-97 163v-18h194v18M-111 230v-69h222v69" />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} fill="#a5d8cd" d={`M${i * 8 - 34} 127v-15q2-6 4 0v15z`} />
        ))}
        {Array.from({ length: 13 }, (_, i) => (
          <path key={i} fill="#b5e0d6" d={`M${i * 16 - 101} 230v-47q5-14 10 0v47z`} />
        ))}
        <path d="M-55 230v-69L0 133l55 28v69m-60-74h10m-60 7H55v5H-55z" />
        {[-43, -26, -9, 9, 26, 43].map((x) => (
          <path key={x} d={`M${x - 3} 168h6v62h-6z`} />
        ))}
      </g>
      {[44, 75, 100, 154, 181, 200, 222, 257, 272, 432, 450, 474, 499, 538, 563, 591, 620].map(
        (x, i) => (
          <use
            key={x}
            href="#tree"
            transform={`translate(${x} 225) scale(${1 + (i % 4) * 0.23})`}
          />
        ),
      )}
      <path
        d="M117 38q7-3 11 3 2-6 10-7m4 16q6-2 9 3 3-6 9-6m385-4q7-4 12 3 3-7 11-7"
        stroke="#43857e"
        strokeWidth="1.6"
      />
    </svg>
  )
}

const paths = {
  rise: 'M5 19 19 5M6 5h13v13',
  sliders:
    'M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  reset: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  search: 'M17 17l5 5 M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  copy: 'M9 9h12v12H9z M5 15H3V3h12v2',
  check: 'M4 12l5 5L20 6',
  close: 'M6 6l12 12M6 18 18 6',
  location: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  status: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6',
  compare: 'M3 5h7v14H3z M14 5h7v14h-7z',
  down: 'M6 9l6 6 6-6',
  sort: 'M8 20V4L4 8m12-4v16l4-4',
  data: 'M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0',
}
export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
