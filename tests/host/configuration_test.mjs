// SPDX-License-Identifier: MPL-2.0
// The real fm1-base SysEx file protocol and C codec, through the actual WASM build.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {Companion,frame,crc32} from "../../base/web/companion/companion.js";
import {defaults,encode,decode,WIRE_SIZE} from "../../editor/src/model.js";
let mem;
const wasi=new Proxy({clock_time_get:(_,__,out)=>{new DataView(mem.buffer).setBigUint64(out,0n,true);return 0;},fd_write:(_,__,___,out)=>{new DataView(mem.buffer).setUint32(out,0,true);return 0;}},{get:(t,k)=>t[k]||(()=>0)});
const {instance}=await WebAssembly.instantiate(readFileSync(process.argv[2]||"app/build/emu/app.wasm"),{wasi_snapshot_preview1:wasi,env:new Proxy({},{get:()=>()=>0})});
const ex=instance.exports;mem=ex.memory;ex._initialize?.();ex.web_boot();
const run=(n=10)=>{for(let i=0;i<n;i++)ex.web_render(128);};run();
const input=new EventTarget();
const output={send(bytes){assert(bytes.length<=642);new Uint8Array(mem.buffer,ex.web_sx_in_buf(),bytes.length).set(bytes);ex.web_sx_in(bytes.length);run();const length=ex.web_sx_out_len();const data=new Uint8Array(mem.buffer,ex.web_sx_out_buf(),length).slice();ex.web_sx_out_clear();let start=0;for(let i=0;i<data.length;i++)if(data[i]===247){const event=new Event("midimessage");event.data=data.slice(start,i+1);input.dispatchEvent(event);start=i+1;}}};
const c=new Companion(input,output,{timeout:100,tries:1});
const meta=JSON.parse(readFileSync((process.argv[2]||"app/build/emu/app.wasm")+".version.json","utf8"));
assert.equal(meta.sha256,createHash("sha256").update(readFileSync(process.argv[2]||"app/build/emu/app.wasm")).digest("hex"));
const hello=await c.hello();assert.equal(hello.name,"XKontrol");assert.equal(hello.appVersion,meta.version);assert.equal(hello.extras.schema,"configuration/8");assert.equal(hello.files,5);
const files=await c.files();assert.equal(files[0].size,WIRE_SIZE);assert.equal(files[4].size,0);
const original=await c.read(0);const initial=decode(original);initial.name="Mon FM1";assert.deepEqual(initial,defaults());
const next=defaults();next.name="Loopy";next.bank=2;
Object.assign(next.encoders[8],{name:"FXbus",cc:91,channel:4,mode:2,ramp:1234,acceleration:2,ignoreFeedback:1});
Object.assign(next.switches[82],{type:2,channel:2,number:60,on:100,toggle:1,led:3,name:"Loop"});
next.instruments={enabled:1,channel:16,cc:102,entries:next.instruments.entries};
next.instruments.entries[25]={key:26,value:127,name:"WWWWW"};
next.macros[0]={name:"Record",steps:[{delay:10,type:0,channel:16,number:119,value:127}]};
next.modes.enabled=1;next.modes.startup=7;next.modes.hold=450;next.modes.names[7]="Loopy 8";
next.modes.selectors[26]={mode:8,behavior:2};
next.modes.bindings[7][0]={name:"Bus",ramp:1234,acceleration:2,ignoreFeedback:1,kind:4,channel:16,number:119,on:0,off:0,toggle:0,led:0};
next.modes.bindings[7][48]={name:"Drums",ramp:0,acceleration:0,ignoreFeedback:0,kind:5,channel:2,number:60,on:100,off:0,toggle:1,led:3};
Object.assign(next.expression[7][25],{policy:2,action:1,number:20,on:127,pressure:1,pressureNumber:21,maximum:127,smoothing:1234,returnTime:3456});
next.pressure.keys[4]={light:920,firm:510};next.pressure.smoothing=123;
const bytes=encode(next);await c.write(0,bytes);assert.deepEqual(decode(await c.read(0)),next); // C/JS cross-language golden vector
await c.write(4,bytes);assert.equal((await c.files())[4].size,WIRE_SIZE);assert.deepEqual(decode(await c.read(4)),next);
// Mode turns postpone autosave, including after the four-second quiet deadline.
const activity=defaults();activity.modes.enabled=1;
for(let k=0;k<7;k++)Object.assign(activity.modes.bindings[0][k],{kind:2,number:20+k,acceleration:1});
for(const role of [3,4,5,6,0,1,2]) {
    await c.write(0,encode(activity));
    assert.equal(ex.web_control_dirty(),0);
    ex.web_enc(role,1);run(20);
    assert.equal(ex.web_control_dirty(),0,"runtime mode values must not dirty configuration");
    // Make an unrelated persistent edit, then keep turning for over eight seconds.
    ex.web_control_configure(0,0,90,1);
    assert.equal(ex.web_control_dirty(),1);
    for(let n=0;n<10;n++){ex.web_enc(role,n%2?1:-1);run(330);assert.equal(ex.web_control_dirty(),1,"no autosave during mode encoder activity");}
    run(1700);assert.equal(ex.web_control_dirty(),0,"autosave resumes after resting");
}
// LCD regression: use the effective mode format, even when the classic bank disagrees.
const visual=defaults();visual.encoders[0].mode=1; // classic relative, overlay absolute
visual.modes.enabled=1;
for(let k=0;k<3;k++)Object.assign(visual.modes.bindings[0][k],{kind:k===2?3:2,number:20+k,channel:1,acceleration:1});
await c.write(0,encode(visual));
const feedback=value=>{for(let k=0;k<3;k++)ex.web_midi_in(0,(0xB|0xB0<<8|(20+k)<<16|value<<24)>>>0);run(40);};
const ring=k=>{
    const fb=new Uint16Array(mem.buffer,ex.web_fb(),240*240),pixels=[];
    for(let y=182;y<=210;y++)for(let x=16+k*60;x<=44+k*60;x++)pixels.push(fb[y*240+x]);
    return pixels;
};
feedback(0);const low=[ring(0),ring(1),ring(2)];
feedback(127);const high=[ring(0),ring(1),ring(2)];
assert.notDeepEqual(low[0],high[0],"absolute overlay on relative bank must move knob 1 LCD ring");
assert.notDeepEqual(low[1],high[1],"absolute knob 2 LCD ring must move");
assert.deepEqual(low[2],high[2],"relative overlay on absolute bank must keep LCD ring centered");
visual.modes.bindings[0][2].kind=4;await c.write(0,encode(visual));
feedback(0);const twosLow=ring(2);feedback(127);assert.deepEqual(twosLow,ring(2),"two's complement overlay stays centered");
visual.modes.bindings[0][0].kind=1;visual.modes.bindings[0][1].kind=0;
await c.write(0,encode(visual));
const classicFeedback=value=>{for(let k=0;k<2;k++)ex.web_midi_in(0,(0xB|0xB0<<8|visual.encoders[k].cc<<16|value<<24)>>>0);run(40);};
classicFeedback(0);const classicLow=[ring(0),ring(1)];classicFeedback(127);
assert.deepEqual(classicLow[0],ring(0),"classic relative fallback stays centered");
assert.notDeepEqual(classicLow[1],ring(1),"unmapped classic absolute fallback moves");
await c.write(0,bytes);
// Wrong schema / invalid last mapping / held controls leave current settings intact.
const invalid=bytes.slice();invalid[4+193+163*16]=255;
await assert.rejects(c.write(0,invalid));assert.deepEqual(await c.read(0),bytes);
ex.web_buttons(1<<6);run();await assert.rejects(c.write(0,original));ex.web_buttons(0);run();
// Partial writes, bad ordering and bad CRC cannot become current.
const le32=v=>[v&255,v>>8&255,v>>16&255,v>>>24&255];
let [status]=await c.fileOp(3,0,[...le32(WIRE_SIZE),...le32(crc32(original)^1)]);assert.equal(status,0);
[status]=await c.fileOp(4,0,[...le32(10),...original.slice(0,20)]);assert.notEqual(status,0);
[status]=await c.fileOp(5,0);assert.notEqual(status,0);assert.deepEqual(await c.read(0),bytes);
for(let offset=0;offset<original.length;offset+=256) {
    [status]=await c.fileOp(4,0,[...le32(offset),...original.slice(offset,offset+256)]);assert.equal(status,0);
}
[status]=await c.fileOp(5,0);assert.notEqual(status,0);assert.deepEqual(await c.read(0),bytes);
await c.write(0,original,undefined,{stopAfter:512});assert.deepEqual(await c.read(0),bytes);
await c.write(0,original);assert.deepEqual(await c.read(0),original);
// Malformed/truncated SysEx must not activate anything.
output.send(frame(0x61,[3,0]).slice(0,-1));assert.deepEqual(await c.read(0),original);
ex.web_boot();run();assert.deepEqual(await c.read(0),original);assert.deepEqual(await c.read(4),bytes);
c.close();console.log("configuration: SysEx identity, C/JS codec, profiles, busy, invalid/out-of-order/partial writes, reboot passed");
