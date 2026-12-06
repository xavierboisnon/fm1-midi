/* SPDX-License-Identifier: MPL-2.0 */
/* Sparse overlays. Persistent assignments and MIDI runtime values are separate. */
static uint8_t expression_base[SWITCH_KEYS], expression_owner[SWITCH_KEYS];
static uint8_t mode_base[MODE_INPUTS], mode_owner[MODE_INPUTS];
static uint8_t mode_values[NCONTROL_MODES][MODE_CONTROLS];
static uint8_t mode_feedback[NCONTROL_MODES][NSWITCHES];
static struct { uint8_t id, mode, behavior; uint32_t pressed; } mode_holds[NSWITCHES];
static uint8_t mode_hold_count, mode_base_active, mode_active;
static int mode_master_owner = -2, mode_master_previous = -1, mode_master_caught;

static struct { int16_t target, start; uint32_t last, turned, began; uint8_t active; } mode_ramps[NCONTROL_MODES][MODE_CONTROLS] PLAT_POOL;
int mode_details_valid(const mode_details_t *d)
{
    for (int m=0;m<NCONTROL_MODES;m++) {
        for (int i=0;i<MODE_INPUTS;i++) {
            int end=0;
            for (int j=0;j<9;j++) {
                uint8_t ch=(uint8_t)d->names[m][i][j];
                if (!ch) { end=1; break; }
                if (ch<32 || ch>126) return 0;
            }
            if (!end) return 0;
        }
        for (int k=0;k<MODE_CONTROLS;k++) {
            const encoder_options_t *e=&d->encoders[m][k];
            if (e->ramp_ms>2000 || e->acceleration>2 || e->ignore_feedback>1) return 0;
            /* MASTER is an absolute pot: no speed acceleration or interpolation. */
            if (k==7 && (e->ramp_ms || e->acceleration)) return 0;
        }
    }
    return 1;
}
int modes_valid(const modes_config_t *m)
{
    if (m->enabled > 1 || m->startup >= NCONTROL_MODES || (m->hold_ms && (m->hold_ms < 100 || m->hold_ms > 2000))) return 0;
    for (int i = 0; i < NSWITCHES; i++) {
        if (m->selectors[i].mode > NCONTROL_MODES || m->selectors[i].behavior > 2) return 0;
        if ((i == SWITCH_KEYS+B_HOME || i == SWITCH_KEYS+B_REC) && m->selectors[i].mode) return 0;
    }
    for (int mode = 0; mode < NCONTROL_MODES; mode++) {
        int end = 0;
        for (int k = 0; k < 9; k++) {
            uint8_t ch = (uint8_t)m->names[mode][k];
            if (!ch) { end = 1; break; }
            if (ch < 32 || ch > 126) return 0;
        }
        if (!end) return 0;
        for (int i = 0; i < MODE_INPUTS; i++) {
            const mode_binding_t *b = &m->bindings[mode][i];
            if (b->kind >= MAP_NTYPES || b->channel > 16 || b->number > 127 || b->on > 127 || b->off > 127 || b->toggle > 1 || b->led >= LED_NMODES) return 0;
            if (b->kind >= MAP_CC && b->kind <= MAP_REL_TWOS && b->number > 119) return 0;
            if ((b->kind == MAP_MACRO && b->number >= NMACROS) || ((b->kind == MAP_PROFILE || b->kind == MAP_BANK) && b->number >= 4)) return 0;
            if (b->kind == MAP_NOTE && !b->on) return 0;
            if (b->toggle && b->kind != MAP_CC && b->kind != MAP_NOTE) return 0;
            if (i < MODE_CONTROLS && (b->toggle || (b->kind > MAP_REL_TWOS && b->kind != MAP_DISABLED))) return 0;
            if (i == 7 && (b->kind == MAP_REL_OFFSET || b->kind == MAP_REL_TWOS)) return 0;
            if (i >= MODE_CONTROLS && (b->kind == MAP_REL_OFFSET || b->kind == MAP_REL_TWOS)) return 0;
            if ((i == MODE_CONTROLS+SWITCH_KEYS+B_HOME || i == MODE_CONTROLS+SWITCH_KEYS+B_REC) && b->kind != MAP_KEEP && b->kind != MAP_LEGACY) return 0;
        }
    }
    return 1;
}
static void mode_overlay(uint8_t *owners, int mode)
{
    for (int i = 0; i < MODE_INPUTS; i++)
        if (proj.modes.bindings[mode][i].kind != MAP_KEEP) owners[i] = (uint8_t)mode;
    uint8_t *expressions=owners==mode_base?expression_base:expression_owner;
    for (int k=0;k<SWITCH_KEYS;k++) if (proj.expression[mode][k].policy) expressions[k]=(uint8_t)mode;
}
static void modes_rebuild(void)
{
    uint8_t old[MODE_INPUTS]; memcpy(old, mode_owner, sizeof old);
    memcpy(expression_owner,expression_base,sizeof expression_owner);
    memcpy(mode_owner, mode_base, sizeof mode_owner);
    mode_active = mode_base_active;
    for (int h = 0; h < mode_hold_count; h++) {
        mode_overlay(mode_owner, mode_holds[h].mode); mode_active = mode_holds[h].mode;
    }
    for (int k = 0; k < MODE_CONTROLS; k++) if (old[k] != mode_owner[k]) {
        if (k < 4) for (int b = 0; b < NBANKS; b++) advanced_cancel_control(b, k);
        for (int m=0;m<NCONTROL_MODES;m++) memset(&mode_ramps[m][k],0,sizeof mode_ramps[m][k]);
    }
    ui_config_changed();
}
void modes_reset(void)
{
    memset(expression_base,255,sizeof expression_base); memset(expression_owner,255,sizeof expression_owner);
    memset(mode_ramps,0,sizeof mode_ramps);
    memset(mode_base, 255, sizeof mode_base); memset(mode_owner, 255, sizeof mode_owner);
    memset(mode_values, 64, sizeof mode_values); memset(mode_feedback, 0, sizeof mode_feedback);
    mode_hold_count = 0; mode_base_active = mode_active = proj.modes.startup;
    mode_master_owner = -2; mode_master_previous = -1; mode_master_caught = 0;
    if (proj.modes.enabled) mode_overlay(mode_base, mode_base_active);
    memcpy(expression_owner,expression_base,sizeof expression_owner);
    memcpy(mode_owner, mode_base, sizeof mode_owner);
}
void modes_panic(void)
{
    memset(mode_ramps,0,sizeof mode_ramps);
    mode_hold_count = 0;
    memcpy(expression_owner,expression_base,sizeof expression_owner);
    memcpy(mode_owner, mode_base, sizeof mode_owner); mode_active = mode_base_active;
    mode_master_owner = -2;
}
int modes_current(void) { return mode_active; }
int modes_selector(int id)
{ return proj.modes.enabled && id >= 0 && id < NSWITCHES ? proj.modes.selectors[id].mode : 0; }
int modes_switch(int id, int down)
{
    if (!modes_selector(id)) return 0;
    const mode_selector_t *s = &proj.modes.selectors[id];
    if (down) {
        for (int h = 0; h < mode_hold_count; h++) if (mode_holds[h].id == id) return 1;
        if (!s->behavior) {
            mode_overlay(mode_base, s->mode-1); mode_base_active = s->mode-1;
        } else if (mode_hold_count < NSWITCHES) {
            mode_holds[mode_hold_count].id = (uint8_t)id;
            mode_holds[mode_hold_count].mode = s->mode-1;
            mode_holds[mode_hold_count].behavior = s->behavior;
            mode_holds[mode_hold_count++].pressed = plat_ms();
        }
    } else {
        for (int h = 0; h < mode_hold_count; h++) if (mode_holds[h].id == id) {
            uint32_t threshold = proj.modes.hold_ms ? proj.modes.hold_ms : 300;
            if (mode_holds[h].behavior == 2 && plat_ms()-mode_holds[h].pressed < threshold) {
                mode_overlay(mode_base, mode_holds[h].mode); mode_base_active = mode_holds[h].mode;
            }
            /* Overlapping shift; the embedded runtime does not provide memmove. */
            for (int j = h; j + 1 < mode_hold_count; j++)
                mode_holds[j] = mode_holds[j + 1];
            mode_hold_count--; break;
        }
    }
    modes_rebuild();
    ui_say("MODE", proj.modes.names[mode_active][0] ? proj.modes.names[mode_active] : "1-8");
    return 1;
}
const mode_binding_t *modes_binding(int input)
{
    if (input < 0 || input >= MODE_INPUTS || !proj.modes.enabled || mode_owner[input] == 255) return 0;
    return &proj.modes.bindings[mode_owner[input]][input];
}
int modes_switch_binding(int id, switch_binding_t *s)
{
    const mode_binding_t *b = modes_binding(MODE_CONTROLS+id);
    if (!b) return 0;
    static const uint8_t types[] = {SW_LEGACY,SW_LEGACY,SW_CC,SW_DISABLED,SW_DISABLED,SW_NOTE,SW_PC,SW_MACRO,SW_PROFILE,SW_DISABLED,SW_BANK};
    memset(s, 0, sizeof *s);
    s->type = types[b->kind]; s->channel = b->channel; s->number = b->number;
    memcpy(s->name,modes_name(MODE_CONTROLS+id),9);
    s->on = b->on; s->off = b->off; s->toggle = b->toggle; s->led = b->led;
    return 1;
}
static void mode_send(const mode_binding_t *b, int value)
{
    int channel = b->channel ? b->channel-1 : proj.chan;
    ctl_send(0xBu | (uint32_t)(0xB0 | channel)<<8 | (uint32_t)b->number<<16 | (uint32_t)value<<24, TO_USB | TO_BLE | (b->kind==MAP_REL_OFFSET || b->kind==MAP_REL_TWOS ? TO_NOSYNTH : 0));
}
int modes_turn_exact(int control, int delta, int exact)
{
    if (control < 0 || control >= 7) return 0;
    const mode_binding_t *b = modes_binding(control);
    if (!b || b->kind == MAP_LEGACY) return 0;
    if (b->kind == MAP_DISABLED || !delta) return 1;
    int owner=mode_owner[control];
    const encoder_options_t *e=&proj.mode_details.encoders[owner][control];
    uint32_t now=plat_ms(), dt=now-mode_ramps[owner][control].turned;
    mode_ramps[owner][control].turned=now;
    /* Hardware polls can collect several detents: measure time per detent. */
    uint32_t steps = delta < 0 ? 0u - (uint32_t)delta : (uint32_t)delta;
    if (steps > 1) dt /= steps;
    int multiplier=1;
    if (!exact && e->acceleration!=1 && b->kind==MAP_CC) {
        if (dt<15) multiplier=e->acceleration==2?3:6;
        else if (dt<30) multiplier=e->acceleration==2?2:4;
        else if (dt<60) multiplier=2;
    }
    uint8_t *current=&mode_values[owner][control];
    if (b->kind==MAP_CC) {
        int d=clamp(delta,-127,127)*multiplier;
        if (e->ramp_ms) {
            mode_ramps[owner][control].target=(int16_t)clamp((mode_ramps[owner][control].active?mode_ramps[owner][control].target:*current)+d,0,127);
            mode_ramps[owner][control].start=*current;
            mode_ramps[owner][control].began=mode_ramps[owner][control].last=now;
            mode_ramps[owner][control].active=1;
        } else {
            int value=clamp(*current+d,0,127);
            if (value!=*current) { *current=(uint8_t)value; mode_send(b,value); }
        }
    } else {
        int d=clamp(delta,-63,63);
        mode_send(b,b->kind==MAP_REL_OFFSET?64+d:d<0?128+d:d);
    }
    return 1;
}
int modes_turn(int control, int delta) { return modes_turn_exact(control,delta,0); }
void modes_poll(void)
{
    if (!proj.modes.enabled) return;
    uint32_t now=plat_ms();
    for (int k=0;k<7;k++) {
        int m=mode_owner[k];
        if (m==255 || !mode_ramps[m][k].active || now-mode_ramps[m][k].last<10) continue;
        mode_ramps[m][k].last=now;
        uint32_t elapsed=now-mode_ramps[m][k].began, duration=proj.mode_details.encoders[m][k].ramp_ms;
        int value=mode_ramps[m][k].target;
        if (duration && elapsed<duration) value=mode_ramps[m][k].start+(mode_ramps[m][k].target-mode_ramps[m][k].start)*(int)elapsed/(int)duration;
        if (plat_midi_out_room(TO_USB|TO_BLE)>8) {
            if (value!=mode_values[m][k]) { mode_values[m][k]=(uint8_t)value; mode_send(&proj.modes.bindings[m][k],value); }
            if (elapsed>=duration) mode_ramps[m][k].active=0;
        }
    }
}
const char *modes_name(int input)
{
    return modes_binding(input) ? proj.mode_details.names[mode_owner[input]][input] : "";
}
int modes_value(int input)
{ return input < 0 || input >= MODE_CONTROLS || mode_owner[input] == 255 ? 64 : mode_values[mode_owner[input]][input]; }
int modes_master_override(void)
{ const mode_binding_t *b = modes_binding(7); return b && b->kind != MAP_LEGACY; }
int modes_master(int value)
{
    const mode_binding_t *b = modes_binding(7);
    if (!b || b->kind == MAP_LEGACY) { mode_master_owner = -2; return 0; }
    if (b->kind == MAP_DISABLED) return 1;
    int owner = mode_owner[7], target = mode_values[owner][7];
    if (owner != mode_master_owner) { mode_master_owner = owner; mode_master_caught = 0; mode_master_previous = -1; }
    if (!mode_master_caught && (value == target || (mode_master_previous >= 0 && ((mode_master_previous <= target && value >= target) || (mode_master_previous >= target && value <= target))))) mode_master_caught = 1;
    mode_master_previous = value;
    if (mode_master_caught && value != target) { mode_values[owner][7] = (uint8_t)value; mode_send(b, value); }
    return 1;
}
void modes_feedback(int channel, int type, int number, int value)
{
    for (int m = 0; m < NCONTROL_MODES; m++) for (int i = 0; i < MODE_INPUTS; i++) {
        const mode_binding_t *b = &proj.modes.bindings[m][i];
        if ((b->channel ? b->channel-1 : proj.chan) != channel || b->number != number) continue;
        if (i < MODE_CONTROLS && b->kind >= MAP_CC && b->kind <= MAP_REL_TWOS && type == 0xB0 && !proj.mode_details.encoders[m][i].ignore_feedback) {
            mode_ramps[m][i].active=0;
            mode_values[m][i] = (uint8_t)value;
            if (i == 7 && mode_owner[7] == m) mode_master_owner = -2;
        }
        if (i >= MODE_CONTROLS && ((b->kind == MAP_CC && type == 0xB0) || (b->kind == MAP_NOTE && (type == 0x80 || type == 0x90))))
            mode_feedback[m][i-MODE_CONTROLS] = (uint8_t)(type != 0x80 && value != 0);
    }
}
void modes_lights(uint32_t *buttons, uint32_t *keys, uint32_t *db, uint32_t *dk)
{
    if (!proj.modes.enabled) return;
    for (int i = 0; i < NSWITCHES; i++) {
        uint32_t mask = 1u << (i < SWITCH_KEYS ? i : i-SWITCH_KEYS);
        uint32_t *lit = i < SWITCH_KEYS ? keys : buttons, *dim = i < SWITCH_KEYS ? dk : db;
        int selected = modes_selector(i);
        const mode_binding_t *b = modes_binding(MODE_CONTROLS+i);
        if (selected) {
            *lit &= ~mask; *dim &= ~mask;
            if (selected-1 == mode_active) *lit |= mask;
        } else if (b && b->led == LED_FEEDBACK) {
            *lit &= ~mask; *dim &= ~mask;
            if (mode_feedback[mode_owner[MODE_CONTROLS+i]][i]) *lit |= mask;
        }
    }
}

const expression_binding_t *modes_expression(int key)
{
    if (!proj.modes.enabled || key<0 || key>=SWITCH_KEYS || expression_owner[key]==255) return 0;
    return &proj.expression[expression_owner[key]][key];
}
