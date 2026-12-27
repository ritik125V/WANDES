// Everything the game says aloud that is not in a chapter of the story: the words, in English, and who may say them.
// scripts/voice/bake.py reads this file (through lines.mjs) and records each once; the game asks for them by key.
export const CROWD = {   // public/assets/audio/folk/<voice>_<key>.mp3
  adult: {
    goodday: 'Good day to you!', welcome: 'Welcome, friend.', hello: 'Hello there!', morning: 'Good morning!', evening: 'Good evening!',
    upwego: 'Up we go!', almost: 'Almost down!', keepgoing: 'Keep going, it\u2019s worth it!',
    oi: 'Hey! What was that for?', mad: 'Have you lost your mind?', stop: 'Stop right there!', hitme: 'You would hit me?', shame: 'Have some shame!',
    comeon: 'Come on, then!', take: 'Take that!', more: 'Had enough?', running: 'Where are you running to?',
    ah: 'Ah!', oof: 'Oof!', ow: 'Ow!', help: 'Help! Somebody, help!', goaway: 'Go on! And don\u2019t come back.', back: 'Oh, my back.',
    watch: 'Hey! Watch where you\u2019re driving!', blind: 'Are you blind?',
    // a gun pointed at them; somebody lying dead; one who has a gun too
    sorry: 'I\u2019m sorry! I\u2019m sorry!', dont: 'Please, don\u2019t shoot!', nothing: 'I\u2019ve done nothing, I swear!', easy: 'Easy now. Easy.', takeit: 'Take what you want. Just don\u2019t hurt me.', family: 'Please! I have a family.',
    body: 'Is that\u2026 is that a body?', poor: 'Oh, no. The poor soul.', who: 'Who would do this?', heavens: 'Good heavens.', doctor: 'Somebody fetch a doctor!', away: 'Don\u2019t look. Come away.',
    wrong: 'You picked the wrong one, friend!', asked: 'You asked for this!', drop: 'Drop it! Now!',
    // hit, and still on their feet; those who see it done; those who run
    agony: 'Aaargh!', hit: 'I\u2019m hit! Oh God, I\u2019m hit!', leg: 'My leg! Oh, my leg!',
    scream: 'Aaaah!', murder: 'Murder! Murder!', killed: 'They\u2019ve killed somebody!', shots: 'Somebody\u2019s shooting! Get down!', run: 'Run! Run!', inside: 'Get inside! Quickly!', somebody: 'Somebody stop this!', stopit: 'Stop it! Stop!', leave: 'Leave them alone!',
    // the dangerous ones; and one who has somebody to avenge
    warn: 'Walk away. I won\u2019t say it twice.', putaway: 'Put that away. Now.',
    blood: 'You killed my own blood!', found: 'There you are. I\u2019ve been looking for you.', pay: 'You\u2019ll pay for what you did!', forthem: 'This is for my family!',
  },
  child: { mama: 'Mama! Mama!', help: 'Help!', hello: 'Hello! Hello!', bye: 'Bye bye!', hi: 'Hi!', ah: 'Ah!' },
};
export const FEEL = { sorry: 'afraid', dont: 'afraid', nothing: 'afraid', easy: 'afraid', takeit: 'afraid', family: 'distressed', body: 'sad', poor: 'sad', who: 'distressed', heavens: 'sad', doctor: 'distressed', away: 'sad', wrong: 'hard', asked: 'hard', drop: 'hard',
  help: 'scream', scream: 'scream', murder: 'scream', killed: 'scream', shots: 'scream', run: 'scream', inside: 'scream', somebody: 'scream', stopit: 'scream', leave: 'scream', agony: 'pain', hit: 'pain', leg: 'pain', ah: 'pain', oof: 'pain', ow: 'pain', warn: 'threat', putaway: 'threat', blood: 'fury', found: 'threat', pay: 'fury', forthem: 'fury', oi: 'hard', mad: 'hard', stop: 'hard', hitme: 'hard', shame: 'hard', comeon: 'hard', take: 'hard', more: 'hard', running: 'hard', goaway: 'hard', watch: 'hard', blind: 'hard' };   // (how these are said; the rest calmly)
