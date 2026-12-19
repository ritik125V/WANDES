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
    name: 'Rawat Kirana Store', sub: 'Atta \u00b7 Daal \u00b7 Chawal \u00b7 Trek supplies', board: ['#3a6a42', '#f4f0e4'], icon: '\ud83d\uded2', hello: 'Trek pe ja rahe ho? Sab milega.',
    items: [['Glucose biscuits', 10, 'eat'], ['Dry fruit, 100 g', 120, 'bag'], ['Masala noodles', 15, 'bag'], ['Torch batteries', 40, 'bag'], ['Water bottle', 25, 'bag'], ['Chocolate bar', 20, 'eat']],
  },
  tapri: {
    name: 'Chai Tapri', sub: '', board: ['#f2f0ea', '#1a1a1a'], icon: '\u2615', hello: 'Chai piyoge? Ekdum garam.',
    items: [['Cutting chai', 10, 'drink'], ['Adrak chai, full glass', 20, 'drink'], ['Bun maska', 20, 'eat'], ['Maggi, a plate', 40, 'eat'], ['Rusk, two', 5, 'eat'], ['Bread omelette', 40, 'eat']],
  },
};
// which kind goes in which plot: Nainital's shops in plot order, and Sankri's two by the road head
export const NAINITAL_SHOPS = ['kirana', 'mithai', 'chemist', 'woollens', 'bakery', 'books'];
export const SANKRI_SHOPS = ['dhaba', 'kirana2'];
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
  'Chocolate bar': 'Half now, half saved for the summit.',
  'Bun maska': 'A soft bun split and buttered, warmed on the tawa.',
  'Maggi, a plate': 'Maggi with onion and green chilli, eaten looking at the mountains.',
  'Rusk, two': 'Crunchy rusk, best dunked in chai.',
  'Bread omelette': 'Masala omelette folded into bread, straight off the tawa.',
  'Chai': 'Strong, sweet dhaba chai in a steel glass.',
  'Cutting chai': 'Half a glass of kadak chai. Warm hands again.',
  'Adrak chai, full glass': 'Ginger chai, a full glass. The cold is gone.',
};
