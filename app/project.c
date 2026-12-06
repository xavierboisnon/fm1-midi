/* SPDX-License-Identifier: MPL-2.0
 * Copyright (C) 2026 Charles Vestal */
/* Ctl settings: one flash object (OBJ_PROJ). Settings of another format, or none, give the defaults.
 * Part of the unity build, after app.h. */
project_t proj PLAT_POOL;
/* Byte-run envelope stays inside the existing transactional flash objects.
 * An incompressible configuration is rejected before activation, without writing. */
static uint8_t project_storage[PLAT_STORE_MAX] PLAT_POOL;
int project_store_save(uint32_t obj, const project_t *p)
{
    const uint8_t *src = (const uint8_t *)p;
    uint32_t in = 0, out = 8;
    memcpy(project_storage, "FMPB", 4);
    uint32_t size = sizeof *p;
    for (int i = 0; i < 4; i++) project_storage[4+i] = (uint8_t)(size >> (8*i));
    while (in < size) {
        uint32_t run = 1;
        while (in + run < size && run < 128 && src[in+run] == src[in]) run++;
        if (run >= 3) {
            if (out + 2 > PLAT_STORE_MAX) return -2;
            project_storage[out++] = (uint8_t)(0x80 | (run-1));
            project_storage[out++] = src[in]; in += run;
        } else {
            uint32_t start = in++;
            while (in < size && in-start < 128) {
                if (in+2 < size && src[in] == src[in+1] && src[in] == src[in+2]) break;
                in++;
            }
            uint32_t n = in-start;
            if (out + 1 + n > PLAT_STORE_MAX) return -2;
            project_storage[out++] = (uint8_t)(n-1);
            memcpy(project_storage+out, src+start, n); out += n;
        }
    }
    return plat_store_save(obj, project_storage, out);
}
int project_store_load(uint32_t obj, project_t *p)
{
    int n = plat_store_load(obj, project_storage, sizeof project_storage);
    memset(p, 0, sizeof *p);
    instruments_defaults(&p->instruments);
    pressure_defaults(&p->pressure);
    if (n < 0) return n;
    if (n < 8 || (memcmp(project_storage, "FMP6", 4) && memcmp(project_storage, "FMP7", 4) && memcmp(project_storage, "FMP8", 4) && memcmp(project_storage, "FMP9", 4) && memcmp(project_storage, "FMPA", 4) && memcmp(project_storage, "FMPB", 4))) {
        memcpy(p, project_storage, (uint32_t)n < sizeof *p ? (uint32_t)n : sizeof *p);
        if (p->format == 5u && (n == (int)__builtin_offsetof(project_t, modes) || n == (int)((__builtin_offsetof(project_t, modes)+3u)&~3u))) {
            memset(&p->modes, 0, sizeof p->modes); p->format = PROJ_FORMAT; return sizeof *p;
        }
        return n;
    }
    uint32_t size = 0, in = 8, out = 0;
    for (int i = 0; i < 4; i++) size |= (uint32_t)project_storage[4+i] << (8*i);
    int legacy = !memcmp(project_storage, "FMP6", 4);
    int v7 = !memcmp(project_storage, "FMP7", 4);
    int v8 = !memcmp(project_storage, "FMP8", 4);
    int v10 = !memcmp(project_storage, "FMPA", 4);
    uint32_t v10_size = (__builtin_offsetof(project_t, pressure)+3u)&~3u;
    int v9 = !memcmp(project_storage, "FMP9", 4);
    uint32_t v9_size = (__builtin_offsetof(project_t, expression)+3u)&~3u;
    uint32_t old_size = (__builtin_offsetof(project_t, mode_details)+3u)&~3u;
    uint32_t v7_size = (__builtin_offsetof(project_t, instruments)+3u)&~3u;
    uint32_t v8_size = (__builtin_offsetof(project_t, instruments)+123u+3u)&~3u;
    if (size != (legacy ? old_size : v7 ? v7_size : v8 ? v8_size : v9 ? v9_size : v10 ? v10_size : sizeof *p)) return -1;
    while (in < (uint32_t)n && out < size) {
        uint8_t tag = project_storage[in++];
        uint32_t count = (tag & 127) + 1u;
        if (count > size-out) return -1;
        if (tag & 128) {
            if (in >= (uint32_t)n) return -1;
            memset((uint8_t *)p+out, project_storage[in++], count);
        } else {
            if (count > (uint32_t)n-in) return -1;
            memcpy((uint8_t *)p+out, project_storage+in, count); in += count;
        }
        out += count;
    }
    if (out != size || in != (uint32_t)n) return -1;
    if (legacy) {
        if (p->format != 6u) return -1;
        memset(&p->mode_details, 0, sizeof p->mode_details);
        for (int m=0;m<NCONTROL_MODES;m++) for (int k=0;k<7;k++) p->mode_details.encoders[m][k].acceleration=1;
        p->format=PROJ_FORMAT;
    }
    if (v7) {
        if (p->format != 7u) return -1;
        instruments_defaults(&p->instruments);
        p->format = PROJ_FORMAT;
    }
    if (v8) {
        if (p->format != 8u || instruments_migrate_v5(&p->instruments,(const uint8_t *)&p->instruments)) return -1;
        p->format=PROJ_FORMAT;
    }
    if (v9) {
        if (p->format != 9u) return -1;
        memset(&p->expression, 0, sizeof p->expression);
        p->format = PROJ_FORMAT;
    }
    if (v10) {
        if (p->format != 10u) return -1;
        pressure_defaults(&p->pressure); p->format=PROJ_FORMAT;
    }
    return sizeof *p;
}


