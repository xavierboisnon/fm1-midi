/* SPDX-License-Identifier: MPL-2.0
 * Copyright (C) 2026 Charles Vestal */
/* Ctl app: the settings (everything that is saved), the engine (clock, arpeggiator, sequencer) and its half of the
 * contract with fm1-base (device/unity.c, host/plat_host.c). */
#pragma once
#include <stdint.h>
#include "plat.h"
#include "gm.h"
#include "version.h"

#define APP_NAME "XKontrol"
#define APP_BLOCK 256u                   /* the GM synth's block: 5.8 ms at 44.1 kHz */
/* the store: the settings at 0xFC000 (Felucca's FL_GLOB), the panel calibration at 0xDC000, the Bluetooth stack's
 * syscfg (its address) at 0xDE000 */
enum { OBJ_PROJ, OBJ_PANEL, OBJ_BLE, OBJ_PROFILE0, OBJ_PROFILE1, OBJ_PROFILE2, OBJ_PROFILE3, OBJ_NOBJ };
#if PLAT_SMK37
#define APP_STORE_MAP {PLAT_GLOB, 0xDC000u, 0xDE000u, 0xC2000u, 0xC4000u, 0xC6000u, 0xC8000u}
#else
#define APP_STORE_MAP {PLAT_GLOB, 0xDC000u, 0xDE000u, 0x97000u, 0x99000u, 0x9B000u, 0x9D000u}
#endif

/* MIDI routing beside plat.h's ports: Ctl sends through ctl_send (app.c), which also plays the onboard synth */
#define TO_SYNTH (1u << 4)               /* the onboard GM synth (when Sound is on) */
#define TO_NOSYNTH (1u << 5)             /* MIDI thru: not to the synth (it gets MIDI in by TO_SYNTH, if asked) */
void ctl_send(uint32_t pkt, uint32_t to);   /* to: TO_USB | TO_BLE (and TO_SYNTH, TO_NOSYNTH); main loop or the tick.
                                          * Ctl's own notes (to USB or BLE) also play the synth */
