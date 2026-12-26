# Character identity, animation and voice: report (2026-12-26)

Brief: separate Story Mode from Free Roam, a system for how characters move and sound, prototypes of the three leads on existing models, English only.
Faces, costumes, voices and personalities are **not** final. How to put in the final ones: `team/CHARACTERS.md`.

## Recordings (`team/reports/characters/`, picture and sound of the game, High preset)
| File | Shows |
|---|---|
| `husband.mp4` | standing, walking, turning, running, three lines (warm, sad, hard) |
| `wife.mp4` | standing, five lines (calm, happy, sad, afraid, distressed), walking beside him |
| `daughter.mp4` | restless standing, four lines, walking with both, two punches that do nothing |
| `story.mp4` | the first conversation of the chapter, voiced |

## Checked
| What | Result |
|---|---|
| `npm test` (60 unit tests, four movement labs, the build) | all pass |
| Movement labs with the husband's manner laid over | pass; worst foot into a wall 14.7 cm, 14.4 without it |
| Modes apart, in a browser (11 checks: look, wardrobe, tab, purse, saves, back and forth) | all pass |
| The chapter from start to end by robot, both endings | pass, no errors, everyone's voice heard |
| Another body and other clips through `cast.js` | pass; found and fixed: a body shared with the townspeople lost its own clips |
| Punch and jeep at the daughter; punch at a town child; punch at a grown townsman | nothing; nothing; still lands |
| Speech recognition on the voices | 91 to 98 % of words for the leads, the story's people and grown townspeople; 67 % for the town child (six very short lines) |

## Cost (12th Gen Intel(R) Core(TM) i5-12500H, RTX 3050 4 GB, Chrome without a window, 1920x1080 window)
The manner of one character, thousandths of a millisecond a frame:

| | two-handed gesture, close | close | to 26 m | to 55 m |
|---|---|---|---|---|
| Wife, Lowest / High | 103 / 128 | 40 / 43 | 5 / 6 | 4 / 5 |
| Daughter, Lowest / High | 93 / 112 | 33 / 40 | 5 / 6 | 4 / 5 |

Whole frame with the three close by (ms, middle of five turns). The second column has the layer switched off, the third has the two companions gone:

| Preset | With | Layer off | Companions gone | Draws, with / gone |
|---|---|---|---|---|
| Lowest | 6.6 | 6.3 | 5.7 | 91 / 85 |
| Low | 10.4 | 9.9 | 8.6 | 124 / 113 |
| Medium | 8.8 | 9.1 | 8.9 | 165 / 154 |
| High | 9.4 | 9.6 | 9.7 | 197 / 272 (looking elsewhere) |
| Ultra | 12.9 | 14.6 | 14.8 | 238 / 227 |
| Cinematic | 10.6 | 9.7 | 9.9 | 257 / 246 |

From Medium up the frame figures swing more between turns (up to 6 ms) than the layer costs, and the automatic resolution was on, so rows cannot be compared with
each other. The first table is the reliable one. Not measured on the Intel chip or a weaker computer.

## Known limits
- The daughter is one of the town's children in modern clothes, with an adult voice raised in pitch. She is not in chapter one, where Tara has died; she is seen only on the test stage.
- Pain and effort sounds ("Ugh!") are spoken words, not real cries. They need an actor.
- The wife walks with the general woman's walk under her own layer; her long skirt hides most of the difference. Real difference needs her own clips.
- Townspeople's talk (E) is written, not voiced; only their greetings and shouts are. The letter is not read aloud: whose voice reads it is a story decision.
- No sitting down together, hand-holding or embraces: they need paired animation.
- Dish names (jalebi, samosa, momos) and place names stay, as in English writing about the hills. Prices and some goods are still later than 1970.
- Whether the voices sound right to the ear has not been judged by a person.
