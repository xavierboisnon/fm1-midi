// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import {test} from "node:test";
import {defaults,validate,encode,decode,parse,WIRE_SIZE,V4_SIZE,V5_SIZE} from "../src/model.js";
test("FMC2 roundtrip covers all banks, switch types, options, macros and little endian",()=>{
    const c=defaults();c.bank=3;c.name="Loopy";
    Object.assign(c.encoders[15],{cc:119,channel:16,mode:2,name:"Track 16",ramp:2000,acceleration:2,ignoreFeedback:1});
    Object.assign(c.switches[163],{type:2,channel:16,number:127,on:127,off:0,toggle:1,led:3,name:"Loop"});
    c.macros[3]={name:"Record",steps:[{delay:1000,type:1,channel:2,number:60,value:100},{delay:10000,type:2,channel:2,number:60,value:0}]};
    const bytes=encode(c);assert.equal(bytes.length,WIRE_SIZE);assert.equal(bytes[0],70);assert.equal(bytes[4],3);
    assert.deepEqual(decode(bytes),c);assert.deepEqual(parse(JSON.stringify(c)),c);
    assert.equal(bytes[4+193+2624+15*4],208);assert.equal(bytes[4+193+2624+15*4+1],7);
});
test("strict validation protects bounds and reserved controls",()=>{
    for (const mutate of [c=>c.bank=4,c=>c.foo=1,c=>c.version=9,c=>c.name="é",c=>c.encoders[15].ramp=2001,c=>c.encoders[0].cc=120,c=>c.switches[33].type=7,c=>c.switches[38+41].type=4,c=>c.switches[0].toggle=1,c=>Object.assign(c.switches[0],{type:2,on:0}),c=>c.macros[0].steps=Array(9).fill({delay:0,type:0,channel:0,number:0,value:0}),c=>c.macros[0].steps=Array(4).fill({delay:10000,type:0,channel:0,number:0,value:0})]) {
        const c=defaults();mutate(c);assert.throws(()=>validate(c));
    }
    assert.throws(()=>decode(new Uint8Array(WIRE_SIZE-1)));const bytes=encode(defaults());bytes[0]=0;assert.throws(()=>decode(bytes));
    assert.throws(()=>parse(" ".repeat(262145)));assert.throws(()=>parse("{"));
});
test("v1 encoder files migrate with legacy switches and safe options",()=>{
    const p={format:"fm1-midi-encoders",version:1,name:"Old",bank:1,assignments:defaults().encoders.map((e,i)=>({bank:i>>2,knob:i%4,cc:e.cc,channel:e.channel,mode:e.mode,name:e.name}))};
    const c=parse(JSON.stringify(p));assert.equal(c.version,8);assert.equal(c.bank,1);assert(c.switches.every(s=>s.type===0));assert.equal(c.encoders[0].ramp,0);
    p.name="Name longer than sixteen";assert.throws(()=>parse(JSON.stringify(p))); // never silently truncate
});
test("eight overlays and selectors roundtrip; v2 JSON and FMC2 migrate",()=>{
    const c=defaults();c.modes.enabled=1;c.modes.startup=7;c.modes.hold=450;c.modes.names[7]="Loopy 8";
    c.modes.selectors[26]={mode:8,behavior:2};
    c.modes.bindings[7][0]={name:"",ramp:0,acceleration:0,ignoreFeedback:0,kind:4,channel:16,number:119,on:0,off:0,toggle:0,led:0};
    c.modes.bindings[7][48]={name:"",ramp:0,acceleration:0,ignoreFeedback:0,kind:5,channel:2,number:60,on:100,off:0,toggle:1,led:3};
    assert.deepEqual(decode(encode(c)),c);
    const old=defaults();delete old.modes;delete old.instruments;delete old.expression;delete old.pressure;old.version=2;
    const migrated=parse(JSON.stringify(old));assert.equal(migrated.version,8);assert.equal(migrated.modes.enabled,0);
    const bytes=encode(defaults()).slice(0,3134);bytes[3]=50;
    assert.deepEqual(decode(bytes),defaults());
});
test("mode validation rejects reserved selectors, invalid gestures and incompatible controls",()=>{
    for(const mutate of [c=>c.modes.startup=8,c=>c.modes.hold=99,c=>c.modes.selectors[0].behavior=3,c=>c.modes.selectors[33].mode=1,c=>c.modes.selectors[38].mode=8,c=>c.modes.names[7]="é",c=>c.modes.bindings[7][41].kind=9,c=>c.modes.bindings[7][46].kind=2,c=>c.modes.bindings[7][7].kind=3,c=>c.modes.bindings[0][0].kind=5,c=>c.modes.bindings[0][8].kind=4,c=>Object.assign(c.modes.bindings[0][8],{kind:5,on:0}),c=>c.modes.bindings[7][48].channel=17]) {
        const c=defaults();mutate(c);assert.throws(()=>validate(c));
    }
});
test("mode names and encoder options match classic controls and preserve v3 imports",()=>{
    const c=defaults();const b=c.modes.bindings[7][6];
    Object.assign(b,{kind:2,number:119,name:"Filter",ramp:2000,acceleration:2,ignoreFeedback:1});
    Object.assign(c.modes.bindings[7][48],{kind:10,number:3,name:"Bank D"});
    assert.deepEqual(decode(encode(c)),c);
    assert.deepEqual(parse(JSON.stringify(c,null,2)),c); // exported files must be importable
    for(const mutate of [b=>b.name="é",b=>b.ramp=2001,b=>b.acceleration=3,b=>b.ignoreFeedback=2]) {
        const v=structuredClone(c);mutate(v.modes.bindings[7][6]);assert.throws(()=>validate(v));
    }
    const old=structuredClone(c);old.version=3;delete old.instruments;delete old.expression;delete old.pressure;
    for(const row of old.modes.bindings)for(const b of row)for(const k of ["name","ramp","acceleration","ignoreFeedback"])delete b[k];
    // Kind 10 was introduced in v4; old fixtures use CC.
    old.modes.bindings[7][48].kind=2;
    const migrated=parse(JSON.stringify(old));
    assert.equal(migrated.version,8);assert.equal(migrated.modes.bindings[7][6].acceleration,1);
    assert.equal(migrated.modes.bindings[7][6].name,"");
    const bytes=encode(defaults()).slice(0,6036);bytes[3]=51;
    assert.equal(decode(bytes).modes.bindings[7][6].acceleration,1);
});

