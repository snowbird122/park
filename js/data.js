// Everything you can build, what it costs and what it does. No drawing code here.
export const CELL = 4, GW = 57, GH = 49, CX = 28, CZ = 32; // the park is a grid of 4 m squares
export const OLD = [37, 33, 18, 16], OX = CX - 18, OZ = CZ - 16; // the first park size: saves from then move over by OX, OZ squares
export const XMAX = (CX + 0.5) * CELL, ZMIN = -(CZ + 0.5) * CELL, ZMAX = (GH - CZ - 0.5) * CELL; // the fence, in metres
export const GATE = [CX, GH - 1];
export const wx = cx => (cx - CX) * CELL, wz = cz => (cz - CZ) * CELL;
export const cellX = x => Math.round(x / CELL) + CX, cellZ = z => Math.round(z / CELL) + CZ;
export const DAY = 120; // seconds in a park day
export const hour = clock => 9 + clock / DAY * 13; // the park is open from 9 in the morning to 10 at night
export const dusk = clock => { const f = clock / DAY; return f > 0.97 ? (1 - f) / 0.03 : f < 0.6 ? 0 : Math.min(1, (f - 0.6) / 0.12); }; // 0 by day, 1 in the dark
export const SHOW = { len: 22, cost: 150 }; // a fireworks show: seconds, dollars

