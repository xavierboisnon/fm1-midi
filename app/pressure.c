/* SPDX-License-Identifier: MPL-2.0 */
/* Application pressure processing; the scanner and velocity algorithm stay independent. */
#include "touch.h"
#include "fastmath.h"
#define PRESSURE_ADC_BASE 185u
#define PRESSURE_LIGHT 896u
#define PRESSURE_FIRM 530u
static struct { float value; uint32_t time; uint8_t down; } pressure_state[SWITCH_KEYS] PLAT_POOL;
static uint8_t pressure_values[SWITCH_KEYS];

void pressure_defaults(pressure_config_t *c)
{
    memset(c,0,sizeof *c);
    c->threshold=4; c->sensitivity=100; c->smoothing_ms=30;
}
int pressure_valid(const pressure_config_t *c)
{
    if (c->mode>PRESSURE_RELATIVE || c->threshold>126 || c->sensitivity<10 || c->sensitivity>200 || c->curve>2 || c->smoothing_ms>1000) return 0;
    for (int k=0;k<SWITCH_KEYS;k++) {
        uint16_t light=c->keys[k].light,firm=c->keys[k].firm;
        if (!light && !firm) continue;
        if (firm<=PRESSURE_ADC_BASE || light>1023 || light<firm+8u) return 0;
    }
    return 1;
}
void pressure_reset(void)
{
    memset(pressure_state,0,sizeof pressure_state);
    memset(pressure_values,0,sizeof pressure_values);
}
/* Log resistance mapped between fixed per-key endpoints; never derived from this strike. */
static float pressure_normalized(uint16_t sample, const pressure_reference_t *reference)
{
    uint16_t light=reference->light?reference->light:PRESSURE_LIGHT;
    uint16_t firm=reference->firm?reference->firm:PRESSURE_FIRM;
    if (sample>=light) return 0.0f;
    if (sample<=firm) return 127.0f;
    return 127.0f * fm_log2f((float)(light-PRESSURE_ADC_BASE)/(sample-PRESSURE_ADC_BASE)) /
        fm_log2f((float)(light-PRESSURE_ADC_BASE)/(firm-PRESSURE_ADC_BASE));
}
void pressure_update(void)
{
    uint32_t now=plat_ms();
    const pressure_config_t *c=&proj.pressure;
    for (int k=0;k<SWITCH_KEYS;k++) {
        if (c->mode==PRESSURE_RELATIVE) { pressure_values[k]=touch_pressure((uint32_t)k); continue; }
        uint16_t raw=touch_pressure_sample((uint32_t)k);
        if (!raw) {
            memset(&pressure_state[k],0,sizeof pressure_state[k]); pressure_values[k]=0;
            continue;
        }
        float value=pressure_normalized(raw,&c->keys[k]);
        value=fm_clampf((value-c->threshold)*127.0f/(127-c->threshold)*c->sensitivity/100.0f,0.0f,127.0f);
        if (c->curve==1) value=127.0f-(127.0f-value)*(127.0f-value)/127.0f;
        if (c->curve==2) value=value*value/127.0f;
        uint32_t dt=pressure_state[k].down?now-pressure_state[k].time:0;
        if (pressure_state[k].down && !dt) continue;
        pressure_state[k].time=now;
        if (!c->smoothing_ms) pressure_state[k].value=value;
        else if (dt) {
            /* Time based smoothing reduces an attack spike without learning it as a new zero. */
            float alpha=1.0f-fm_exp2f(-1.44269504f*(float)dt/(float)c->smoothing_ms);
            pressure_state[k].value+=(value-pressure_state[k].value)*alpha;
        }
        pressure_state[k].down=1;
        pressure_values[k]=(uint8_t)(pressure_state[k].value+0.5f);
    }
}
uint8_t pressure_value(int key) { return key>=0 && key<SWITCH_KEYS?pressure_values[key]:0; }
