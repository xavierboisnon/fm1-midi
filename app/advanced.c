/* SPDX-License-Identifier: MPL-2.0 */
/* Bounded MIDI actions, ownership, smoothing and LED feedback. Main loop only. */
typedef struct { switch_binding_t binding; uint8_t channel, bank, on, consumed; } switch_state_t;
static switch_state_t switch_state[NSWITCHES];
static uint8_t switch_feedback[4][NSWITCHES];
static struct { int16_t target, start; uint32_t last, turned, began; uint8_t active; } ramps[4][4];
static struct {
    uint8_t active, slot, step, notes;
    uint32_t due, started;
    uint8_t channel[MACRO_STEPS], note[MACRO_STEPS];
} macro_run;
static int pending_profile = -1;
static uint32_t advanced_usb_link;

static int ascii_name(const char *s, unsigned max)
{
    for (unsigned i = 0; i <= max; i++) {
        if (!s[i]) return 1;
        if ((uint8_t)s[i] < 32 || (uint8_t)s[i] > 126) return 0;
    }
    return 0;
}

int advanced_valid(const advanced_config_t *a)
{
    if (!ascii_name(a->name, 16)) return 0;
    for (int b = 0; b < 4; b++) {
        for (int k = 0; k < 4; k++) {
            const encoder_options_t *e = &a->encoders[b][k];
            if (e->ramp_ms > 2000 || e->acceleration > 2 || e->ignore_feedback > 1) return 0;
        }
        for (int i = 0; i < NSWITCHES; i++) {
            const switch_binding_t *s = &a->switches[b][i];
            if (s->type >= SW_NTYPES || s->channel > 16 || s->number > 127 || s->on > 127 || s->off > 127 ||
                s->toggle > 1 || s->led >= LED_NMODES || !ascii_name(s->name, 8)) return 0;
            if ((i == SWITCH_KEYS + B_HOME || i == SWITCH_KEYS + B_REC) && s->type != SW_LEGACY) return 0;
            if ((s->type == SW_CC && s->number > 119) ||
                (s->type == SW_MACRO && s->number >= NMACROS) ||
                ((s->type == SW_BANK || s->type == SW_PROFILE) && s->number >= 4)) return 0;
            if (s->toggle && s->type != SW_NOTE && s->type != SW_CC) return 0;
            if (s->type == SW_NOTE && !s->on) return 0;
        }
    }
    for (int m = 0; m < NMACROS; m++) {
        const macro_config_t *c = &a->macros[m];
        uint32_t duration = 0;
        if (c->count > MACRO_STEPS || !ascii_name(c->name, 8)) return 0;
        for (int i = 0; i < c->count; i++) {
            const macro_step_t *s = &c->steps[i];
            duration += s->delay_ms;
            if (s->delay_ms > 10000 || duration > 30000 || s->type > 3 || s->channel > 16 || s->number > 127 || s->value > 127 ||
                (s->type == 0 && s->number > 119)) return 0;
        }
    }
    return 1;
}

static uint32_t action_packet(int status, int number, int value)
{ return (uint32_t)(status >> 4) | (uint32_t)status << 8 | (uint32_t)number << 16 | (uint32_t)value << 24; }
static void action_send(int status, int number, int value)
{ ctl_send(action_packet(status, number, value), TO_USB | TO_BLE); }

static void macro_stop(void)
{
    for (int i = 0; i < macro_run.notes; i++)
        action_send(0x80 | macro_run.channel[i], macro_run.note[i], 0);
    memset(&macro_run, 0, sizeof macro_run);
}

void advanced_panic(void)
{
    macro_stop();
    expression_panic();
    modes_panic();
    instruments_panic();
    for (int i = 0; i < NSWITCHES; i++) {
        switch_state_t *s = &switch_state[i];
        if (s->on) {
            if (s->binding.type == SW_NOTE) action_send(0x80 | s->channel, s->binding.number, 0);
            if (s->binding.type == SW_CC) action_send(0xB0 | s->channel, s->binding.number, s->binding.off);
        }
        s->on = 0; /* keep consumed until the physical release: never fall through into a legacy action */
    }
    memset(ramps, 0, sizeof ramps);
    pending_profile = -1;
}

void advanced_reset(void)
{
    expression_reset();
    modes_reset();
    instruments_reset();
    memset(switch_state, 0, sizeof switch_state);
    memset(switch_feedback, 0, sizeof switch_feedback);
    memset(ramps, 0, sizeof ramps);
    memset(&macro_run, 0, sizeof macro_run);
    pending_profile = -1;
    advanced_usb_link = plat_midi_out_link();
}

