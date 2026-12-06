/* SPDX-License-Identifier: MPL-2.0 */
/* Included in the application model harness, using its fake clock and MIDI capture. */
static void modes_tests(void)
{
    project_defaults();
    proj.modes.enabled=1;proj.modes.hold_ms=300;
    for(int k=0;k<4;k++) {
        proj.modes.bindings[0][k]=(mode_binding_t){.kind=MAP_CC,.number=(uint8_t)(20+k)};
        proj.modes.bindings[1][k]=(mode_binding_t){.kind=MAP_CC,.channel=2,.number=(uint8_t)(32+k)};
    }
    proj.modes.bindings[0][7]=(mode_binding_t){.kind=MAP_CC,.number=7};
    proj.modes.selectors[0]=(mode_selector_t){.mode=1};
    proj.modes.selectors[1]=(mode_selector_t){.mode=2,.behavior=2};
    proj.modes.selectors[2]=(mode_selector_t){.mode=3,.behavior=1};
    proj.modes.bindings[2][4]=(mode_binding_t){.kind=MAP_REL_TWOS,.channel=16,.number=90};
    assert(project_valid(&proj));advanced_reset();test_now=1000;
    int count=sends;
    assert(modes_current()==0 && modes_selector(1)==2 && switch_is_custom(1));
    assert(switch_event(1,1) && modes_current()==1 && sends==count);
    assert(modes_turn(0,1) && last_packet==0x4120B10Bu);
    assert(modes_binding(7)->number==7); /* KEEP preserves the original MASTER */
    test_now+=100;assert(switch_event(1,0) && modes_current()==1); /* tap latches */
    assert(switch_event(0,1));assert(switch_event(0,0));assert(modes_current()==0);
    assert(switch_event(1,1));test_now+=300;assert(switch_event(1,0));assert(modes_current()==0);
    assert(modes_binding(0)->number==20 && modes_value(0)==64); /* no MIDI rollback */
    /* Ordered held overlays and out-of-order release. */
    assert(switch_event(1,1));assert(switch_event(2,1));assert(modes_current()==2);
    assert(modes_binding(0)->number==32);
    test_now+=400;assert(switch_event(1,0));assert(modes_current()==2 && modes_binding(0)->number==20);
    assert(modes_turn(4,-1) && last_packet==0x7F5ABF0Bu);
    assert(switch_event(2,0));assert(modes_current()==0);
    assert(switch_event(1,1));assert(switch_event(2,1));assert(switch_event(2,0));assert(modes_current()==1);
    test_now+=400;assert(switch_event(1,0));assert(modes_current()==0);
    uint32_t buttons=~0u,keys=~0u,db=~0u,dk=~0u;
    advanced_lights(&buttons,&keys,&db,&dk);assert((keys&7)==1 && !(dk&7));
    /* Per-control sticky inheritance also survives permanent transitions. */
    proj.modes.bindings[1][7]=(mode_binding_t){.kind=MAP_CC,.number=10};
    switch_event(1,1);test_now+=1;switch_event(1,0);
    proj.modes.selectors[2].behavior=0;switch_event(2,1);switch_event(2,0);
    assert(modes_current()==2 && modes_binding(7)->number==10);
    /* MASTER pickup: no jump, then follow movement; feedback requires a new pickup. */
    count=sends;assert(modes_master(10));assert(modes_master(50));assert(sends==count);
    assert(modes_master(70) && sends==count+1 && ((last_packet>>16)&127)==10 && (last_packet>>24)==70);
    advanced_feedback(0,0xB0,10,90);count=sends;
    modes_master(71);assert(sends==count);modes_master(95);assert(sends==count+1);
    /* Momentary actions release on the captured destination despite a mode change. */
    proj.modes.bindings[2][MODE_CONTROLS+3]=(mode_binding_t){.kind=MAP_NOTE,.channel=3,.number=60,.on=100};
    modes_reset();switch_event(2,1);switch_event(2,0);
    assert(switch_event(3,1) && last_packet==0x643C9209u);
    switch_event(0,1);switch_event(0,0);
    assert(switch_event(3,0) && last_packet==0x003C8208u);
    /* Batched detents keep CTL speed: 4 detents / 40 ms means 10 ms per detent. */
    project_defaults();proj.modes.enabled=1;
    proj.modes.bindings[0][0]=(mode_binding_t){.kind=MAP_CC,.number=20};
    advanced_reset();test_now=10000;
    modes_turn(0,1);test_now+=40;
    modes_turn(0,4);assert(modes_value(0)==89);
    test_now+=40;modes_turn(0,-4);assert(modes_value(0)==65);
    proj.mode_details.encoders[0][0].acceleration=2;
    test_now+=40;modes_turn(0,4);assert(modes_value(0)==77);
    proj.mode_details.encoders[0][0].acceleration=1;
    test_now+=40;modes_turn(0,4);assert(modes_value(0)==81);
    test_now+=40;modes_turn_exact(0,4,1);assert(modes_value(0)==85);
    /* Same encoder options as classic: timing acceleration, bypass, ramps and feedback. */
    project_defaults();proj.modes.enabled=1;
    proj.modes.bindings[0][0]=(mode_binding_t){.kind=MAP_CC,.number=20,.channel=2};
    memcpy(proj.mode_details.names[0][0],"Volume",7);
    proj.mode_details.encoders[0][0]=(encoder_options_t){.acceleration=2};
    advanced_reset();test_now=10000;
    modes_turn(0,1);assert(modes_value(0)==65);
    test_now+=10;modes_turn(0,1);assert(modes_value(0)==68); /* gentle x3 */
    modes_turn_exact(0,1,1);assert(modes_value(0)==69);
    proj.mode_details.encoders[0][0]=(encoder_options_t){.ramp_ms=100,.acceleration=1};
    count=sends;modes_turn(0,40);assert(sends==count);
    test_now+=5;advanced_poll();assert(sends==count); /* coalesced */
    test_now+=45;advanced_poll();assert(modes_value(0)==89);
    test_now+=50;advanced_poll();assert(modes_value(0)==109);
    modes_turn(0,-40);test_now+=50;advanced_poll();assert(modes_value(0)==89);
    advanced_feedback(1,0xB0,20,77);assert(modes_value(0)==77);
    test_now+=100;advanced_poll();assert(modes_value(0)==77); /* feedback stopped ramp */
    proj.mode_details.encoders[0][0].ignore_feedback=1;
    modes_turn(0,20);advanced_feedback(1,0xB0,20,5);assert(modes_value(0)==77);
    test_now+=100;advanced_poll();assert(modes_value(0)==97);
    proj.modes.selectors[0]=(mode_selector_t){.mode=2};
    proj.modes.bindings[1][0]=(mode_binding_t){.kind=MAP_CC,.number=32};
    modes_turn(0,20);switch_event(0,1);switch_event(0,0);
    count=sends;test_now+=200;advanced_poll();assert(sends==count); /* no stale destination */
    switch_event(0,1);switch_event(0,0);
    proj.modes.bindings[1][MODE_CONTROLS+4]=(mode_binding_t){.kind=MAP_NOTE,.number=60,.on=100};
    memcpy(proj.mode_details.names[1][MODE_CONTROLS+4],"Record",7);
    switch_event(0,1);switch_event(0,0);
    switch_binding_t action;assert(modes_switch_binding(4,&action) && !strcmp(action.name,"Record"));
    assert(!strcmp(proj.mode_details.names[0][0],"Volume"));
    /* Wire, native save and profiles retain all eight overlays and selectors. */
    proj.modes.bindings[7][6]=(mode_binding_t){.kind=MAP_REL_OFFSET,.channel=16,.number=119};
    uint8_t bytes[CONFIG_WIRE_SIZE];assert(configuration_encode(bytes,sizeof bytes)==sizeof bytes);
    project_t expected=proj;
    project_defaults();assert(configuration_import(bytes,sizeof bytes)==0 && !memcmp(&proj,&expected,sizeof proj));
    assert(project_save()==0 && saved_len<=(int)PLAT_STORE_MAX);
    project_defaults();assert(project_load()==0 && !memcmp(&proj,&expected,sizeof proj));
    assert(profile_save(1)==0);project_defaults();assert(profile_load(1)==0 && !memcmp(&proj,&expected,sizeof proj));
    /* FMC3 migration preserves assignments and its former unaccelerated behavior. */
    configuration_encode(bytes,sizeof bytes);memcpy(bytes,"FMC3",4);
    assert(configuration_import(bytes,CONFIG_V3_SIZE)==0);
    assert(proj.mode_details.encoders[0][0].acceleration==1 && !proj.mode_details.names[0][0][0]);
    /* Historical full format 5 and FMC2 import disable overlays without losing banks. */
    proj.format=5;assert(plat_store_save(OBJ_PROJ,&proj,offsetof(project_t,modes))==0);
    assert(project_load()==0 && !proj.modes.enabled && proj.cc[3][3]==expected.cc[3][3]);
    memcpy(bytes,"FMC2",4);assert(configuration_import(bytes,CONFIG_V2_SIZE)==0 && !proj.modes.enabled);
    /* Reject malformed mode data atomically, including reserved commands. */
    expected=proj;configuration_encode(bytes,sizeof bytes);
    bytes[CONFIG_V2_SIZE]=2;assert(configuration_import(bytes,sizeof bytes)==-1 && !memcmp(&proj,&expected,sizeof proj));
    proj.modes.selectors[SWITCH_KEYS+B_HOME].mode=1;assert(!project_valid(&proj));proj=expected;
    proj.modes.bindings[7][7].kind=MAP_REL_OFFSET;assert(!project_valid(&proj));proj=expected;
    /* A large valid configuration must fail BEFORE writing or activation. */
    project_t large=proj;
    for(int b=0;b<4;b++)for(int i=0;i<NSWITCHES;i++) {
        if(i==33||i==38)continue;
        switch_binding_t *s=&large.advanced.switches[b][i];
        *s=(switch_binding_t){.type=SW_CC,.channel=(uint8_t)((i+b)%17),.number=(uint8_t)((i*7+b)%120),.on=(uint8_t)((i*13+b)%128),.off=(uint8_t)((i*17+b)%128),.led=(uint8_t)(i%4)};
        for(int j=0;j<8;j++)s->name[j]=(char)(33+(i*11+b*7+j*3)%90);
    }
    for(int m=0;m<8;m++)for(int i=0;i<MODE_INPUTS;i++) {
        if(i==41||i==46)continue;
        large.modes.bindings[m][i]=(mode_binding_t){.kind=MAP_CC,.channel=(uint8_t)((m+i)%17),.number=(uint8_t)((m*13+i*7)%120),.on=(uint8_t)((m*5+i*19)%128),.off=(uint8_t)((m*17+i*3)%128),.led=(uint8_t)(i%4)};
    }
    assert(project_valid(&large));count=writes;
    assert(configuration_apply(&large)==-2 && writes==count && !memcmp(&proj,&expected,sizeof proj));
    proj.mode_details.names[7][0][0]=(char)1;assert(!project_valid(&proj));proj=expected;
    proj.mode_details.encoders[7][0].ramp_ms=2001;assert(!project_valid(&proj));proj=expected;
    proj.mode_details.encoders[7][0].acceleration=3;assert(!project_valid(&proj));proj=expected;
    /* Native v6 envelope: trim the encoded v6 prefix at a packet boundary. */
    project_defaults();proj.format=6;assert(project_save()==0);
    uint32_t old_size=(offsetof(project_t,mode_details)+3u)&~3u;
    memcpy(saved,"FMP6",4);for(int j=0;j<4;j++)saved[4+j]=(uint8_t)(old_size>>(8*j));
    uint32_t in=8,out=0;
    while(out<old_size) {
        uint32_t tag_at=in;uint8_t tag=saved[in++];uint32_t count_run=(tag&127)+1u;
        uint32_t take=count_run<old_size-out?count_run:old_size-out;
        saved[tag_at]=(uint8_t)((tag&128)|(take-1));
        in+=(tag&128)?1:take;out+=take;
    }
    saved_len=(int)in;assert(project_load()==0 && proj.format==PROJ_FORMAT);
    assert(proj.cc[0][0]==74 && proj.mode_details.encoders[7][6].acceleration==1 && proj.mode_details.encoders[7][7].acceleration==0);
    /* Decoder rejects truncated packets, oversized runs and trailing bytes. */
    assert(project_save()==0);int len=saved_len;
    saved_len--;assert(project_load()==-1);saved_len=len;
    project_defaults();assert(project_save()==0);
    saved[8]=255;saved_len=9;assert(project_load()==-1);
    project_defaults();advanced_reset();
    puts("modes: eight overlays, gestures, nesting, inheritance, LEDs, pickup, ownership, codecs, migration and capacity passed");
}
