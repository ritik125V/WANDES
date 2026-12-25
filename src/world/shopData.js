// The shops of the hill country: what each one is called, how its board looks, what it sells and for how
// much (rupees, about what things cost in a Kumaon hill town). Names and goods are made up or generic:
// no real brands. Used by town.js (the shop fronts) and shops.js (the goods, the shopkeeper, the menu).
// kind: 'eat' is eaten on the spot, 'drink' is sipped, anything else goes in the bag.
export const SHOP_KINDS = {
  kirana: {
    name: 'Kafal General Store', sub: 'Kirana \u00b7 Biscuits \u00b7 Soap', board: ['#2a4a78', '#f4f0e4'], icon: '\ud83d\uded2', hello: 'Aaiye, kya chahiye?',
    items: [['Glucose biscuits', 10, 'eat'], ['Masala noodles', 14, 'bag'], ['Namkeen, small packet', 20, 'eat'], ['Toffees, a handful', 5, 'eat'], ['Bathing soap', 35, 'bag'], ['Matchbox', 2, 'bag'], ['Candles, pack of 4', 20, 'bag']],
  },
  mithai: {
    name: 'Bal Mithai Bhandar', sub: 'Pure ghee sweets since 1962', board: ['#b03a2e', '#fbf0d2'], icon: '\ud83c\udf6c', hello: 'Garam jalebi hai, le lo!',
    items: [['Hot jalebi, a plate', 40, 'eat'], ['Bal mithai, 100 g', 60, 'eat'], ['Singori, in a leaf', 30, 'eat'], ['Samosa', 15, 'eat'], ['Gulab jamun, two', 30, 'eat'], ['Bal mithai box, 500 g', 280, 'bag']],
  },
  chemist: {
    name: 'Negi Medical Store', sub: 'Chemist \u00b7 Druggist', board: ['#3a6a42', '#f4f0e4'], icon: '\u271a', hello: 'Haan ji, boliye?',
    items: [['Bandage strips', 5, 'bag'], ['Cold and cough tablets', 30, 'bag'], ['Pain balm', 45, 'bag'], ['ORS sachet', 21, 'bag'], ['Cough lozenges', 10, 'eat'], ['Sunscreen', 160, 'bag']],
  },
  woollens: {
    name: 'Himalaya Woollens', sub: 'Shawls \u00b7 Sweaters \u00b7 Caps', board: ['#5a3a62', '#f6e2b0'], icon: '\ud83e\uddf6', hello: 'Pure wool hai, dekh lijiye.',
    items: [['Woollen cap', 250, 'bag'], ['Pahadi topi', 180, 'bag'], ['Muffler', 350, 'bag'], ['Woollen gloves', 200, 'bag'], ['Thick socks', 120, 'bag'], ['Kumaoni shawl', 1200, 'bag']],
  },
  bakery: {
    name: 'Bisht Sweets & Bakery', sub: 'Singori \u00b7 Bun \u00b7 Rusk', board: ['#e0b43a', '#3a1a0a'], icon: '\ud83e\udd50', hello: 'Taza bun aaya hai abhi.',
    items: [['Rusk, a packet', 40, 'bag'], ['Sweet bun', 15, 'eat'], ['Cream roll', 20, 'eat'], ['Plum cake slice', 30, 'eat'], ['Atta biscuits, 250 g', 60, 'bag'], ['Fan (puff pastry)', 10, 'eat']],
  },
  books: {
    name: 'Kumaon Book Depot', sub: 'Stationery \u00b7 Newspaper \u00b7 PCO', board: ['#efebe0', '#a8322a'], icon: '\ud83d\udcf0', hello: 'Aaj ka akhbaar aa gaya.',
    items: [['Newspaper', 6, 'bag'], ['Notebook', 40, 'bag'], ['Ball pen', 10, 'bag'], ['Postcard of the lake', 10, 'bag'], ['Trek map of the area', 50, 'bag'], ['Mobile recharge', 199, 'bag']],
  },
  dhaba: {
    name: 'Pahadi Dhaba', sub: 'Daal Bhaat \u00b7 Aloo ke Gutke \u00b7 Chai', board: ['#efebe0', '#a8322a'], icon: '\ud83c\udf5b', hello: 'Aao, garam khana taiyaar hai.',
    items: [['Daal bhaat', 90, 'eat'], ['Aloo ke gutke', 60, 'eat'], ['Rajma chawal', 100, 'eat'], ['Mandua roti with ghee', 40, 'eat'], ['Chai', 15, 'drink']],
  },
  kirana2: {
    name: 'Rawat Kirana Store', sub: 'Atta \u00b7 Daal \u00b7 Chawal \u00b7 Lamp oil', board: ['#3a6a42', '#f4f0e4'], icon: '\ud83d\uded2', hello: 'Trek pe ja rahe ho? Sab milega.',
    items: [['Glucose biscuits', 10, 'eat'], ['Dried apricots, 100 g', 120, 'bag'], ['Rock salt', 15, 'bag'], ['Lamp oil, a bottle', 40, 'bag'], ['Woollen socks', 25, 'bag'], ['Jaggery, a lump', 20, 'eat']],
  },
  // Meghtal's own (look: which shop's shelves and counter it is built like)
  momos: {
    name: 'Tashi Momo Corner', sub: 'Momos \u00b7 Thukpa \u00b7 Butter tea', board: ['#c8282e', '#fff4d8'], icon: '\ud83e\udd5f', hello: 'Garam momos, abhi nikle hain!', look: 'dhaba',
    items: [['Veg momos, a plate', 60, 'eat'], ['Paneer momos, a plate', 80, 'eat'], ['Thukpa, a bowl', 90, 'eat'], ['Fried momos', 70, 'eat'], ['Butter tea', 30, 'drink'], ['Chilli sauce, extra', 5, 'eat']],
  },
  cafe: {
    name: 'Cloud End Caf\u00e9', sub: 'Coffee \u00b7 Pancakes \u00b7 Lake view', board: ['#2e3a4a', '#f2e6c8'], icon: '\u2615', hello: 'Welcome! Window seat khaali hai.', look: 'bakery',
    items: [['Hot coffee', 60, 'drink'], ['Hot chocolate', 90, 'drink'], ['Honey pancakes', 120, 'eat'], ['Apple pie slice', 80, 'eat'], ['Masala maggi', 60, 'eat'], ['Ginger lemon honey tea', 50, 'drink']],
  },
  curio: {
    name: 'Megh Tal Curio House', sub: 'Wooden toys \u00b7 Brass \u00b7 Souvenirs', board: ['#6a3a1e', '#f6e2b0'], icon: '\ud83c\udf81', hello: 'Yaadgaar le jaiye, pahadon se.', look: 'books',
    items: [['Carved wooden walking stick', 250, 'bag'], ['Brass bell', 300, 'bag'], ['Wooden yak toy', 150, 'bag'], ['Fridge magnet of the lake', 50, 'bag'], ['Postcard set', 60, 'bag'], ['Rudraksha bead string', 120, 'bag']],
  },
  candles: {
    name: 'Lake Candle Works', sub: 'Handmade candles since 1978', board: ['#f0e0b8', '#8a2a5a'], icon: '\ud83d\udd6f', hello: 'Haath se bani hain, sab.', look: 'books',
    items: [['Small scented candle', 60, 'bag'], ['Rose-shaped candle', 120, 'bag'], ['Pine-scented jar candle', 250, 'bag'], ['Diya set of 6', 90, 'bag'], ['Big carved candle', 450, 'bag']],
  },
  fruits: {
    name: 'Pahadi Phal Bhandar', sub: 'Apples \u00b7 Plums \u00b7 Kafal \u00b7 Juice', board: ['#3a7a2a', '#fff6d8'], icon: '\ud83c\udf4e', hello: 'Taza pahadi seb hain, meethe!', look: 'kirana',
    items: [['Pahadi apple', 20, 'eat'], ['Plums, a handful', 30, 'eat'], ['Kafal berries, a cone', 40, 'eat'], ['Apricots, a handful', 40, 'eat'], ['Rhododendron juice (buransh)', 50, 'drink'], ['Apple jam jar', 150, 'bag']],
  },
  tapri: {
    name: 'Chai Tapri', sub: '', board: ['#f2f0ea', '#1a1a1a'], icon: '\u2615', hello: 'Chai piyoge? Ekdum garam.',
    items: [['Cutting chai', 10, 'drink'], ['Adrak chai, full glass', 20, 'drink'], ['Bun maska', 20, 'eat'], ['Maggi, a plate', 40, 'eat'], ['Rusk, two', 5, 'eat'], ['Bread omelette', 40, 'eat']],
  },
};
// which kind goes in which plot: Nainital's shops in plot order, and Sankri's two by the road head
export const NAINITAL_SHOPS = ['kirana', 'mithai', 'chemist', 'woollens', 'bakery', 'books'];
export const SANKRI_SHOPS = ['dhaba', 'kirana2'];
// Meghtal's, in plot order along the Mall
export const MEGHTAL_SHOPS = ['momos', 'woollens', 'curio', 'cafe', 'mithai', 'fruits', 'candles', 'bakery', 'chemist', 'kirana'];
// what eating or drinking each thing feels like
export const TASTE = {
  'Glucose biscuits': 'Dunked nowhere, eaten anyway. Five biscuits gone before you notice.',
  'Namkeen, small packet': 'Salty, crunchy, gone in a minute.',
  'Toffees, a handful': 'A toffee in the cheek for the next hairpin.',
  'Hot jalebi, a plate': 'Crisp, hot and dripping with syrup. Sticky fingers, no regrets.',
  'Bal mithai, 100 g': 'Brown fudge rolled in white sugar balls. The taste of Almora.',
  'Singori, in a leaf': 'Sweet khoya wrapped in a maalu leaf. It smells of the forest.',
  'Samosa': 'Hot, spicy potato in a flaky crust, with a little green chutney.',
  'Gulab jamun, two': 'Soft and warm, soaked in syrup.',
  'Cough lozenges': 'Menthol clears the cold mountain air out of your throat.',
  'Sweet bun': 'Soft and sweet, with a few tutti-frutti bits.',
  'Cream roll': 'Flaky pastry, sweet cream. Gone in three bites.',
  'Plum cake slice': 'Dense, fruity, a hill-station bakery classic.',
  'Fan (puff pastry)': 'Crisp, buttery layers that flake all over your jacket.',
  'Daal bhaat': 'Hot daal over rice, a spoon of ghee, pickle on the side. A proper pahadi meal.',
  'Aloo ke gutke': 'Potatoes fried with jakhiya and red chilli. Simple and perfect.',
  'Rajma chawal': 'Small red hill rajma, slow-cooked, over steaming rice.',
  'Mandua roti with ghee': 'Dark millet roti with a melting dollop of ghee.',
  'Jaggery, a lump': 'Dark, smoky and sweet. Half now, half saved for the summit.',
  'Bun maska': 'A soft bun split and buttered, warmed on the tawa.',
  'Maggi, a plate': 'Maggi with onion and green chilli, eaten looking at the mountains.',
  'Rusk, two': 'Crunchy rusk, best dunked in chai.',
  'Bread omelette': 'Masala omelette folded into bread, straight off the tawa.',
  'Chai': 'Strong, sweet dhaba chai in a steel glass.',
  'Cutting chai': 'Half a glass of kadak chai. Warm hands again.',
  'Adrak chai, full glass': 'Ginger chai, a full glass. The cold is gone.',
};
