/* SPDX-License-Identifier: MPL-2.0 */
/* Real touch.c inputs and both pressure algorithms, including attack-history regressions. */
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "app.h"
#include "touch.h"
static uint32_t now_ms;
uint32_t plat_ms(void) { return now_ms; }
uint32_t plat_analog_mask(void) { return (1u<<20)-1; }
void plat_sense(int on) { (void)on; }
uint32_t plat_keys(void) { return 0; }
uint32_t plat_remote_keys(void) { return 0; }
project_t proj;
#include "touch.c"
#include "pressure.c"
static void reset(void)
{
    now_ms=p_t=0; touch_live=0; touch_on(1);touch_sens(0);
    memset(p_on,0,sizeof p_on);memset(p_s,0,sizeof p_s);memset(p_val,0,sizeof p_val);
    pressure_defaults(&proj.pressure);pressure_reset();
}
static void sample(int key, int raw, int velocity, int ms)
{
    sn_key[key].st=raw?SN_DOWN:SN_OPEN; sn_key[key].dn=raw?1:0;
    sn_key[key].d=(uint16_t)raw;sn_key[key].vel=(uint8_t)velocity;
    now_ms+=(uint32_t)ms; touch_update();pressure_update();
    assert(sn_key[key].vel==velocity);
}
int main(void)
{
    reset();proj.pressure.smoothing_ms=0;proj.pressure.threshold=0;
    sample(0,896,20,5);assert(pressure_value(0)==0);
    sample(0,530,127,5);assert(pressure_value(0)==127);
    sample(0,700,25,5);int gentle=pressure_value(0);assert(gentle>0&&gentle<127);
    for(int i=0;i<1000;i++)sample(0,700,127,5);
    assert(pressure_value(0)==gentle); /* no zero drift after five seconds, no dependence on velocity */
    sample(0,0,0,5);assert(pressure_value(0)==0);
    sample(0,530,127,5);assert(pressure_value(0)==127);
    sample(0,700,127,5);assert(pressure_value(0)==gentle); /* same force after a hard strike */
    for(int i=0;i<60;i++)sample(0,850,20,5);
    sample(0,700,20,5);assert(pressure_value(0)==gentle); /* same force after a light strike */
    sample(22,530,127,5);assert(!touch_pressure_sample(22)&&!pressure_value(22));
    /* Independent references, threshold, sensitivity and curves. */
    proj.pressure.keys[1]=(pressure_reference_t){.light=950,.firm=650};
    sample(1,700,80,5);assert(pressure_value(1)>gentle);
    proj.pressure.threshold=126;sample(0,700,80,5);assert(!pressure_value(0));
    proj.pressure.threshold=0;proj.pressure.sensitivity=50;sample(0,700,80,5);assert(pressure_value(0)<gentle);
    proj.pressure.sensitivity=100;proj.pressure.curve=1;sample(0,700,80,5);assert(pressure_value(0)>gentle);
    proj.pressure.curve=2;sample(0,700,80,5);assert(pressure_value(0)<gentle);
    /* Attack spike attenuation; easing and releasing do not re-zero the next strike. */
    reset();sample(0,530,127,5);sample(0,530,127,5);
    int peak=pressure_value(0);assert(peak>0&&peak<40);
    for(int i=0;i<30;i++)sample(0,896,20,5);
    assert(pressure_value(0)<=1);
    for(int i=0;i<60;i++)sample(0,530,127,5);
    assert(pressure_value(0)>=126);
    sample(0,0,0,5);assert(!pressure_value(0));
    /* Time based smoothing remains consistent with different poll spacing. */
    reset();sample(0,530,127,5);for(int i=0;i<20;i++)sample(0,530,127,5);int fast=pressure_value(0);
    reset();sample(0,530,127,5);for(int i=0;i<10;i++)sample(0,530,127,10);assert(pressure_value(0)==fast);
    /* Legacy option reproduces reported behavior with actual touch.c. */
    reset();proj.pressure.mode=PRESSURE_RELATIVE;
    for(int i=0;i<80;i++)sample(0,SN_DBASE+120,30,5);
    for(int i=0;i<40;i++)sample(0,SN_DBASE+95,30,5);
    assert(pressure_value(0)==80);
    reset();proj.pressure.mode=PRESSURE_RELATIVE;
    for(int i=0;i<120;i++)sample(0,SN_DBASE+60,127,5);
    assert(!pressure_value(0));
    for(int i=0;i<60;i++)sample(0,SN_DBASE+120,127,5);
    for(int i=0;i<40;i++)sample(0,SN_DBASE+60,127,5);
    assert(pressure_value(0)==127);
    pressure_defaults(&proj.pressure);assert(pressure_valid(&proj.pressure));
    proj.pressure.keys[0]=(pressure_reference_t){.light=530,.firm=896};assert(!pressure_valid(&proj.pressure));
    puts("pressure: fixed per-key references, same pressure across attack histories, velocity preserved, no drift, curves, smoothing, release and legacy reproduction passed");
}
