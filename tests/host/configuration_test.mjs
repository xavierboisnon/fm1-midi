// SPDX-License-Identifier: MPL-2.0
// The real fm1-base SysEx file protocol and C codec, through the actual WASM build.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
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
const hello=await c.hello();assert.equal(hello.extras.schema,"configuration/2");assert.equal(hello.files,5);
const files=await c.files();assert.equal(files[0].size,WIRE_SIZE);assert.equal(files[4].size,0);
const original=await c.read(0);const initial=decode(original);initial.name="Mon FM1";assert.deepEqual(initial,defaults());
const next=defaults();next.name="Loopy";next.bank=2;
Object.assign(next.encoders[8],{name:"FXbus",cc:91,channel:4,mode:2,ramp:1234,acceleration:2,ignoreFeedback:1});
Object.assign(next.switches[82],{type:2,channel:2,number:60,on:100,toggle:1,led:3,name:"Loop"});
next.macros[0]={name:"Record",steps:[{delay:10,type:0,channel:16,number:119,value:127}]};
const bytes=encode(next);await c.write(0,bytes);assert.deepEqual(decode(await c.read(0)),next); // C/JS cross-language golden vector
await c.write(4,bytes);assert.equal((await c.files())[4].size,WIRE_SIZE);assert.deepEqual(decode(await c.read(4)),next);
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