#define PROJ_MAGIC 0x4C544331u           /* "CTL1" */
#define PROJ_FORMAT 11u                   /* 11: stable pressure; reads formats 2..10 */
enum { CONTROL_ABSOLUTE, CONTROL_REL_OFFSET, CONTROL_REL_TWOS, CONTROL_NMODES };
#define CONTROL_NAME_MAX 8
#define CONTROL_PROFILE_BYTES (1 + NBANKS * NKNOBS * (3 + CONTROL_NAME_MAX + 1))
typedef struct {
    uint8_t channel;                    /* 0: follow the global channel; 1..16: independent MIDI channel */
    char name[CONTROL_NAME_MAX + 1];    /* printable ASCII, empty: display the CC number */
} control_config_t;
#define SWITCH_KEYS 27
#define SWITCH_BUTTONS 14
#define NSWITCHES (SWITCH_KEYS + SWITCH_BUTTONS)
#define NMACROS 4
#define MACRO_STEPS 8
enum { SW_LEGACY, SW_CC, SW_NOTE, SW_PC, SW_MACRO, SW_BANK, SW_PROFILE, SW_DISABLED, SW_NTYPES };
enum { LED_AUTO, LED_OFF, LED_ON, LED_FEEDBACK, LED_NMODES };
typedef struct {
    uint8_t type, channel, number, on, off, toggle, led;
    char name[9];
} switch_binding_t;
typedef struct { uint16_t delay_ms; uint8_t type, channel, number, value; } macro_step_t;
typedef struct { char name[9]; uint8_t count; macro_step_t steps[MACRO_STEPS]; } macro_config_t;
typedef struct { uint16_t ramp_ms; uint8_t acceleration, ignore_feedback; } encoder_options_t;
typedef struct {
    switch_binding_t switches[4][NSWITCHES];
    encoder_options_t encoders[4][4];
    macro_config_t macros[NMACROS];
    char name[17];
} advanced_config_t;
/* Eight overlays; kind 0 preserves the previous assignment, kind 1 uses CTL. */
#define NCONTROL_MODES 8
#define MODE_CONTROLS 8
#define MODE_INPUTS (MODE_CONTROLS + NSWITCHES)
enum { MAP_KEEP, MAP_LEGACY, MAP_CC, MAP_REL_OFFSET, MAP_REL_TWOS, MAP_NOTE, MAP_PC, MAP_MACRO, MAP_PROFILE, MAP_DISABLED, MAP_BANK, MAP_NTYPES };
typedef struct { uint8_t kind, channel, number, on, off, toggle, led; } mode_binding_t;
typedef struct { uint8_t mode, behavior; } mode_selector_t; /* mode 0 disabled, 1..8; latch/hold/hybrid */
typedef struct {
    uint8_t enabled, startup;
    uint16_t hold_ms;
    char names[NCONTROL_MODES][9];
    mode_selector_t selectors[NSWITCHES];
    mode_binding_t bindings[NCONTROL_MODES][MODE_INPUTS];
} modes_config_t;
typedef struct {
    char names[NCONTROL_MODES][MODE_INPUTS][9];
    encoder_options_t encoders[NCONTROL_MODES][MODE_CONTROLS];
} mode_details_t;
#define MODE_DETAILS_WIRE_SIZE (8 * MODE_INPUTS * 9 + 8 * MODE_CONTROLS * 4)
#define MODES_WIRE_SIZE (4 + 8 * 9 + NSWITCHES * 2 + 8 * MODE_INPUTS * 7)
#define NINSTRUMENTS (SWITCH_KEYS - 1)
#define INSTRUMENT_NAME_MAX 5
/* Entry i always belongs to physical key i+1; physical key 0 is the modifier. */
typedef struct { uint8_t key, value; char name[INSTRUMENT_NAME_MAX + 1]; } instrument_entry_t;
typedef struct {
    uint8_t enabled, channel, cc; /* channel 0 follows global, 1..16 explicit */
    instrument_entry_t entries[NINSTRUMENTS];
} instruments_config_t;
#define INSTRUMENTS_WIRE_SIZE (3 + NINSTRUMENTS * (2 + INSTRUMENT_NAME_MAX + 1))
/* Independent gesture mapping for the physical keyboard, per overlay. */
typedef struct {
    uint8_t policy;                     /* keep / classic / custom / disabled */
    uint8_t action, channel, number, on, off, toggle;
    uint8_t velocity, vel_min, vel_max, vel_curve; /* fixed/measured; curves linear/soft/hard */
    uint8_t pressure, pressure_channel, pressure_number, minimum, maximum;
    uint8_t curve, release, release_value; /* release: immediate / timed / hold */
    uint8_t reserved;
    uint16_t smoothing_ms, return_ms;
} expression_binding_t;
#define EXPRESSION_WIRE_SIZE (8 * SWITCH_KEYS * 24)
const expression_binding_t *modes_expression(int key);
int expression_valid(const expression_binding_t bindings[8][SWITCH_KEYS]);
void expression_reset(void);
void expression_panic(void);
int expression_wanted(void);
int expression_edge(int key, int down, int velocity);
int expression_touch(int key, int down, int velocity);
void expression_pressure(int key, int pressure);
void expression_poll(void);
/* Stable references are independent of note-on velocity and never learn during a hold. */
enum { PRESSURE_STABLE, PRESSURE_RELATIVE };
typedef struct { uint16_t light, firm; } pressure_reference_t; /* both zero: factory starting points */
typedef struct {
    uint8_t mode, threshold, sensitivity, curve;
    uint16_t smoothing_ms;
    pressure_reference_t keys[SWITCH_KEYS];
} pressure_config_t;
#define PRESSURE_WIRE_SIZE (6 + SWITCH_KEYS * 4)
void pressure_defaults(pressure_config_t *c);
int pressure_valid(const pressure_config_t *c);
void pressure_reset(void);
void pressure_update(void);
uint8_t pressure_value(int key);
#define NKNOBS 4
#define NBANKS 4
#define NTRACKS 4
#define NSCALES 9

