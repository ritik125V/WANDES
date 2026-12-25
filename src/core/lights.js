// A lamp that is off, or too far away to reach, costs nothing. three.js works out the full shine of every point and spot
// light for every pixel, also of those whose brightness is 0: the three street lamps and the headlights took 2.3 to
// 3.5 ms of each frame on an Iris Xe at noon (team/reports/PHASE-4.5.md). The picture is the same to the bit.
// Must be imported before the shadow code (CSM) is made: it copies this text into every material.
import { CSMShader } from 'three/addons/csm/CSMShader.js';

export function skipDarkLights(src) {
  let n = 0;
  const wrap = (s, info, type) => {   // from the line that reads the lamp to its RE_Direct
    const re = new RegExp(`(${info}\\( ${type}, geometryPosition, directLight \\);)([\\s\\S]*?RE_Direct\\([^;]*;)`);
    return s.replace(re, (_, a, b) => { n++; return `if ( ${type}.color.r + ${type}.color.g + ${type}.color.b > 0.0 ) {\n${a}\nif ( directLight.visible ) {${b}\n}\n}`; });
  };
  const out = wrap(wrap(src, 'getPointLightInfo', 'pointLight'), 'getSpotLightInfo', 'spotLight');
  return n === 2 ? out : src;   // (three changed its text: leave it as it is; the unit test says so)
}
CSMShader.lights_fragment_begin = skipDarkLights(CSMShader.lights_fragment_begin);
