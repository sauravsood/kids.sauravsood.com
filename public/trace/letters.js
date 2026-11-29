// Letters and numbers to trace. Same 1000 x 1000 paper and drawing rules as
// animals.js. Each letter or number is drawn as dotted centre lines (class
// "line", never filled), so the child follows the dots with the pencil.
//
// The paper has faint writing lines (class "rule"): top 250, middle 520,
// base 790, with tails (g, j, p, q, y) dropping to about 950.
// A letter page has the capital on the left, the small letter on the right
// and a little picture in the top right corner (class "pic", a quarter-size
// drawing in solid lines). A number page has the number on the left and
// that many things to count, and trace, on the right.

import { ANIMALS } from "./animals.js";

const RULES = `<path class="rule" d="M60 250 L940 250 M60 520 L940 520 M60 790 L940 790"/>`;
const line = (d) => `<path class="line" d="${d}"/>`;
const dot = (x, y) => `<circle class="dot" cx="${x}" cy="${y}" r="24"/>`;

// A small letter's round bowl, between the middle and base lines.
const bowl = (cx, rx) => line(`M${cx + rx} 655 C${cx + rx} 475 ${cx - rx} 475 ${cx - rx} 655 C${cx - rx} 835 ${cx + rx} 835 ${cx + rx} 655 Z`);
// The same bowl left open where it meets the stem, so the dots don't double up.
const bowlR = (cx, rx) => line(`M${cx + rx} 590 C${cx + rx - 35} 500 ${cx - rx} 490 ${cx - rx} 655 C${cx - rx} 820 ${cx + rx - 35} 810 ${cx + rx} 720`);
const bowlL = (cx, rx) => line(`M${cx - rx} 590 C${cx - rx + 35} 500 ${cx + rx} 490 ${cx + rx} 655 C${cx + rx} 820 ${cx - rx + 35} 810 ${cx - rx} 720`);

const CAPITAL = {
  A: [line("M110 790 L270 250 L430 790"), line("M170 590 L370 590")],
  B: [line("M140 790 L140 250 L285 250 Q410 250 410 380 Q410 510 285 510 L140 510 M285 510 Q430 510 430 650 Q430 790 285 790 L140 790")],
  C: [line("M420 330 C360 240 230 230 170 300 C90 390 90 650 170 740 C230 810 360 800 420 710")],
  D: [line("M140 250 L140 790 L250 790 C470 790 470 250 250 250 Z")],
  E: [line("M410 250 L150 250 L150 790 L410 790"), line("M150 520 L370 520")],
  F: [line("M410 250 L150 250 L150 790"), line("M150 520 L370 520")],
  G: [line("M420 330 C360 240 230 230 170 300 C90 390 90 650 170 740 C240 820 380 800 420 720 L420 570 L300 570")],
  H: [line("M130 250 L130 790"), line("M410 250 L410 790"), line("M130 520 L410 520")],
  I: [line("M270 250 L270 790"), line("M170 250 L370 250"), line("M170 790 L370 790")],
  J: [line("M200 250 L400 250"), line("M330 250 L330 670 C330 830 140 830 130 690")],
  K: [line("M140 250 L140 790"), line("M410 250 L140 570"), line("M235 460 L420 790")],
  L: [line("M150 250 L150 790 L410 790")],
  M: [line("M110 790 L110 250 L270 600 L430 250 L430 790")],
  N: [line("M130 790 L130 250 L410 790 L410 250")],
  O: [line("M270 250 C60 250 60 790 270 790 C480 790 480 250 270 250 Z")],
  P: [line("M140 790 L140 250 L285 250 Q420 250 420 385 Q420 520 285 520 L140 520")],
  Q: [line("M270 250 C60 250 60 790 270 790 C480 790 480 250 270 250 Z"), line("M310 670 L440 820")],
  R: [line("M140 790 L140 250 L285 250 Q420 250 420 385 Q420 520 285 520 L140 520"), line("M270 520 L420 790")],
  S: [line("M410 320 C370 230 150 230 150 370 C150 500 410 500 415 645 C420 810 160 815 120 705")],
  T: [line("M110 250 L430 250"), line("M270 250 L270 790")],
  U: [line("M130 250 L130 610 C130 840 410 840 410 610 L410 250")],
  V: [line("M110 250 L270 790 L430 250")],
  W: [line("M90 250 L180 790 L270 450 L360 790 L450 250")],
  X: [line("M120 250 L420 790"), line("M420 250 L120 790")],
  Y: [line("M120 250 L270 520 L420 250"), line("M270 520 L270 790")],
  Z: [line("M120 250 L420 250 L120 790 L420 790")],
};

