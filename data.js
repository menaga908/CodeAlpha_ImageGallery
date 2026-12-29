// Add or edit photos here. For your own images use: full: "images/pic.jpg", thumb: "images/pic.jpg"
// Format: [title, category, tags, width, height, seed]
const PHOTOS = [
  ["Misty hills",      "nature",  ["mountain", "fog"],     1200, 1500, "hills"],
  ["Downtown lights",  "city",    ["night", "skyline"],    1200,  800, "downtown"],
  ["Curious fox",      "animals", ["wild", "fox"],         1200, 1400, "fox"],
  ["Fresh pasta",      "food",    ["italian", "dinner"],   1200, 1100, "pasta"],
  ["Forest path",      "nature",  ["trees", "walk"],       1200, 1600, "forest"],
  ["Rooftop view",     "city",    ["roof", "sunset"],      1200,  850, "rooftop"],
  ["Sleepy cat",       "animals", ["pet", "cat"],          1200, 1300, "cat"],
  ["Berry tart",       "food",    ["dessert", "sweet"],    1200,  900, "tart"],
  ["Lake sunrise",     "nature",  ["water", "morning"],    1200,  800, "lake"],
  ["Old town street",  "city",    ["travel", "street"],    1200, 1500, "oldtown"],
  ["Golden retriever", "animals", ["pet", "dog"],          1200, 1100, "dog"],
  ["Street tacos",     "food",    ["mexican", "lunch"],    1200, 1350, "tacos"],
  ["Desert dunes",     "nature",  ["sand", "sun"],         1200,  850, "dunes"],
  ["Bridge at dusk",   "city",    ["bridge", "river"],     1200, 1000, "bridge"],
  ["Snowy owl",        "animals", ["bird", "winter"],      1200, 1450, "owl"],
  ["Citrus bowl",      "food",    ["fruit", "healthy"],    1200,  950, "citrus"],
].map(([title, category, tags, w, h, seed], i) => ({
  id: "p" + (i + 1), title, category, tags, w, h,
  thumb: `https://picsum.photos/seed/${seed}/480/${Math.round(h * 0.4)}`,
  full:  `https://picsum.photos/seed/${seed}/${w}/${h}`,
}));