/* the knob banks: A filter cutoff, resonance, modulation, volume; B attack, release, decay, vibrato;
 * C and D the general-purpose controllers 16-23 */
static const uint8_t CC_DEFAULT[NBANKS][NKNOBS] = {{74, 71, 1, 7}, {73, 72, 75, 76}, {16, 17, 18, 19}, {20, 21, 22, 23}};
#if PLAT_SMK37
#define SMK_CC_MAGIC 0x38434353u
static void smk_cc_defaults(void)
{
    int b, k;
    proj.smk.magic = SMK_CC_MAGIC;
    for (b = 0; b < NBANKS; b++)
        for (k = 0; k < 4; k++) {
            proj.smk.cc[b][k] = (uint8_t)(24 + b * 4 + k);
            proj.smk.val[b][k] = 64;
        }
}
#endif
/* the sequencer: General MIDI drums (kick, snare, closed hat, clap) */
static const uint8_t TRK_DEFAULT[NTRACKS][4] = {{16, 4, 0, 36}, {16, 2, 4, 38}, {16, 8, 0, 42}, {12, 3, 2, 39}};

/* hits spread as evenly as possible over steps (the Euclidean rhythm), turned right by rot */
uint16_t euclid(int steps, int hits, int rot)
{
    uint16_t p = 0;
    int i;
    if (steps < 1 || steps > 16)
        return 0;
    if (hits > steps)
        hits = steps;
    for (i = 0; i < steps; i++)
        if ((i * hits) % steps < hits)
            p |= (uint16_t)(1u << ((i + rot) % steps));
    return p;
}

void project_defaults(void)
{
    int b, k;
    memset(&proj, 0, sizeof proj);
    proj.magic = PROJ_MAGIC;
    proj.format = PROJ_FORMAT;
    instruments_defaults(&proj.instruments);
    pressure_defaults(&proj.pressure);
#if PLAT_SMK37
    smk_cc_defaults();
#endif
    proj.vel = 100;
    for (b = 0; b < NBANKS; b++)
        for (k = 0; k < NKNOBS; k++) {
            proj.cc[b][k] = CC_DEFAULT[b][k];
            proj.val[b][k] = CC_DEFAULT[b][k] == 7 ? 100 : CC_DEFAULT[b][k] == 1 ? 0 : 64;
        }
    proj.scale = 0;                              /* chromatic: the keys as a keyboard (root C for a scale) */
    proj.tempo = 120;
    proj.arp_rate = RATE_16;
    proj.arp_oct = 1;
    proj.seq_ch = 9;                             /* channel 10 */
    proj.glow = 1;
    proj.touch = 1;                              /* velocity from the keys */
    proj.at_mode = PLAT_SMK37 ? AT_OFF : AT_POLY; /* the SMK keys have velocity, not pressure */
    for (k = 0; k < NTRACKS; k++) {
        track_t *t = &proj.trk[k];
        t->steps = TRK_DEFAULT[k][0];
        t->hits = TRK_DEFAULT[k][1];
        t->rot = TRK_DEFAULT[k][2];
        t->note = TRK_DEFAULT[k][3];
        t->pat = euclid(t->steps, t->hits, t->rot);
    }
}

