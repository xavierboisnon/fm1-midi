/* SPDX-License-Identifier: MPL-2.0 */
/* Model tests: invalid imports are atomic; old settings survive; metadata persists. */
#include <assert.h>
#include <limits.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>
#include "app.h"

static uint8_t saved[PLAT_STORE_MAX];
static uint8_t profile_saved[4][PLAT_STORE_MAX];
static int profile_lengths[4];
static int saved_len = -1, writes, sends, dirty, store_failure;
static uint32_t last_packet, last_to, packets[2048];
int plat_store_load(uint32_t obj, void *dst, uint32_t max)
{
    if (obj >= OBJ_PROFILE0 && obj < OBJ_NOBJ) {
        int i = (int)obj - OBJ_PROFILE0;
        if (!profile_lengths[i]) return -1;
        uint32_t n = (uint32_t)profile_lengths[i] < max ? (uint32_t)profile_lengths[i] : max;
        memcpy(dst, profile_saved[i], n); return (int)n;
    }
    assert(obj == OBJ_PROJ);
    if (saved_len < 0)
        return -1;
    uint32_t n = (uint32_t)saved_len < max ? (uint32_t)saved_len : max;
    memcpy(dst, saved, n);
    return (int)n;
}
int plat_store_save(uint32_t obj, const void *src, uint32_t len)
{
    assert(len <= sizeof saved);
    if (store_failure)
        return -9;
    if (obj >= OBJ_PROFILE0 && obj < OBJ_NOBJ) {
        memcpy(profile_saved[obj - OBJ_PROFILE0], src, len);
        profile_lengths[obj - OBJ_PROFILE0] = (int)len; writes++; return 0;
    }
    assert(obj == OBJ_PROJ);
    memcpy(saved, src, len);
    saved_len = (int)len;
    writes++;
    return 0;
}
void ctl_send(uint32_t pkt, uint32_t to) { packets[sends++ % 2048] = pkt; last_packet = pkt; last_to = to; }
void ui_config_changed(void) { dirty++; }
uint32_t plat_lock(void) { return 123; }
void plat_unlock(uint32_t flags) { assert(flags == 123); }
static uint32_t test_now, test_buttons, test_keys, test_room = 128, test_link = 1;
uint32_t plat_ms(void) { return test_now; }
uint32_t plat_buttons(void) { return test_buttons; }
uint32_t plat_keys(void) { return test_keys; }
uint32_t plat_midi_out_room(uint32_t to) { (void)to; return test_room; }
uint32_t plat_midi_out_link(void) { return test_link; }
void ui_say(const char *a, const char *b) { (void)a; (void)b; }
int configuration_busy(void) { return !!(test_buttons | test_keys); }
void ui_configuration_loaded(void) { }
#include "instruments.c"
uint16_t touch_pressure_sample(uint32_t key) { (void)key; return 0; }
uint8_t touch_pressure(uint32_t key) { (void)key; return 0; }
#include "pressure.c"
#include "project.c"
#include "controls.c"
#include "modes.c"
#include "expression.c"
#include "advanced.c"
#include "configuration.c"

#include "modes_checks.h"
#include "expression_checks.h"
#include "instruments_checks.h"

