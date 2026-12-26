// Who plays whom. The story and the game ask for a role; what stands there, how it moves and how it sounds are looked up
// here. TO PUT IN A FINISHED CHARACTER: change its `body` (and its `clips`, if it brings animations). Nothing else.
//   body: { lead: 'hero' }              a body made whole, one file, listed in player/leadData.js (hair and cloth that swing)
//         { avatar: 'Female_Child_01' }  one of the people of the valley (world/peopleData.js)
//   clips: null, or { file: 'husband.glb', map: { idle: 'Idle_A', walk: 'Walk_A' } }  a file in assets/people/anim, and
//          which of its clips stand in for the game's (the rest stay). Same skeleton: scripts/characters/check.mjs tells
//   story: who may be played in the story. Exactly one.
export const CAST = {
  husband: { profile: 'husband', body: { lead: 'hero' }, clips: null, story: true },
  wife: { profile: 'wife', body: { lead: 'wife' }, clips: null },
  daughter: { profile: 'daughter', body: { avatar: 'Female_Child_01' }, clips: null },
};
export const protagonist = () => Object.keys(CAST).find(k => CAST[k].story);
/** the look the player wears in the story: the wardrobe's own form, so the same builder makes it */
export const storyLook = () => { const id = protagonist(), c = CAST[id]; return { role: id, g: 'm', ...(c.body.lead ? { lead: c.body.lead } : { outfit: c.body.avatar, face: c.body.avatar, hat: 'none', pack: null }) }; };
/** a look worn in free roam moves like the character it shows; anyone else as before */
export const roleOfLook = l => l?.role && CAST[l.role] ? l.role : l?.lead ? Object.keys(CAST).find(k => CAST[k].body.lead === l.lead) || null : null;
