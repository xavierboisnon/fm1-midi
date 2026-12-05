// SPDX-License-Identifier: MPL-2.0
// Copyright (C) 2026 Charles Vestal
// The browser build as the page runs it (./build.sh --web): fm1-base's page with CTL-1's bits (tools/emu_page.py),
// its worklet with the emulator's parts: "resample" (in a browser whose audio runs at 48 kHz, many Macs, the FM-1's
// clock keeps the page's time: without it CTL-1 plays 48/44.1 fast and high), "midi" (what CTL-1 sends, to the
// page's MIDI out), and CTL-1's own (app_worklet.js: a key with its velocity, web_key). fm1-base's worklet under node
// (base/tests/emu_harness.mjs).
//   node tests/host/emu_page_test.mjs app/build/emu
import { existsSync, readFileSync } from "node:fs";
import { startEmu, check, done } from "../../base/tests/emu_harness.mjs";

const dir = process.argv[2] || "app/build/emu";
const read = (f) => existsSync(`${dir}/${f}`) ? readFileSync(`${dir}/${f}`, "utf8") : "";
const page = read("index.html");
check(page.includes("<title>CTL-1 in the browser</title>") && page.includes('<section class="help">') && page.includes('id="kvel"'),
      "fm1-base's page with CTL-1's name, help and keyboard velocity");
check(!page.includes("{{"), "no placeholder left in the page");
check(read("app_own.js").includes("CTL-1") && read("app.js").includes("app_own.js"), "CTL-1's app.js on the page");
check(read("app_worklet.js").includes("app_own_worklet.js"), "CTL-1's app_worklet.js in the worklet");
for (const p of ["resample", "midi"])
  check(read("app_worklet.js").includes(`${p}_worklet.js`) && existsSync(`${dir}/parts/${p}_worklet.js`), `the worklet has the part ${p}`);
const emu = await startEmu(dir, { sampleRate: 48000 });
emu.run(500);
const t0 = emu.ex.web_now();
emu.run(1000);
const ms = emu.ex.web_now() - t0;
check(Math.abs(ms - 1000) <= 12, `at 48 kHz the FM-1 ran ${ms} ms in the page's 1000`);
emu.take("midi");
emu.send({ type: "app", key: 7, vel: 40, press: 0 });                     // C4, as app.js sends it
const sounding = emu.run(300);
emu.send({ type: "app", key: 7, vel: 0, press: 0 });
emu.run(100);
const out = emu.take("midi").flatMap((m) => m.msgs).map((b) => [...b]);
check(out.some((b) => b[0] === 0x90 && b[1] === 60 && b[2]) && out.some((b) => (b[0] === 0x80 || (b[0] === 0x90 && !b[2])) && b[1] === 60),
      `a key from the page: note on and off to the MIDI out (${out.filter((b) => b[0] !== 0xf8).map((b) => b.map((x) => x.toString(16)).join(" ")).join(", ")})`);
check(sounding > 0.01, `and the FM-1's own sound plays it (peak ${sounding.toFixed(3)})`);
check(page.includes('id="assign-fields" disabled') && page.includes('id="assign-status"'), "configuration panel starts disabled until firmware is ready");
const snapshots = () => emu.take("app").filter((m) => m.controls);
let state = snapshots().at(-1)?.controls;
check(state?.assignments.length === 16 && state.bank === 0, "worklet publishes all sixteen assignments after boot");
emu.send({ type: "app", control: "configure", bank: 0, knob: 0, cc: 20, channel: 2, name: "Voice" });
let reply = snapshots().at(-1);
check(reply?.result?.saved && reply.controls.assignments[0].name === "Voice", "configuration goes through the worklet into firmware and is saved");
emu.run(100);
emu.take("midi");
emu.send({ type: "enc", role: 3, n: 1 }); emu.run(100);
check(emu.take("midi").flatMap((m) => m.msgs).some((b) => b[0] === 0xb1 && b[1] === 20 && b[2] === 65), "configured encoder sends CC 20 on channel 2");
for (const invalid of [{ name: "TooLongName" }, { name: "Voixé" }, { cc: 1.5 }, { channel: 17 }, { bank: -1 }, { mode: 3 }, { mode: 0.5 }]) {
  emu.send({ type: "app", control: "configure", bank: 0, knob: 0, cc: 20, channel: 2, name: "Voice", ...invalid });
  reply = snapshots().at(-1);
  check(reply?.result?.ok === false && reply.controls.assignments[0].name === "Voice", `invalid configuration rejected: ${JSON.stringify(invalid)}`);
}
emu.send({ type: "app", control: "bank", bank: 1 });
state = snapshots().at(-1)?.controls;
check(state?.bank === 1, "bank picker selects the firmware bank");
emu.send({ type: "app", control: "configure", bank: 1, knob: 0, cc: 21, channel: 3, name: "Reverb" });
check(snapshots().at(-1)?.result?.saved, "another bank can be configured independently");
const store = emu.msgs.filter((m) => m.store).at(-1)?.store;
check(store?.[0]?.length > 0, "saved project is published to the browser persistence layer");
await emu.send({ type: "load", wasm: readFileSync(`${dir}/app.wasm`), store, master: 4096 });
emu.run(500);
check(emu.ex.web_control_bank(-1) === 1 && emu.ex.web_control_read(0, 0) === (20 | 2 << 8), "loading saved browser objects restores bank and independent channel");
let label = new Uint8Array(emu.ex.memory.buffer, emu.ex.web_control_name(), 9);
check(new TextDecoder().decode(label.subarray(0, label.indexOf(0))) === "Voice", "saved custom name survives restart");
emu.send({ type: "app", control: "bank", bank: 0 });
snapshots();
emu.send({ type: "app", control: "configure", bank: 0, knob: 0, cc: 20, channel: 2, name: "Voice", mode: 1 });
reply = snapshots().at(-1);
check(reply?.result?.saved && reply.controls.assignments[0].mode === 1, "relative offset mode can be configured from the editor bridge");
emu.take("midi");
emu.send({ type: "enc", role: 3, n: -1 }); emu.run(100);
check(emu.take("midi").flatMap((m) => m.msgs).some((b) => b[0] === 0xb1 && b[1] === 20 && b[2] === 63), "relative offset mode sends 63 for a negative detent");
let event = emu.take("app").filter((m) => m.controlEvent).at(-1)?.controlEvent;
check(event?.delta === -1 && event.channel === 2 && event.cc === 20 && event.value === 63 && event.bytes.join() === "177,20,63",
      "movement monitor reports the actual relative output packet");