static void pressure_storage_tests(void)
{
    project_defaults();proj.pressure.keys[4]=(pressure_reference_t){.light=940,.firm=480};
    proj.pressure.sensitivity=150;proj.pressure.smoothing_ms=123;
    project_t expected=proj;
    uint8_t bytes[CONFIG_WIRE_SIZE];assert(configuration_encode(bytes,sizeof bytes)==sizeof bytes);
    project_defaults();assert(configuration_import(bytes,sizeof bytes)==0 && !memcmp(&proj,&expected,sizeof proj));
    assert(profile_save(0)==0);project_defaults();assert(profile_load(0)==0 && !memcmp(&proj,&expected,sizeof proj));
    assert(project_save()==0);project_defaults();assert(project_load()==0 && !memcmp(&proj,&expected,sizeof proj));
    bytes[CONFIG_V7_SIZE]=2;assert(configuration_import(bytes,sizeof bytes)==-1 && !memcmp(&proj,&expected,sizeof proj));
    configuration_encode(bytes,sizeof bytes);memcpy(bytes,"FMC7",4);
    assert(configuration_import(bytes,CONFIG_V7_SIZE)==0 && proj.pressure.sensitivity==100);
    /* Native format 10 includes two tail-padding bytes now occupied by the new suffix. */
    proj.format=10;assert(project_save()==0);
    uint32_t size=(offsetof(project_t,pressure)+3u)&~3u,in=8,out=0;
    memcpy(saved,"FMPA",4);for(int j=0;j<4;j++)saved[4+j]=(uint8_t)(size>>(8*j));
    while(out<size) {
        uint32_t pos=in;uint8_t tag=saved[in++];uint32_t count=(tag&127)+1u,take=count<size-out?count:size-out;
        saved[pos]=(uint8_t)((tag&128)|(take-1));in+=(tag&128)?1:take;out+=take;
    }
    saved_len=(int)in;assert(project_load()==0 && proj.format==PROJ_FORMAT && proj.pressure.threshold==4 && proj.pressure.sensitivity==100);
    assert(!proj.pressure.keys[4].light);
    puts("pressure storage: profiles, atomic validation, FMC7 and native v10 padding migration passed");
}

