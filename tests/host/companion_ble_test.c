/* SPDX-License-Identifier: MPL-2.0 */
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#define BLE_API static
#include "../../base/bt/ble/ble_midi.c"
#include "../../base/device/companion_ble.c"
#define FM1B_BLE 1
#include "../../base/include/plat.h"
#undef PLAT_POOL
#define PLAT_POOL
#define APP_NAME "FM1 test"
#define APP_VERSION "1"
#define CP_PEER() ((uint32_t)cp_ble.replying)
#define APP_FILES
const uint8_t *plat_data(uint32_t off) { (void)off; assert(0); return 0; }
int plat_data_erase(uint32_t off) { (void)off; assert(0); return -1; }
int plat_data_write(uint32_t off,const void *src,uint32_t n) { (void)off;(void)src;(void)n;assert(0);return -1; }
static uint8_t file[3134], candidate[3134];
static uint32_t file_n;
static int app_file(uint32_t i, plat_file_info_t *f) {
    if (i) return -1;
    *f=(plat_file_info_t){.name="configuration.fmc",.flags=PLAT_FF_READ|PLAT_FF_WRITE,.size=file_n,.room=sizeof file};
    return 0;
}
static int app_file_read(uint32_t i,uint32_t off,uint8_t *p,uint32_t n) {
    (void)i; memcpy(p,file+off,n); return 0;
}
static int app_file_begin(uint32_t i,uint32_t size) { (void)i; return size>sizeof file?-1:0; }
static int app_file_write(uint32_t i,uint32_t off,const uint8_t *p,uint32_t n) {
    (void)i; memcpy(candidate+off,p,n); return 0;
}
static int app_file_commit(uint32_t i,uint32_t size,uint32_t crc) {
    (void)i; (void)crc; memcpy(file,candidate,size); file_n=size; return 0;
}
static int app_file_delete(uint32_t i) { (void)i; return -1; }
static int app_file_busy(void) { return 0; }
static uint32_t now;
uint32_t plat_ms(void) { return now; }
#include "../../base/device/companion.c"
static int usb_replies;
static int cp_send(const uint8_t *p, uint32_t n) {
    if (cp_ble.replying) return cp_ble_send(p,n);
    usb_replies++; return 0;
}
static int cp_room(uint32_t n) { (void)n; return 1; }
static uint32_t cp_link(void) { return 1; }
static int cp_held(void) { return 0; }
static void sink(void *ctx, uint32_t pkt, uint16_t ts) {
    (void)ctx; (void)ts; assert(cp_ble_receive(pkt,now));
}
static void request(uint8_t cmd, const uint8_t *b, uint32_t size) {
    uint8_t raw[640]={0,0x59}, wire[736], packet[20];
    struct ble_midi_enc enc={0}; struct ble_midi_dec dec={0};
    uint32_t sum=0, pos, n;
    raw[2]=cmd; raw[3]=size; raw[4]=size>>8;
    memcpy(raw+6,b,size);
    for(pos=0;pos<size;pos++) sum+=b[pos];
    raw[6+size]=(uint8_t)~sum;
    wire[0]=0xF0; n=1+cp_pack7(raw,size+7,wire+1); wire[n++]=0xF7;
    cp_ble_reset();
    for(pos=0;pos<n;) {
        uint32_t k=n-pos<3?n-pos:3, p=pos+k==n?k+4:4;
        for(uint32_t j=0;j<k;j++) p|=(uint32_t)wire[pos+j]<<(8*(j+1));
        ble_midi_enc_begin(&enc,packet,sizeof packet);
        assert(ble_midi_enc_add(&enc,p,42)==1);
        ble_midi_dec(&dec,packet,ble_midi_enc_len(&enc),sink,0); pos+=k;
    }
    cp_ble.replying=1; assert(comp_sysex(cp_ble.rx,cp_ble.rn)); cp_ble.replying=0;
    assert(cp_ble.tn && cp_msg[7]==CP_OK);
}
static void put32(uint8_t *p,uint32_t v) { for(int i=0;i<4;i++) p[i]=v>>(8*i); }
static uint8_t reply[384];
static uint32_t reply_n;
static void reply_sink(void *ctx,uint32_t pkt,uint16_t ts) {
    (void)ctx; (void)ts;
    uint32_t cin=pkt&15u, n=cin==4?3:cin-4;
    assert(cin>=4 && cin<=7);
    for(uint32_t i=0;i<n;i++) reply[reply_n++]=(uint8_t)(pkt>>(8*(i+1)));
}
static void reply_test(void) {
    uint8_t packet[20], retry[20]; uint16_t pn,rn;
    struct ble_midi_dec dec={0}; uint32_t off=0;
    reply_n=0;
    while(off<cp_ble.tn) {
        uint32_t n=ble_midi_sysex_packet(cp_ble.tx+off,cp_ble.tn-off,8191,packet,sizeof packet,&pn);
        assert(n && pn<=sizeof packet);
        assert(ble_midi_sysex_packet(cp_ble.tx+off,cp_ble.tn-off,8191,retry,sizeof retry,&rn)==n);
        assert(pn==rn && !memcmp(packet,retry,pn));
        ble_midi_dec(&dec,packet,pn,reply_sink,0); off+=n;
    }
    assert(reply_n==cp_ble.tn && !memcmp(reply,cp_ble.tx,reply_n));
}
static void files_test(void) {
    uint8_t expected[3134], b[520]={CF_BEGIN,0,0};
    uint32_t crc,off;
    for(off=0;off<sizeof expected;off++) expected[off]=(uint8_t)(off*37);
    crc=cp_crc(0,expected,sizeof expected);
    put32(b+3,sizeof expected); put32(b+7,crc); request(CP_FILES,b,11);
    /* The USB peer cannot replace the Bluetooth upload. */
    plat_file_info_t f; app_file(0,&f);
    assert(cp_file_op(CF_BEGIN,0,b+3,8,&f)==CP_BUSY);
    for(off=0;off<sizeof expected;) {
        uint32_t n=sizeof expected-off>512?512:sizeof expected-off;
        b[0]=CF_DATA; put32(b+3,off); memcpy(b+7,expected+off,n);
        request(CP_FILES,b,n+7); off+=n;
    }
    b[0]=CF_COMMIT; request(CP_FILES,b,3);
    assert(file_n==sizeof expected && !memcmp(file,expected,sizeof expected));
    for(off=0;off<sizeof expected;off+=256) {
        uint32_t n=sizeof expected-off>256?256:sizeof expected-off;
        b[0]=CF_READ; put32(b+3,off); b[7]=n; b[8]=n>>8; request(CP_FILES,b,9);
        assert(!memcmp(cp_msg+14,expected+off,n)); reply_test();
    }
    /* Malformed checksum and non-configuration commands are rejected. */
    cp_ble_reset(); uint8_t bad[]={0xF0,0,0x32,1,0,0,0,0,0xF7};
    assert(!comp_sysex(bad,sizeof bad) && !cp_ble.tn);
    uint8_t denied[7]={0,0x59,0x62,0,0,0,0xFF}, wire[16];
    wire[0]=0xF0; uint32_t n=1+cp_pack7(denied,7,wire+1); wire[n++]=0xF7;
    assert(!comp_sysex(wire,n) && !cp_ble.tn);
    denied[2]=0x11; n=1+cp_pack7(denied,7,wire+1); wire[n++]=0xF7;
    assert(!comp_sysex(wire,n) && !cp_ble.tn);
    b[0]=CF_BEGIN; put32(b+3,sizeof expected); put32(b+7,crc); request(CP_FILES,b,11);
    assert(cw.on && cw.peer==1); now+=10001;
    assert(cp_file_op(CF_BEGIN,0,b+3,8,&f)==CP_OK && cw.peer==0);
    cw.on=0;
}
int main(void) {
    uint8_t raw[700], wire[736], packet[20], body[640]={0,0x59,0x60,0,0,0,0xFF};
    struct ble_midi_enc enc={0}; struct ble_midi_dec dec={0};
    uint32_t n, pos;
    /* Actual capability request through BLE fragmentation and companion dispatch. */
    wire[0]=0xF0; n=1+cp_pack7(body,7,wire+1); wire[n++]=0xF7;
    for(pos=0;pos<n;) {
        uint32_t k=n-pos<3?n-pos:3, p=(pos+k==n?k+4:4);
        for(uint32_t i=0;i<k;i++) p|=(uint32_t)wire[pos+i]<<(8*(i+1));
        ble_midi_enc_begin(&enc,packet,sizeof packet);
        assert(ble_midi_enc_add(&enc,p,42)==1);
        assert(ble_midi_dec(&dec,packet,ble_midi_enc_len(&enc),sink,0)); pos+=k;
    }
    assert(cp_ble.ready && cp_ble.rn==n && !memcmp(cp_ble.rx,wire,n));
    cp_ble.replying=1; assert(comp_sysex(cp_ble.rx,cp_ble.rn)); cp_ble.replying=0;
    assert(cp_ble.tn>20 && cp_ble.tx[0]==0xF0 && cp_ble.tx[cp_ble.tn-1]==0xF7);
    reply_test();
    assert(!usb_replies); assert(cp_ble_send(wire,n)==-1);
    comp_cmd(body,7); assert(usb_replies==1); /* USB reply stays on USB. */
    cp_ble_reset(); assert(!cp_ble.ready && !cp_ble.tn);
    /* Max request, overflow, interrupted frame, timeout, non-SysEx and other cable. */
    assert(!cp_ble_receive(0x7F3C9009,now));
    assert(!cp_ble_receive(0x0000F605,now));
    assert(!cp_ble_receive(0x0000F714,now));
    memset(raw,1,sizeof raw); raw[0]=0xF0; raw[sizeof raw-1]=0xF7;
    for(pos=0;pos<sizeof raw;) {
        uint32_t k=sizeof raw-pos<3?sizeof raw-pos:3, p=(pos+k==sizeof raw?k+4:4);
        for(uint32_t i=0;i<k;i++) p|=(uint32_t)raw[pos+i]<<(8*(i+1));
        assert(cp_ble_receive(p,now)); pos+=k;
    }
    assert(cp_ble.ready && cp_ble.rn==sizeof raw);
    cp_ble_reset(); cp_ble_receive(0x0101F004,now);
    for(pos=0;pos<300;pos++) cp_ble_receive(0x01010104,now);
    cp_ble_receive(0x0000F705,now); assert(!cp_ble.ready);
    cp_ble_receive(0x0101F004,now); now+=2001;
    cp_ble_receive(0x0000F705,now); assert(!cp_ble.ready);
    files_test();
    puts("BLE companion: file roundtrip and peer ownership; fragmented request, reply routing, bounds, timeout, reset passed");
    return 0;
}
