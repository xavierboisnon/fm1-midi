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
    for (const mutate of [c=>c.bank=4,c=>c.foo=1,c=>c.version=3,c=>c.name="é",c=>c.encoders[15].ramp=2001,c=>c.encoders[0].cc=120,c=>c.switches[33].type=7,c=>c.switches[38+41].type=4,c=>c.switches[0].toggle=1,c=>Object.assign(c.switches[0],{type:2,on:0}),c=>c.macros[0].steps=Array(9).fill({delay:0,type:0,channel:0,number:0,value:0}),c=>c.macros[0].steps=Array(4).fill({delay:10000,type:0,channel:0,number:0,value:0})]) {
        const c=defaults();mutate(c);assert.throws(()=>validate(c));
    }
    assert.throws(()=>decode(new Uint8Array(WIRE_SIZE-1)));const bytes=encode(defaults());bytes[0]=0;assert.throws(()=>decode(bytes));
    assert.throws(()=>parse(" ".repeat(65537)));assert.throws(()=>parse("{"));
});
test("v1 encoder files migrate with legacy switches and safe options",()=>{
    const p={format:"fm1-midi-encoders",version:1,name:"Old",bank:1,assignments:defaults().encoders.map((e,i)=>({bank:i>>2,knob:i%4,cc:e.cc,channel:e.channel,mode:e.mode,name:e.name}))};
    const c=parse(JSON.stringify(p));assert.equal(c.version,2);assert.equal(c.bank,1);assert(c.switches.every(s=>s.type===0));assert.equal(c.encoders[0].ramp,0);
    p.name="Name longer than sixteen";assert.throws(()=>parse(JSON.stringify(p))); // never silently truncate
});