enum { CLK_INT_OUT, CLK_INT, CLK_EXT, NCLK };
enum { SOUND_IN, SOUND_KEYS, SOUND_OFF, NSOUND };   /* the onboard GM synth plays: Ctl's notes and MIDI in / Ctl's / nothing */            /* internal clock sent out / kept in / followed from MIDI in */
enum { AT_OFF, AT_POLY, AT_CHAN, NAT };   /* aftertouch from the keys: none / per note / the channel's */
enum { ARP_UP, ARP_DOWN, ARP_UPDOWN, ARP_RANDOM, ARP_PLAYED, NARP };
enum { RATE_4, RATE_8, RATE_8T, RATE_16, RATE_16T, RATE_32, NRATE };

typedef struct {
    uint8_t steps, hits, rot, note;      /* the pattern is regenerated from these when one changes */
    uint16_t pat;                        /* step bits, edited by hand on the Sequencer page */
    uint8_t mute, rsv;
} track_t;

typedef struct {
    uint32_t magic, format;
    uint8_t chan;                        /* MIDI channel 0..15 (shown 1..16) */
    uint8_t vel;                         /* note-on velocity 1..127 */
    int8_t octave;                       /* -3..+3 */
    uint8_t program;                     /* the last program change sent, 0..127 */
    uint8_t bank;                        /* the knob bank playing, 0..3 (A..D) */
    uint8_t root, scale;                 /* scale 0 = chromatic (the keys as a keyboard) */
    uint8_t human;                       /* velocity spread 0..40 for the arpeggiator and sequencer */
    uint8_t cc[NBANKS][NKNOBS];          /* KNOB 1-4 per bank: controller numbers 0..119 */
    uint8_t val[NBANKS][NKNOBS];         /* and their values 0..127 */
    uint8_t tempo;                       /* 40..240 BPM */
    uint8_t clock;                       /* CLK_* */
    uint8_t arp_on, arp_mode, arp_rate, arp_oct, arp_latch;
    uint8_t seq_ch;                      /* the sequencer's channel 0..15 (drums: 10) */
    uint8_t master_cc;                   /* the MASTER pot: 0 = the synth's volume, else its controller number */
    uint8_t glow;                        /* unlit buttons: 0 off, 1 low, 2 high */
    track_t trk[NTRACKS];
    uint8_t sound;                       /* SOUND_IN on (0, the default) or SOUND_OFF; SOUND_KEYS from older
                                          * projects is read as on with in_mute */
    uint8_t in_mute;                     /* 1: MIDI in does not play the synth */
    uint8_t touch;                       /* velocity from the keys: 0 off (every note proj.vel), 1 on */
    uint8_t at_mode;                     /* AT_*: the keys' aftertouch */
    int8_t vel_curve;                    /* -5..+5: the velocity curve, 0 as measured (+ harder to reach 127) */
    int8_t at_sens;                      /* -5..+5: how far a lean goes for full aftertouch, 0 as measured */
    uint8_t ble_off;                     /* Bluetooth switched off (Setup, Bluetooth page); 0, the default: on */
    uint8_t rsv[9];                      /* room to grow */
#if PLAT_SMK37
    struct {
        uint32_t magic;
        uint8_t cc[NBANKS][4], val[NBANKS][4];
    } smk;
#endif
    control_config_t controls[NBANKS][NKNOBS]; /* appended: preserve the format-2 layout above */
    uint8_t control_modes[NBANKS][NKNOBS];    /* appended: preserve the format-3 metadata layout */
    advanced_config_t advanced;
    modes_config_t modes;
    mode_details_t mode_details;
    instruments_config_t instruments;
    expression_binding_t expression[8][SWITCH_KEYS];
    pressure_config_t pressure;
} project_t;