test("instrument chooser roundtrips and old v4 snapshots disable it",()=>{
    const c=defaults();Object.assign(c.instruments,{enabled:1,channel:16,cc:102});
    c.instruments.entries[0]={key:1,value:0,name:"Piano"};
    c.instruments.entries[25]={key:26,value:127,name:"WWWWW"};
    assert.deepEqual(decode(encode(c)),c);assert.deepEqual(parse(JSON.stringify(c,null,2)),c);
    const old=structuredClone(c);old.version=4;delete old.instruments;delete old.expression;delete old.pressure;
    assert.equal(validate(old).instruments.enabled,0);
    const bytes=encode(c).slice(0,V4_SIZE);bytes[3]=52;
    assert.deepEqual(decode(bytes),validate(old));
    for(const mutate of [s=>s.enabled=2,s=>s.channel=17,s=>s.cc=120,s=>s.entries.pop(),s=>s.entries[0].key=27,s=>s.entries[0].value=128,s=>s.entries[0].name="é",s=>s.entries[0].name="123456",s=>s.entries[1].key=1]) {
        const bad=structuredClone(c);mutate(bad.instruments);assert.throws(()=>validate(bad));
    }
    const bad=encode(c);bad[V4_SIZE+3]=27;assert.throws(()=>decode(bad));
});