const SMALL = {
  a: [bowlR(660, 105), line("M765 520 L765 790")],
  b: [line("M580 250 L580 790"), bowlL(685, 105)],
  c: [line("M770 565 C720 490 575 495 562 625 C550 765 705 825 775 745")],
  d: [bowlR(655, 105), line("M760 250 L760 790")],
  e: [line("M565 655 L770 655 C770 520 580 495 565 630 C550 775 700 825 770 750")],
  f: [line("M760 290 C730 235 650 240 650 320 L650 790"), line("M575 520 L740 520")],
  g: [bowlR(660, 105), line("M765 520 L765 880 C765 985 600 985 575 900")],
  h: [line("M580 250 L580 790"), line("M580 620 C600 515 760 500 760 620 L760 790")],
  i: [line("M670 520 L670 790"), dot(670, 410)],
  j: [line("M700 520 L700 880 C700 970 600 975 565 910"), dot(700, 410)],
  k: [line("M590 250 L590 790"), line("M760 520 L590 690"), line("M650 630 L770 790")],
  l: [line("M670 250 L670 790")],
  m: [line("M550 790 L550 520"), line("M550 600 C560 505 665 505 665 600 L665 790"), line("M665 600 C675 505 780 505 780 600 L780 790")],
  n: [line("M580 790 L580 520"), line("M580 610 C600 510 760 500 760 620 L760 790")],
  o: [bowl(670, 115)],
  p: [line("M580 520 L580 950"), bowlL(685, 105)],
  q: [bowlR(655, 105), line("M760 520 L760 950")],
  r: [line("M600 790 L600 520"), line("M600 620 C620 530 700 505 760 540")],
  s: [line("M760 565 C730 495 580 500 585 580 C590 650 760 640 765 715 C770 805 600 815 565 750")],
  t: [line("M670 300 L670 730 C670 805 740 805 770 770"), line("M590 520 L760 520")],
  u: [line("M580 520 L580 680 C580 825 760 825 760 680"), line("M760 520 L760 790")],
  v: [line("M570 520 L670 790 L770 520")],
  w: [line("M545 520 L605 790 L670 600 L735 790 L795 520")],
  x: [line("M575 520 L765 790"), line("M765 520 L575 790")],
  y: [line("M570 520 L670 760"), line("M770 520 L640 885 C620 945 590 955 555 940")],
  z: [line("M575 520 L765 520 L575 790 L765 790")],
};