extern project_t proj;

void project_defaults(void);
int project_load(void);                  /* 0 = loaded; else defaults are in place */
int project_save(void);                  /* 0 = saved and verified */
uint16_t euclid(int steps, int hits, int rot);
int control_channel(int bank, int knob);
int control_configure(int bank, int knob, int cc, int channel, const char *name);
int control_configure_mode(int bank, int knob, int cc, int channel, const char *name, int mode);
int control_set_value(int bank, int knob, int value);
int control_turn(int bank, int knob, int delta);
int control_feedback(int channel, int cc, int value);
int controls_import(const uint8_t *bytes, uint32_t len); /* validated encoder-only snapshot; -1 invalid, -2 save failed */
/* Runtime observations only: never stored in the project. */
typedef struct {
    uint32_t sequence, packet;
    int8_t delta;
    uint8_t bank, knob, mode;
} control_activity_t;
extern control_activity_t control_activity;
void controls_reset(void);
int control_last_delta(int bank, int knob);
void ui_config_changed(void);
int advanced_valid(const advanced_config_t *config);
int project_valid(const project_t *p);
void advanced_reset(void);
void advanced_panic(void);
void advanced_poll(void);
int switch_event(int id, int down);
int switch_is_custom(int id);
int switch_is_owned(int id);
void advanced_feedback(int channel, int type, int number, int value);
void advanced_lights(uint32_t *buttons, uint32_t *keys, uint32_t *dim_buttons, uint32_t *dim_keys);
int advanced_turn(int bank, int knob, int delta, int exact);
int profile_save(int slot);
int profile_load(int slot);
int profile_present(int slot);
int configuration_busy(void);
void ui_configuration_loaded(void);
#define CONFIG_V2_SIZE (4 + CONTROL_PROFILE_BYTES + 4 * NSWITCHES * 16 + 16 * 4 + NMACROS * 58 + 17)
#define CONFIG_V3_SIZE (CONFIG_V2_SIZE + MODES_WIRE_SIZE)
#define CONFIG_V4_SIZE (CONFIG_V3_SIZE + MODE_DETAILS_WIRE_SIZE)
#define CONFIG_V5_SIZE (CONFIG_V4_SIZE + 123)
#define CONFIG_V6_SIZE (CONFIG_V4_SIZE + INSTRUMENTS_WIRE_SIZE)
#define CONFIG_V7_SIZE (CONFIG_V6_SIZE + EXPRESSION_WIRE_SIZE)
#define CONFIG_WIRE_SIZE (CONFIG_V7_SIZE + PRESSURE_WIRE_SIZE)
int configuration_apply(const project_t *next);
void advanced_cancel_control(int bank, int knob);
int configuration_encode(uint8_t *dst, uint32_t len);
int configuration_import(const uint8_t *src, uint32_t len);
#define APP_FILES
#define APP_FILE_COUNT
uint32_t app_file_count(void);
#define APP_COMPANION_EXTRAS "editor=fm1-midi/8;schema=configuration/8"
int app_file(uint32_t i, plat_file_info_t *f);
int app_file_read(uint32_t i, uint32_t off, uint8_t *dst, uint32_t n);
int app_file_begin(uint32_t i, uint32_t size);
int app_file_write(uint32_t i, uint32_t off, const uint8_t *src, uint32_t n);
int app_file_commit(uint32_t i, uint32_t size, uint32_t crc);
int app_file_delete(uint32_t i);
int app_file_busy(void);