// w,d: size in squares. h: height in metres. fun / thrill / sick: 0 to 10. upkeep: per day.
export const ITEMS = {
  path: { cat: 'path', name: 'Path', cost: 10, w: 1, d: 1, h: 3.4, tip: 'Hold A and walk to lay it. Guests only walk on paths.' },

  slide: { cat: 'ride', name: 'Spiral Slide', cost: 700, w: 2, d: 2, h: 13, cap: 8, time: 13, fun: 3, thrill: 1.5, sick: 0.3, price: 3, upkeep: 35, tip: 'Cheap and fun. Good first ride.' },
  carousel: { cat: 'ride', name: 'Carousel', cost: 1500, w: 3, d: 3, h: 9, cap: 16, time: 24, fun: 4, thrill: 1, sick: 0.5, price: 5, upkeep: 60, tip: 'Gentle. Nearly everyone likes it.' },
  teacups: { cat: 'ride', name: 'Twirly Teacups', cost: 1800, w: 3, d: 3, h: 4, cap: 16, time: 22, fun: 4.6, thrill: 3.5, sick: 4, price: 5, upkeep: 70, tip: 'Spinny! Some guests will feel sick.' },
  swings: { cat: 'ride', name: 'Sky Swings', cost: 2600, w: 3, d: 3, h: 15, cap: 16, time: 26, fun: 5.5, thrill: 5, sick: 2, price: 6, upkeep: 100, tip: 'Swing out over the park.' },
  ship: { cat: 'ride', name: 'Swinging Ship', cost: 3200, w: 4, d: 2, h: 16, cap: 20, time: 28, fun: 6, thrill: 6.5, sick: 3.5, price: 8, upkeep: 130, tip: 'A real thrill for brave guests.' },
  wheel: { cat: 'ride', name: 'Ferris Wheel', cost: 3800, w: 5, d: 2, h: 24, cap: 24, time: 42, fun: 5.6, thrill: 1.5, sick: 0, price: 7, upkeep: 110, tip: 'Calm, with the best view in the park.' },
  drop: { cat: 'ride', name: 'Drop Tower', cost: 4200, w: 2, d: 2, h: 29, cap: 12, time: 20, fun: 7, thrill: 8.5, sick: 2.5, price: 9, upkeep: 160, tip: 'Up slowly. Down very quickly.' },
  // Surprises. star: the park rating that earns it. stick: how many stickers earn it.
  haunt: { cat: 'ride', name: 'Haunted House', cost: 4500, w: 4, d: 3, h: 11, cap: 12, time: 28, fun: 6.4, thrill: 5, sick: 0.5, price: 8, upkeep: 130, star: 2.5, tip: 'Pumpkin cars, silly ghosts. In one door and out the other.' },
  flume: { cat: 'ride', name: 'Log Flume', cost: 5600, w: 5, d: 4, h: 11, cap: 16, time: 30, fun: 7.2, thrill: 6, sick: 1, price: 9, upkeep: 160, star: 3.5, tip: 'Up the hill in a log, then one big splash.' },
  train: { cat: 'ride', name: 'Little Train', cost: 5000, w: 6, d: 4, h: 6, cap: 16, time: 36, fun: 5.8, thrill: 1, sick: 0, price: 7, upkeep: 110, star: 4, tip: 'Twice around the village and through the tunnel. Everyone fits in.' },
  coaster: { cat: 'ride', name: 'Roller Coaster', cost: 1200, w: 6, d: 2, h: 7.5, cap: 12, time: 0, fun: 5, thrill: 5, sick: 2, price: 8, upkeep: 50, tip: 'Place the station, then pick a ready-made coaster or draw your own track.' },

  burgers: { cat: 'shop', name: 'Burgers', cost: 500, w: 1, d: 1, h: 6, need: 'hunger', price: 8, stock: 2, upkeep: 25, tip: 'Fixes hungry guests.' },
  drinks: { cat: 'shop', name: 'Drinks', cost: 350, w: 1, d: 1, h: 6, need: 'thirst', price: 4, stock: 0.7, upkeep: 20, tip: 'Fixes thirsty guests. Then they need restrooms...' },
  icecream: { cat: 'shop', name: 'Ice Cream', cost: 400, w: 1, d: 1, h: 6, need: 'treat', price: 5, stock: 1, upkeep: 20, tip: 'A happy little treat.' },
  floss: { cat: 'shop', name: 'Cotton Candy', cost: 450, w: 1, d: 1, h: 6, need: 'treat', price: 6, stock: 0.8, upkeep: 20, star: 2, tip: 'Pink, fluffy and mostly air. A very good treat.' },
  pizza: { cat: 'shop', name: 'Pizza', cost: 700, w: 1, d: 1, h: 6, need: 'hunger', price: 10, stock: 2.5, upkeep: 30, star: 3, tip: 'Fixes hungry guests, and they pay more than for a burger.' },
  toilets: { cat: 'shop', name: 'Restrooms', cost: 300, w: 1, d: 1, h: 5, need: 'loo', price: 0, stock: 0, upkeep: 20, tip: 'Free makes guests happiest.' },
  balloons: { cat: 'shop', name: 'Balloons', cost: 450, w: 1, d: 1, h: 6, need: 'gift', price: 7, stock: 1, upkeep: 20, tip: 'Happy guests buy one and carry it around.' },

  tree: { cat: 'nature', name: 'Round Tree', cost: 20, w: 1, d: 1, h: 5.5, pretty: 1, tip: 'Pretty spots make guests happier and rides more exciting.' },
  pine: { cat: 'nature', name: 'Pine Tree', cost: 20, w: 1, d: 1, h: 6.5, pretty: 1, tip: 'Pretty spots make guests happier and rides more exciting.' },
  blossom: { cat: 'nature', name: 'Blossom Tree', cost: 35, w: 1, d: 1, h: 5.5, pretty: 1.5, tip: 'Pink and lovely.' },
  flowers: { cat: 'nature', name: 'Flower Bed', cost: 15, w: 1, d: 1, h: 1, pretty: 1, tip: 'Lots of color for not much money.' },
  hedge: { cat: 'nature', name: 'Bunny Hedge', cost: 60, w: 1, d: 1, h: 3.5, pretty: 2, tip: 'Clipped into a bunny, with great care.' },
  bench: { cat: 'nature', name: 'Bench', cost: 20, w: 1, d: 1, h: 1.5, pretty: 0.4, near: true, tip: 'By a path, it helps tired guests stay longer.' },
  bin: { cat: 'nature', name: 'Trash Can', cost: 20, w: 1, d: 1, h: 1.5, pretty: 0, near: true, tip: 'By a path near food, it stops most litter.' },
  lamp: { cat: 'nature', name: 'Lamp', cost: 20, w: 1, d: 1, h: 4, pretty: 0.6, tip: 'A nice old-fashioned lamp.' },
  gnome: { cat: 'nature', name: 'Giant Gnome', cost: 150, w: 1, d: 1, h: 6, pretty: 3, tip: 'He is watching over your park.' },
  fountain: { cat: 'nature', name: 'Fountain', cost: 280, w: 2, d: 2, h: 4, pretty: 4, tip: 'The heart of a good square.' },
  windmill: { cat: 'nature', name: 'Windmill', cost: 220, w: 2, d: 2, h: 10, pretty: 4.5, star: 1.5, tip: 'You can see it from all over the park.' },
  pond: { cat: 'nature', name: 'Duck Pond', cost: 320, w: 3, d: 2, h: 2, pretty: 6, star: 2.5, tip: 'Lily pads and a family of ducks.' },
  dino: { cat: 'nature', name: 'Dino Hedge', cost: 400, w: 3, d: 2, h: 8, pretty: 7, star: 3.5, tip: 'It took a very long time to clip.' },
  rockets: { cat: 'nature', name: 'Fireworks Stage', cost: 800, w: 2, d: 2, h: 4, pretty: 2, tip: 'After dark, walk up to it together and put on a show. One show a night.' },
  castle: { cat: 'nature', name: 'Fairy Castle', cost: 2000, w: 4, d: 3, h: 17, pretty: 16, star: 4.5, tip: 'The pride of a five star park.' },
  goldbun: { cat: 'nature', name: 'Golden Bunny', cost: 150, w: 1, d: 1, h: 5, pretty: 4, stick: 8, tip: 'You earned this one with your stickers.' },
  rainbow: { cat: 'nature', name: 'Rainbow', cost: 250, w: 3, d: 1, h: 7, pretty: 6, stick: 16, tip: 'You earned this one with your stickers.' },
  statue: { cat: 'nature', name: 'Golden Builders', cost: 400, w: 2, d: 2, h: 7, pretty: 10, stick: 24, tip: 'A statue of the two best builders ever. You filled the whole sticker book!' },
};
for (const k in ITEMS) ITEMS[k].id = k;
export const TABS = [['ride', 'Rides'], ['path', 'Paths'], ['shop', 'Food & shops'], ['nature', 'Pretty things']];
export const RIDE_TYPES = Object.keys(ITEMS).filter(k => ITEMS[k].cat === 'ride');

