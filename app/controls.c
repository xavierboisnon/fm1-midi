/* SPDX-License-Identifier: MPL-2.0 */
/* Configurable encoder assignments. Main loop only; no hardware or drawing dependencies. */
control_activity_t control_activity;
static int8_t control_deltas[NBANKS][NKNOBS];

void controls_reset(void)
{
    memset(&control_activity, 0, sizeof control_activity);
    memset(control_deltas, 0, sizeof control_deltas);
}

int control_last_delta(int bank, int knob) { return control_deltas[bank][knob]; }

static void control_record(int bank, int knob, int delta, uint32_t packet)
{
    control_deltas[bank][knob] = (int8_t)delta;
    control_activity.packet = packet;
    control_activity.delta = (int8_t)delta;
    control_activity.bank = (uint8_t)bank;
    control_activity.knob = (uint8_t)knob;
    control_activity.mode = proj.control_modes[bank][knob];
    if (++control_activity.sequence == 0)
        control_activity.sequence = 1;
}

static int control_index_valid(int bank, int knob)
{
    return bank >= 0 && bank < NBANKS && knob >= 0 && knob < NKNOBS;
}

static int control_name_valid(const char *name)
{
    unsigned i;
    if (!name)
        return 0;
    for (i = 0; i <= CONTROL_NAME_MAX; i++) {
        unsigned char c = (unsigned char)name[i];
        if (!c)
            return 1;
        if (c < 32u || c > 126u)
            return 0;
    }
    return 0;
}

int control_channel(int bank, int knob)
{
    int channel = proj.controls[bank][knob].channel;
    return channel ? channel - 1 : proj.chan;
}

int control_configure(int bank, int knob, int cc, int channel, const char *name)
{
    if (!control_index_valid(bank, knob))
        return -1;
    return control_configure_mode(bank, knob, cc, channel, name, proj.control_modes[bank][knob]);
}

int control_configure_mode(int bank, int knob, int cc, int channel, const char *name, int mode)
{
    control_config_t config;
    if (!control_index_valid(bank, knob) || cc < 0 || cc > 119 || channel < 0 || channel > 16 ||
        !control_name_valid(name) || mode < 0 || mode >= CONTROL_NMODES)
        return -1;
    memset(&config, 0, sizeof config);
    config.channel = (uint8_t)channel;
    for (unsigned i = 0; name[i]; i++)
        config.name[i] = name[i];        /* validated length; the device runtime has no strlen */
    if (proj.cc[bank][knob] != cc || memcmp(&proj.controls[bank][knob], &config, sizeof config) ||
        proj.control_modes[bank][knob] != mode) {
        proj.cc[bank][knob] = (uint8_t)cc;
        proj.controls[bank][knob] = config;
        proj.control_modes[bank][knob] = (uint8_t)mode;
        advanced_cancel_control(bank, knob);
        control_deltas[bank][knob] = 0;
        ui_config_changed();
    }
    return 0;
}

/* Relative CCs express a turn, not an absolute position. One bounded message per input poll,
 * with magnitude at most 63; never stop emitting at the local value's endpoints. The host
 * owns the position, so leave proj.val alone and do not feed relative codes into the GM synth. */
int control_turn(int bank, int knob, int delta)
{
    uint32_t status, value, packet;
    int mode;
    if (!control_index_valid(bank, knob))
        return -1;
    mode = proj.control_modes[bank][knob];
    if (mode == CONTROL_ABSOLUTE)
        return control_set_value(bank, knob, proj.val[bank][knob] + clamp(delta, -127, 127));
    if (!delta)
        return 0;
    delta = clamp(delta, -63, 63);
    value = mode == CONTROL_REL_OFFSET ? (uint32_t)(64 + delta) : (uint32_t)(delta < 0 ? 128 + delta : delta);
    status = 0xB0u | (uint32_t)control_channel(bank, knob);
    packet = 0xBu | status << 8 | (uint32_t)proj.cc[bank][knob] << 16 | value << 24;
    ctl_send(packet, TO_USB | TO_BLE | TO_NOSYNTH);
    control_record(bank, knob, delta, packet);
    return 1;
}

int control_set_value(int bank, int knob, int value)
{
    uint32_t status, packet;
    int delta;
    if (!control_index_valid(bank, knob))
        return -1;
    value = clamp(value, 0, 127);
    if (proj.val[bank][knob] == value)
        return 0;
    delta = value - proj.val[bank][knob];
    proj.val[bank][knob] = (uint8_t)value;
    status = 0xB0u | (uint32_t)control_channel(bank, knob);
    packet = 0xBu | status << 8 | (uint32_t)proj.cc[bank][knob] << 16 | (uint32_t)value << 24;
    ctl_send(packet, TO_USB | TO_BLE);
    control_record(bank, knob, delta, packet);
    return 1;
}

/* Feedback updates values without emitting MIDI. Includes inactive banks. */
int control_feedback(int channel, int cc, int value)
{
    int bank, knob, changed = 0;
    if (channel < 0 || channel > 15 || cc < 0 || cc > 119 || value < 0 || value > 127)
        return 0;
    for (bank = 0; bank < NBANKS; bank++)
        for (knob = 0; knob < NKNOBS; knob++)
            if (!proj.advanced.encoders[bank][knob].ignore_feedback && control_channel(bank, knob) == channel && proj.cc[bank][knob] == cc && proj.val[bank][knob] != value) {
                proj.val[bank][knob] = (uint8_t)value;
                changed = 1;
            }
    return changed;
}

/* Fixed transfer buffer, independent of project_t layout. Validate every record and save the
 * staged project before activation. A failed transfer/save leaves the active configuration intact. */
int controls_import(const uint8_t *bytes, uint32_t len)
{
    static project_t next PLAT_POOL;
    next = proj;
    if (!bytes || len != CONTROL_PROFILE_BYTES || bytes[0] >= NBANKS)
        return -1;
    next.bank = bytes[0];
    for (int i = 0; i < NBANKS * NKNOBS; i++) {
        int bank = i / NKNOBS, knob = i % NKNOBS;
        const uint8_t *r = bytes + 1 + i * (3 + CONTROL_NAME_MAX + 1);
        if (r[0] > 119 || r[1] > 16 || r[2] >= CONTROL_NMODES || !control_name_valid((const char *)r + 3))
            return -1;
        next.cc[bank][knob] = r[0];
        next.controls[bank][knob].channel = r[1];
        memcpy(next.controls[bank][knob].name, r + 3, CONTROL_NAME_MAX + 1);
        next.control_modes[bank][knob] = r[2];
    }
    return configuration_apply(&next);
}
