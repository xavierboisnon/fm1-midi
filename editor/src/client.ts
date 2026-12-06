// SPDX-License-Identifier: MPL-2.0
import { Companion } from "../../base/web/companion/companion.js";
import { emuAccess } from "../../base/web/emu/parts/port_client.js";
import { decode, encode } from "./model.js";
export interface MidiPort {
    id: string; name: string; state: string;
    addEventListener(type: string, handler: (event: any) => void): void;
    removeEventListener(type: string, handler: (event: any) => void): void;
    send?(bytes: Uint8Array): void;
    open(): Promise<unknown>;
}
export interface Access {
    inputs: Map<string, MidiPort>; outputs: Map<string, MidiPort>;
    addEventListener(type: string, handler: () => void): void;
    removeEventListener(type: string, handler: () => void): void;
}
export async function accessFor(simulator: boolean): Promise<Access> {
    if (simulator) return emuAccess() as unknown as Access;
    const request = (navigator as unknown as {requestMIDIAccess?: (o: {sysex: boolean}) => Promise<Access>}).requestMIDIAccess;
    if (!request) throw new Error("Web MIDI absent : utilisez un navigateur compatible sur Mac, ou le simulateur.");
    return request.call(navigator, {sysex:true});
}
export class Client {
    private companion: any;
    private closed = false;
    constructor(readonly input: MidiPort, readonly output: MidiPort) {
        // The guard also stops queued chunks after a disconnect. Only companion file operations are exposed.
        this.companion = new Companion(input, {send: (bytes: Uint8Array) => {
            if (this.closed || input.state !== "connected" || output.state !== "connected") throw new Error("Port MIDI déconnecté.");
            output.send!(bytes);
        }}, {timeout:4000, tries:2});
    }
    async connect() {
        await Promise.all([this.input.open(), this.output.open()]);
        const info = await this.companion.hello();
        if (info.extras?.editor !== "fm1-midi/6" || info.extras?.schema !== "configuration/6") {
            this.close(); throw new Error("Firmware incompatible : le schéma FM1 MIDI v6 est requis.");
        }
        return info.name as string;
    }
    async read(index=0, progress?: (done: number,total: number)=>void) {
        return decode(await this.companion.read(index,progress));
    }
    async write(config: unknown, index=0, progress?: (done: number,total: number)=>void) {
        await this.companion.write(index,encode(config),progress);
    }
    async files(): Promise<{index:number; name:string; size:number}[]> { return this.companion.files(); }
    close() { this.closed=true; this.companion.close(); }
}
