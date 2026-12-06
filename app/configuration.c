/* SPDX-License-Identifier: MPL-2.0 */
/* Explicit little-endian configuration wire format and fm1-base companion file hooks. */
/* Main-loop file/profile operations are serialized; one candidate serves all of them. */
static project_t config_candidate PLAT_POOL;
static uint8_t config_transfer[CONFIG_WIRE_SIZE] PLAT_POOL;
static uint8_t config_readback[CONFIG_WIRE_SIZE] PLAT_POOL;
static uint32_t config_received;
static int config_file = -1;

static uint32_t config_crc(const uint8_t *bytes, uint32_t n)
{
    uint32_t crc = 0xFFFFFFFFu;
    while (n--) {
        crc ^= *bytes++;
        for (int bit = 0; bit < 8; bit++) crc = (crc >> 1) ^ ((crc & 1) ? 0xEDB88320u : 0);
    }
    return ~crc;
}
static void config_put16(uint8_t **p, uint16_t v) { *(*p)++ = (uint8_t)v; *(*p)++ = (uint8_t)(v >> 8); }
static uint16_t config_get16(const uint8_t **p) { uint16_t v = (*p)[0] | (uint16_t)(*p)[1] << 8; *p += 2; return v; }

static void configuration_pack(const project_t *project, uint8_t *dst)
{
    uint8_t *p = dst;
    memcpy(p, "FMC8", 4); p += 4;
    *p++ = project->bank;
    for (int b = 0; b < 4; b++) for (int k = 0; k < 4; k++) {
        *p++ = project->cc[b][k]; *p++ = project->controls[b][k].channel; *p++ = project->control_modes[b][k];
        memcpy(p, project->controls[b][k].name, 9); p += 9;
    }
    for (int b = 0; b < 4; b++) for (int i = 0; i < NSWITCHES; i++) {
        const switch_binding_t *s = &project->advanced.switches[b][i];
        *p++ = s->type; *p++ = s->channel; *p++ = s->number; *p++ = s->on; *p++ = s->off; *p++ = s->toggle; *p++ = s->led;
        memcpy(p, s->name, 9); p += 9;
    }
    for (int b = 0; b < 4; b++) for (int k = 0; k < 4; k++) {
        const encoder_options_t *e = &project->advanced.encoders[b][k];
        config_put16(&p, e->ramp_ms); *p++ = e->acceleration; *p++ = e->ignore_feedback;
    }
    for (int m = 0; m < NMACROS; m++) {
        const macro_config_t *c = &project->advanced.macros[m];
        memcpy(p, c->name, 9); p += 9; *p++ = c->count;
        for (int i = 0; i < MACRO_STEPS; i++) {
            const macro_step_t *s = &c->steps[i];
            config_put16(&p, s->delay_ms); *p++ = s->type; *p++ = s->channel; *p++ = s->number; *p++ = s->value;
        }
    }
    memcpy(p, project->advanced.name, 17); p += 17;
    const modes_config_t *m = &project->modes;
    *p++ = m->enabled; *p++ = m->startup; config_put16(&p, m->hold_ms);
    memcpy(p, m->names, sizeof m->names); p += sizeof m->names;
    for (int i = 0; i < NSWITCHES; i++) { *p++ = m->selectors[i].mode; *p++ = m->selectors[i].behavior; }
    for (int mode = 0; mode < NCONTROL_MODES; mode++) for (int i = 0; i < MODE_INPUTS; i++) {
        const mode_binding_t *b = &m->bindings[mode][i];
        *p++ = b->kind; *p++ = b->channel; *p++ = b->number; *p++ = b->on; *p++ = b->off; *p++ = b->toggle; *p++ = b->led;
    }
    memcpy(p, project->mode_details.names, sizeof project->mode_details.names); p += sizeof project->mode_details.names;
    for (int mode=0;mode<NCONTROL_MODES;mode++) for (int k=0;k<MODE_CONTROLS;k++) {
        const encoder_options_t *e=&project->mode_details.encoders[mode][k];
        config_put16(&p,e->ramp_ms); *p++=e->acceleration; *p++=e->ignore_feedback;
    }
    const instruments_config_t *in = &project->instruments;
    *p++ = in->enabled; *p++ = in->channel; *p++ = in->cc;
    for (int i=0;i<NINSTRUMENTS;i++) {
        *p++ = in->entries[i].key; *p++ = in->entries[i].value;
        memcpy(p, in->entries[i].name, INSTRUMENT_NAME_MAX+1); p += INSTRUMENT_NAME_MAX+1;
    }
    for (int m=0;m<8;m++) for (int k=0;k<SWITCH_KEYS;k++) {
        const expression_binding_t *e=&project->expression[m][k];
        const uint8_t *fields=(const uint8_t *)e;
        for (int j=0;j<20;j++) *p++=fields[j];
        config_put16(&p,e->smoothing_ms); config_put16(&p,e->return_ms);
    }
    const pressure_config_t *pc=&project->pressure;
    *p++=pc->mode; *p++=pc->threshold; *p++=pc->sensitivity; *p++=pc->curve; config_put16(&p,pc->smoothing_ms);
    for (int k=0;k<SWITCH_KEYS;k++) { config_put16(&p,pc->keys[k].light); config_put16(&p,pc->keys[k].firm); }
}