static void advanced_tests(void)
{
    const uint32_t map[] = APP_STORE_MAP;
    for (unsigned i = 0; i < OBJ_NOBJ; i++) {
        assert(!(map[i] & 4095u));
        for (unsigned j = i + 1; j < OBJ_NOBJ; j++)
            assert(map[i] + 8192 <= map[j] || map[j] + 8192 <= map[i]);
        if (i >= OBJ_PROFILE0) assert(map[i] >= PLAT_DATA_LO && map[i] + 8192 <= PLAT_DATA_HI);
    }
    project_defaults(); advanced_reset(); test_now = 1000;
    switch_binding_t *s = &proj.advanced.switches[0][0];
    *s = (switch_binding_t){.type=SW_NOTE,.channel=2,.number=60,.on=100};
    assert(switch_event(0, 1) && last_packet == 0x643C9109u);
    proj.bank=1; proj.chan=9;
    assert(switch_event(0, 0) && last_packet == 0x003C8108u); /* ownership survives bank/channel changes */
    proj.bank=0;s->toggle=1;
    switch_event(0,1);switch_event(0,0);
    proj.bank=1; /* legacy here: next press must still turn off the latched old note */
    assert(switch_is_owned(0));assert(switch_event(0,1) && last_packet==0x003C8108u);
    assert(switch_event(0,0));assert(!switch_is_owned(0));
    proj.bank=0;s->type=SW_CC;s->number=20;s->on=127;s->off=3;s->toggle=0;
    switch_event(0,1);assert(last_packet==0x7F14B10Bu);switch_event(0,0);assert(last_packet==0x0314B10Bu);
    s->type=SW_PC;s->number=127;switch_event(0,1);assert(last_packet==0x007FC10Cu);switch_event(0,0);
    uint32_t buttons=~0u, keys=~0u, db=~0u, dk=~0u;
    s->type=SW_CC;s->number=20;s->led=LED_FEEDBACK;
    int count=sends;
    advanced_feedback(0,0xB0,20,127);advanced_lights(&buttons,&keys,&db,&dk);assert(!(keys&1));
    advanced_feedback(1,0xB0,20,127);advanced_lights(&buttons,&keys,&db,&dk);assert(keys&1);
    advanced_feedback(1,0xB0,20,0);advanced_lights(&buttons,&keys,&db,&dk);assert(!(keys&1));assert(sends==count);
    s->led=LED_ON;advanced_lights(&buttons,&keys,&db,&dk);assert(keys&1);
    /* Interpolation is linear, coalesced at 10 ms, reaches the target and obeys feedback policy. */
    proj.val[0][0]=0;proj.advanced.encoders[0][0]=(encoder_options_t){.ramp_ms=100,.acceleration=1};
    advanced_turn(0,0,100,0);test_now+=50;advanced_poll();assert(proj.val[0][0]==50);
    test_now+=50;advanced_poll();assert(proj.val[0][0]==100 && !ramps[0][0].active);
    advanced_turn(0,0,-100,0);test_now+=50;advanced_poll();assert(proj.val[0][0]==50);
    advanced_feedback(9,0xB0,74,77);control_feedback(9,74,77);assert(!ramps[0][0].active && proj.val[0][0]==77);
    proj.advanced.encoders[0][0].ignore_feedback=1;advanced_turn(0,0,20,1);
    advanced_feedback(9,0xB0,74,5);control_feedback(9,74,5);assert(ramps[0][0].active && proj.val[0][0]==77);
    test_room=0;test_now+=100;advanced_poll();assert(proj.val[0][0]==77);
    test_room=128;test_now+=10;advanced_poll();assert(proj.val[0][0]==97);
    proj.advanced.encoders[0][0]=(encoder_options_t){.acceleration=2};proj.val[0][0]=0;
    test_now+=100;advanced_turn(0,0,1,0);assert(proj.val[0][0]==1);
    test_now+=10;advanced_turn(0,0,1,0);assert(proj.val[0][0]==4);
    proj.control_modes[0][0]=CONTROL_REL_OFFSET;test_now+=1;advanced_turn(0,0,-1,0);assert(last_packet>>24==63);
    /* Classic absolute controls also normalize batched hardware detents. */
    proj.control_modes[0][0]=CONTROL_ABSOLUTE;
    proj.advanced.encoders[0][0]=(encoder_options_t){0};
    advanced_cancel_control(0,0);proj.val[0][0]=64;test_now+=1000;
    advanced_turn(0,0,1,0);test_now+=40;
    advanced_turn(0,0,4,0);assert(proj.val[0][0]==89);
    test_now+=40;advanced_turn(0,0,-4,0);assert(proj.val[0][0]==65);
    /* Macros wait without blocking; replace/end/panic/disconnect release their owned notes. */
    s->type=SW_MACRO;s->number=0;
    macro_config_t *m=&proj.advanced.macros[0];m->count=3;
    m->steps[0]=(macro_step_t){.delay_ms=10,.type=1,.channel=3,.number=61,.value=99};
    m->steps[1]=(macro_step_t){.delay_ms=20,.type=0,.channel=4,.number=21,.value=127};
    m->steps[2]=(macro_step_t){.delay_ms=20,.type=3,.channel=5,.number=12};
    switch_event(0,1);switch_event(0,0);count=sends;advanced_poll();assert(sends==count);
    test_now+=10;test_room=0;advanced_poll();assert(sends==count && macro_run.active);
    test_room=128;advanced_poll();assert(last_packet==0x633D9209u);
    test_now+=20;advanced_poll();assert(last_packet==0x7F15B30Bu);
    test_now+=20;advanced_poll();assert(packets[(sends-2)%2048]==0x000CC40Cu && last_packet==0x003D8208u && !macro_run.active);
    switch_event(0,1);switch_event(0,0);test_now+=10;advanced_poll();assert(macro_run.notes==1);
    switch_event(0,1);assert(last_packet==0x003D8208u);switch_event(0,0); /* replaces and releases */
    test_now+=10;advanced_poll();test_link++;advanced_poll();assert(!macro_run.active && last_packet==0x003D8208u);
    advanced_poll(); /* the platform counter changes on a new USB connection, not on disconnect */
    /* Format 4 migration, invalid candidates, failed storage, and full file transfers are atomic. */
    project_defaults();proj.format=4;plat_store_save(OBJ_PROJ,&proj,offsetof(project_t,advanced));
    assert(project_load()==0 && proj.format==PROJ_FORMAT && advanced_valid(&proj.advanced));advanced_reset();
    uint8_t wire[CONFIG_WIRE_SIZE];assert(configuration_encode(wire,sizeof wire)==CONFIG_WIRE_SIZE);
    project_t before=proj;wire[4]=4;assert(configuration_import(wire,sizeof wire)==-1 && !memcmp(&before,&proj,sizeof proj));wire[4]=2;
    store_failure=1;assert(configuration_import(wire,sizeof wire)==-2 && !memcmp(&before,&proj,sizeof proj));store_failure=0;
    test_keys=1;assert(configuration_import(wire,sizeof wire)==-3);test_keys=0;
    assert(configuration_import(wire,sizeof wire)==0 && proj.bank==2);
    assert(profile_save(3)==0 && profile_present(3));proj.bank=1;
    assert(profile_load(3)==0 && proj.bank==2);
    profile_saved[3][0]^=1;before=proj;assert(profile_load(3)==-1 && !memcmp(&before,&proj,sizeof proj));
    assert(app_file_begin(0,sizeof wire)==0);assert(app_file_write(0,1,wire,100)==-1);
    assert(app_file_write(0,0,wire,100)==0);assert(app_file_commit(0,sizeof wire,config_crc(wire,sizeof wire))==-1);
    assert(app_file_write(0,100,wire+100,sizeof wire-100)==0);
    assert(app_file_commit(0,sizeof wire,config_crc(wire,sizeof wire)^1)==-1 && !memcmp(&before,&proj,sizeof proj));
    assert(app_file_commit(0,sizeof wire,config_crc(wire,sizeof wire))==0);
    proj.advanced.switches[0][SWITCH_KEYS+B_HOME].type=SW_NOTE;assert(!advanced_valid(&proj.advanced));
    printf("advanced: project %zu B, ownership, ramps, LEDs, macros, profiles, migration, atomic transfers passed\n",sizeof proj);
}