// Pictures that aren't one of the animals, drawn on the same 1000 x 1000 paper.
const OBJECTS = {
  apple: [
    `<path d="M500 300 C380 220 180 260 180 480 C180 700 330 860 430 860 C470 860 480 840 500 840 C520 840 530 860 570 860 C670 860 820 700 820 480 C820 260 620 220 500 300 Z"/>`,
    `<path class="line" d="M500 300 Q500 200 540 150"/>`,
    `<path d="M520 230 Q600 130 700 170 Q620 270 520 230 Z"/>`,
  ],
  icecream: [
    `<circle cx="500" cy="380" r="200"/>`,
    `<path d="M320 480 L500 920 L680 480 Z"/>`,
    `<path class="line" d="M400 560 L585 650 M605 560 L455 800 M370 640 L540 820"/>`,
  ],
  kite: [
    `<path class="line" d="M500 760 Q400 840 500 900 Q600 960 520 990"/>`,
    `<path d="M500 80 L760 400 L500 760 L240 400 Z"/>`,
    `<path class="line" d="M500 80 L500 760 M240 400 L760 400"/>`,
  ],
  moon: [
    `<path d="M640 120 C360 150 230 380 280 580 C340 800 590 900 780 790 C540 780 410 620 430 450 C450 290 540 190 640 120 Z"/>`,
    `<circle class="dot" cx="760" cy="300" r="26"/>`,
    `<circle class="dot" cx="690" cy="470" r="18"/>`,
  ],
  nest: [
    `<ellipse cx="380" cy="500" rx="95" ry="125"/>`,
    `<ellipse cx="620" cy="500" rx="95" ry="125"/>`,
    `<ellipse cx="500" cy="460" rx="95" ry="125"/>`,
    `<path d="M130 540 C160 820 840 820 870 540 Z"/>`,
    `<path class="line" d="M190 620 Q500 700 810 620 M250 710 Q500 770 750 710"/>`,
  ],
  crown: [
    `<path d="M170 780 L170 350 L340 540 L500 260 L660 540 L830 350 L830 780 Z"/>`,
    `<path class="line" d="M170 670 L830 670"/>`,
    `<circle cx="170" cy="310" r="40"/>`,
    `<circle cx="500" cy="220" r="40"/>`,
    `<circle cx="830" cy="310" r="40"/>`,
    `<circle class="dot" cx="500" cy="590" r="30"/>`,
  ],
  rainbow: [
    `<path class="line" d="M110 760 C110 240 890 240 890 760"/>`,
    `<path class="line" d="M200 760 C200 330 800 330 800 760"/>`,
    `<path class="line" d="M290 760 C290 420 710 420 710 760"/>`,
    `<path d="M70 800 C40 720 140 680 180 720 C220 670 320 700 300 790 Z"/>`,
    `<path d="M700 800 C680 710 780 670 820 720 C860 680 960 720 930 800 Z"/>`,
  ],
  umbrella: [
    `<path class="line" d="M500 500 L500 820 Q500 900 420 900 Q360 900 360 840"/>`,
    `<path d="M110 520 C110 150 890 150 890 520 Q792 455 695 520 Q597 455 500 520 Q403 455 305 520 Q208 455 110 520 Z"/>`,
    `<path class="line" d="M500 200 L500 120"/>`,
  ],
  volcano: [
    `<circle cx="440" cy="220" r="70"/>`,
    `<circle cx="570" cy="150" r="85"/>`,
    `<path d="M110 880 L380 380 L620 380 L890 880 Z"/>`,
    `<path class="line" d="M380 380 Q500 440 620 380 M440 405 L410 560 M560 410 L600 520"/>`,
  ],
  xylophone: [
    `<path class="line" d="M120 400 L860 520 M120 700 L860 610"/>`,
    `<path d="M150 250 L260 250 L260 820 L150 820 Z"/>`,
    `<path d="M300 300 L410 300 L410 770 L300 770 Z"/>`,
    `<path d="M450 350 L560 350 L560 720 L450 720 Z"/>`,
    `<path d="M600 400 L710 400 L710 670 L600 670 Z"/>`,
    `<path d="M750 450 L860 450 L860 630 L750 630 Z"/>`,
    `<path class="line" d="M640 300 L840 130"/>`,
    `<circle cx="870" cy="105" r="45"/>`,
  ],
  yoyo: [
    `<path class="line" d="M500 600 L500 90"/>`,
    `<circle cx="500" cy="60" r="32"/>`,
    `<circle cx="500" cy="610" r="270"/>`,
    `<circle cx="500" cy="610" r="95"/>`,
  ],
};

const WORDS = {
  A: "apple", B: "bee", C: "cat", D: "dog", E: "elephant", F: "fish", G: "giraffe",
  H: "horse", I: "icecream", J: "jellyfish", K: "kite", L: "lion", M: "moon", N: "nest",
  O: "owl", P: "pig", Q: "crown", R: "rainbow", S: "sheep", T: "turtle", U: "umbrella",
  V: "volcano", W: "whale", X: "xylophone", Y: "yoyo", Z: "zebra",
};
const SAID = { icecream: "ice cream", crown: "queen", yoyo: "yo-yo" };
const TINTS = ["#ffe3c2", "#dff2cc", "#cdeefd", "#ffe7a3", "#e2e3f3", "#ffe0cc", "#dfe8ff", "#ffd9e8"];

const picShapes = (key) => OBJECTS[key] || (ANIMALS.find((a) => a.id === key) || { shapes: [] }).shapes;
const pic = (key) => `<g class="pic" transform="translate(775 15) scale(0.2)">${picShapes(key).join("")}</g>`;
const title = (word) => word[0].toUpperCase() + word.slice(1);