int switch_is_custom(int id)
{
    if (id < 0 || id >= NSWITCHES) return 0;
    switch_binding_t b = proj.advanced.switches[proj.bank][id]; modes_switch_binding(id, &b);
    return modes_selector(id) || b.type != SW_LEGACY;
}
int switch_is_owned(int id)
{ return id >= 0 && id < NSWITCHES && (switch_state[id].consumed || switch_state[id].on); }

int switch_event(int id, int down)
{
    switch_state_t *s;
    const switch_binding_t *b;
    if (id < 0 || id >= NSWITCHES) return 0;
    if (modes_switch(id, down)) return 1;
    s = &switch_state[id];
    if (!down) {
        if (!s->consumed) return 0;
        if (!s->binding.toggle && s->on) {
            if (s->binding.type == SW_NOTE) action_send(0x80 | s->channel, s->binding.number, 0);
            if (s->binding.type == SW_CC) action_send(0xB0 | s->channel, s->binding.number, s->binding.off);
            s->on = 0;
        }
        s->consumed = 0;
        return 1;
    }
    switch_binding_t resolved = proj.advanced.switches[proj.bank][id];
    modes_switch_binding(id, &resolved);
    b = &resolved;
    if (s->consumed) return 1;
    if (s->on) { /* latched output belongs to the channel/number at its original press */
        if (s->binding.type == SW_NOTE) action_send(0x80 | s->channel, s->binding.number, 0);
        if (s->binding.type == SW_CC) action_send(0xB0 | s->channel, s->binding.number, s->binding.off);
        s->on = 0;
        s->consumed = 1;
        return 1;
    }
    if (b->type == SW_LEGACY) return 0;
    s->binding = *b;
    s->bank = proj.bank;
    s->channel = b->channel ? b->channel - 1 : proj.chan;
    s->consumed = 1;
    if (b->name[0]) ui_say("MIDI", b->name);
    switch (b->type) {
    case SW_CC: action_send(0xB0 | s->channel, b->number, b->on); s->on = 1; break;
    case SW_NOTE: action_send(0x90 | s->channel, b->number, b->on); s->on = 1; break;
    case SW_PC: action_send(0xC0 | s->channel, b->number, 0); break;
    case SW_BANK: proj.bank = b->number; ui_config_changed(); break;
    case SW_PROFILE: pending_profile = b->number; break;
    case SW_MACRO:
        macro_stop();
        if (proj.advanced.macros[b->number].count) {
            macro_run.active = 1; macro_run.slot = b->number;
            macro_run.started = plat_ms();
            macro_run.due = plat_ms() + proj.advanced.macros[b->number].steps[0].delay_ms;
        }
        break;
    default: break;
    }
    return 1;
}

void advanced_cancel_control(int bank, int knob)
{ memset(&ramps[bank][knob], 0, sizeof ramps[bank][knob]); }

int advanced_turn(int bank, int knob, int delta, int exact)
{
    if (!control_index_valid(bank, knob)) return -1;
    if (!delta) return 0;
    encoder_options_t *e = &proj.advanced.encoders[bank][knob];
    uint32_t now = plat_ms(), dt = now - ramps[bank][knob].turned;
    int multiplier = 1;
    ramps[bank][knob].turned = now;
    /* Hardware polls can collect several detents: measure time per detent. */
    uint32_t steps = delta < 0 ? 0u - (uint32_t)delta : (uint32_t)delta;
    if (steps > 1) dt /= steps;
    if (!exact && e->acceleration != 1 && proj.control_modes[bank][knob] == CONTROL_ABSOLUTE) {
        if (dt < 15) multiplier = e->acceleration == 2 ? 3 : 6;
        else if (dt < 30) multiplier = e->acceleration == 2 ? 2 : 4;
        else if (dt < 60) multiplier = 2;
    }
    delta = clamp(delta, -127, 127) * multiplier;
    if (proj.control_modes[bank][knob] != CONTROL_ABSOLUTE || !e->ramp_ms)
        return control_turn(bank, knob, delta);
    ramps[bank][knob].target = (int16_t)clamp((ramps[bank][knob].active ? ramps[bank][knob].target : proj.val[bank][knob]) + delta, 0, 127);
    ramps[bank][knob].start = proj.val[bank][knob];
    ramps[bank][knob].began = ramps[bank][knob].last = now;
    ramps[bank][knob].active = 1;
    return 0;
}