export const LOAN_START = 15000, LOAN_MAX = 30000, LOAN_STEP = 1000, INTEREST = 0.01, RENT = 150, FREE_DAYS = 3; // interest and land rent, per day. No interest for the first few days
export const STAFF = { cleaner: { name: 'Cleaner', wage: 60, tip: 'Sweeps up litter' }, mechanic: { name: 'Mechanic', wage: 90, tip: 'Fixes broken rides' } };
export const RED_TIME = 120; // seconds the bank gives you once you are out of cash
export const MAX_GUESTS = 450;

export const NAMES = 'Ada Alfie Amir Anya Archie Aria Ash Bea Ben Billie Bo Callum Cass Chloe Cleo Dana Dev Dot Eddie Elsie Ezra Faye Felix Finn Flo Frankie Gus Hana Hugo Ida Iris Ivy Jack Jada Jo Juno Kai Kit Lena Leo Lily Lou Luca Maya Mia Milo Nell Nico Noor Olive Omar Otis Pearl Pia Poppy Priya Quinn Rafi Remy Rosa Ruby Sam Sasha Sid Sol Suki Tess Theo Toby Uma Vera Wes Will Yara Zack Zoe'.split(' ');
export const COASTER_NAMES = [['Wobbly', 'Thunder', 'Screaming', 'Giddy', 'Runaway', 'Golden', 'Rattling', 'Cosmic', 'Flying', 'Dizzy', 'Mighty', 'Moonlight', 'Bonkers', 'Velvet', 'Turbo'], ['Goose', 'Comet', 'Badger', 'Noodle', 'Kettle', 'Otter', 'Pickle', 'Dragonfly', 'Marmot', 'Biscuit', 'Hornet', 'Teapot', 'Llama', 'Rocket', 'Weasel']];
export const PAINT = [[0xff5a4e, 0xffc23d], [0x3f8cff, 0xffffff], [0x9b6bd6, 0x8fe06a], [0xff7eb0, 0x3fb7c9], [0x2f3550, 0xff9240], [0x3fae5a, 0xffe082], [0xf7f4ff, 0xff5a4e], [0xffc23d, 0x5a55e0], [0x3fb7c9, 0xfff0a0], [0x8a4a2a, 0xffdca0]];
export const FIRST = ['Royal', 'Magic', 'Lucky', "Grandma's", 'Giggly', 'Super', 'Moonlight', "Captain's", 'Jolly', 'Golden', 'Happy', 'Tiny', 'Famous', 'Wild', 'Dreamy']; // ready-made names: one of these and what it is
export const NAME_LEN = 18;

