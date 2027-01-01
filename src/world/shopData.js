// The shops of the hill country: what each one is called, how its board looks, what it sells and for how
// much (crowns, the made-up money of a made-up country). Names and goods are made up or generic:
// no real brands. Used by town.js (the shop fronts) and shops.js (the goods, the shopkeeper, the menu).
// kind: 'eat' is eaten on the spot, 'drink' is sipped, anything else goes in the bag.
export const SHOP_KINDS = {
  kirana: {
    name: 'Fern Hill Stores', sub: 'Groceries \u00b7 Biscuits \u00b7 Soap', board: ['#2a4a78', '#f4f0e4'], icon: '\ud83d\uded2', hello: 'Come in. What will you have?',
    items: [['Glucose biscuits', 10, 'eat'], ['Egg noodles, dried', 14, 'bag'], ['Savoury mix, small packet', 20, 'eat'], ['Toffees, a handful', 5, 'eat'], ['Bathing soap', 35, 'bag'], ['Matchbox', 2, 'bag'], ['Candles, pack of 4', 20, 'bag']],
  },
  mithai: {
    name: 'Pemberton Sweets', sub: 'Boiled and baked since 1922', board: ['#b03a2e', '#fbf0d2'], icon: '\ud83c\udf6c', hello: 'The honey fritters are hot. Take some!',
    items: [['Honey fritters, a plate', 40, 'eat'], ['Hill fudge, 100 g', 60, 'eat'], ['Milk sweet, in a leaf', 30, 'eat'], ['Potato pasty', 15, 'eat'], ['Syrup dumplings, two', 30, 'eat'], ['Hill fudge box, 500 g', 280, 'bag']],
  },
  chemist: {
    name: 'Hartley, Chemist', sub: 'Medicines \u00b7 Tonics', board: ['#3a6a42', '#f4f0e4'], icon: '\u271a', hello: 'Yes? How can I help?',
    items: [['Bandage strips', 5, 'bag'], ['Cold and cough tablets', 30, 'bag'], ['Pain balm', 45, 'bag'], ['Stomach salts', 21, 'bag'], ['Cough lozenges', 10, 'eat'], ['Cold cream', 160, 'bag']],
  },
  woollens: {
    name: 'Northfold Woollens', sub: 'Shawls \u00b7 Sweaters \u00b7 Caps', board: ['#5a3a62', '#f6e2b0'], icon: '\ud83e\uddf6', hello: 'Pure wool. Feel it for yourself.',
    items: [['Woollen cap', 60, 'hat', 'beanie'], ['Hill cap', 45, 'hat', 'topi'], ['Red muffler', 70, 'scarf', '#8a2f2a'], ['Blue muffler', 70, 'scarf', '#34506e'], ['Mustard muffler', 70, 'scarf', '#b98a2e'], ['Woollen gloves', 40, 'bag'], ['Thick socks', 25, 'bag'], ['Hill shawl', 220, 'bag']],
  },
  bakery: {
    name: 'Miller & Daughter, Bakers', sub: 'Bread \u00b7 Buns \u00b7 Rusks', board: ['#e0b43a', '#3a1a0a'], icon: '\ud83e\udd50', hello: 'Fresh buns, just out.',
    items: [['Loaf of bread', 12, 'bag'], ['Rusk, a packet', 40, 'bag'], ['Sweet bun', 15, 'eat'], ['Cream roll', 20, 'eat'], ['Plum cake slice', 30, 'eat'], ['Wheat biscuits, 250 g', 60, 'bag'], ['Fan (puff pastry)', 10, 'eat']],
  },
  books: {
    name: 'Lake Road Books', sub: 'Stationery \u00b7 Newspapers \u00b7 Post', board: ['#efebe0', '#a8322a'], icon: '\ud83d\udcf0', hello: 'Today\u2019s paper is in.',
    items: [['Newspaper', 6, 'bag'], ['Notebook', 40, 'bag'], ['Ball pen', 10, 'bag'], ['Postcard of the lake', 10, 'bag'], ['Trek map of the area', 50, 'bag'], ['Stamps and envelopes', 12, 'bag']],
  },
  dhaba: {
    name: 'Hill Kitchen', sub: 'Lentils \u00b7 Rice \u00b7 Potatoes \u00b7 Tea', board: ['#efebe0', '#a8322a'], icon: '\ud83c\udf5b', hello: 'Come in, the food is hot.',
    items: [['Lentils and rice', 90, 'eat'], ['Fried hill potatoes', 60, 'eat'], ['Red beans and rice', 100, 'eat'], ['Millet bread with butter', 40, 'eat'], ['Tea', 15, 'drink']],
  },
  kirana2: {
    name: 'Barlow & Sons', sub: 'Flour \u00b7 Lentils \u00b7 Rice \u00b7 Lamp oil', board: ['#3a6a42', '#f4f0e4'], icon: '\ud83d\uded2', hello: 'Going up the mountain? I have all you need.',
    items: [['Glucose biscuits', 10, 'eat'], ['Dried apricots, 100 g', 120, 'bag'], ['Rock salt', 15, 'bag'], ['Lamp oil, a bottle', 40, 'bag'], ['Woollen socks', 25, 'bag'], ['Brown sugar, a lump', 20, 'eat']],
  },
  // (hair: a new colour for it; trim: cut and shaved; wear: a suit of clothes; the tailor's rail changes with the days: shops.js)
  barber: {
    name: 'Alder & Son, Barbers', sub: 'Cuts \u00b7 Shaves \u00b7 Colour', board: ['#7a2430', '#f4ead0'], icon: '\u2702', hello: 'Take a seat. The usual?', look: 'chemist',
    items: [['Haircut and shave', 18, 'trim'], ['Cut short', 24, 'cut', 'short'], ['Cropped close', 22, 'cut', 'crop'], ['Short back and sides', 26, 'cut', 'sides'], ['Combed back', 28, 'cut', 'back'], ['Side parting', 28, 'cut', 'part'], ['Quiff', 34, 'cut', 'quiff'], ['Grown out, and shaped', 36, 'cut', 'full'], ['Set and lifted', 40, 'cut', 'lifted'], ['As it was, grown back', 20, 'cut', 'none'], ['Tonic, to let it grow', 26, 'cut', null], ['Hair dyed black', 30, 'hair', '#151110'], ['Hair dyed brown', 30, 'hair', '#4a2f1d'], ['Hair dyed chestnut', 34, 'hair', '#6e4628'], ['Hair dyed fair', 38, 'hair', '#d8b26a'], ['Hair dyed auburn', 38, 'hair', '#7a2e1e'], ['Leave it grey', 20, 'hair', '#9a9a98']],
  },
  tailor: {
    name: 'Fenwick Outfitters', sub: 'Suits \u00b7 Frocks \u00b7 Coats, off the rail', board: ['#c98a2e', '#2a1a10'], icon: '\ud83e\udde5', hello: 'New in from the city this week. Try one on.', look: 'woollens', items: [],
  },
  butcher: {
    name: 'Garrick & Daughters, Butchers', sub: 'Meat bought and sold \u00b7 Hides', board: ['#8a2a22', '#f6ecd4'], icon: '\ud83e\udd69', hello: 'Anything from the hills? I pay fair for it.', look: 'mithai',
    items: [['Smoked sausage', 22, 'bag'], ['Pork pie', 18, 'bag'], ['Hot roast roll', 16, 'eat'], ['Beef dripping, a pot', 12, 'bag']],
  },
  // (gun: one of player/arsenal.js, once; ammo: how many bullets of which)
  gunsmith: {
    name: 'Thorne & Son, Gunsmiths', sub: 'Guns \u00b7 Bullets \u00b7 Vests', board: ['#2f3a34', '#e8d9a8'], icon: '\ud83d\udd2b', hello: 'Keep it pointed at the floor. What do you need?', look: 'books',
    items: [['Revolver bullets, 12', 15, 'ammo', 'revolver', 12], ['Shotgun shells, 6', 15, 'ammo', 'shotgun', 6], ['Rifle bullets, 5', 20, 'ammo', 'rifle', 5], ['Submachine gun bullets, 30', 60, 'ammo', 'smg', 30], ['Hammer shotgun', 220, 'gun', 'shotgun'], ['Hunting rifle with telescope', 340, 'gun', 'rifle'], ['Submachine gun', 750, 'gun', 'smg'], ['Steel vest', 900, 'armour']],
  },
  // Meghtal's own (look: which shop's shelves and counter it is built like)
  momos: {
    name: 'The Dumpling House', sub: 'Dumplings \u00b7 Broth \u00b7 Butter tea', board: ['#c8282e', '#fff4d8'], icon: '\ud83e\udd5f', hello: 'Hot dumplings, just out of the pot!', look: 'dhaba',
    items: [['Leek dumplings, a plate', 60, 'eat'], ['Cheese dumplings, a plate', 80, 'eat'], ['Noodle broth, a bowl', 90, 'eat'], ['Fried dumplings', 70, 'eat'], ['Butter tea', 30, 'drink'], ['Chilli sauce, extra', 5, 'eat']],
  },
  cafe: {
    name: 'Cloud End Tea Room', sub: 'Coffee \u00b7 Pancakes \u00b7 Lake view', board: ['#2e3a4a', '#f2e6c8'], icon: '\u2615', hello: 'Welcome! The window seat is free.', look: 'bakery',
    items: [['Hot coffee', 60, 'drink'], ['Hot chocolate', 90, 'drink'], ['Honey pancakes', 120, 'eat'], ['Apple pie slice', 80, 'eat'], ['Spiced noodles, a plate', 60, 'eat'], ['Ginger lemon honey tea', 50, 'drink']],
  },
  curio: {
    name: 'Mereside Curios', sub: 'Wooden toys \u00b7 Brass \u00b7 Souvenirs', board: ['#6a3a1e', '#f6e2b0'], icon: '\ud83c\udf81', hello: 'Take a keepsake home from the hills.', look: 'books',
    items: [['Carved wooden walking stick', 250, 'bag'], ['Brass bell', 300, 'bag'], ['Wooden horse toy', 150, 'bag'], ['Painted tile of the lake', 50, 'bag'], ['Postcard set', 60, 'bag'], ['Wooden bead string', 120, 'bag']],
  },
  candles: {
    name: 'Lake Candle Works', sub: 'Handmade candles since 1928', board: ['#f0e0b8', '#8a2a5a'], icon: '\ud83d\udd6f', hello: 'Every one of them made by hand.', look: 'books',
    items: [['Small scented candle', 60, 'bag'], ['Rose-shaped candle', 120, 'bag'], ['Pine-scented candle', 250, 'bag'], ['Clay lamps, set of 6', 90, 'bag'], ['Big carved candle', 450, 'bag']],
  },
  fruits: {
    name: 'Hill Fruit Stores', sub: 'Apples \u00b7 Plums \u00b7 Berries \u00b7 Juice', board: ['#3a7a2a', '#fff6d8'], icon: '\ud83c\udf4e', hello: 'Fresh hill apples, and sweet!', look: 'kirana',
    items: [['Hill apple', 20, 'eat'], ['Plums, a handful', 30, 'eat'], ['Bayberries, a cone', 40, 'eat'], ['Apricots, a handful', 40, 'eat'], ['Rhododendron juice', 50, 'drink'], ['Apple jam jar', 150, 'bag']],
  },
  tapri: {
    name: 'Tea Stall', sub: '', board: ['#f2f0ea', '#1a1a1a'], icon: '\u2615', hello: 'Tea? It\u2019s piping hot.',
    items: [['Tea, half a glass', 10, 'drink'], ['Ginger tea, full glass', 20, 'drink'], ['Buttered bun', 20, 'eat'], ['Noodles, a plate', 40, 'eat'], ['Rusk, two', 5, 'eat'], ['Bread omelette', 40, 'eat']],
  },
};
/** where things stand in a shop W wide and D deep (local: x along the front, z out of it): the inside, the counter, the keeper, where you buy; the barber's chairs */
export function shopPlan(kind, W, D) {
  const X = W / 2 - 0.3, Z = D / 2 - 0.3; if (kind === 'barber') { const n = Math.min(3, Math.floor((2 * Z - 1.9) / 1.3)), x = -X + 1.5, z0 = -Z + 1.25, chairs = Array.from({ length: n }, (_, i) => [x, z0 + i * 1.35]); return { X, Z, chairs, keep: [x + 0.8, z0 + 0.1], reach: [[x + 0.55, z0 + 0.75]], hand: [x + 0.5, z0] }; }
  const c0 = -X + 0.03, c1 = X - 0.85, cz = -Z + 1.35, kx = (c0 + c1) / 2, reach = [[kx, cz + 0.8]];
  if (/tailor|woollens/.test(kind)) for (const e of [-1, 1]) reach.push([e * (X - 0.9), Z - 1.6], [e * (X - 0.9), 0.1]);   // (and along the rails)
  return { X, Z, c0, c1, cz, keep: [kx, -Z + 0.74], reach, hand: [kx, cz] };
}
// which kind goes in which plot: Nainital's shops in plot order, and Sankri's two by the road head
export const NAINITAL_SHOPS = ['kirana', 'butcher', 'barber', 'tailor', 'bakery', 'mithai'];
export const SANKRI_SHOPS = ['dhaba', 'kirana2'];
// Meghtal's, in plot order along the Mall
export const MEGHTAL_SHOPS = ['momos', 'tailor', 'curio', 'cafe', 'barber', 'fruits', 'butcher', 'books', 'chemist', 'woollens'];
// and the small towns', from the square outwards
export const EXTRA_SHOPS = { Nainital: 'gunsmith', Meghtal: 'gunsmith' };   // (in the house nearest to the other shops)
export const SMALL_SHOPS = { Wrenfield: ['bakery', 'butcher', 'barber', 'kirana'], Blackthorn: ['kirana2', 'dhaba', 'tailor', 'gunsmith'], Cedarfell: ['dhaba', 'butcher', 'fruits'] };
// what eating or drinking each thing feels like
// what the hunt brings, and what it fetches where there is a use for it; and which shops have one
export const GOODS = { Mutton: 24, Fleece: 38, 'Goat meat': 22, 'Goat hide': 30, 'Yak beef': 20, 'Yak hide': 70, 'Horse meat': 12, 'Horse hide': 48, 'Rough pelt': 10 };
export const WANTS = { meat: { butcher: 1, dhaba: 0.85, momos: 0.8, cafe: 0.6 }, hide: { tailor: 1, woollens: 1, curio: 0.8, butcher: 0.65 } };
export const TASTE = {
  'Hot roast roll': 'Hot beef in a floury roll, the gravy down your sleeve.',
  'Glucose biscuits': 'Dunked nowhere, eaten anyway. Five biscuits gone before you notice.',
  'Savoury mix, small packet': 'Salty, crunchy, gone in a minute.',
  'Toffees, a handful': 'A toffee in the cheek for the next hairpin.',
  'Honey fritters, a plate': 'Crisp, hot and dripping with syrup. Sticky fingers, no regrets.',
  'Hill fudge, 100 g': 'Brown fudge rolled in white sugar balls. The taste of a fair day.',
  'Milk sweet, in a leaf': 'Sweet milk fudge wrapped in a forest leaf. It smells of the forest.',
  'Potato pasty': 'Hot peppered potato in a flaky crust, with a little mint sauce.',
  'Syrup dumplings, two': 'Soft and warm, soaked in syrup.',
  'Cough lozenges': 'Menthol clears the cold mountain air out of your throat.',
  'Sweet bun': 'Soft and sweet, with a few bits of candied peel.',
  'Cream roll': 'Flaky pastry, sweet cream. Gone in three bites.',
  'Plum cake slice': 'Dense, fruity, the way it always was.',
  'Fan (puff pastry)': 'Crisp, buttery layers that flake all over your jacket.',
  'Lentils and rice': 'Hot lentils over rice, a spoon of butter, pickle on the side. A proper hill meal.',
  'Fried hill potatoes': 'Potatoes fried with hill spices and red chilli. Simple and perfect.',
  'Red beans and rice': 'Small red hill beans, slow-cooked, over steaming rice.',
  'Millet bread with butter': 'Dark flat millet bread with butter melting on it.',
  'Brown sugar, a lump': 'Dark, smoky and sweet. Half now, half saved for the summit.',
  'Buttered bun': 'A soft bun split and buttered, warmed on the griddle.',
  'Noodles, a plate': 'Noodles with onion and green chilli, eaten looking at the mountains.',
  'Rusk, two': 'Crunchy rusk, best dunked in tea.',
  'Bread omelette': 'Omelette with herbs folded into bread, straight off the griddle.',
  'Tea': 'Strong, sweet tea in an enamel cup.',
  'Tea, half a glass': 'Half a glass, brewed strong. Warm hands again.',
  'Ginger tea, full glass': 'Ginger tea, a full glass. The cold is gone.',
};
