/**
 * One drawing of Punjab for the job banners and exam cards: a mustard field, with what the job is about standing in it.
 * It is anchored to the bottom right, so a small card shows the right half. The left half stays empty: a wide banner has its words there.
 */
const KINDS = [['train', /rail|rrb|ntpc|metro|train/i], ['police', /police|constable|asi\b|sub.?inspector|army|bsf|crpf|cisf|guard|home guard/i], ['power', /pspcl|pstcl|electric|power|lineman|bijli/i], ['clerk', /clerk|office|bank|steno|secretariat|psssb|ssc|ibps|patwari/i]]
export const sceneFor = (title = '') => KINDS.find(([, words]) => words.test(title))?.[0] ?? 'school'

const row = (n, f) => Array.from({ length: n }, (_, i) => f(i))

function Train() {
  return (
    <g transform="translate(330)">
      <path d="M-330 398H1270V412H-330z" fill="var(--sc-stone)" /><path d="M-330 394H1270V399H-330z" fill="var(--sc-dark)" />
      {[1010, 1312].map((x) => (
        <g key={x}>
          <rect x={x} y="262" width="296" height="120" rx="8" fill="var(--sc-white)" /><rect x={x} y="352" width="296" height="30" fill="var(--sc-shade)" />
          <rect x={x} y="334" width="296" height="12" fill="var(--sc-blue)" />
          {row(6, (i) => <rect key={i} x={x + 48 + i * 35} y="284" width="24" height="32" rx="4" fill="var(--sc-glass)" />)}
          {[12, 260].map((d) => <rect key={d} x={x + d} y="278" width="24" height="98" rx="3" fill="var(--sc-shade)" />)}
        </g>
      ))}
      <path d="M1004 262H820c-60 0-112 40-148 92-10 15-2 28 16 28h316z" fill="var(--sc-white)" /><path d="M668 360c-6 13 3 22 20 22h316v-30H674z" fill="var(--sc-shade)" /><path d="M686 334h318v12H678z" fill="var(--sc-blue)" />
      <path d="M822 276h-10c-38 4-72 24-98 50h108z" fill="var(--sc-glass)" /><path d="M822 276h-10l-34 50h44z" fill="var(--sc-white)" opacity=".35" />
      {row(4, (i) => <rect key={i} x={848 + i * 36} y="284" width="24" height="32" rx="4" fill="var(--sc-glass)" />)}
      <circle cx="684" cy="352" r="6" fill="var(--sc-sun)" />
      {[730, 790, 920, 980, 1050, 1110, 1220, 1280, 1350, 1410, 1520, 1580].map((x) => <g key={x}><circle cx={x} cy="385" r="13" fill="var(--sc-dark)" /><circle cx={x} cy="385" r="5" fill="var(--sc-stone)" /></g>)}
    </g>
  )
}

function Police() {
  return (
    <g transform="translate(110)">
      <path d="M-110 392H1490V430H-110z" fill="var(--sc-stone)" />{row(13, (i) => <rect key={i} x={-70 + i * 120} y="409" width="54" height="5" fill="var(--sc-white)" />)}
      <ellipse cx="1150" cy="402" rx="250" ry="10" fill="var(--sc-dark)" opacity=".18" />
      <path d="M912 372v-62c0-14 8-22 24-25l66-10 44-62c8-11 18-16 34-16h232c18 0 28 8 32 26l20 82v67z" fill="var(--sc-white)" />
      <path d="M912 346h452v26H912z" fill="var(--sc-shade)" /><path d="M912 318h448l3 18H912z" fill="var(--sc-blue)" />
      <path d="M1028 274l34-48c5-7 10-9 20-9h64v57zM1162 217h84v57h-84zM1262 217h50c9 0 14 4 16 13l11 44h-77z" fill="var(--sc-glass)" /><path d="M1028 274l34-48c5-7 10-9 20-9h22l-40 57z" fill="var(--sc-white)" opacity=".35" />
      <rect x="1130" y="182" width="96" height="15" rx="7" fill="var(--sc-dark)" /><rect x="1136" y="170" width="40" height="16" rx="7" fill="var(--sc-red)" /><rect x="1180" y="170" width="40" height="16" rx="7" fill="var(--sc-blue)" />
      <path d="M1154 288v78M1254 288v78" stroke="var(--sc-stone)" strokeWidth="3" /><path d="M1168 298h22M1268 298h22" stroke="var(--sc-dark)" strokeWidth="5" strokeLinecap="round" />
      <path d="M914 306h22c6 0 9 4 9 10H914z" fill="var(--sc-sun)" /><path d="M900 362h40v14h-40zM1346 362h34v14h-34z" fill="var(--sc-dark)" />
      {[1008, 1276].map((x) => <g key={x}><circle cx={x} cy="372" r="42" fill="var(--sc-shade)" /><circle cx={x} cy="374" r="34" fill="var(--sc-dark)" /><circle cx={x} cy="374" r="16" fill="var(--sc-stone)" /></g>)}
    </g>
  )
}

