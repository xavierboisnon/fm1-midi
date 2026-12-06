/* SPDX-License-Identifier: MPL-2.0 */
/* Gesture destinations are captured at the physical press, including both channels. */
static struct {
    expression_binding_t binding;
    uint8_t consumed, held, pending, action_on, channel, pressure_channel;
    int16_t value, start, target;
    uint8_t running, sent, early_velocity;
    uint32_t began, duration, last, pressed, early_at;
} expression_state[SWITCH_KEYS] PLAT_POOL;

int expression_valid(const expression_binding_t bindings[8][SWITCH_KEYS])
{
    for (int m=0;m<8;m++) for (int k=0;k<SWITCH_KEYS;k++) {
        const expression_binding_t *b=&bindings[m][k];
        if (b->policy>3 || b->action>3 || b->channel>16 || b->number>127 || b->on>127 || b->off>127 || b->toggle>1 ||
            b->velocity>1 || b->vel_min>127 || b->vel_max>127 || b->vel_curve>2 || b->pressure>4 || b->pressure_channel>16 ||
            b->pressure_number>127 || b->minimum>127 || b->maximum>127 || b->curve>2 || b->release>2 || b->release_value>127 ||
            b->reserved || b->smoothing_ms>2000 || b->return_ms>5000) return 0;
        if ((b->action==1 && b->number>119) || (b->action==2 && !b->on) ||
            (b->pressure==1 && b->pressure_number>119) || (b->toggle && b->action!=1 && b->action!=2)) return 0;
    }
    return 1;
}
static void expression_send(int status, int number, int value)
{
    ctl_send((uint32_t)(status>>4) | (uint32_t)status<<8 | (uint32_t)number<<16 | (uint32_t)value<<24,TO_USB|TO_BLE);
}
static int expression_curve(int value, int curve)
{
    value=clamp(value,0,127);
    if (curve==1) return 127-(127-value)*(127-value)/127;
    if (curve==2) return value*value/127;
    return value;
}
static void expression_output(int key, int value)
{
    const expression_binding_t *b=&expression_state[key].binding;
    int channel=expression_state[key].pressure_channel;
    if (b->pressure==1) expression_send(0xB0|channel,b->pressure_number,value);
    if (b->pressure==2) expression_send(0xA0|channel,b->pressure_number,value);
    if (b->pressure==3) expression_send(0xD0|channel,value,0);
    if (b->pressure==4) {
        int bend=value*129; /* 0..127 maps exactly to 0..16383; neutral 64 = 8192 */
        if (value==64) bend=8192;
        expression_send(0xE0|channel,bend&127,bend>>7);
    }
    expression_state[key].value=(int16_t)value;
    expression_state[key].sent=1;
}
static void expression_target(int key, int target, uint32_t duration)
{
    if (expression_state[key].running && expression_state[key].target==target) return;
    expression_state[key].start=expression_state[key].value;
    expression_state[key].target=(int16_t)target;
    expression_state[key].began=plat_ms();
    expression_state[key].duration=duration;
    expression_state[key].running=1;
}
static void expression_action_off(int key)
{
    const expression_binding_t *b=&expression_state[key].binding;
    if (!expression_state[key].action_on) return;
    if (b->action==1) expression_send(0xB0|expression_state[key].channel,b->number,b->off);
    if (b->action==2) expression_send(0x80|expression_state[key].channel,b->number,b->off);
    expression_state[key].action_on=0;
}
static void expression_start(int key, int velocity)
{
    const expression_binding_t *b=&expression_state[key].binding;
    if (!expression_state[key].pending) return;
    expression_state[key].pending=0;
    int value=b->on;
    if (b->velocity) value=b->vel_min+(b->vel_max-b->vel_min)*expression_curve(velocity,b->vel_curve)/127;
    if (b->action==1) expression_send(0xB0|expression_state[key].channel,b->number,value);
    if (b->action==2) expression_send(0x90|expression_state[key].channel,b->number,clamp(value,1,127));
    if (b->action==3) expression_send(0xC0|expression_state[key].channel,b->number,0);
    expression_state[key].action_on=(b->action==1 || b->action==2);
    /* Always initialize the pressure destination, even when the sensor remains at zero. */
    if (b->pressure) expression_target(key,b->minimum,0);
}
void expression_reset(void) { memset(expression_state,0,sizeof expression_state); }
void expression_panic(void)
{
    for (int k=0;k<SWITCH_KEYS;k++) if (expression_state[k].consumed) {
        expression_action_off(k);
        if (expression_state[k].binding.pressure && (expression_state[k].sent || expression_state[k].running))
            expression_output(k,expression_state[k].binding.release_value);
        expression_state[k].pending=expression_state[k].held=expression_state[k].running=0;
        /* Keep ownership until the next physical press: late touch events stay consumed. */
    }
}
int expression_wanted(void)
{
    if (!proj.modes.enabled) return 0;
    for (int m=0;m<8;m++) for (int k=0;k<SWITCH_KEYS;k++)
        if (proj.expression[m][k].policy==2) return 1;
    return 0;
}
int expression_edge(int key, int down, int velocity)
{
    if (key<0 || key>=SWITCH_KEYS) return 0;
    if (!down) {
        if (!expression_state[key].consumed) return 0;
        expression_state[key].held=0;
        if (expression_state[key].pending) expression_start(key,velocity?velocity:proj.vel);
        const expression_binding_t *b=&expression_state[key].binding;
        if (!b->toggle) expression_action_off(key);
        if (b->release==2) expression_state[key].running=0;
        if (b->policy==2 && b->pressure && b->release!=2) {
            /* Release timing replaces smoothing, even when both targets are identical. */
            expression_state[key].running=0;
            expression_target(key,b->release_value,b->release==1?b->return_ms:0);
        }
        return 1;
    }
    /* A latched action belongs to its original mapping and toggles off first. */
    if (expression_state[key].action_on) {
        expression_action_off(key);
        expression_state[key].held=1;
        return 1;
    }
    if (expression_state[key].running && !expression_state[key].held) {
        expression_output(key,expression_state[key].binding.release_value);
        expression_state[key].running=0;
    }
    expression_state[key].consumed=0;
    const expression_binding_t *b=modes_expression(key);
    if (!b || b->policy==1) return 0;
    expression_state[key].binding=*b;
    expression_state[key].consumed=expression_state[key].held=1;
    expression_state[key].pending=(b->policy==2);
    expression_state[key].running=expression_state[key].sent=0;
    expression_state[key].value=b->minimum;
    expression_state[key].channel=b->channel?b->channel-1:proj.chan;
    expression_state[key].pressure_channel=b->pressure_channel?b->pressure_channel-1:proj.chan;
    expression_state[key].pressed=plat_ms();
    if (!velocity && expression_state[key].early_velocity && plat_ms()-expression_state[key].early_at<40) velocity=expression_state[key].early_velocity;
    expression_state[key].early_velocity=0;
    if (velocity) expression_start(key,velocity);
    return 1;
}
int expression_touch(int key, int down, int velocity)
{
    if (key<0 || key>=SWITCH_KEYS) return 0;
    if (!expression_state[key].consumed) {
        const expression_binding_t *b=modes_expression(key);
        if (!b || b->policy<2) return 0;
    }
    if (down && !expression_state[key].held) {
        /* The analog event can precede the digital contact; never leak a legacy note. */
        expression_state[key].early_velocity=(uint8_t)velocity;
        expression_state[key].early_at=plat_ms();
    }
    if (down && expression_state[key].held) expression_start(key,velocity);
    return 1;
}
void expression_pressure(int key, int pressure)
{
    if (key<0 || key>=SWITCH_KEYS || !expression_state[key].held || expression_state[key].pending) return;
    const expression_binding_t *b=&expression_state[key].binding;
    if (b->policy!=2 || !b->pressure) return;
    int target=b->minimum+(b->maximum-b->minimum)*expression_curve(pressure,b->curve)/127;
    expression_target(key,target,b->smoothing_ms);
}
void expression_poll(void)
{
    uint32_t now=plat_ms();
    for (int k=0;k<SWITCH_KEYS;k++) {
        /* Missing analog event: the contact still produces a bounded-latency action. */
        if (expression_state[k].pending && now-expression_state[k].pressed>=40) expression_start(k,proj.vel);
        if (!expression_state[k].running || now-expression_state[k].last<10) continue;
        if (plat_midi_out_room(TO_USB|TO_BLE)<=8) continue;
        uint32_t elapsed=now-expression_state[k].began,duration=expression_state[k].duration;
        int value=expression_state[k].target;
        if (duration && elapsed<duration) value=expression_state[k].start+(value-expression_state[k].start)*(int)elapsed/(int)duration;
        if (!expression_state[k].sent || value!=expression_state[k].value) expression_output(k,value);
        expression_state[k].last=now;
        if (elapsed>=duration) expression_state[k].running=0;
    }
}