int configuration_encode(uint8_t *dst, uint32_t len)
{
    if (!dst || len < CONFIG_WIRE_SIZE) return -1;
    configuration_pack(&proj, dst);
    return CONFIG_WIRE_SIZE;
}

static int configuration_unpack(const uint8_t *src, uint32_t len, project_t *next)
{
    if (!src || !((len == CONFIG_WIRE_SIZE && !memcmp(src, "FMC8", 4)) ||
                         (len == CONFIG_V7_SIZE && !memcmp(src, "FMC7", 4)) ||
                         (len == CONFIG_V6_SIZE && !memcmp(src, "FMC6", 4)) ||
                         (len == CONFIG_V5_SIZE && !memcmp(src, "FMC5", 4)) ||
                         (len == CONFIG_V4_SIZE && !memcmp(src, "FMC4", 4)) ||
                         (len == CONFIG_V2_SIZE && !memcmp(src, "FMC2", 4)) ||
                         (len == CONFIG_V3_SIZE && !memcmp(src, "FMC3", 4)))) return -1;
    const uint8_t *p = src + 4;
    *next = proj;
    next->bank = *p++;
    for (int b = 0; b < 4; b++) for (int k = 0; k < 4; k++) {
        next->cc[b][k] = *p++; next->controls[b][k].channel = *p++; next->control_modes[b][k] = *p++;
        memcpy(next->controls[b][k].name, p, 9); p += 9;
    }
    for (int b = 0; b < 4; b++) for (int i = 0; i < NSWITCHES; i++) {
        switch_binding_t *s = &next->advanced.switches[b][i];
        s->type = *p++; s->channel = *p++; s->number = *p++; s->on = *p++; s->off = *p++; s->toggle = *p++; s->led = *p++;
        memcpy(s->name, p, 9); p += 9;
    }
    for (int b = 0; b < 4; b++) for (int k = 0; k < 4; k++) {
        encoder_options_t *e = &next->advanced.encoders[b][k];
        e->ramp_ms = config_get16(&p); e->acceleration = *p++; e->ignore_feedback = *p++;
    }
    for (int m = 0; m < NMACROS; m++) {
        macro_config_t *c = &next->advanced.macros[m];
        memcpy(c->name, p, 9); p += 9; c->count = *p++;
        for (int i = 0; i < MACRO_STEPS; i++) {
            macro_step_t *s = &c->steps[i];
            s->delay_ms = config_get16(&p); s->type = *p++; s->channel = *p++; s->number = *p++; s->value = *p++;
        }
    }
    memcpy(next->advanced.name, p, 17); p += 17;
    memset(&next->modes, 0, sizeof next->modes);
    if (len >= CONFIG_V3_SIZE) {
        modes_config_t *m = &next->modes;
        m->enabled = *p++; m->startup = *p++; m->hold_ms = config_get16(&p);
        memcpy(m->names, p, sizeof m->names); p += sizeof m->names;
        for (int i = 0; i < NSWITCHES; i++) { m->selectors[i].mode = *p++; m->selectors[i].behavior = *p++; }
        for (int mode = 0; mode < NCONTROL_MODES; mode++) for (int i = 0; i < MODE_INPUTS; i++) {
            mode_binding_t *b = &m->bindings[mode][i];
            b->kind = *p++; b->channel = *p++; b->number = *p++; b->on = *p++; b->off = *p++; b->toggle = *p++; b->led = *p++;
        }
    }
    memset(&next->mode_details, 0, sizeof next->mode_details);
    if (len >= CONFIG_V4_SIZE) {
        memcpy(next->mode_details.names,p,sizeof next->mode_details.names); p += sizeof next->mode_details.names;
        for (int mode=0;mode<NCONTROL_MODES;mode++) for (int k=0;k<MODE_CONTROLS;k++) {
            encoder_options_t *e=&next->mode_details.encoders[mode][k];
            e->ramp_ms=config_get16(&p); e->acceleration=*p++; e->ignore_feedback=*p++;
        }
    } else if (len == CONFIG_V3_SIZE) {
        for (int mode=0;mode<NCONTROL_MODES;mode++) for (int k=0;k<7;k++) next->mode_details.encoders[mode][k].acceleration=1;
    }
    instruments_defaults(&next->instruments);
    if (len >= CONFIG_V6_SIZE) {
        instruments_config_t *in = &next->instruments;
        in->enabled = *p++; in->channel = *p++; in->cc = *p++;
        for (int i=0;i<NINSTRUMENTS;i++) {
            in->entries[i].key = *p++; in->entries[i].value = *p++;
            memcpy(in->entries[i].name, p, INSTRUMENT_NAME_MAX+1); p += INSTRUMENT_NAME_MAX+1;
        }
    }
    if (len == CONFIG_V5_SIZE && instruments_migrate_v5(&next->instruments,p)) return -1;
    memset(next->expression,0,sizeof next->expression);
    if (len >= CONFIG_V7_SIZE) for (int m=0;m<8;m++) for (int k=0;k<SWITCH_KEYS;k++) {
        expression_binding_t *e=&next->expression[m][k];
        uint8_t *fields=(uint8_t *)e;
        for (int j=0;j<20;j++) fields[j]=*p++;
        e->smoothing_ms=config_get16(&p); e->return_ms=config_get16(&p);
    }
    pressure_defaults(&next->pressure);
    if (len == CONFIG_WIRE_SIZE) {
        pressure_config_t *pc=&next->pressure;
        pc->mode=*p++; pc->threshold=*p++; pc->sensitivity=*p++; pc->curve=*p++; pc->smoothing_ms=config_get16(&p);
        for (int k=0;k<SWITCH_KEYS;k++) { pc->keys[k].light=config_get16(&p); pc->keys[k].firm=config_get16(&p); }
    }
    return project_valid(next) ? 0 : -1;
}

