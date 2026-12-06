// SPDX-License-Identifier: MPL-2.0
// Expressive gestures through the real UI, touch scanner and SysEx configuration.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Companion} from "../../base/web/companion/companion.js";
import {defaults,encode,decode} from "../../editor/src/model.js";
let mem;
const wasi=new Proxy({clock_time_get:(_,__,out)=>{new DataView(mem.buffer).setBigUint64(out,0n,true);return 0;},fd_write:(_,__,___,out)=>{new DataView(mem.buffer).setUint32(out,0,true);return 0;}},{get:(t,k)=>t[k]||(()=>0)});
const {instance}=await WebAssembly.instantiate(readFileSync(process.argv[2]||"app/build/emu/app.wasm"),{wasi_snapshot_preview1:wasi,env:new Proxy({},{get:()=>()=>0})});
const ex=instance.exports;mem=ex.memory;ex._initialize?.();ex.web_boot();
const run=(n=50)=>{for(let i=0;i<n;i++)ex.web_render(128);};run();
const input=new EventTarget();
const output={send(bytes){new Uint8Array(mem.buffer,ex.web_sx_in_buf(),bytes.length).set(bytes);ex.web_sx_in(bytes.length);run(10);const length=ex.web_sx_out_len();const data=new Uint8Array(mem.buffer,ex.web_sx_out_buf(),length).slice();ex.web_sx_out_clear();let start=0;for(let i=0;i<data.length;i++)if(data[i]===247){const event=new Event("midimessage");event.data=data.slice(start,i+1);input.dispatchEvent(event);start=i+1;}}};
const client=new Companion(input,output,{timeout:100,tries:1});
// Turn global velocity and aftertouch off before importing gestures: their scan is independent.
ex.web_buttons(1<<5);run();ex.web_buttons(0);run();ex.web_enc(0,1);run();
ex.web_enc(3,-1);run();ex.web_enc(5,-1);run();
const cfg=defaults();cfg.modes.enabled=1;
const gesture={...cfg.expression[0][4],policy:2,action:1,number:20,on:127,pressure:1,pressureNumber:21,maximum:127};
cfg.expression[0][4]=gesture;
cfg.expression[1][4]={...gesture,number:30,pressureNumber:31};
cfg.modes.selectors[0]={mode:2,behavior:0};
// A different ordinary action must be suppressed by the expressive gesture.
cfg.modes.bindings[0][12]={...cfg.modes.bindings[0][12],kind:5,number:60,on:100};
await client.write(0,encode(cfg));assert.deepEqual(decode(await client.read(0)),cfg);
const channels=()=>Array.from(new Uint32Array(mem.buffer,ex.web_out_pkts(),ex.web_out_n())).filter(p=>{const s=p>>>8&255;return s>=128&&s<240;});
const clear=()=>ex.web_out_clear();
const key=(k,velocity,pressure=0,n=80)=>{ex.web_key(k,velocity,pressure);run(n);};
clear();key(4,100);let packets=channels();
assert.equal(packets.filter(p=>(p>>>16&127)===20).length,1);
assert.equal(packets.find(p=>(p>>>16&127)===20),0x7f14b00b);
assert(!packets.some(p=>[0x80,0x90].includes(p>>>8&240)),"effect emits no note");
key(4,100,900);packets=channels();
assert(packets.some(p=>(p>>>16&127)===21&&(p>>>24)>0),"real touch scanner sends pressure CC");
// Mode selection while the effect is held keeps its original pressure and release destination.
key(0,100);key(0,0);clear();key(4,100,600);key(4,0);
packets=channels();assert(packets.some(p=>p===0x0014b00b));
assert(!packets.some(p=>[30,31].includes(p>>>16&127)),"held key owns original destinations");
clear();key(4,100);assert(channels().some(p=>p===0x7f1eb00b));key(4,0);
// Expressive controls take priority over sequencer editing on that page too.
ex.web_buttons(1<<9);run();ex.web_buttons(0);run();
clear();key(4,100);key(4,100,700);key(4,0);
assert(channels().some(p=>p===0x7f1eb00b));
assert(channels().some(p=>(p>>>16&127)===31&&(p>>>24)>0));
// Measured velocity and polyphonic pressure, no duplicate notes from the ordinary path.
const musical=defaults();musical.modes.enabled=1;
musical.expression[0][4]={...gesture,action:2,number:60,velocity:1,velMin:1,velMax:127,pressure:2,pressureNumber:60};
await client.write(0,encode(musical));clear();key(4,55);key(4,55,800);key(4,0);
packets=channels();const notes=packets.filter(p=>(p>>>8&240)===0x90);
assert.equal(notes.length,1);assert.equal(notes[0]>>>16&127,60);assert(notes[0]>>>24<100);
assert(packets.some(p=>(p>>>8&240)===0xa0&&(p>>>24)>0));
assert(packets.some(p=>(p>>>8&240)===0x80&&(p>>>16&127)===60));
const priority=structuredClone(cfg);priority.instruments.enabled=1;
await client.write(0,encode(priority));clear();key(0,100);key(4,100);key(0,0);key(4,0);
assert.deepEqual(channels(),[0x0400b00b],"instrument modifier wins over expressive action and selector");
console.log("expression UI: SysEx roundtrip, real velocity/pressure scanner, no-note effects, mode ownership and sequencer page passed");