emu.send({ type: "app", control: "configure", bank: 0, knob: 0, cc: 20, channel: 2, name: "Voice", mode: 2 });
snapshots();
emu.take("midi");
emu.send({ type: "enc", role: 3, n: -1 }); emu.run(100);
check(emu.take("midi").flatMap((m) => m.msgs).some((b) => b[0] === 0xb1 && b[1] === 20 && b[2] === 127), "relative two's complement mode sends 127 for a negative detent");
event = emu.take("app").filter((m) => m.controlEvent).at(-1)?.controlEvent;
check(event?.mode === 2 && event.delta === -1 && event.value === 127, "monitor distinguishes the two encodings without inventing a position");
const relativeStore = emu.msgs.filter((m) => m.store).at(-1)?.store;
await emu.send({ type: "load", wasm: readFileSync(`${dir}/app.wasm`), store: relativeStore, master: 4096 });
emu.run(500);
check((emu.ex.web_control_read(0, 0) >> 16) === 2, "relative mode survives restart");
emu.send({ type: "app", control: "export", name: "My Loopy" });
let profileReply = emu.take("app").find((m) => m.profileResult)?.profileResult;
check(profileReply?.ok && profileReply.profile.assignments.length === 16, "export reads a complete current configuration from firmware");
const imported = structuredClone(profileReply.profile);
imported.name = "Imported"; imported.bank = 2;
Object.assign(imported.assignments[8], { name: "FXbus", cc: 91, channel: 4, mode: 2 });
const invalidImport = structuredClone(imported);
invalidImport.assignments[15].cc = 120;
const previous = emu.ex.web_control_read(2, 0);
emu.send({ type: "app", control: "import", profile: invalidImport });
profileReply = emu.take("app").find((m) => m.profileResult)?.profileResult;
check(profileReply?.ok === false && emu.ex.web_control_read(2, 0) === previous, "invalid import leaves existing settings untouched");
emu.send({ type: "app", control: "import", profile: imported });
profileReply = emu.take("app").find((m) => m.profileResult)?.profileResult;
check(profileReply?.ok && emu.ex.web_control_bank(-1) === 2 && emu.ex.web_control_read(2, 0) === (91 | 4 << 8 | 2 << 16),
      "import activates all assignments and selected bank together");
emu.take("midi");
emu.send({ type: "enc", role: 3, n: -1 }); emu.run(100);
check(emu.take("midi").flatMap((m) => m.msgs).some((b) => b[0] === 0xb3 && b[1] === 91 && b[2] === 127), "imported assignment controls the actual MIDI output");
const importedStore = emu.msgs.filter((m) => m.store).at(-1)?.store;
await emu.send({ type: "load", wasm: readFileSync(`${dir}/app.wasm`), store: importedStore, master: 4096 });
emu.run(100);
check(emu.ex.web_control_bank(-1) === 2 && emu.ex.web_control_read(2, 0) === (91 | 4 << 8 | 2 << 16), "imported configuration survives restart");
done();
