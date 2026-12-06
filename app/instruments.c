/* SPDX-License-Identifier: MPL-2.0 */
/* Physical-key modifier and press-only MIDI selection. Main loop only. */
static uint32_t instrument_held, instrument_blocked_keys;
static uint8_t instrument_open;
static int8_t instrument_last = -1;

void instruments_defaults(instruments_config_t *c)
{
    memset(c,0,sizeof *c);
    for (int i=0;i<NINSTRUMENTS;i++) {
        c->entries[i].key=(uint8_t)(i+1);
        c->entries[i].value=(uint8_t)(i+1);
    }
}
/* Old eight-entry layout is byte-only in both native and wire formats.
 * Copy first to permit migration in place. Old names are abbreviated to five chars. */
int instruments_migrate_v5(instruments_config_t *dst, const uint8_t *src)
{
    uint8_t old[123];memcpy(old,src,sizeof old);
    if (old[0]>1 || old[1]>16 || old[2]>119) return -1;
    uint32_t keys=1u;
    for (int i=0;i<8;i++) {
        const uint8_t *e=old+3+i*15;
        if (e[0]>=SWITCH_KEYS || e[1]>127) return -1;
        int end=0;
        for (int j=0;j<13;j++) {
            if (!e[2+j]) { end=1;break; }
            if (e[2+j]<32 || e[2+j]>126) return -1;
        }
        if (!end || (e[0] && (keys&(1u<<e[0])))) return -1;
        if (e[0]) keys|=1u<<e[0];
    }
    instruments_defaults(dst);
    dst->enabled=old[0];dst->channel=old[1];dst->cc=old[2];
    for (int i=0;i<8;i++) {
        const uint8_t *e=old+3+i*15;
        if (!e[0]) continue;
        instrument_entry_t *entry=&dst->entries[e[0]-1];
        entry->value=e[1];
        for (int j=0;j<INSTRUMENT_NAME_MAX && e[2+j];j++) entry->name[j]=(char)e[2+j];
    }
    return 0;
}
int instruments_valid(const instruments_config_t *c)
{
    if (c->enabled > 1 || c->channel > 16 || c->cc > 119) return 0;
    for (int i=0;i<NINSTRUMENTS;i++) {
        const instrument_entry_t *e = &c->entries[i];
        if (e->key != i+1 || e->value > 127) return 0;
        int end=0;
        for (int j=0;j<=INSTRUMENT_NAME_MAX;j++) {
            uint8_t ch=(uint8_t)e->name[j];
            if (!ch) { end=1; break; }
            if (ch<32 || ch>126) return 0;
        }
        if (!end) return 0;
    }
    return 1;
}
void instruments_reset(void)
{
    instrument_held = instrument_blocked_keys = 0;
    instrument_open = 0;
    instrument_last = -1;
}
void instruments_panic(void) { instrument_open = 0; }
int instruments_active(void) { return instrument_open; }
int instruments_selected(void) { return instrument_last; }
int instruments_feedback(int channel, int type, int number, int value)
{
    const instruments_config_t *c=&proj.instruments;
    int expected=c->channel?c->channel-1:proj.chan;
    if (!c->enabled || type!=0xB0 || channel!=expected || number!=c->cc || value<0 || value>127) return 0;
    /* Preserve a local choice when an old profile has duplicate CC values. */
    if (instrument_last>=0 && c->entries[instrument_last].value==value) return 1;
    for (int i=0;i<NINSTRUMENTS;i++) if (c->entries[i].value==value) {
        instrument_last=(int8_t)i;
        break;
    }
    /* Even an unmapped value belongs to this dedicated CC. Do not pass it on
     * to the synth, other controls or MIDI thru: USB/BLE bridges can loop it. */
    return 1;
}
int instruments_modifier(int key) { return proj.instruments.enabled && key == 0; }
int instruments_blocked(int key)
{ return key >= 0 && key < SWITCH_KEYS && !!(instrument_blocked_keys & (1u<<key)); }
int instruments_event(int key, int down)
{
    if (key < 0 || key >= SWITCH_KEYS) return 0;
    uint32_t bit = 1u<<key;
    if (!down) {
        if (!(instrument_held & bit)) return 0; /* pre-existing notes/actions own their release */
        instrument_held &= ~bit;
        if (key == 0) instrument_open = 0;
        /* Keep blocking delayed analog touch events until the next musical press. */
        return 1;
    }
    if (instrument_held & bit) return 1;
    if (instruments_modifier(key) || instrument_open) {
        instrument_held |= bit;
        instrument_blocked_keys |= bit;
        if (key == 0) instrument_open = 1;
        else for (int i=0;i<NINSTRUMENTS;i++) {
            const instrument_entry_t *e = &proj.instruments.entries[i];
            if (e->key != key) continue;
            int channel = proj.instruments.channel ? proj.instruments.channel-1 : proj.chan;
            ctl_send(0xBu | (uint32_t)(0xB0|channel)<<8 | (uint32_t)proj.instruments.cc<<16 |
                     (uint32_t)e->value<<24, TO_USB|TO_BLE|TO_NOSYNTH);
            instrument_last = (int8_t)i;
            break;
        }
        return 1;
    }
    instrument_blocked_keys &= ~bit;
    return 0;
}
