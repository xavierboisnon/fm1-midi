// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { validateProfile, profileFromState, profileBytes, encodeProfile, decodeProfile, PROFILE_MAX_BYTES } from "../../app/web/emu/profile.js";

const state = { bank: 2, assignments: Array.from({ length: 16 }, (_, i) => ({
  bank: i >> 2, knob: i % 4, cc: 20 + i, channel: i % 17, mode: i % 3, name: `Knob${i}`,
})) };
const profile = profileFromState("My Loopy", state);
assert.deepEqual(decodeProfile(encodeProfile(profile)), profile);
assert.deepEqual(validateProfile({ ...profile, assignments: [...profile.assignments].reverse() }), profile);
const bytes = profileBytes(profile);
assert.equal(bytes.length, 193);
assert.equal(bytes[0], 2);
assert.deepEqual([...bytes.slice(1, 4)], [20, 0, 0]);
assert.equal(bytes[1 + 15 * 12], 35);
assert.equal(bytes[12], 0);

const invalids = [null, [], {}, { ...profile, version: 2 }, { ...profile, format: "other" },
  { ...profile, name: "" }, { ...profile, name: "x".repeat(65) }, { ...profile, name: "bad\nname" },
  { ...profile, bank: 4 }, { ...profile, extra: true }, { ...profile, assignments: profile.assignments.slice(1) }];
for (const value of invalids) assert.throws(() => validateProfile(value));
for (const patch of [{ cc: 120 }, { cc: "20" }, { channel: 17 }, { mode: 3 }, { name: "TooLongName" },
  { name: "é" }, { knob: -1 }, { bank: 0.5 }, { unknown: true }]) {
  const assignments = structuredClone(profile.assignments);
  Object.assign(assignments[15], patch);
  assert.throws(() => validateProfile({ ...profile, assignments }));
}
const duplicate = structuredClone(profile);
duplicate.assignments[15] = duplicate.assignments[0];
assert.throws(() => validateProfile(duplicate));
assert.throws(() => decodeProfile("not json"));
assert.throws(() => decodeProfile(" ".repeat(PROFILE_MAX_BYTES + 1)));
assert.throws(() => decodeProfile('{"__proto__":{},"format":"fm1-midi-encoders","version":1}'));
assert.deepEqual(state.assignments[0], { bank: 0, knob: 0, cc: 20, channel: 0, mode: 0, name: "Knob0" });
console.log("profile format: round trip, ordering, wire bytes, bounds and invalid input rejection passed");
