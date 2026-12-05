// SPDX-License-Identifier: MPL-2.0
// Copyright (C) 2026 Charles Vestal
// CTL-1's own part of fm1-base's emulator worklet (base/web/emu/worklet.js): a key with the velocity it lands with
// and how hard it is pressed (app.js: { type: "app", key, vel 1..127 or 0 up, press 0..1000 }) to the firmware's
// key sensing (web_key: velocity and aftertouch with Touch on).
import { validateProfile, profileFromState, profileBytes } from "./profile.js";
function controlSnapshot(fm1, result = null) {
  const ex = fm1.ex, assignments = [];
  for (let bank = 0; bank < 4; bank++) {
    for (let knob = 0; knob < 4; knob++) {
      const packed = ex.web_control_read(bank, knob);
      const bytes = new Uint8Array(ex.memory.buffer, ex.web_control_name(), 9);
      let name = "";
      for (const byte of bytes) { if (!byte) break; name += String.fromCharCode(byte); }
      assignments.push({ bank, knob, cc: packed & 127, channel: packed >> 8 & 255, mode: packed >> 16 & 255, name });
    }
  }
  const state = { bank: ex.web_control_bank(-1), assignments };
  const signature = JSON.stringify(state);
  if (result || signature !== fm1.controlSignature) {
    fm1.controlSignature = signature;
    fm1.port.postMessage({ type: "app", controls: state, result });
  }
  return state;
}

globalThis.fm1App = {
  load(fm1) {
    // A reloaded WASM instance starts a new device clock and event sequence.
    fm1.controlPoll = fm1.controlMonitorPoll = undefined;
    fm1.controlSignature = undefined;
    fm1.controlEventSequence = 0;
  },
  message(fm1, m) {
    if (m.key !== undefined) fm1.ex.web_key(m.key >>> 0, m.vel >>> 0, m.press >>> 0);
    if (m.control === "export" || m.control === "import") {
      try {
        if (m.control === "export") {
          const profile = profileFromState(m.name, controlSnapshot(fm1));
          fm1.port.postMessage({ type: "app", profileResult: { action: "export", ok: true, profile } });
        } else {
          const profile = validateProfile(m.profile), bytes = profileBytes(profile);
          new Uint8Array(fm1.ex.memory.buffer, fm1.ex.web_control_profile(), bytes.length).set(bytes);
          const rc = fm1.ex.web_control_import();
          if (rc) throw new Error(rc === -2 ? "La sauvegarde a échoué ; la configuration précédente reste active." : "Configuration refusée par le firmware.");
          fm1.controlEventSequence = 0;
          fm1.publish();
          controlSnapshot(fm1);
          fm1.port.postMessage({ type: "app", profileResult: { action: "import", ok: true, profile } });
        }
      } catch (error) {
        fm1.port.postMessage({ type: "app", profileResult: { action: m.control, ok: false, error: error.message } });
      }
    } else if (m.control === "bank") {
      if (Number.isInteger(m.bank) && m.bank >= 0 && m.bank < 4) fm1.ex.web_control_bank(m.bank);
      controlSnapshot(fm1);
    } else if (m.control === "configure") {
      const mode = m.mode === undefined ? 0 : m.mode;
      const valid = Number.isInteger(m.bank) && m.bank >= 0 && m.bank < 4 &&
        Number.isInteger(m.knob) && m.knob >= 0 && m.knob < 4 &&
        Number.isInteger(m.cc) && m.cc >= 0 && m.cc <= 119 &&
        Number.isInteger(m.channel) && m.channel >= 0 && m.channel <= 16 &&
        Number.isInteger(mode) && mode >= 0 && mode <= 2 &&
        typeof m.name === "string" && /^[\x20-\x7e]{0,8}$/.test(m.name);
      let ok = false, saved = false;
      if (valid) {
        const bytes = new Uint8Array(fm1.ex.memory.buffer, fm1.ex.web_control_name(), 9);
        bytes.fill(0);
        for (let i = 0; i < m.name.length; i++) bytes[i] = m.name.charCodeAt(i);
        ok = fm1.ex.web_control_configure_mode(m.bank, m.knob, m.cc, m.channel, mode) === 0;
        saved = ok && fm1.ex.web_control_save() === 0;
        if (saved) fm1.publish();        // publish saved objects before confirming to the page
      }
      controlSnapshot(fm1, { ok, saved, bank: m.bank, knob: m.knob });
    }
  },
  process(fm1) {
    const now = fm1.ex.web_now();
    // Show the latest produced CC at most 30 times/s, without changing the MIDI stream.
    if (fm1.controlMonitorPoll === undefined || now - fm1.controlMonitorPoll >= 34) {
      fm1.controlMonitorPoll = now;
      const sequence = fm1.ex.web_control_event_sequence();
      if (sequence && sequence !== fm1.controlEventSequence) {
        fm1.controlEventSequence = sequence;
        const info = fm1.ex.web_control_event_info(), packet = fm1.ex.web_control_event_packet();
        fm1.port.postMessage({ type: "app", controlEvent: {
          sequence, bank: info & 255, knob: info >> 8 & 255, mode: info >> 16 & 255, delta: info >> 24,
          channel: (packet >> 8 & 15) + 1, cc: packet >> 16 & 127, value: packet >>> 24,
          bytes: [packet >> 8 & 255, packet >> 16 & 127, packet >>> 24],
        } });
      }
    }
    if (fm1.controlPoll === undefined || now - fm1.controlPoll >= 250) {
      fm1.controlPoll = now;
      controlSnapshot(fm1);
    }
  },
};