void advanced_feedback(int channel, int type, int number, int value)
{
    modes_feedback(channel, type, number, value);
    for (int b = 0; b < 4; b++) {
        for (int k = 0; k < 4; k++)
            if (type == 0xB0 && !proj.advanced.encoders[b][k].ignore_feedback && control_channel(b, k) == channel && proj.cc[b][k] == number)
                ramps[b][k].active = 0;
        for (int i = 0; i < NSWITCHES; i++) {
            const switch_binding_t *s = &proj.advanced.switches[b][i];
            if ((s->channel ? s->channel - 1 : proj.chan) == channel && s->number == number &&
                ((s->type == SW_CC && type == 0xB0) || (s->type == SW_NOTE && (type == 0x90 || type == 0x80))))
                switch_feedback[b][i] = type == 0x80 ? 0 : (uint8_t)(value != 0);
        }
    }
}

void advanced_lights(uint32_t *buttons, uint32_t *keys, uint32_t *db, uint32_t *dk)
{
    for (int i = 0; i < NSWITCHES; i++) {
        switch_binding_t resolved = proj.advanced.switches[proj.bank][i];
        modes_switch_binding(i, &resolved);
        const switch_binding_t *s = &resolved;
        uint32_t mask = 1u << (i < SWITCH_KEYS ? i : i - SWITCH_KEYS);
        uint32_t *lit = i < SWITCH_KEYS ? keys : buttons, *dim = i < SWITCH_KEYS ? dk : db;
        if (s->type == SW_LEGACY) continue;
        int on = s->led == LED_ON || (s->led == LED_AUTO && switch_state[i].bank == proj.bank && switch_state[i].on) ||
                 (s->led == LED_FEEDBACK && switch_feedback[proj.bank][i]);
        *lit &= ~mask; *dim &= ~mask;
        if (on) *lit |= mask;
    }
    modes_lights(buttons, keys, db, dk);
}

void advanced_poll(void)
{
    expression_poll();
    uint32_t now = plat_ms(), link = plat_midi_out_link();
    if (link != advanced_usb_link) {
        advanced_panic(); memset(switch_feedback, 0, sizeof switch_feedback); advanced_usb_link = link;
    }
    modes_poll();
    if (macro_run.active && now - macro_run.started > 31000u) macro_stop();
    for (int b = 0; b < 4; b++) for (int k = 0; k < 4; k++) {
        if (!ramps[b][k].active || now - ramps[b][k].last < 10) continue;
        ramps[b][k].last = now;
        uint32_t elapsed = now - ramps[b][k].began, duration = proj.advanced.encoders[b][k].ramp_ms;
        int value = ramps[b][k].target;
        if (duration && elapsed < duration)
            value = ramps[b][k].start + (ramps[b][k].target - ramps[b][k].start) * (int)elapsed / (int)duration;
        if (plat_midi_out_room(TO_USB | TO_BLE) > 8) {
            control_set_value(b, k, value);
            if (elapsed >= duration) ramps[b][k].active = 0;
        }
    }
    if (macro_run.active && (int32_t)(now - macro_run.due) >= 0 && plat_midi_out_room(TO_USB | TO_BLE) > 16) {
        const macro_config_t *m = &proj.advanced.macros[macro_run.slot];
        const macro_step_t *s = &m->steps[macro_run.step];
        int ch = s->channel ? s->channel - 1 : proj.chan;
        static const uint8_t statuses[] = {0xB0, 0x90, 0x80, 0xC0};
        action_send(statuses[s->type] | ch, s->number, s->type == 3 ? 0 : s->value);
        if (s->type == 1 && s->value && macro_run.notes < MACRO_STEPS) {
            macro_run.channel[macro_run.notes] = (uint8_t)ch; macro_run.note[macro_run.notes++] = s->number;
        } else if (s->type == 2 || (s->type == 1 && !s->value)) {
            for (int i = 0; i < macro_run.notes; i++) if (macro_run.channel[i] == ch && macro_run.note[i] == s->number) {
                macro_run.notes--; macro_run.channel[i] = macro_run.channel[macro_run.notes]; macro_run.note[i] = macro_run.note[macro_run.notes]; break;
            }
        }
        if (++macro_run.step >= m->count) macro_stop();
        else macro_run.due = now + m->steps[macro_run.step].delay_ms;
    }
    if (pending_profile >= 0 && !plat_buttons() && !plat_keys() && !macro_run.active) {
        int slot = pending_profile; pending_profile = -1;
        if (profile_load(slot)) ui_say("PROFILE", "NOT LOADED");
    }
}