export const TOP = 2, LIFT = 0.25; // upgrades: how many each ride and stall can have, and how much more fun each makes a ride
// Small steps that teach the game and pay a little.
export const GOALS = [
  { id: 'ride', text: 'Build a ride that touches a path', pay: 200, done: p => p.list.some(b => b.it.cat === 'ride' && b.ent && b.open) },
  { id: 'drink', text: 'Build a Drinks stall', pay: 150, done: p => p.has('drinks') },
  { id: 'food', text: 'Build a Burgers stall', pay: 150, done: p => p.has('burgers') },
  { id: 'loo', text: 'Build some Restrooms', pay: 150, done: p => p.has('toilets') },
  { id: 'helper', text: 'Do 5 little jobs for your guests', pay: 250, done: p => p.flags.jobs >= 5 },
  { id: 'g40', text: 'Have 40 guests in the park', pay: 400, done: p => p.guests.length >= 40 },
  { id: 'together', text: 'Go on a ride yourselves', pay: 250, done: p => p.flags.rode },
  { id: 'pretty', text: 'Place 15 pretty things', pay: 300, done: p => p.list.filter(b => !b.wild && b.it.pretty).length >= 15 },
  { id: 'r3', text: 'Reach 3 stars', pay: 800, done: p => p.rating >= 60 },
  { id: 'up1', text: 'Upgrade a ride or a stall', pay: 300, done: p => p.list.some(b => b.lv) },
  { id: 'coaster', text: 'Build a roller coaster. A little one counts!', pay: 1000, done: p => p.list.some(b => b.type === 'coaster' && b.open) },
  { id: 'show', text: 'Build a Fireworks Stage and put on a show after dark', pay: 1000, done: p => p.flags.shows > 0 },
  { id: 'g150', text: 'Have 150 guests in the park', pay: 1200, done: p => p.guests.length >= 150 },
  { id: 'helper2', text: 'Do 40 little jobs for your guests', pay: 800, done: p => p.flags.jobs >= 40 },
  { id: 'two', text: 'Run two roller coasters', pay: 1500, done: p => p.list.filter(b => b.type === 'coaster' && b.open).length >= 2 },
  { id: 'loan', text: 'Pay back the whole loan', pay: 2000, done: p => p.loan <= 0 },
  { id: 'up3', text: 'Give 3 rides or stalls all 3 stars', pay: 2500, done: p => p.list.filter(b => b.lv >= TOP).length >= 3 },
  { id: 'r4', text: 'Reach 4 stars', pay: 2500, done: p => p.rating >= 80 },
  { id: 'g300', text: 'Have 300 guests in the park', pay: 3000, done: p => p.guests.length >= 300 },
];

// Ready-made coaster shapes: [metres, turn, climb]. The way home is found by itself.
export const SHAPES = {
  little: { name: 'Little coaster', cost: 2300, tip: 'One friendly drop. Nearly everyone dares to ride it, and it costs the least.', steps: [[3, 0, 0], [18, 0, 0.8], [5, 0, 0], [30, 1, 0], [16, 0, -1], [10, 0, 0.7], [10, 0, -0.7]] },
  middle: { name: 'Medium coaster', cost: 3400, tip: 'A proper drop and some hills. The best all-rounder.', steps: [[3, 0, 0], [26, 0, 0.9], [6, 0, 0], [30, 1, 0], [24, 0, -1], [14, 0, 0.8], [14, 0, -0.8], [12, 0, 0.6], [12, 0, -0.6]] },
  big: { name: 'Big coaster', cost: 6600, tip: 'Huge drops. The most fun, but it costs the most and shy guests stay away.', steps: [[4, 0, 0], [38, 0, 1], [6, 0, 0], [30, 1, 0], [36, 0, -1], [22, 0, 0.9], [20, 0, -0.9], [16, 0, 0.7], [30, 0.9, 0], [16, 0, -0.7], [14, 0, 0.6], [12, 0, -0.6]] },
};