test("all physical keys have incremental values and legacy v5 entries migrate by position",()=>{
    const c=defaults();assert.equal(c.instruments.entries.length,26);
    c.instruments.entries.forEach((e,i)=>assert.deepEqual(e,{key:i+1,value:i+1,name:""}));
    const old={...c,version:5,instruments:{enabled:1,channel:16,cc:102,entries:Array.from({length:8},()=>({key:0,value:0,name:""}))}};
    delete old.expression;delete old.pressure;
    old.instruments.entries[3]={key:26,value:127,name:"Percussion"};
    old.instruments.entries[0]={key:2,value:0,name:"Piano"};
    const next=validate(old);
    assert.deepEqual(next.instruments.entries[25],{key:26,value:127,name:"Percu"});
    assert.deepEqual(next.instruments.entries[1],{key:2,value:0,name:"Piano"});
    assert.deepEqual(next.instruments.entries[0],{key:1,value:1,name:""});
    const bytes=new Uint8Array(V5_SIZE);bytes.set(encode(c).slice(0,V4_SIZE));bytes[3]=53;
    let o=V4_SIZE;bytes.set([1,16,102],o);o+=3;
    for(const entry of old.instruments.entries){bytes[o++]=entry.key;bytes[o++]=entry.value;for(let i=0;i<13;i++)bytes[o++]=entry.name.charCodeAt(i)||0;}
    assert.deepEqual(decode(bytes),next);
    old.instruments.entries[1]={key:26,value:2,name:"Dup"};assert.throws(()=>validate(old));
});

test("expressive gestures roundtrip, reject malformed fields and migrate v6 safely",()=>{
    const c=defaults();
    Object.assign(c.expression[7][26],{policy:2,action:1,channel:16,number:20,on:127,velocity:1,velMin:1,velMax:127,velCurve:2,pressure:4,pressureChannel:15,minimum:127,maximum:0,curve:1,release:1,releaseValue:64,smoothing:2000,returnTime:5000});
    assert.deepEqual(decode(encode(c)),c);
    assert.deepEqual(parse(JSON.stringify(c,null,2)),c);
    for(const patch of [{policy:4},{action:4},{channel:17},{pressure:5},{smoothing:2001},{returnTime:5001},{curve:3},{reserved:1},{action:1,number:120},{pressure:1,pressureNumber:120},{action:2,on:0},{action:0,toggle:1}]) {
        const bad=structuredClone(c);Object.assign(bad.expression[7][26],patch);assert.throws(()=>validate(bad));
    }
    const old=defaults();old.version=6;delete old.expression;delete old.pressure;
    assert.deepEqual(validate(old),defaults());
    const legacy=encode(defaults()).slice(0,WIRE_SIZE-8*27*24-114);legacy[3]=54;
    assert.deepEqual(decode(legacy),defaults());
});

test("stable pressure settings, per-key references and old v7 imports",()=>{
    const c=defaults();Object.assign(c.pressure,{mode:0,threshold:12,sensitivity:150,curve:2,smoothing:450});
    c.pressure.keys[0]={light:950,firm:450};c.pressure.keys[19]={light:900,firm:600};
    assert.deepEqual(decode(encode(c)),c);assert.deepEqual(parse(JSON.stringify(c)),c);
    for(const patch of [{mode:2},{threshold:127},{sensitivity:0},{sensitivity:201},{curve:3},{smoothing:1001},{keys:[]}]) {
        const bad=structuredClone(c);Object.assign(bad.pressure,patch);assert.throws(()=>validate(bad));
    }
    for(const reference of [{light:0,firm:530},{light:896,firm:0},{light:1024,firm:500},{light:530,firm:896},{light:600,firm:600},{light:200,firm:185}]) {
        const bad=structuredClone(c);bad.pressure.keys[19]=reference;assert.throws(()=>validate(bad));
    }
    const old=defaults();old.version=7;delete old.pressure;
    assert.deepEqual(validate(old),defaults());
    const bytes=encode(defaults()).slice(0,WIRE_SIZE-114);bytes[3]=55;
    assert.deepEqual(decode(bytes),defaults());
});