int main(void)
{
    project_t before;
    assert(sizeof(project_t) > PLAT_STORE_MAX); /* encoded envelope is bounded instead */
    assert(project_load() == -1 && proj.cc[0][0] == 74);
    assert(control_configure(0, 0, 20, 2, "Voice") == 0);
    assert(control_configure(1, 0, 20, 3, "FX") == 0);
    before = proj;
    assert(control_configure(-1, 0, 20, 1, "X") == -1);
    assert(control_configure(0, 4, 20, 1, "X") == -1);
    assert(control_configure(0, 0, 120, 1, "X") == -1);
    assert(control_configure(0, 0, 20, 17, "X") == -1);
    assert(control_configure(0, 0, 20, 1, "123456789") == -1);
    assert(control_configure(0, 0, 20, 1, "bad\n") == -1);
    assert(control_configure(0, 0, 20, 1, NULL) == -1);
    assert(!memcmp(&before, &proj, sizeof proj));
    assert(dirty == 2 && writes == 0 && sends == 0);
    assert(control_set_value(0, 0, 65) == 1);
    assert(last_packet == 0x4114B10Bu && last_to == (TO_USB | TO_BLE));
    assert(control_set_value(0, 0, 65) == 0 && sends == 1);
    assert(control_set_value(0, 0, 999) == 1 && proj.val[0][0] == 127);
    assert(control_set_value(0, 0, -1) == 1 && proj.val[0][0] == 0);
    assert(control_feedback(0, 20, 33));  /* the default bank D also has CC 20 on the global channel */
    assert(proj.val[0][0] == 0 && proj.val[1][0] == 64);
    assert(control_feedback(1, 20, 33) && proj.val[0][0] == 33);
    assert(proj.val[1][0] == 64);
    assert(control_feedback(2, 20, 42) && proj.val[1][0] == 42);
    assert(sends == 3);                   /* feedback never emits */
    assert(project_save() == 0);
    memset(&proj, 0, sizeof proj);
    assert(project_load() == 0 && proj.controls[0][0].channel == 2);
    assert(!strcmp(proj.controls[0][0].name, "Voice"));
    assert(control_configure_mode(0, 0, 20, 2, "Voice", CONTROL_REL_OFFSET) == 0);
    before = proj;
    assert(control_configure_mode(0, 0, 99, 8, "Changed", CONTROL_NMODES) == -1);
    assert(control_configure_mode(0, 0, 99, 8, "Changed", -1) == -1);
    assert(!memcmp(&before, &proj, sizeof proj));
    int count = sends;
    assert(control_turn(0, 0, 0) == 0 && sends == count);
    assert(control_turn(0, 0, 1) == 1 && (last_packet >> 24) == 65);
    assert(control_last_delta(0, 0) == 1 && control_activity.packet == last_packet);
    assert(control_activity.bank == 0 && control_activity.knob == 0 && control_activity.delta == 1);
    uint32_t sequence = control_activity.sequence;
    assert(control_turn(0, 0, 0) == 0 && control_activity.sequence == sequence);
    assert(control_turn(0, 0, 1) == 1 && control_activity.sequence == sequence + 1);
    assert(last_to == (TO_USB | TO_BLE | TO_NOSYNTH));
    assert(control_turn(0, 0, -1) == 1 && (last_packet >> 24) == 63);
    assert(control_last_delta(0, 0) == -1 && control_activity.delta == -1);
    sequence = control_activity.sequence;
    control_feedback(1, 20, 33);
    assert(control_activity.sequence == sequence); /* incoming feedback is not an output event */
    assert(control_turn(0, 0, INT_MAX) == 1 && (last_packet >> 24) == 127);
    assert(control_turn(0, 0, INT_MIN) == 1 && (last_packet >> 24) == 1);
    assert(proj.val[0][0] == 33);           /* relative output never invents an absolute position */
    assert(control_configure_mode(0, 0, 20, 2, "Voice", CONTROL_REL_TWOS) == 0);
    assert(control_last_delta(0, 0) == 0); /* reconfiguration clears the old movement hint */
    assert(control_turn(0, 0, 1) == 1 && (last_packet >> 24) == 1);
    assert(control_turn(0, 0, -1) == 1 && (last_packet >> 24) == 127);
    assert(control_turn(0, 0, -7) == 1 && (last_packet >> 24) == 121);
    assert(control_turn(0, 0, INT_MAX) == 1 && (last_packet >> 24) == 63);
    assert(control_turn(0, 0, INT_MIN) == 1 && (last_packet >> 24) == 65);
    assert(control_feedback(1, 20, 127));
    assert(control_turn(0, 0, 1) == 1 && (last_packet >> 24) == 1);
    assert(control_feedback(1, 20, 0));
    assert(control_turn(0, 0, -1) == 1 && (last_packet >> 24) == 127);
    assert(control_feedback(1, 20, 33));
    project_save();
    assert(project_load() == 0 && proj.control_modes[0][0] == CONTROL_REL_TWOS);
    controls_reset();
    assert(control_last_delta(0, 0) == 0 && control_activity.sequence == 0);
    /* Actual historical sizeof includes tail padding, not only offsetof(new_field). */
    const uint32_t ends[] = {offsetof(project_t, controls), offsetof(project_t, control_modes), offsetof(project_t, advanced)};
    for (unsigned version=2;version<=4;version++) {
        project_t original = proj;
        proj.format = version;
        uint32_t end=ends[version-2], size=(end+3u)&~3u;
        plat_store_save(OBJ_PROJ,&proj,size);
        memset(saved+end,0xA5,size-end); /* real old padding is unspecified */
        assert(project_load()==0 && proj.format==PROJ_FORMAT);
        assert(proj.cc[0][0]==original.cc[0][0]);
        if(version==2) assert(proj.controls[0][0].channel==0);
        else assert(!strcmp(proj.controls[0][0].name,"Voice"));
        assert(proj.control_modes[0][0] == (version==4 ? original.control_modes[0][0] : CONTROL_ABSOLUTE));
        assert(advanced_valid(&proj.advanced) && proj.advanced.switches[0][0].type==SW_LEGACY);
        proj=original;
    }
    /* A format-3 record keeps named assignments and migrates to absolute mode. */
    proj.format = 3;
    plat_store_save(OBJ_PROJ, &proj, offsetof(project_t, control_modes));
    assert(project_load() == 0 && proj.format == PROJ_FORMAT);
    assert(proj.control_modes[0][0] == CONTROL_ABSOLUTE && proj.controls[0][0].channel == 2);
    assert(!strcmp(proj.controls[0][0].name, "Voice"));
    /* A format-2 record contains exactly the original prefix, including SMK metadata if present. */
    proj.format = 2;
    plat_store_save(OBJ_PROJ, &proj, offsetof(project_t, controls));
    assert(project_load() == 0 && proj.format == PROJ_FORMAT);
    assert(proj.cc[0][0] == 20 && proj.val[0][0] == 33);
    assert(proj.controls[0][0].channel == 0 && !proj.controls[0][0].name[0]);
    proj.chan = 7;
    assert(control_channel(0, 0) == 7);
    project_save();
    saved_len--;                         /* truncated current records must not activate */
    assert(project_load() == -1 && proj.cc[0][0] == 74);
    proj.controls[0][0].channel = 17;
    project_save();
    assert(project_load() == -1);
    proj.control_modes[0][0] = CONTROL_NMODES;
    project_save();
    assert(project_load() == -1 && proj.control_modes[0][0] == CONTROL_ABSOLUTE);
    memset(proj.controls[0][0].name, 'X', sizeof proj.controls[0][0].name);
    project_save();
    assert(project_load() == -1);
    project_defaults();
    before = proj;
    uint8_t bytes[CONTROL_PROFILE_BYTES] = {0};
    bytes[0] = 2;
    for (int i = 0; i < 16; i++) {
        bytes[1 + i * 12] = (uint8_t)(20 + i);
        bytes[2 + i * 12] = 2;
        bytes[3 + i * 12] = CONTROL_REL_OFFSET;
        memcpy(bytes + 4 + i * 12, "Loaded", 7);
    }
    int saved_writes = writes, old_sends = sends;
    assert(controls_import(bytes, sizeof bytes - 1) == -1);
    bytes[1 + 15 * 12] = 120;             /* an invalid last record must not apply earlier records */
    assert(controls_import(bytes, sizeof bytes) == -1);
    assert(!memcmp(&before, &proj, sizeof proj) && writes == saved_writes);
    bytes[1 + 15 * 12] = 35;
    store_failure = 1;
    assert(controls_import(bytes, sizeof bytes) == -2);
    assert(!memcmp(&before, &proj, sizeof proj) && writes == saved_writes);
    store_failure = 0;
    assert(controls_import(bytes, sizeof bytes) == 0);
    assert(proj.bank == 2 && proj.cc[3][3] == 35 && proj.control_modes[3][3] == CONTROL_REL_OFFSET);
    assert(!strcmp(proj.controls[3][3].name, "Loaded"));
    assert(proj.val[0][0] == before.val[0][0] && proj.sound == before.sound && sends == old_sends);
    assert(project_load() == 0 && proj.bank == 2 && proj.cc[3][3] == 35);
    advanced_tests();
    modes_tests();
    instruments_tests();
    expression_tests();
    pressure_storage_tests();
    puts("controls: configuration, channels, feedback, persistence, migration and atomic import passed");
    return 0;
}
