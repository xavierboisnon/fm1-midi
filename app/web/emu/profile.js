// SPDX-License-Identifier: MPL-2.0
// Versioned, encoder-only exchange format shared by the page, worklet and Node tests.
export const PROFILE_MAX_BYTES = 16384;
const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const keys = (v, allowed) => Object.keys(v).every((k) => allowed.includes(k));

export function validateProfile(p) {
  if (!object(p) || p.format !== "fm1-midi-encoders" || p.version !== 1)
    throw new Error("Format ou version de configuration non pris en charge.");
  if (!keys(p, ["format", "version", "name", "bank", "assignments"]) ||
      typeof p.name !== "string" || !p.name.trim() || p.name.length > 64 || /[\x00-\x1f\x7f]/.test(p.name) ||
      !integer(p.bank, 0, 3) || !Array.isArray(p.assignments) || p.assignments.length !== 16)
    throw new Error("Configuration incomplète : nom, banque et 16 assignations sont nécessaires.");
  const assignments = new Array(16);
  for (const a of p.assignments) {
    if (!object(a) || !keys(a, ["bank", "knob", "cc", "channel", "mode", "name"]) ||
        !integer(a.bank, 0, 3) || !integer(a.knob, 0, 3) || !integer(a.cc, 0, 119) ||
        !integer(a.channel, 0, 16) || !integer(a.mode, 0, 2) || typeof a.name !== "string" || !/^[\x20-\x7e]{0,8}$/.test(a.name))
      throw new Error("Assignation invalide : vérifiez nom, CC, canal et mode.");
    const index = a.bank * 4 + a.knob;
    if (assignments[index]) throw new Error("Deux assignations désignent le même encodeur.");
    assignments[index] = { bank: a.bank, knob: a.knob, cc: a.cc, channel: a.channel, mode: a.mode, name: a.name };
  }
  return { format: "fm1-midi-encoders", version: 1, name: p.name.trim(), bank: p.bank, assignments };
}

export function profileFromState(name, state) {
  return validateProfile({ format: "fm1-midi-encoders", version: 1, name, ...state });
}

export function decodeProfile(text) {
  if (typeof text !== "string" || text.length > PROFILE_MAX_BYTES)
    throw new Error("Fichier trop volumineux (16 Kio maximum).");
  let value;
  try { value = JSON.parse(text); } catch { throw new Error("Le fichier n'est pas un document JSON valide."); }
  return validateProfile(value);
}

export function encodeProfile(profile) { return JSON.stringify(validateProfile(profile), null, 2) + "\n"; }

export function profileBytes(profile) {
  const p = validateProfile(profile), bytes = new Uint8Array(193);
  bytes[0] = p.bank;
  p.assignments.forEach((a, i) => {
    const offset = 1 + i * 12;
    bytes.set([a.cc, a.channel, a.mode], offset);
    for (let j = 0; j < a.name.length; j++) bytes[offset + 3 + j] = a.name.charCodeAt(j);
  });
  return bytes;
}