const tower = (x, s) => (
  <g key={x} transform={`translate(${x} 398) scale(${s})`} fill="none" stroke="var(--sc-dark)" strokeWidth="5" strokeLinejoin="round">
    <path d="M-46 0L-12-250 0-300 12-250 46 0M-40-44h80M-34-92h68M-27-140h54M-20-190h40M-46 0L40-44-34-92 27-140-20-190 12-250M46 0L-40-44 34-92-27-140 20-190-12-250" strokeWidth="3.5" />
    <path d="M-92-206L0-232 92-206M-76-256L0-280 76-256" />
  </g>
)
function Power() {
  return (
    <g>
      <g fill="none" stroke="var(--sc-dark)" strokeWidth="2.5" opacity=".7"><path d="M1122 192Q1270 250 1408 158M1106 142Q1270 200 1424 105M1592 158L1610 164M1576 105L1610 116" /></g>
      {tower(1030, 1)}{tower(1500, 1.17)}
      <g transform="translate(86)"><path d="M1080 398v-82h170v82z" fill="var(--sc-white)" /><path d="M1200 316h50v82h-50z" fill="var(--sc-shade)" /><path d="M1064 318l101-52 101 52z" fill="var(--sc-red)" /><rect x="1104" y="346" width="34" height="52" fill="var(--sc-dark)" /><rect x="1154" y="340" width="30" height="26" fill="var(--sc-glass)" /></g>
    </g>
  )
}

function Building({ flag }) {
  return (
    <g transform="translate(130)">
      <path d="M850 398V226h560v172z" fill="var(--sc-white)" /><path d="M1270 226h140v172h-140z" fill="var(--sc-shade)" /><path d="M836 212h588v18H836z" fill="var(--sc-brick)" />
      <path d="M1050 398V176h170v222z" fill="var(--sc-white)" /><path d="M1036 178l99-54 99 54z" fill="var(--sc-brick)" /><path d="M1104 398v-70a31 31 0 0162 0v70z" fill="var(--sc-dark)" /><circle cx="1135" cy="228" r="22" fill="var(--sc-glass)" /><path d="M1135 214v14l10 6" fill="none" stroke="var(--sc-dark)" strokeWidth="4" strokeLinecap="round" />
      {[876, 930, 984, 1242, 1296, 1350].flatMap((x) => [252, 324].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="36" height="46" rx="3" fill="var(--sc-glass)" />))}
      {flag && <g><path d="M1135 126V44" stroke="var(--sc-dark)" strokeWidth="4" /><path d="M1137 46h54v11h-54z" fill="#f08a24" /><path d="M1137 57h54v11h-54z" fill="#fff" /><path d="M1137 68h54v11h-54z" fill="#1c8a4a" /></g>}
      <path d="M820 398h620v9H820z" fill="var(--sc-stone)" />
    </g>
  )
}

const THING = { train: <Train />, police: <Police />, power: <Power />, clerk: <Building />, school: <Building flag /> }

export default function Scene({ kind = 'school', className = '' }) {
  return (
    <svg viewBox="0 0 1600 520" preserveAspectRatio="xMaxYMax slice" className={className} aria-hidden>
      <circle cx="1330" cy="98" r="44" fill="var(--sc-sun)" />
      <g fill="var(--sc-cloud)"><path d="M1060 92a24 24 0 0143-14 31 31 0 0158 7 19 19 0 013 38h-96a19 19 0 01-8-31zM1440 190a20 20 0 0136-12 28 28 0 0152 6 17 17 0 012 34h-84a17 17 0 01-6-28z" /></g>
      <path d="M0 372q190-34 390-14t420-10 400 6 390-8v80H0z" fill="var(--sc-far)" />
      <g fill="var(--sc-tree)">{[[1000, 24], [1452, 24], [1500, 36], [1556, 28]].map(([x, r]) => <g key={x}><circle cx={x} cy={376 - r} r={r} /><rect x={x - 3} y="366" width="6" height="26" /></g>)}</g>
      <path d="M0 386q400-14 800 0t800-2v140H0z" fill="var(--sc-leaf)" />
      {THING[kind]}
      <path d="M0 424q400-20 800-4t800-6v110H0z" fill="var(--sc-field)" />
      <g fill="none" stroke="var(--sc-field-2)" strokeWidth="7">{row(17, (i) => <path key={i} d={`M${820 + (i - 8) * 74} 420Q${820 + (i - 8) * 118} 462 ${820 + (i - 8) * 190} 524`} />)}</g>
      <g fill="var(--sc-petal)">{row(70, (i) => <circle key={i} cx={(i * 211) % 1600} cy={436 + ((i * 37) % 80)} r={3 + (i % 3)} />)}</g>
    </svg>
  )
}
