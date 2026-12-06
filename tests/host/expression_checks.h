/* SPDX-License-Identifier: MPL-2.0 */
static void expression_tests(void)
{
    project_defaults();proj.modes.enabled=1;test_now=20000;
    expression_binding_t effect={.policy=2,.action=1,.channel=2,.number=20,.on=127,
        .pressure=1,.pressure_channel=3,.pressure_number=21,.maximum=127,.release=1,.return_ms=100};
    proj.expression[0][4]=effect;
    proj.expression[1][4]=effect;proj.expression[1][4].number=30;proj.expression[1][4].pressure_number=31;
    proj.modes.selectors[0]=(mode_selector_t){.mode=2};
    proj.modes.selectors[1]=(mode_selector_t){.mode=3,.behavior=1};
    advanced_reset();assert(expression_wanted());
    int n=sends,stored=writes;
    assert(expression_edge(4,1,80));assert(sends==n+1 && last_packet==0x7f14b10b);
    expression_poll();assert(last_packet==0x0015b20b);
    expression_pressure(4,90);test_now+=10;expression_poll();assert(last_packet==0x5a15b20b);
    /* Both destinations belong to the original press, including global-channel changes. */
    assert(switch_event(0,1));assert(switch_event(0,0));proj.chan=9;
    assert(expression_edge(4,0,0));assert(last_packet==0x0014b10b);
    test_now+=50;expression_poll();assert(last_packet==0x2d15b20b);
    test_now+=50;expression_poll();assert(last_packet==0x0015b20b);
    assert(writes==stored);
    /* KEEP inherits independently from the ordinary mode binding. */
    switch_event(1,1);assert(modes_expression(4)==&proj.expression[1][4]);switch_event(1,0);
    assert(expression_edge(4,1,80) && last_packet==0x7f1eb10b);
    expression_edge(4,0,0);expression_panic();
    proj.expression[1][4].policy=3;modes_reset();switch_event(0,1);switch_event(0,0);
    n=sends;assert(expression_edge(4,1,100));expression_pressure(4,127);expression_poll();expression_edge(4,0,0);
    assert(sends==n); /* disabled fields never emit old configured actions */
    /* Pressure only; initialize even at zero, no Note On or action message. */
    project_defaults();proj.modes.enabled=1;effect.action=0;effect.release=2;effect.smoothing_ms=100;
    proj.expression[0][3]=effect;advanced_reset();n=sends;
    assert(expression_edge(3,1,70) && sends==n);expression_poll();assert(sends==n+1);
    expression_pressure(3,100);test_now+=50;expression_poll();assert(last_packet==0x3215b20b);
    expression_edge(3,0,0);test_now+=100;expression_poll();
    assert(last_packet==0x3215b20b); /* hold cancels unfinished interpolation */
    /* Immediate release overrides a smoothing ramp already heading to the same value. */
    effect.release=0;proj.expression[0][3]=effect;advanced_reset();expression_edge(3,1,80);
    expression_pressure(3,100);test_now+=100;expression_poll();
    expression_pressure(3,0);test_now+=10;expression_poll();assert(last_packet>>24>0);
    expression_edge(3,0,0);test_now+=10;expression_poll();assert(last_packet==0x0015b20b);
    /* Measured velocity from the delayed touch event, one Note On only. */
    expression_panic();effect.action=2;effect.number=60;effect.velocity=1;effect.vel_min=1;effect.vel_max=127;
    effect.pressure=2;effect.pressure_number=60;effect.release=0;effect.smoothing_ms=0;
    proj.expression[0][3]=effect;advanced_reset();n=sends;
    assert(expression_edge(3,1,0) && sends==n);
    assert(expression_touch(3,1,64));assert(last_packet==0x403c9109);
    assert(expression_touch(3,1,100) && sends==n+1);
    expression_pressure(3,127);test_now+=10;expression_poll();assert(last_packet==0x7f3ca20a);
    expression_edge(3,0,0);assert(last_packet==0x003c8108);
    n=sends;expression_touch(3,1,100);assert(sends==n);
    /* Panic stops a return and a held note; later touch pressure cannot restart it. */
    expression_edge(3,1,100);expression_panic();n=sends;
    expression_pressure(3,127);test_now+=200;expression_poll();assert(sends==n);
    /* All continuous MIDI encodings, inversion, curves, coalescing/backpressure. */
    for(int type=1;type<=4;type++) {
        effect.action=0;effect.pressure=(uint8_t)type;effect.pressure_number=60;
        effect.minimum=127;effect.maximum=0;effect.release_value=64;
        proj.expression[0][3]=effect;advanced_reset();expression_edge(3,1,100);
        expression_pressure(3,127);test_now+=10;expression_poll();
        int status=(int)(last_packet>>8)&255;
        assert(status==((type==1?0xB0:type==2?0xA0:type==3?0xD0:0xE0)|2));
        assert((last_packet>>24)==0);
        expression_panic();
        if(type==4)assert(last_packet==0x4000e20e);
    }
    /* Persistence, previous schema migration and malformed import atomicity. */
    expression_reset();project_t expected=proj;
    uint8_t bytes[CONFIG_WIRE_SIZE];assert(configuration_encode(bytes,sizeof bytes)==sizeof bytes);
    assert(configuration_import(bytes,sizeof bytes)==0 && !memcmp(&proj,&expected,sizeof proj));
    assert(profile_save(3)==0);project_defaults();assert(profile_load(3)==0 && !memcmp(&proj,&expected,sizeof proj));
    assert(project_save()==0);project_defaults();assert(project_load()==0 && !memcmp(&proj,&expected,sizeof proj));
    bytes[CONFIG_V6_SIZE]=4;assert(configuration_import(bytes,sizeof bytes)==-1 && !memcmp(&proj,&expected,sizeof proj));
    configuration_encode(bytes,sizeof bytes);memcpy(bytes,"FMC6",4);
    assert(configuration_import(bytes,CONFIG_V6_SIZE)==0 && !expression_wanted());
    /* Old native v9 size/envelope, including its tail padding. */
    proj.format=9;assert(project_save()==0);
    uint32_t size=(offsetof(project_t,expression)+3u)&~3u,in=8,out=0;
    memcpy(saved,"FMP9",4);for(int j=0;j<4;j++)saved[4+j]=(uint8_t)(size>>(8*j));
    while(out<size) {
        uint32_t pos=in;uint8_t tag=saved[in++];uint32_t count=(tag&127)+1u,take=count<size-out?count:size-out;
        saved[pos]=(uint8_t)((tag&128)|(take-1));in+=(tag&128)?1:take;out+=take;
    }
    saved_len=(int)in;assert(project_load()==0 && proj.format==PROJ_FORMAT && !expression_wanted());
    project_defaults();proj.modes.enabled=1;
    effect.action=2;effect.velocity=1;effect.number=60;effect.pressure=0;effect.on=127;
    effect.vel_min=1;effect.vel_max=127;proj.expression[0][3]=effect;advanced_reset();n=sends;
    assert(expression_touch(3,1,50) && sends==n);
    assert(expression_edge(3,1,0) && sends==n+1 && (last_packet>>24)==50);
    expression_edge(3,0,0);
    assert(expression_curve(64,1)>64 && expression_curve(64,2)<64);
    puts("expression: effects without notes, pressure, velocity, ownership, curves, releases, codecs and migrations passed");
}
