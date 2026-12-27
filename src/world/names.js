// Every name the game shows, in one place. The left side is the id: it is in the baked world, in saves, in quests and in
// the code, and never changes. The right side is what is read and said: change it freely (a spoken line whose words
// change has to be recorded again: npm test says which).
//   place('Nainital') -> 'Alderwick'      person('raghav') -> 'Adrian'      named('Welcome to {Nainital}') fills in both
// The country is made up; so are its towns, its money and its people. Names are English or known everywhere.
export const PLACES = {
  Nainital: 'Alderwick', Sankri: 'Hollowford', Meghtal: 'Highmere', Wrenfield: 'Wrenfield', Blackthorn: 'Blackthorn', Cedarfell: 'Cedarfell', 'Naini Lake': 'Alder Lake', 'Megh Tal': 'Cloud Mere',
  Kedarkantha: 'Mount Corran', 'Kedarkantha summit': 'Mount Corran summit', 'Kedarkantha Trek': 'Mount Corran Path', 'Naina Peak': 'Whitecrown', 'Kosi River': 'River Wend', 'Deodar Forest': 'Cedar Forest',
  'Bugyal Meadows': 'Upland Meadows', 'Dayara Bugyal': 'Larkfield Pastures', 'Himalayan Ridge': 'Northern Ridge', 'The Mall': 'Lake Road', 'The Flats': 'Mere Green',
  home: 'The Hillside Cottage', 'Snow View Point': 'Snow View Point', 'Snow View Trail': 'Snow View Trail', 'Juda ka Talab camp': 'Twin Pools Camp', 'Kedarkantha Base Camp': 'Corran Base Camp', 'Tiffin Top chai': 'Lookout Tea Hut', 'Maggi Point': 'Tea Hut',
  'Nainital Road': 'Alderwick Road', 'Sankri Road': 'Hollowford Road', 'Meghtal Road': 'Highmere Road', 'Wrenfield Road': 'Wrenfield Road', 'Blackthorn Road': 'Blackthorn Road', 'Cedarfell Road': 'Cedarfell Road', city: 'Eastmarch',
};
// (the three leads' names are stand-ins, like the rest of them: src/characters/cast.js, team/CHARACTERS.md)
export const PEOPLE_NAMES = {
  raghav: 'Adrian', sudha: 'Lana', tara: 'Lily', kaka: 'Uncle Walter', walter: 'Walter', suraj: 'Oliver', bhairav: 'Mercer', chintu: 'Toby',
  Male_Adult_04: 'Edmund', Male_Adult_17: 'Theo', Male_Adult_10: 'Martin', Female_Adult_04: 'Helen', Female_Adult_12: 'Nora', Female_Adult_07: 'Alice',
};
// people met on the road take one of these
export const CROWD_NAMES = {
  m: ['Elias', 'Thomas', 'Henry', 'Samuel', 'Arthur', 'Daniel', 'Victor', 'George', 'Peter', 'Hugo', 'Simon', 'Leon', 'Marcus', 'Edwin', 'Frank', 'Rowan'],
  f: ['Laura', 'Charlotte', 'Anna', 'Rose', 'Margaret', 'Emma', 'Julia', 'Edith', 'Marta', 'Ruth', 'Sophie', 'Agnes', 'Irene', 'Vera', 'Louise', 'Ellen'],
  cm: ['Tom', 'Jamie', 'Ben', 'Robin', 'Max'], cf: ['Daisy', 'Molly', 'Ivy', 'Nell', 'Poppy'],
};
export const TOWNS_FAR = ['Eastmarch', 'Port Ellery', 'Brackwater', 'Wynford', 'Carrow', 'Lindholm', 'Ashby Cross', 'Saltmere', 'Marlow Bridge', 'Northam'];
export const money = n => `${n} ${n === 1 ? 'crown' : 'crowns'}`;
// things in an old save's bag, by the names they had
export const OLD_THINGS = { 'Hot jalebi, a plate': 'Honey fritters, a plate', 'Singori, in a leaf': 'Milk sweet, in a leaf', Samosa: 'Potato pasty', 'Gulab jamun, two': 'Syrup dumplings, two', 'Masala noodles': 'Egg noodles, dried', 'ORS sachet': 'Stomach salts', Sunscreen: 'Cold cream', 'Kumaoni shawl': 'Hill shawl', 'Wooden yak toy': 'Wooden horse toy', 'Rudraksha bead string': 'Wooden bead string', 'Jaggery, a lump': 'Brown sugar, a lump', 'Pine-scented jar candle': 'Pine-scented candle' };
export const thing = n => OLD_THINGS[n] || n;

export const place = id => PLACES[id] ?? id;
export const person = id => PEOPLE_NAMES[id] ?? id;
export const named = s => typeof s !== 'string' ? s : s.replace(/\{([^{}]+)\}/g, (m, id) => PLACES[id] ?? PEOPLE_NAMES[id] ?? m);
/** a chapter, a list, anything made of plain data, its names filled in (functions: what they return) */
export const namedAll = v => typeof v === 'string' ? named(v) : typeof v === 'function' ? (...a) => namedAll(v(...a)) : Array.isArray(v) ? v.map(namedAll) : v && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, namedAll(x)])) : v;
