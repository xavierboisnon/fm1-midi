// SPDX-License-Identifier: MPL-2.0
// Explicit FMC2 codec, independent of the C struct layout. Shared by React and Node tests.
import { validateProfile } from "../../app/web/emu/profile.js";
export const WIRE_SIZE = 3134;
export const BUTTONS = ["FX", "SELECT", "ENV", "LFO", "EDIT", "GLOBAL", "HOME", "SAVE", "ARP", "SEQ", "PLAY", "REC", "OCT−", "OCT+"];
export const TYPES = ["CTL-1", "CC", "Note", "Program Change", "Macro", "Banque", "Profil", "Désactivé"];
const fail = () => { throw new Error("Configuration invalide : vérifiez les plages, noms ASCII et commandes réservées."); };
const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
const name = (s, max) => typeof s === "string" && new RegExp(`^[\\x20-\\x7e]{0,${max}}$`).test(s);
const fields = (o, names) => o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).length === names.length && names.every(k => Object.hasOwn(o, k));
const array = (a, n) => Array.isArray(a) && a.length === n;
export function defaults() {
  return {
    format: "fm1-midi-configuration", version: 2, name: "Mon FM1", bank: 0,
    encoders: Array.from({length:16}, (_, i) => ({cc: [[74,71,1,7],[73,72,75,76],[16,17,18,19],[20,21,22,23]][i>>2][i%4], channel:0, mode:0, name:"", ramp:0, acceleration:0, ignoreFeedback:0})),
    switches: Array.from({length:164}, () => ({type:0, channel:0, number:0, on:0, off:0, toggle:0, led:0, name:""})),
    macros: Array.from({length:4}, () => ({name:"", steps:[]})),
  };
}
export function validate(value) {
  const c = value;
  if (!fields(c, ["format","version","name","bank","encoders","switches","macros"]) || c.format !== "fm1-midi-configuration" || c.version !== 2 || !name(c.name,16) || !int(c.bank,3) || !array(c.encoders,16) || !array(c.switches,164) || !array(c.macros,4)) fail();
  for (const e of c.encoders) if (!fields(e,["cc","channel","mode","name","ramp","acceleration","ignoreFeedback"]) || !int(e.cc,119) || !int(e.channel,16) || !int(e.mode,2) || !name(e.name,8) || !int(e.ramp,2000) || !int(e.acceleration,2) || !int(e.ignoreFeedback,1)) fail();
  c.switches.forEach((s,i) => {
    if (!fields(s,["type","channel","number","on","off","toggle","led","name"]) || !int(s.type,7) || !int(s.channel,16) || !int(s.number,127) || !int(s.on,127) || !int(s.off,127) || !int(s.toggle,1) || !int(s.led,3) || !name(s.name,8)) fail();
    if (([33,38].includes(i%41) && s.type !== 0) || (s.type === 1 && s.number > 119) || ([4,5,6].includes(s.type) && s.number > 3) || (s.toggle && ![1,2].includes(s.type)) || (s.type === 2 && !s.on)) fail();
  });
  for (const m of c.macros) {
    if (!fields(m,["name","steps"]) || !name(m.name,8) || !Array.isArray(m.steps) || m.steps.length > 8) fail();
    let duration = 0;
    for (const s of m.steps) {
      if (!fields(s,["delay","type","channel","number","value"]) || !int(s.delay,10000) || !int(s.type,3) || !int(s.channel,16) || !int(s.number,127) || !int(s.value,127) || (s.type === 0 && s.number > 119)) fail();
      duration += s.delay;
    }
    if (duration > 30000) fail();
  }
  return structuredClone(c);
}
export function encode(value) {
  const c = validate(value), bytes = new Uint8Array(WIRE_SIZE), view = new DataView(bytes.buffer);
  let o = 0;
  const u8 = v => { bytes[o++] = v; };
  const u16 = v => { view.setUint16(o,v,true); o+=2; };
  const text = (s,n) => { for (let i=0;i<n;i++) u8(i<s.length?s.charCodeAt(i):0); };
  text("FMC2",4); u8(c.bank);
  for (const e of c.encoders) { u8(e.cc); u8(e.channel); u8(e.mode); text(e.name,9); }
  for (const s of c.switches) { for (const k of ["type","channel","number","on","off","toggle","led"]) u8(s[k]); text(s.name,9); }
  for (const e of c.encoders) { u16(e.ramp); u8(e.acceleration); u8(e.ignoreFeedback); }
  for (const m of c.macros) {
    text(m.name,9); u8(m.steps.length);
    for (let i=0;i<8;i++) { const s=m.steps[i] || {delay:0,type:0,channel:0,number:0,value:0}; u16(s.delay); u8(s.type); u8(s.channel); u8(s.number); u8(s.value); }
  }
  text(c.name,17);
  if (o !== WIRE_SIZE) throw new Error("Codec size mismatch");
  return bytes;
}
export function decode(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== WIRE_SIZE) fail();
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength); let o=0;
  const u8=()=>bytes[o++], u16=()=>{const v=view.getUint16(o,true);o+=2;return v;};
  const text=n=>{const b=bytes.slice(o,o+n);o+=n;const z=b.indexOf(0);if(z<0 && n!==4)fail();return String.fromCharCode(...b.slice(0,z<0?n:z));};
  if(text(4)!=="FMC2")fail();
  const c=defaults();c.bank=u8();
  const encoders=Array.from({length:16},()=>({cc:u8(),channel:u8(),mode:u8(),name:text(9)}));
  c.switches=Array.from({length:164},()=>({type:u8(),channel:u8(),number:u8(),on:u8(),off:u8(),toggle:u8(),led:u8(),name:text(9)}));
  c.encoders=encoders.map(e=>({...e,ramp:u16(),acceleration:u8(),ignoreFeedback:u8()}));
  c.macros=Array.from({length:4},()=>{const name=text(9),count=u8();if(count>8)fail();const steps=Array.from({length:8},()=>({delay:u16(),type:u8(),channel:u8(),number:u8(),value:u8()}));return {name,steps:steps.slice(0,count)};});
  c.name=text(17);return validate(c);
}
export function parse(text) {
  if (new TextEncoder().encode(text).length > 65536) throw new Error("Fichier trop volumineux (64 Kio maximum).");
  const value=JSON.parse(text);
  if(value?.format==="fm1-midi-encoders") {
    const old=validateProfile(value),c=defaults();c.name=old.name;c.bank=old.bank;
    c.encoders=old.assignments.map((a,i)=>({...c.encoders[i],cc:a.cc,channel:a.channel,mode:a.mode,name:a.name}));
    return validate(c);
  }
  return validate(value);
}
