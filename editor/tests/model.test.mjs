// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import {test} from "node:test";
import {defaults,validate,encode,decode,parse,WIRE_SIZE} from "../src/model.js";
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
    for (const mutate of [c=>c.bank=4,c=>c.foo=1,c=>c.version=5,c=>c.name="é",c=>c.encoders[15].ramp=2001,c=>c.encoders[0].cc=120,c=>c.switches[33].type=7,c=>c.switches[38+41].type=4,c=>c.switches[0].toggle=1,c=>Object.assign(c.switches[0],{type:2,on:0}),c=>c.macros[0].steps=Array(9).fill({delay:0,type:0,channel:0,number:0,value:0}),c=>c.macros[0].steps=Array(4).fill({delay:10000,type:0,channel:0,number:0,value:0})]) {
        const c=defaults();mutate(c);assert.throws(()=>validate(c));
    }
    assert.throws(()=>decode(new Uint8Array(WIRE_SIZE-1)));const bytes=encode(defaults());bytes[0]=0;assert.throws(()=>decode(bytes));
    assert.throws(()=>parse(" ".repeat(262145)));assert.throws(()=>parse("{"));
});
test("v1 encoder files migrate with legacy switches and safe options",()=>{
    const p={format:"fm1-midi-encoders",version:1,name:"Old",bank:1,assignments:defaults().encoders.map((e,i)=>({bank:i>>2,knob:i%4,cc:e.cc,channel:e.channel,mode:e.mode,name:e.name}))};
    const c=parse(JSON.stringify(p));assert.equal(c.version,4);assert.equal(c.bank,1);assert(c.switches.every(s=>s.type===0));assert.equal(c.encoders[0].ramp,0);
    p.name="Name longer than sixteen";assert.throws(()=>parse(JSON.stringify(p))); // never silently truncate
});
test("eight overlays and selectors roundtrip; v2 JSON and FMC2 migrate",()=>{
    const c=defaults();c.modes.enabled=1;c.modes.startup=7;c.modes.hold=450;c.modes.names[7]="Loopy 8";
    c.modes.selectors[26]={mode:8,behavior:2};
    c.modes.bindings[7][0]={name:"",ramp:0,acceleration:0,ignoreFeedback:0,kind:4,channel:16,number:119,on:0,off:0,toggle:0,led:0};
    c.modes.bindings[7][48]={name:"",ramp:0,acceleration:0,ignoreFeedback:0,kind:5,channel:2,number:60,on:100,off:0,toggle:1,led:3};
    assert.deepEqual(decode(encode(c)),c);
    const old=defaults();delete old.modes;old.version=2;
    const migrated=parse(JSON.stringify(old));assert.equal(migrated.version,4);assert.equal(migrated.modes.enabled,0);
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
    const old=structuredClone(c);old.version=3;
    for(const row of old.modes.bindings)for(const b of row)for(const k of ["name","ramp","acceleration","ignoreFeedback"])delete b[k];
    // Kind 10 was introduced in v4; old fixtures use CC.
    old.modes.bindings[7][48].kind=2;
    const migrated=parse(JSON.stringify(old));
    assert.equal(migrated.version,4);assert.equal(migrated.modes.bindings[7][6].acceleration,1);
    assert.equal(migrated.modes.bindings[7][6].name,"");
    const bytes=encode(defaults()).slice(0,6036);bytes[3]=51;
    assert.equal(decode(bytes).modes.bindings[7][6].acceleration,1);
});
