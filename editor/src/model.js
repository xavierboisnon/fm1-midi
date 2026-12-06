// SPDX-License-Identifier: MPL-2.0
// Explicit FMC8 codec (imports FMC2/3/4/5/6/7), independent of the C struct layout. Shared by React and Node tests.
import { validateProfile } from "../../app/web/emu/profile.js";
export const V2_SIZE = 3134;
export const V3_SIZE = V2_SIZE + 2902;
export const V4_SIZE = V3_SIZE + 3784;
export const V5_SIZE = V4_SIZE + 123;
export const V6_SIZE = V4_SIZE + 211;
export const V7_SIZE = V6_SIZE + 8*27*24;
export const WIRE_SIZE = V7_SIZE + 114;
export const pressureDefaults = () => ({mode:0,threshold:4,sensitivity:100,curve:0,smoothing:30,keys:Array.from({length:27},()=>({light:0,firm:0}))});
export const EXPRESSION_FIELDS = ["policy","action","channel","number","on","off","toggle","velocity","velMin","velMax","velCurve","pressure","pressureChannel","pressureNumber","minimum","maximum","curve","release","releaseValue","reserved"];
export const expressionBindingDefaults = () => ({policy:0,action:0,channel:0,number:0,on:127,off:0,toggle:0,velocity:0,velMin:1,velMax:127,velCurve:0,pressure:0,pressureChannel:0,pressureNumber:0,minimum:0,maximum:127,curve:0,release:0,releaseValue:0,reserved:0,smoothing:0,returnTime:300});
export const expressionDefaults = () => Array.from({length:8},()=>Array.from({length:27},()=>({...expressionBindingDefaults(),policy:0,on:0,velMin:0,velMax:0,maximum:0,returnTime:0})));
export const instrumentDefaults = () => ({enabled:0,channel:0,cc:0,entries:Array.from({length:26},(_,i)=>({key:i+1,value:i+1,name:""}))});
export const JSON_MAX_BYTES = 262144;
export const modeBindingDefaults = () => ({kind:0,channel:0,number:0,on:0,off:0,toggle:0,led:0,name:"",ramp:0,acceleration:0,ignoreFeedback:0});
export const MODE_TYPES = ["Conserver", "Réglage classique", "CC absolu", "CC relatif offset 64", "CC relatif complément à deux", "Note", "Program Change", "Macro", "Profil", "Désactivé", "Banque classique"];
export const MODE_CONTROLS = ["Knob 1", "Knob 2", "Knob 3", "Knob 4", "SELECT (rotation)", "ALGORITHM", "PRESET", "MASTER"];
export const modeDefaults = () => ({enabled:0,startup:0,hold:0,names:Array(8).fill(""),selectors:Array.from({length:41},()=>({mode:0,behavior:0})),bindings:Array.from({length:8},()=>Array.from({length:49},()=>modeBindingDefaults()))});
export const BUTTONS = ["FX", "SELECT", "ENV", "LFO", "EDIT", "GLOBAL", "HOME", "SAVE", "ARP", "SEQ", "PLAY", "REC", "OCT−", "OCT+"];
export const TYPES = ["CTL-1", "CC", "Note", "Program Change", "Macro", "Banque", "Profil", "Désactivé"];
const fail = () => { throw new Error("Configuration invalide : vérifiez les plages, noms ASCII et commandes réservées."); };
const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
const name = (s, max) => typeof s === "string" && new RegExp(`^[\\x20-\\x7e]{0,${max}}$`).test(s);
const fields = (o, names) => o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).length === names.length && names.every(k => Object.hasOwn(o, k));
const array = (a, n) => Array.isArray(a) && a.length === n;
function migrateInstruments(old) {
  if(!fields(old,["enabled","channel","cc","entries"]) || !int(old.enabled,1) || !int(old.channel,16) || !int(old.cc,119) || !array(old.entries,8))fail();
  const next=instrumentDefaults(),keys=new Set();
  Object.assign(next,{enabled:old.enabled,channel:old.channel,cc:old.cc});
  for(const e of old.entries) {
    if(!fields(e,["key","value","name"]) || !int(e.key,26) || !int(e.value,127) || !name(e.name,12))fail();
    if(!e.key)continue;
    if(keys.has(e.key))fail();keys.add(e.key);
    next.entries[e.key-1]={key:e.key,value:e.value,name:e.name.slice(0,5)};
  }
  return next;
}
export function defaults() {
  return {
    format: "fm1-midi-configuration", version: 8, pressure:pressureDefaults(), expression: expressionDefaults(), instruments: instrumentDefaults(), modes: modeDefaults(), name: "Mon FM1", bank: 0,
    encoders: Array.from({length:16}, (_, i) => ({cc: [[74,71,1,7],[73,72,75,76],[16,17,18,19],[20,21,22,23]][i>>2][i%4], channel:0, mode:0, name:"", ramp:0, acceleration:0, ignoreFeedback:0})),
    switches: Array.from({length:164}, () => ({type:0, channel:0, number:0, on:0, off:0, toggle:0, led:0, name:""})),
    macros: Array.from({length:4}, () => ({name:"", steps:[]})),
  };
}
export function validate(value) {
  if (value?.version === 2 && fields(value,["format","version","name","bank","encoders","switches","macros"])) value = {...value,version:4,modes:modeDefaults()};
  if (value?.version === 3 && fields(value,["format","version","name","bank","encoders","switches","macros","modes"])) {
    value=structuredClone(value);
    if (!Array.isArray(value.modes?.bindings)) fail();
    value.modes.bindings=value.modes.bindings.map(row=>{
      if(!Array.isArray(row))fail();
      return row.map((b,i)=>{
        if(!fields(b,["kind","channel","number","on","off","toggle","led"]))fail();
        return {...modeBindingDefaults(),...b,acceleration:i<7?1:0};
      });
    });
    value.version=4;
  }
  if(value?.version===4 && fields(value,["format","version","name","bank","encoders","switches","macros","modes"])) value={...value,version:6,instruments:instrumentDefaults()};
  if(value?.version===5 && fields(value,["format","version","name","bank","encoders","switches","macros","modes","instruments"])) value={...value,version:6,instruments:migrateInstruments(value.instruments)};
  if(value?.version===6 && fields(value,["format","version","name","bank","encoders","switches","macros","modes","instruments"])) value={...value,version:7,expression:expressionDefaults()};
  if(value?.version===7 && fields(value,["format","version","name","bank","encoders","switches","macros","modes","instruments","expression"])) value={...value,version:8,pressure:pressureDefaults()};
  const c = value;
  if (!fields(c, ["format","version","name","bank","encoders","switches","macros","modes","instruments","expression","pressure"]) || c.format !== "fm1-midi-configuration" || c.version !== 8 || !name(c.name,16) || !int(c.bank,3) || !array(c.encoders,16) || !array(c.switches,164) || !array(c.macros,4)) fail();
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
  const m=c.modes;
  if (!fields(m,["enabled","startup","hold","names","selectors","bindings"]) || !int(m.enabled,1) || !int(m.startup,7) || !int(m.hold,2000) || (m.hold && m.hold<100) || !array(m.names,8) || m.names.some(n=>!name(n,8)) || !array(m.selectors,41) || !array(m.bindings,8)) fail();
  m.selectors.forEach((s,i)=>{if(!fields(s,["mode","behavior"]) || !int(s.mode,8) || !int(s.behavior,2) || ([33,38].includes(i)&&s.mode))fail();});
  for(const row of m.bindings) {
    if(!array(row,49))fail();
    row.forEach((b,i)=>{
      if(!fields(b,["kind","channel","number","on","off","toggle","led","name","ramp","acceleration","ignoreFeedback"]) || !int(b.kind,10) || !int(b.channel,16) || !int(b.number,127) || !int(b.on,127) || !int(b.off,127) || !int(b.toggle,1) || !int(b.led,3) || !name(b.name,8) || !int(b.ramp,2000) || !int(b.acceleration,2) || !int(b.ignoreFeedback,1))fail();
      if((i>=8&&(b.ramp||b.acceleration||b.ignoreFeedback)) || (i===7&&(b.ramp||b.acceleration)))fail();
      if(([2,3,4].includes(b.kind)&&b.number>119) || ([7,8,10].includes(b.kind)&&b.number>3) || (b.kind===5&&!b.on) || (b.toggle&&![2,5].includes(b.kind)))fail();
      if((i<8&&(b.toggle||(b.kind>4&&b.kind!==9))) || (i===7&&[3,4].includes(b.kind)) || (i>=8&&[3,4].includes(b.kind)) || ([41,46].includes(i)&&![0,1].includes(b.kind)))fail();
    });
  }
  const ins=c.instruments;
  if(!fields(ins,["enabled","channel","cc","entries"]) || !int(ins.enabled,1) || !int(ins.channel,16) || !int(ins.cc,119) || !array(ins.entries,26))fail();
  for(const [i,e] of ins.entries.entries()) {
    if(!fields(e,["key","value","name"]) || e.key!==i+1 || !int(e.value,127) || !name(e.name,5))fail();
  }
  if(!array(c.expression,8))fail();
  for(const row of c.expression) {
    if(!array(row,27))fail();
    for(const e of row) {
      if(!fields(e,[...EXPRESSION_FIELDS,"smoothing","returnTime"]))fail();
      const limits={policy:3,action:3,channel:16,number:127,on:127,off:127,toggle:1,velocity:1,velMin:127,velMax:127,velCurve:2,pressure:4,pressureChannel:16,pressureNumber:127,minimum:127,maximum:127,curve:2,release:2,releaseValue:127,reserved:0,smoothing:2000,returnTime:5000};
      for(const [key,max] of Object.entries(limits))if(!int(e[key],max))fail();
      if((e.action===1&&e.number>119)||(e.action===2&&!e.on)||(e.pressure===1&&e.pressureNumber>119)||(e.toggle&&![1,2].includes(e.action)))fail();
    }
  }
  const p=c.pressure;
  if(!fields(p,["mode","threshold","sensitivity","curve","smoothing","keys"]) || !int(p.mode,1) || !int(p.threshold,126) || !int(p.sensitivity,200) || p.sensitivity<10 || !int(p.curve,2) || !int(p.smoothing,1000) || !array(p.keys,27))fail();
  for(const k of p.keys) {
    if(!fields(k,["light","firm"]) || !int(k.light,1023) || !int(k.firm,1023))fail();
    if((k.light||k.firm)&&(k.firm<=185||k.light<k.firm+8))fail();
  }
  return structuredClone(c);
}
export function encode(value) {
  const c = validate(value), bytes = new Uint8Array(WIRE_SIZE), view = new DataView(bytes.buffer);
  let o = 0;
  const u8 = v => { bytes[o++] = v; };
  const u16 = v => { view.setUint16(o,v,true); o+=2; };
  const text = (s,n) => { for (let i=0;i<n;i++) u8(i<s.length?s.charCodeAt(i):0); };
  text("FMC8",4); u8(c.bank);
  for (const e of c.encoders) { u8(e.cc); u8(e.channel); u8(e.mode); text(e.name,9); }
  for (const s of c.switches) { for (const k of ["type","channel","number","on","off","toggle","led"]) u8(s[k]); text(s.name,9); }
  for (const e of c.encoders) { u16(e.ramp); u8(e.acceleration); u8(e.ignoreFeedback); }
  for (const m of c.macros) {
    text(m.name,9); u8(m.steps.length);
    for (let i=0;i<8;i++) { const s=m.steps[i] || {delay:0,type:0,channel:0,number:0,value:0}; u16(s.delay); u8(s.type); u8(s.channel); u8(s.number); u8(s.value); }
  }
  text(c.name,17);
  const m=c.modes; u8(m.enabled); u8(m.startup); u16(m.hold);
  m.names.forEach(n=>text(n,9));
  m.selectors.forEach(s=>{u8(s.mode);u8(s.behavior);});
  m.bindings.forEach(row=>row.forEach(b=>{for(const k of ["kind","channel","number","on","off","toggle","led"])u8(b[k]);}));
  m.bindings.forEach(row=>row.forEach(b=>text(b.name,9)));
  m.bindings.forEach(row=>row.slice(0,8).forEach(b=>{u16(b.ramp);u8(b.acceleration);u8(b.ignoreFeedback);}));
  const ins=c.instruments;u8(ins.enabled);u8(ins.channel);u8(ins.cc);
  ins.entries.forEach(e=>{u8(e.key);u8(e.value);text(e.name,6);});
  c.expression.forEach(row=>row.forEach(e=>{EXPRESSION_FIELDS.forEach(k=>u8(e[k]));u16(e.smoothing);u16(e.returnTime);}));
  const p=c.pressure;u8(p.mode);u8(p.threshold);u8(p.sensitivity);u8(p.curve);u16(p.smoothing);p.keys.forEach(k=>{u16(k.light);u16(k.firm);});
  if (o !== WIRE_SIZE) throw new Error("Codec size mismatch");
  return bytes;
}
export function decode(bytes) {
  if (!(bytes instanceof Uint8Array) || ![WIRE_SIZE,V7_SIZE,V6_SIZE,V2_SIZE,V3_SIZE,V4_SIZE,V5_SIZE].includes(bytes.length)) fail();
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength); let o=0;
  const u8=()=>bytes[o++], u16=()=>{const v=view.getUint16(o,true);o+=2;return v;};
  const text=n=>{const b=bytes.slice(o,o+n);o+=n;const z=b.indexOf(0);if(z<0 && n!==4)fail();return String.fromCharCode(...b.slice(0,z<0?n:z));};
  const magic=text(4);if(!((magic==="FMC2"&&bytes.length===V2_SIZE)||(magic==="FMC3"&&bytes.length===V3_SIZE)||(magic==="FMC4"&&bytes.length===V4_SIZE)||(magic==="FMC5"&&bytes.length===V5_SIZE)||(magic==="FMC6"&&bytes.length===V6_SIZE)||(magic==="FMC7"&&bytes.length===V7_SIZE)||(magic==="FMC8"&&bytes.length===WIRE_SIZE)))fail();
  const c=defaults();c.bank=u8();
  const encoders=Array.from({length:16},()=>({cc:u8(),channel:u8(),mode:u8(),name:text(9)}));
  c.switches=Array.from({length:164},()=>({type:u8(),channel:u8(),number:u8(),on:u8(),off:u8(),toggle:u8(),led:u8(),name:text(9)}));
  c.encoders=encoders.map(e=>({...e,ramp:u16(),acceleration:u8(),ignoreFeedback:u8()}));
  c.macros=Array.from({length:4},()=>{const name=text(9),count=u8();if(count>8)fail();const steps=Array.from({length:8},()=>({delay:u16(),type:u8(),channel:u8(),number:u8(),value:u8()}));return {name,steps:steps.slice(0,count)};});
  c.name=text(17);
  if(magic!=="FMC2") {
    c.modes={enabled:u8(),startup:u8(),hold:u16(),names:Array.from({length:8},()=>text(9)),selectors:Array.from({length:41},()=>({mode:u8(),behavior:u8()})),bindings:Array.from({length:8},()=>Array.from({length:49},()=>({kind:u8(),channel:u8(),number:u8(),on:u8(),off:u8(),toggle:u8(),led:u8()})))};
  }
  if(["FMC4","FMC5","FMC6","FMC7","FMC8"].includes(magic)) {
    c.modes.bindings.forEach(row=>row.forEach(b=>Object.assign(b,{name:text(9),ramp:0,acceleration:0,ignoreFeedback:0})));
    c.modes.bindings.forEach(row=>row.slice(0,8).forEach(b=>Object.assign(b,{ramp:u16(),acceleration:u8(),ignoreFeedback:u8()})));
  } else if(magic==="FMC3") { c.version=3;delete c.instruments;delete c.expression;delete c.pressure; }
  if(magic==="FMC5")c.instruments=migrateInstruments({enabled:u8(),channel:u8(),cc:u8(),entries:Array.from({length:8},()=>({key:u8(),value:u8(),name:text(13)}))});
  if(["FMC6","FMC7","FMC8"].includes(magic))c.instruments={enabled:u8(),channel:u8(),cc:u8(),entries:Array.from({length:26},()=>({key:u8(),value:u8(),name:text(6)}))};
  if(["FMC7","FMC8"].includes(magic))c.expression=Array.from({length:8},()=>Array.from({length:27},()=>({...Object.fromEntries(EXPRESSION_FIELDS.map(k=>[k,u8()])),smoothing:u16(),returnTime:u16()})));
  if(magic==="FMC8")c.pressure={mode:u8(),threshold:u8(),sensitivity:u8(),curve:u8(),smoothing:u16(),keys:Array.from({length:27},()=>({light:u16(),firm:u16()}))};
  return validate(c);
}
export function parse(text) {
  if (new TextEncoder().encode(text).length > JSON_MAX_BYTES) throw new Error("Fichier trop volumineux (256 Kio maximum).");
  const value=JSON.parse(text);
  if(value?.format==="fm1-midi-encoders") {
    const old=validateProfile(value),c=defaults();c.name=old.name;c.bank=old.bank;
    c.encoders=old.assignments.map((a,i)=>({...c.encoders[i],cc:a.cc,channel:a.channel,mode:a.mode,name:a.name}));
    return validate(c);
  }
  return validate(value);
}