export const LETTERS = Object.keys(CAPITAL).map((L, n) => {
  const said = SAID[WORDS[L]] || WORDS[L];
  return {
    id: `letter${L.toLowerCase()}`,
    name: `${L} for ${title(said)}`,
    say: `${L} is for ${said}.`,
    tint: TINTS[n % TINTS.length],
    abc: true,
    shapes: [RULES, ...CAPITAL[L], ...SMALL[L.toLowerCase()], pic(WORDS[L])],
  };
});

// ---------- Numbers ----------

const DIGITS = {
  0: [line("M270 250 C100 250 100 790 270 790 C440 790 440 250 270 250 Z")],
  1: [line("M190 340 L290 250 L290 790"), line("M180 790 L400 790")],
  2: [line("M140 360 C160 230 410 220 410 380 C410 500 250 580 140 790 L420 790")],
  3: [line("M150 320 C200 220 410 230 400 370 C395 470 300 510 240 510 C320 510 420 540 420 650 C420 820 180 810 130 720")],
  4: [line("M350 790 L350 250 L120 610 L430 610")],
  5: [line("M410 250 L170 250 L150 500 C220 450 420 440 420 630 C420 820 190 810 130 720")],
  6: [line("M390 290 C250 210 130 350 130 560 C130 730 210 790 280 790 C370 790 420 720 420 640 C420 550 360 490 280 490 C210 490 140 540 130 600")],
  7: [line("M120 250 L420 250 L220 790")],
  8: [line("M270 510 C140 510 150 250 270 250 C390 250 400 510 270 510 C110 510 120 790 270 790 C420 790 430 510 270 510 Z")],
  9: [line("M410 400 C400 300 340 250 270 250 C190 250 130 310 130 390 C130 470 190 530 270 530 C340 530 410 480 410 400 L410 650 C410 780 300 800 220 790 C180 785 150 760 140 740")],
  10: [line("M110 330 L190 250 L190 790"), line("M350 250 C210 250 210 790 350 790 C490 790 490 250 350 250 Z")],
};

// Things to count, each drawn around (x, y) with radius r.
const f = (v) => Math.round(v);
const THINGS = {
  star: (x, y, r) => {
    const p = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const k = i % 2 ? r * 0.45 : r;
      p.push(`${f(x + k * Math.cos(a))} ${f(y + k * Math.sin(a))}`);
    }
    return [`<path d="M${p.join(" L")} Z"/>`];
  },
  heart: (x, y, r) => [`<path d="M${x} ${f(y + r * 0.9)} C${f(x - r * 0.4)} ${f(y + r * 0.55)} ${f(x - r)} ${f(y + r * 0.1)} ${f(x - r)} ${f(y - r * 0.35)} C${f(x - r)} ${f(y - r * 0.95)} ${f(x - r * 0.15)} ${f(y - r * 0.95)} ${x} ${f(y - r * 0.4)} C${f(x + r * 0.15)} ${f(y - r * 0.95)} ${f(x + r)} ${f(y - r * 0.95)} ${f(x + r)} ${f(y - r * 0.35)} C${f(x + r)} ${f(y + r * 0.1)} ${f(x + r * 0.4)} ${f(y + r * 0.55)} ${x} ${f(y + r * 0.9)} Z"/>`],
  balloon: (x, y, r) => [
    `<path class="line" d="M${x} ${f(y + r * 0.55)} Q${f(x - r * 0.2)} ${f(y + r * 0.8)} ${x} ${f(y + r * 1.05)}"/>`,
    `<path d="M${x} ${f(y + r * 0.55)} C${f(x - r * 0.95)} ${f(y + r * 0.3)} ${f(x - r * 0.8)} ${f(y - r)} ${x} ${f(y - r)} C${f(x + r * 0.8)} ${f(y - r)} ${f(x + r * 0.95)} ${f(y + r * 0.3)} ${x} ${f(y + r * 0.55)} Z"/>`,
  ],
  apple: (x, y, r) => [
    `<path d="M${x} ${f(y - r * 0.6)} C${f(x - r * 0.5)} ${f(y - r)} ${f(x - r)} ${f(y - r * 0.6)} ${f(x - r * 0.85)} ${f(y + r * 0.1)} C${f(x - r * 0.75)} ${f(y + r * 0.7)} ${f(x - r * 0.3)} ${f(y + r * 0.95)} ${x} ${f(y + r * 0.8)} C${f(x + r * 0.3)} ${f(y + r * 0.95)} ${f(x + r * 0.75)} ${f(y + r * 0.7)} ${f(x + r * 0.85)} ${f(y + r * 0.1)} C${f(x + r)} ${f(y - r * 0.6)} ${f(x + r * 0.5)} ${f(y - r)} ${x} ${f(y - r * 0.6)} Z"/>`,
    `<path class="line" d="M${x} ${f(y - r * 0.6)} Q${x} ${f(y - r)} ${f(x + r * 0.25)} ${f(y - r * 1.05)}"/>`,
  ],
  fish: (x, y, r) => [
    `<path d="M${f(x + r * 0.45)} ${y} L${f(x + r)} ${f(y - r * 0.45)} L${f(x + r)} ${f(y + r * 0.45)} Z"/>`,
    `<path d="M${f(x - r)} ${y} C${f(x - r * 0.55)} ${f(y - r * 0.95)} ${f(x + r * 0.3)} ${f(y - r * 0.9)} ${f(x + r * 0.55)} ${y} C${f(x + r * 0.3)} ${f(y + r * 0.9)} ${f(x - r * 0.55)} ${f(y + r * 0.95)} ${f(x - r)} ${y} Z"/>`,
    `<circle class="dot" cx="${f(x - r * 0.5)}" cy="${f(y - r * 0.08)}" r="${f(Math.max(10, r * 0.1))}"/>`,
  ],
};
const COUNT = [
  null,
  ["star", "star", "stars"], ["heart", "heart", "hearts"], ["balloon", "balloon", "balloons"],
  ["apple", "apple", "apples"], ["fish", "fish", "fish"], ["star", "star", "stars"],
  ["heart", "heart", "hearts"], ["balloon", "balloon", "balloons"], ["apple", "apple", "apples"],
  ["fish", "fish", "fish"],
];
const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

