import sharp from "sharp";
import { readFileSync } from "node:fs";
for (const n of [192, 512])
  await sharp(
    Buffer.from(
      readFileSync("public/mark.svg", "utf8").replace(
        "0 0 40 40",
        "-6 -6 52 52",
      ),
    ),
  )
    .resize(n)
    .flatten({ background: "#fff8e9" })
    .png()
    .toFile("public/" + n + ".png");
let seed = 9;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let s =
  '<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="480" viewBox="0 0 1200 240"><defs>';
for (const [id, a, b] of [
  ["sky", "#f9e4c5", "#ffcf96"],
  ["lake", "#ffdaa7", "#97b0a0"],
  ["hill", "#668a78", "#a4ac89"],
])
  s +=
    '<linearGradient id="' +
    id +
    '" x2="0" y2="1"><stop stop-color="' +
    a +
    '"/><stop offset="1" stop-color="' +
    b +
    '"/></linearGradient>';
s +=
  '</defs><path fill="url(#sky)" d="M0 0h1200v240H0z"/><circle cx="886" cy="92" r="51" fill="#fff4ca"/><circle cx="886" cy="92" r="46" fill="#ff9961"/>';
for (let i = 0; i < 40; i++)
  s +=
    '<ellipse fill="#fff3d6" opacity=".44" cx="' +
    rand() * 1200 +
    '" cy="' +
    (rand() * 80 + 20) +
    '" rx="' +
    (5 + rand() * 100) +
    '" ry="' +
    rand() * 2 +
    '"/>';
function trees(x, y, h, c) {
  s += '<path fill="' + c + '" d="M' + x + " " + (y - h);
  for (let i = 1; i <= 7; i++)
    s +=
      " l" +
      h * (0.04 + i * 0.012) +
      " " +
      h * 0.16 +
      " l-" +
      h * (0.03 + i * 0.012) +
      " -" +
      h * 0.018;
  s += "h-" + h * 0.14;
  for (let i = 7; i > 0; i--)
    s +=
      " l-" +
      h * (0.03 + i * 0.012) +
      " " +
      h * 0.018 +
      " l" +
      h * (0.04 + i * 0.012) +
      " -" +
      h * 0.16;
  s += 'z"/>';
}
function ridge(points, color, base, h = 0) {
  let d = "";
  for (let i = 0; i < points.length - 1; i++) {
    let [x, y] = points[i],
      [u, v] = points[i + 1];
    for (; x < u; x += 2) {
      let z =
        y +
        ((v - y) * (x - points[i][0])) / (u - points[i][0]) +
        Math.sin(x * 0.14) * 1.25 +
        rand() * 2;
      d += (d ? "L" : "M") + x + " " + z;
      if (h && rand() > 0.24) trees(x, z + 3, 4 + rand() * h, color);
    }
  }
  s +=
    '<path fill="' +
    color +
    '" d="' +
    d +
    "L" +
    points.at(-1)[0] +
    " " +
    base +
    "H" +
    points[0][0] +
    'Z"/>';
}
ridge(
  [
    [0, 90],
    [520, 66],
    [590, 111],
    [718, 53],
    [758, 84],
    [793, 70],
    [890, 129],
    [990, 65],
    [1010, 75],
    [1150, 15],
    [1204, 55],
  ],
  "#efb782",
  164,
);
ridge(
  [
    [0, 60],
    [468, 65],
    [656, 120],
    [740, 89],
    [834, 128],
    [898, 144],
    [960, 107],
    [986, 105],
    [1050, 64],
    [1104, 90],
    [1204, 33],
  ],
  "#d09675",
  164,
);
ridge(
  [
    [0, 110],
    [540, 86],
    [670, 134],
    [757, 122],
    [851, 152],
    [946, 131],
    [1080, 94],
    [1204, 35],
  ],
  "url(#hill)",
  164,
);
ridge(
  [
    [815, 164],
    [936, 148],
    [1050, 108],
    [1120, 109],
    [1204, 60],
  ],
  "#517566",
  164,
  10,
);
s += '<path fill="url(#lake)" d="M0 163h1200v80H0z"/>';
for (let i = 0; i < 280; i++)
  s +=
    '<rect fill="#fff4ca" opacity="' +
    (i % 2 ? 0.58 : 0.24) +
    '" x="' +
    (i % 2 ? 868 + rand() * 36 : rand() * 1200) +
    '" y="' +
    (164 + rand() * 80) +
    '" width="' +
    rand() * 32 +
    '" height="' +
    rand() * 2 +
    '"/>';
ridge(
  [
    [0, 90],
    [480, 87],
    [550, 101],
    [627, 127],
    [715, 144],
    [790, 173],
    [822, 178],
  ],
  "#557967",
  180,
  12,
);
ridge(
  [
    [911, 202],
    [1002, 186],
    [1080, 151],
    [1148, 124],
    [1204, 95],
  ],
  "#31594e",
  205,
  25,
);
ridge(
  [
    [0, 75],
    [485, 120],
    [555, 152],
    [645, 176],
    [735, 213],
    [790, 229],
  ],
  "#325c50",
  232,
  32,
);
ridge(
  [
    [915, 246],
    [1050, 212],
    [1115, 189],
    [1204, 153],
  ],
  "#193f38",
  246,
  45,
);
for (let i = 0; i < 24; i++)
  trees(1080 + rand() * 122, 210, 30 + rand() * 124, "#193f38");
for (let i = 0; i < 20; i++)
  trees(500 + rand() * 150, 214, 28 + rand() * 90, "#325c50");
for (const [x, y, k] of [
  [790, 39, 1],
  [817, 53, 0.6],
  [764, 47, 0.65],
  [964, 33, 0.8],
  [981, 26, 0.46],
])
  s +=
    '<path transform="translate(' +
    x +
    " " +
    y +
    ") scale(" +
    k +
    ')" d="M-10 -3 Q-4 -4 0 2 Q4 -4 10 -3" fill="none" stroke="#644e3d" stroke-width="1.8"/>';
const { data, info } = await sharp(Buffer.from(s + "</svg>"))
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 3) {
  let noise = (rand() - 0.5) * 18;
  for (let j = 0; j < 3; j++)
    data[i + j] = Math.max(0, Math.min(255, data[i + j] + noise));
}
await sharp(data, { raw: info })
  .webp({ quality: 91 })
  .toFile("public/dawn.webp");