int project_store_save(uint32_t obj, const project_t *p);
int project_store_load(uint32_t obj, project_t *p);
int modes_valid(const modes_config_t *m);
void modes_reset(void);
void modes_panic(void);
int modes_switch(int id, int down);
int modes_selector(int id);
int modes_switch_binding(int id, switch_binding_t *b);
const mode_binding_t *modes_binding(int input);
int modes_value(int input);
const char *modes_name(int input);
int mode_details_valid(const mode_details_t *d);
void modes_poll(void);
int modes_turn_exact(int control, int delta, int exact);
int modes_turn(int control, int delta);
int modes_master(int value);
int modes_master_override(void);
void modes_feedback(int channel, int type, int number, int value);
void modes_lights(uint32_t *buttons, uint32_t *keys, uint32_t *db, uint32_t *dk);
int modes_current(void);
void instruments_defaults(instruments_config_t *c);
int instruments_migrate_v5(instruments_config_t *dst, const uint8_t *src);
int instruments_valid(const instruments_config_t *c);
void instruments_reset(void);
void instruments_panic(void);
int instruments_active(void);
int instruments_selected(void);
/* Consumes the configured selection CC, including unmapped values; never echoes. */
int instruments_feedback(int channel, int type, int number, int value);
int instruments_event(int key, int down);
int instruments_blocked(int key);
int instruments_modifier(int key);
/* the engine (engine.c): engine_tick from the platform's 1 kHz timer (an interrupt on the device), the
 * rest from the main loop */
void engine_tick(void);
void engine_midi_clock(uint32_t status); /* F8 FA FB FC from MIDI in (followed when the clock is external) */
void engine_play(int on);                /* PLAY */
void engine_reset_tempo(void);
void arp_press(int note);
void arp_release(int note);
void arp_set(int on);                    /* on / off; off ends the note */
void arp_latch_changed(void);
void engine_mod(int up);                 /* LFO: the mod wheel up (held) or down, over a sixteenth */
void engine_panic(void);                 /* every note the engine has on, off */

void ui_init(void);
void ui_frame(void);
void ui_input_only(void);
int ui_dirty(void);
void ui_say(const char *a, const char *b);

/* the contract with fm1-base: the platform calls these (app.c) */
void app_init(void);                     /* boot: the settings, then the GM synth */
void app_render(int32_t *lr, uint32_t n, uint32_t gain_q12);   /* audio interrupt: the GM synth */
void app_panic(void);
void app_ui_init(void);
void app_frame(void);
void app_input_only(void);
void app_say(const char *a, const char *b);
#if PLAT_SMK37
#define APP_GAIN(m) 4096u                /* K5 is a CC encoder; the synth's CC 7 controls volume */
#else
#define APP_GAIN(m) ((proj.master_cc || modes_master_override()) ? 4096u : (m) * (m) >> 12)   /* MASTER sends a controller: full; else the volume */
#endif
#define APP_BLE_AT_BOOT (!proj.ble_off)  /* Bluetooth at power-on: as the player left it */
#define APP_TICK                         /* the clock, arpeggiator and sequencer (engine_tick) */
void app_tick(void);
#define APP_QUIET                        /* the radio's first second: the synth keeps time, silent (gm_skip) */
void app_quiet(int32_t *lr, uint32_t n);
#define APP_OVERLOAD                     /* the synth sheds voices */
void app_overload(void);
#define APP_SPLASH                       /* the name on paper, underlined */
void app_splash(void);
#define APP_TOUCH                        /* velocity and aftertouch from the keys (fm1-base's lib/touch.h) */
#define APP_BTDEV                        /* the Bluetooth page's devices (fm1-base's lib/btdev.h) */

/* the host simulator (host.c): its checks, commands, a reboot, the screen reader's dump */
#define APP_HOST_EXPECT
int app_expect(const char *what, int *got);
#define APP_HOST_CMD
int app_host_cmd(const char *cmd, const char *a, const char *b, const char *c, const char *d);
#define APP_HOST_REBOOT
void app_host_reboot(void);
#define APP_HOST_SPEAKDUMP
void app_speak_dump(void);