int configuration_apply(const project_t *next)
{
    if (!project_valid(next)) return -1;
    if (configuration_busy()) return -3;
    if (project_store_save(OBJ_PROJ, next)) return -2;
    advanced_panic();
    ui_configuration_loaded();           /* release legacy notes on their original channel before the swap */
    uint32_t flags = plat_lock(); proj = *next; plat_unlock(flags);
    controls_reset(); advanced_reset();
    ui_configuration_loaded();
    return 0;
}

int configuration_import(const uint8_t *src, uint32_t len)
{
    if (configuration_unpack(src, len, &config_candidate)) return -1;
    return configuration_apply(&config_candidate);
}

int profile_present(int slot)
{
    return slot >= 0 && slot < 4 && project_store_load(OBJ_PROFILE0 + (uint32_t)slot, &config_candidate) == sizeof config_candidate && project_valid(&config_candidate);
}
int profile_save(int slot)
{
    if (slot < 0 || slot >= 4) return -1;
    if (configuration_busy()) return -3;
    return project_store_save(OBJ_PROFILE0 + (uint32_t)slot, &proj);
}
int profile_load(int slot)
{
    if (slot < 0 || slot >= 4 || project_store_load(OBJ_PROFILE0 + (uint32_t)slot, &config_candidate) != sizeof config_candidate || !project_valid(&config_candidate)) return -1;
    return configuration_apply(&config_candidate);
}

int app_file_busy(void) { return configuration_busy(); }
uint32_t app_file_count(void) { return 5; }
int app_file(uint32_t i, plat_file_info_t *f)
{
    static const char *names[] = {"configuration.fmc", "profile-1.fmc", "profile-2.fmc", "profile-3.fmc", "profile-4.fmc"};
    if (i > 4) return -1;
    f->name = names[i]; f->kind = PLAT_FK_SETTINGS; f->flags = PLAT_FF_READ | PLAT_FF_WRITE;
    f->size = !i || profile_present((int)i - 1) ? CONFIG_WIRE_SIZE : 0;
    f->room = CONFIG_WIRE_SIZE;
    return 0;
}
int app_file_read(uint32_t i, uint32_t off, uint8_t *dst, uint32_t n)
{
    if (i > 4 || off > CONFIG_WIRE_SIZE || n > CONFIG_WIRE_SIZE - off) return -1;
    if (!i) configuration_pack(&proj, config_readback);
    else {
        if (project_store_load(OBJ_PROFILE0 + i - 1, &config_candidate) != sizeof config_candidate || !project_valid(&config_candidate)) return -1;
        configuration_pack(&config_candidate, config_readback);
    }
    memcpy(dst, config_readback + off, n);
    return 0;
}
int app_file_begin(uint32_t i, uint32_t size)
{
    if (i > 4 || (size != CONFIG_WIRE_SIZE && size != CONFIG_V7_SIZE && size != CONFIG_V6_SIZE && size != CONFIG_V2_SIZE && size != CONFIG_V3_SIZE && size != CONFIG_V4_SIZE && size != CONFIG_V5_SIZE) || configuration_busy()) return -1;
    config_file = (int)i; config_received = 0;
    return 0;
}
int app_file_write(uint32_t i, uint32_t off, const uint8_t *src, uint32_t n)
{
    if (config_file != (int)i || off != config_received || off > CONFIG_WIRE_SIZE || n > CONFIG_WIRE_SIZE - off) return -1;
    memcpy(config_transfer + off, src, n); config_received += n;
    return 0;
}
int app_file_commit(uint32_t i, uint32_t size, uint32_t crc)
{
    if (config_file != (int)i || config_received != size || (size != CONFIG_WIRE_SIZE && size != CONFIG_V7_SIZE && size != CONFIG_V6_SIZE && size != CONFIG_V2_SIZE && size != CONFIG_V3_SIZE && size != CONFIG_V4_SIZE && size != CONFIG_V5_SIZE) ||
        configuration_busy() || config_crc(config_transfer, size) != crc || configuration_unpack(config_transfer, size, &config_candidate)) return -1;
    config_file = -1;
    return !i ? configuration_apply(&config_candidate) : project_store_save(OBJ_PROFILE0 + i - 1, &config_candidate);
}
int app_file_delete(uint32_t i) { (void)i; return -1; }
