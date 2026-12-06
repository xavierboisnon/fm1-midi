/* SPDX-License-Identifier: MPL-2.0 */
static void instruments_tests(void)
{
    project_defaults();advanced_reset();
    instruments_config_t *c=&proj.instruments;
    c->enabled=1;c->channel=16;c->cc=102;
    c->entries[0]=(instrument_entry_t){.key=1,.value=0,.name="Piano"};
    c->entries[25]=(instrument_entry_t){.key=26,.value=127,.name="WWWWW"};
    assert(project_valid(&proj));
    int count=sends;
    assert(instruments_event(0,1) && instruments_active() && sends==count);
    assert(instruments_event(1,1) && sends==count+1 && last_packet==0x0066BF0Bu);
    assert(last_to==(TO_USB|TO_BLE|TO_NOSYNTH) && instruments_selected()==0);
    assert(instruments_event(1,1) && sends==count+1); /* repeated down isn't another selection */
    assert(instruments_event(1,0) && sends==count+1);
    assert(instruments_event(1,1) && sends==count+2); /* reselecting does send */
    assert(instruments_event(26,1) && last_packet==0x7F66BF0Bu && instruments_selected()==25);
    assert(instruments_event(0,0) && !instruments_active());
    count=sends;assert(instruments_event(1,0) && instruments_event(26,0) && sends==count);
    assert(instruments_blocked(1) && instruments_blocked(26)); /* delayed analog presses still blocked */
    assert(!instruments_event(1,1) && !instruments_blocked(1)); /* next genuine musical press */
    assert(!instruments_event(1,0));
    assert(instruments_event(0,1));assert(instruments_event(4,1)); /* unnamed key still sends its default value */
    assert(!instruments_event(5,0)); /* pre-held musical/action release stays with its owner */
    assert(instruments_event(4,0));assert(sends==count+1 && last_packet==0x0466BF0Bu);
    instruments_panic();assert(!instruments_active());assert(instruments_event(0,0));
    assert(instruments_event(0,1));instruments_event(26,1);
    advanced_panic();assert(!instruments_active());assert(instruments_event(26,0));instruments_event(0,0);
    c->channel=0;proj.chan=2;instruments_event(0,1);instruments_event(1,1);
    assert(last_packet==0x0066B20Bu);instruments_event(1,0);instruments_event(0,0);
    c->enabled=0;assert(!instruments_event(0,1) && !instruments_active());c->enabled=1;
    /* Incoming selection is runtime-only and never emits MIDI or writes storage. */
    project_t feedback_before=proj;
    count=sends;int stored=writes,was_dirty=dirty;
    assert(!instruments_feedback(15,0xB0,102,127)); /* channel 0 follows global channel 3 */
    assert(!instruments_feedback(2,0x90,102,127));
    assert(!instruments_feedback(2,0xB0,101,127));
    assert(!instruments_feedback(2,0xB0,102,128));
    assert(instruments_feedback(2,0xB0,102,127) && instruments_selected()==25 && !instruments_active());
    assert(instruments_feedback(2,0xB0,102,127) && instruments_selected()==25);
    assert(instruments_feedback(2,0xB0,102,126) && instruments_selected()==25); /* unmapped value ignored */
    assert(instruments_feedback(2,0xB0,102,0) && instruments_selected()==0); /* zero is a valid mapped value */
    assert(!memcmp(&proj,&feedback_before,sizeof proj) && sends==count && writes==stored && dirty==was_dirty);
    c->channel=16;
    assert(instruments_feedback(15,0xB0,102,127) && instruments_selected()==25);
    assert(!instruments_feedback(2,0xB0,102,0));
    c->entries[24].value=127;
    assert(instruments_feedback(15,0xB0,102,127) && instruments_selected()==25); /* echo preserves duplicate local selection */
    instruments_reset();assert(instruments_feedback(15,0xB0,102,127) && instruments_selected()==24); /* deterministic first match */
    c->entries[24].value=25;
    c->enabled=0;assert(!instruments_feedback(15,0xB0,102,0));c->enabled=1;
    assert(sends==count && writes==stored);
    /* Persisted binary, native, profile and legacy migrations. */
    project_t expected=proj;
    uint8_t bytes[CONFIG_WIRE_SIZE];assert(configuration_encode(bytes,sizeof bytes)==sizeof bytes);
    project_defaults();proj.chan=expected.chan;assert(configuration_import(bytes,sizeof bytes)==0 && !memcmp(&proj,&expected,sizeof proj));
    assert(profile_save(2)==0);project_defaults();assert(profile_load(2)==0 && !memcmp(&proj,&expected,sizeof proj));
    assert(project_save()==0);project_defaults();assert(project_load()==0 && !memcmp(&proj,&expected,sizeof proj));
    /* Validation must reject malformed chooser data without altering the active project. */
    bytes[CONFIG_V4_SIZE+3]=27;
    assert(configuration_import(bytes,sizeof bytes)==-1 && !memcmp(&proj,&expected,sizeof proj));
    c=&proj.instruments;c->entries[1].key=1;assert(!project_valid(&proj));proj=expected;
    proj.instruments.entries[0].name[0]=1;assert(!project_valid(&proj));proj=expected;
    proj.instruments.cc=120;assert(!project_valid(&proj));proj=expected;
    configuration_encode(bytes,sizeof bytes);memcpy(bytes,"FMC4",4);
    assert(configuration_import(bytes,CONFIG_V4_SIZE)==0 && !proj.instruments.enabled);
    assert(proj.cc[0][0]==expected.cc[0][0]);
    /* Actual old native size (including tail padding), wrapped in FMP7. */
    proj=expected;proj.format=7;
    memset(&proj.instruments,0,sizeof proj.instruments);
    assert(project_save()==0);
    uint32_t old_size=(offsetof(project_t,instruments)+3u)&~3u;
    memcpy(saved,"FMP7",4);for(int j=0;j<4;j++)saved[4+j]=(uint8_t)(old_size>>(8*j));
    uint32_t in=8,out=0;
    while(out<old_size) {
        uint32_t tag_at=in;uint8_t tag=saved[in++];uint32_t count_run=(tag&127)+1u;
        uint32_t take=count_run<old_size-out?count_run:old_size-out;
        saved[tag_at]=(uint8_t)((tag&128)|(take-1));
        in+=(tag&128)?1:take;out+=take;
    }
    saved_len=(int)in;assert(project_load()==0 && proj.format==PROJ_FORMAT && !proj.instruments.enabled);
    assert(proj.chan==expected.chan);
    /* Migrate the actual first chooser (FMC5/FMP8), preserving physical keys and CC values. */
    uint8_t legacy[123]={1,16,102};
    legacy[3]=26;legacy[4]=127;memcpy(legacy+5,"Percussion",11);
    legacy[18]=2;legacy[19]=0;memcpy(legacy+20,"Piano",6);
    configuration_encode(bytes,sizeof bytes);memcpy(bytes,"FMC5",4);memcpy(bytes+CONFIG_V4_SIZE,legacy,sizeof legacy);
    assert(configuration_import(bytes,CONFIG_V5_SIZE)==0);
    assert(!strcmp(proj.instruments.entries[25].name,"Percu") && proj.instruments.entries[25].value==127);
    assert(!strcmp(proj.instruments.entries[1].name,"Piano") && proj.instruments.entries[1].value==0);
    assert(proj.instruments.entries[0].key==1 && proj.instruments.entries[0].value==1);
    expected=proj;
    bytes[CONFIG_V4_SIZE+3]=27;
    assert(configuration_import(bytes,CONFIG_V5_SIZE)==-1 && !memcmp(&proj,&expected,sizeof proj));
    proj.format=8;memset(&proj.instruments,0,sizeof proj.instruments);memcpy(&proj.instruments,legacy,sizeof legacy);
    assert(project_save()==0);
    old_size=(offsetof(project_t,instruments)+sizeof legacy+3u)&~3u;
    memcpy(saved,"FMP8",4);for(int j=0;j<4;j++)saved[4+j]=(uint8_t)(old_size>>(8*j));
    in=8;out=0;
    while(out<old_size) {
        uint32_t tag_at=in;uint8_t tag=saved[in++];uint32_t count_run=(tag&127)+1u;
        uint32_t take=count_run<old_size-out?count_run:old_size-out;
        saved[tag_at]=(uint8_t)((tag&128)|(take-1));
        in+=(tag&128)?1:take;out+=take;
    }
    saved_len=(int)in;assert(project_load()==0 && !memcmp(&proj,&expected,sizeof proj));
    project_defaults();advanced_reset();
    puts("instruments: modifier, press-only CC, release ownership, panic, validation, codecs, profiles and v7/v4 migrations passed");
}