int project_valid(const project_t *p)
{
    int b, k;
    if (!pressure_valid(&p->pressure) || !expression_valid(p->expression) || p->magic != PROJ_MAGIC || p->format != PROJ_FORMAT)
        return 0;
    if (!advanced_valid(&p->advanced) || !modes_valid(&p->modes) || !mode_details_valid(&p->mode_details) || !instruments_valid(&p->instruments))
        return 0;
    if (p->chan > 15u || p->vel < 1u || p->vel > 127u || p->octave < -3 || p->octave > 3 ||
        p->program > 127u || p->bank >= NBANKS || p->root > 11u || p->scale >= NSCALES ||
        p->human > 40u || p->tempo < 40u || p->tempo > 240u || p->clock >= NCLK || p->arp_on > 1u ||
        p->arp_mode >= NARP || p->arp_rate >= NRATE || p->arp_oct < 1u || p->arp_oct > 3u ||
        p->arp_latch > 1u || p->seq_ch > 15u || p->master_cc > 119u || p->glow > 2u ||
        p->sound >= NSOUND || p->in_mute > 1u || p->touch > 1u || p->at_mode >= NAT ||
        p->vel_curve < -5 || p->vel_curve > 5 || p->at_sens < -5 || p->at_sens > 5)
        return 0;
    for (b = 0; b < NBANKS; b++)
        for (k = 0; k < NKNOBS; k++)
            if (p->cc[b][k] > 119u || p->val[b][k] > 127u)
                return 0;
    for (b = 0; b < NBANKS; b++)
        for (k = 0; k < NKNOBS; k++) {
            const control_config_t *c = &p->controls[b][k];
            unsigned i;
            if (c->channel > 16u || p->control_modes[b][k] >= CONTROL_NMODES)
                return 0;
            for (i = 0; i <= CONTROL_NAME_MAX && c->name[i]; i++)
                if ((unsigned char)c->name[i] < 32u || (unsigned char)c->name[i] > 126u)
                    return 0;
            if (i > CONTROL_NAME_MAX)
                return 0;
        }
#if PLAT_SMK37
    if (p->smk.magic != SMK_CC_MAGIC)
        return 0;
    for (b = 0; b < NBANKS; b++)
        for (k = 0; k < 4; k++)
            if (p->smk.cc[b][k] > 119u || p->smk.val[b][k] > 127u)
                return 0;
#endif
    for (k = 0; k < NTRACKS; k++) {
        const track_t *t = &p->trk[k];
        if (t->steps < 1u || t->steps > 16u || t->hits > t->steps || t->rot >= t->steps || t->note > 127u ||
            t->mute > 1u)
            return 0;
    }
    return 1;
}

/* Historical structs have 4-byte alignment. Accept their actual sizeof (tail padding)
 * and the unpadded prefixes emitted by early host fixtures; never interpret padding as new fields. */
static int project_prefix_size(int size, uint32_t end)
{
    return size == (int)end || size == (int)((end + 3u) & ~3u);
}

int project_load(void)
{
    int n;
    memset(&proj, 0, sizeof proj);
    n = project_store_load(OBJ_PROJ, &proj);
    /* Format 2 had no control metadata. Empty names and channel 0 preserve its behavior. */
    if (proj.format == 2u && (project_prefix_size(n, __builtin_offsetof(project_t, controls))
#if PLAT_SMK37
                            || n == (int)__builtin_offsetof(project_t, smk)
#endif
    )) {
#if PLAT_SMK37
        if (n == (int)__builtin_offsetof(project_t, smk))
            smk_cc_defaults();
#endif
        memset(proj.controls, 0, sizeof proj.controls);
        memset(proj.control_modes, 0, sizeof proj.control_modes);
        memset(&proj.advanced, 0, sizeof proj.advanced);
        proj.format = PROJ_FORMAT;
        n = sizeof proj;
    }
    /* Format 3 had names/channels but no modes: all existing encoders stay absolute. */
    if (proj.format == 3u && project_prefix_size(n, __builtin_offsetof(project_t, control_modes))) {
        memset(proj.control_modes, 0, sizeof proj.control_modes);
        memset(&proj.advanced, 0, sizeof proj.advanced);
        proj.format = PROJ_FORMAT;
        n = sizeof proj;
    }
    if (proj.format == 4u && project_prefix_size(n, __builtin_offsetof(project_t, advanced))) {
        memset(&proj.advanced, 0, sizeof proj.advanced);
        proj.format = PROJ_FORMAT;
        n = sizeof proj;
    }
    if (proj.format == 5u && project_prefix_size(n, __builtin_offsetof(project_t, modes))) {
        memset(&proj.modes, 0, sizeof proj.modes);
        proj.format = PROJ_FORMAT;
        n = sizeof proj;
    }
    if (n == (int)sizeof proj && project_valid(&proj)) {
        if (proj.sound == SOUND_KEYS) {          /* an older project's "Keys": on, MIDI in not played */
            proj.sound = SOUND_IN;
            proj.in_mute = 1;
        }
        return 0;
    }
    project_defaults();
    return -1;
}

int project_save(void) { return project_store_save(OBJ_PROJ, &proj); }