export const GREET_KEY = { 'Good day to you!': 'goodday', 'Welcome, friend.': 'welcome', 'Hello there!': 'hello', 'Hello!': 'hello', 'Good morning!': 'morning', 'Good evening!': 'evening', 'Up we go!': 'upwego', 'Almost down!': 'almost', 'Keep going, it\u2019s worth it!': 'keepgoing', 'Hello! Hello!': 'hello', 'Bye bye!': 'bye', 'Hi!': 'hi' };
export const CHAI = {   // public/assets/audio/chai/<key>.mp3
  greet1: 'Come, come. Sit down, have some tea.', greet2: 'Hot tea, friend? Fresh off the stove.', greet3: 'Cold today. A glass of tea will put that right.',
  order: 'One ginger tea, coming up.', give: 'Here you are. Careful, it\u2019s hot.', after1: 'Good, isn\u2019t it?', after2: 'My wife\u2019s recipe. Don\u2019t tell her I said so.', bye: 'Go safely. Come again.',
};
// the short sounds of effort and pain, by profile (characters/profiles.js voice.effort, voice.pain)
// What she says at home (world/wife.js), by the moment: [when, words, feeling]
export const AT_HOME = [
  ['morning', 'Good morning, love. There\u2019s tea in the pot.', 'warm'], ['morning', 'Good morning! Did you sleep well?', 'smile'], ['morning', 'You\u2019re up early. The kettle\u2019s only just on.', 'warm'], ['morning', 'Morning. Look at that light over the lake.', 'calm'], ['morning', 'Good morning. Bread\u2019s warm, if you\u2019re quick.', 'smile'],
  ['day', 'There you are. How is your day going?', 'warm'], ['day', 'Oh, hello! I wasn\u2019t expecting you so soon.', 'happy'], ['day', 'Come in, sit down a while. You look tired.', 'warm'], ['day', 'Back already? I\u2019ve hardly got anything done.', 'smile'], ['day', 'Have you eaten? There\u2019s soup on the range.', 'calm'],
  ['evening', 'Good evening, love. How was your day?', 'warm'], ['evening', 'You\u2019re home. Good. Supper won\u2019t be long.', 'warm'], ['evening', 'Come and get warm. I\u2019ve just seen to the fire.', 'calm'], ['evening', 'Good evening. The hills went all gold tonight, did you see?', 'smile'], ['evening', 'There you are. I was about to come looking.', 'smile'],
  ['night', 'You\u2019re late. I kept the lamp lit for you.', 'warm'], ['night', 'Still up? Come to bed soon, won\u2019t you.', 'calm'], ['night', 'I heard the gate. I\u2019m glad it was you.', 'warm'], ['night', 'It\u2019s so quiet tonight. Listen.', 'calm'],
  ['rain', 'You\u2019re soaked! Come and stand by the fire.', 'warm'], ['rain', 'What weather. Leave your boots at the door.', 'smile'], ['rain', 'Listen to it on the roof. I do like it, from in here.', 'calm'],
  ['away', 'You\u2019ve been gone a while. I\u2019ve missed you.', 'warm'], ['away', 'There you are at last. Tell me where you\u2019ve been.', 'happy'],
  ['slept', 'Good morning, sleepyhead.', 'smile'], ['slept', 'Good morning. You slept like a stone.', 'warm'],
  ['any', 'The horse is no trouble. He likes that stable.', 'calm'], ['any', 'The beans are coming up nicely in the garden.', 'calm'], ['any', 'Put your feet up. The hills will still be there.', 'smile'], ['any', 'Mind the third stair. It creaks.', 'smile'], ['any', 'Do you ever just stop, and look out of that window?', 'calm'],
];
export const EFFORTS = {
  husband: { hah: 'Hah.', heave: 'Hup!', grunt: 'Hmph.', ugh: 'Ugh!', agh: 'Argh!', grit: 'Nngh!' },
  wife: { hah: 'Hah.', heave: 'Oh!', ah: 'Ah!', oh: 'Oh!' },
  daughter: { hah: 'Hah!' },
};
// Sample lines for the voices themselves, across feelings (characters/family.js, the character studio): not the story's
export const SAMPLES = {
  husband: [['calm', 'Come. We\u2019ll take the long way round, by the water.'], ['warm', 'There you are. I was beginning to think the hill had kept you.'], ['sad', 'I should have come home sooner. I know that.'], ['hard', 'Step away from them. I won\u2019t say it twice.'], ['afraid', 'Stay behind me. Both of you.']],
  wife: [['calm', 'The light is lovely this evening. Stay a little.'], ['happy', 'You remembered! Oh, you did remember.'], ['sad', 'I kept your place at the table. Every night.'], ['afraid', 'Did you hear that? Please, don\u2019t go out there.'], ['distressed', 'No. No, not again. Please.']],
  daughter: [['happy', 'Papa! Look how high I can jump!'], ['warm', 'Mama made the sweet ones. I had two.'], ['calm', 'Why do the mountains go blue at night?'], ['sad', 'You said you would come.'], ['afraid', 'I don\u2019t like the dark, Papa.']],
};
/** what is said of a written line: (what is done) is not spoken, nor is a lone name of a time of day */
export const spoken = text => (text || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
/** the name a line is recorded under: made from who says it and its words, so a changed line is never played with old words */
export const lineKey = (voice, text) => { let h = 2166136261; const s = voice + '|' + spoken(text); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
/** every line of a chapter that is spoken: [{ voice, mood, text }] */
export function chapterLines(ch) {
  const out = [], hero = Object.values(ch.people).find(p => p.player), add = (voice, text, mood = 'calm') => { if (voice && /[a-z]/i.test(spoken(text))) out.push({ voice, mood, text: spoken(text) }); };
  for (const g of Object.values(ch.talks)) for (const n of Object.values(g)) {
    const texts = typeof n.text === 'function' ? [...new Set(ch.flagsets.concat({ threat: true }).map(f => n.text(f)))] : [n.text]; for (const t of texts) add(ch.people[n.who].voice, t, n.mood);
    for (const c of n.choices || []) add(hero.voice, c.text, c.mood);
  }
  for (const s of ch.steps) { for (const [k, v] of [...(s.enter || []), ...(s.leave || [])]) if (k === 'think') add(hero.voice, v, 'sad'); for (const [, v] of s.along || []) add(hero.voice, v, 'sad'); for (const [, , v] of Object.values(s.spots || {})) add(hero.voice, v, 'sad'); }
  return out;
}