// n things in neat rows on the right half of the paper (x 500-960, y 230-850).
function countShapes(n) {
  const [thing] = COUNT[n];
  const cols = n === 1 ? 1 : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const cw = 460 / cols;
  const ch = 620 / rows;
  const r = Math.min(cw, ch) * 0.4;
  const out = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols; // centre a short last row
    const col = i % cols;
    const x = 500 + (cols - inRow) * cw / 2 + cw * (col + 0.5);
    const y = 230 + ch * (row + 0.5);
    out.push(...THINGS[thing](f(x), f(y), r));
  }
  return out;
}

export const NUMBERS = Object.keys(DIGITS).map(Number).sort((a, b) => a - b).map((n) => {
  const word = NUMBER_WORDS[n];
  const things = n ? `${word} ${COUNT[n][n === 1 ? 1 : 2]}` : "An empty bowl";
  return {
    id: `number${word.toLowerCase()}`,
    name: `${n} · ${word}`,
    say: `${word}. ${things}.`,
    tint: TINTS[(n + 3) % TINTS.length],
    abc: true,
    shapes: n
      ? [...DIGITS[n], ...countShapes(n)]
      : [...DIGITS[0], `<path d="M540 520 C550 760 900 760 910 520 Z"/>`, `<ellipse cx="725" cy="520" rx="185" ry="45"/>`, `<path d="M665 698 L650 750 L800 750 L785 698"/>`],
  };
});

// Home screen tiles for the two groups.
export const LETTER_GROUPS = [
  {
    id: "abc",
    name: "Alphabets",
    tint: "#ffd9e8",
    animals: LETTERS.map((l) => l.id),
    shapes: [
      line("M90 700 L190 300 L290 700 M130 560 L250 560"),
      line("M370 700 L370 300 L465 300 Q555 300 555 395 Q555 490 465 490 L370 490 M465 490 Q580 490 580 595 Q580 700 465 700 L370 700"),
      line("M890 380 C850 290 720 280 675 380 C630 470 640 600 690 660 C750 730 860 710 900 630"),
    ],
  },
  {
    id: "numbers",
    name: "Numbers",
    tint: "#fff1b8",
    animals: NUMBERS.map((x) => x.id),
    shapes: [
      line("M150 380 L230 300 L230 700"),
      line("M380 380 C400 270 590 270 590 400 C590 500 470 560 380 700 L600 700"),
      line("M690 340 C730 270 880 280 875 380 C870 450 810 490 760 490 C830 490 890 520 890 600 C890 720 720 720 680 650"),
    ],
  },
];
