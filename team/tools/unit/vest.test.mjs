import test from 'node:test';
import assert from 'node:assert/strict';
import { arms, throughVest, newArms } from '../../../src/player/arsenal.js';
test('a steel vest: four times as much as a body alone, and then it is gone', () => { newArms(); assert.equal(throughVest(10), 10); arms.vest = 100; let hp = 100, took = 0; while (hp > 0) { hp -= throughVest(5); took += 5; } assert.equal(took, 400); assert.equal(arms.vest, 0); });
test('a hit too great for what is left of it goes through', () => { arms.vest = 1; assert.equal(throughVest(100), 97); assert.equal(arms.vest, 0); newArms(); assert.equal(arms.vest, 0); });
