/* SPDX-License-Identifier: MPL-2.0 */
/* Real platform A/B store, actual application map and full-sized project payloads. */
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "app.h"
static uint8_t nor[0x100000], checkpoint[0x100000];
static int cut = -1;
static int st_read(uint32_t off, void *dst, uint32_t n) { assert(off+n<=sizeof nor); memcpy(dst,nor+off,n); return 0; }
static int st_erase(uint32_t off) { assert(!(off&4095u)); memset(nor+off,255,4096); return 0; }
static int st_prog(uint32_t off, const void *src, uint32_t n)
{
    assert((off&255u)+n<=256 && off+n<=sizeof nor);
    if (!cut) return -1;
    if (cut>0) cut--;
    for (uint32_t i=0;i<n;i++) nor[off+i]&=((const uint8_t *)src)[i];
    return 0;
}
#include "../../base/device/storage.c"
int main(void)
{
    uint8_t old[sizeof(project_t)], next[sizeof(project_t)], got[sizeof(project_t)];
    memset(nor,255,sizeof nor);memset(old,0x55,sizeof old);memset(next,0xAA,sizeof next);
    assert(st_save(OBJ_PANEL,"panel",6)==0 && st_save(OBJ_BLE,"ble",4)==0);
    for (unsigned obj=OBJ_PROFILE0;obj<=OBJ_PROFILE3;obj++) {
        assert(st_save(obj,old,sizeof old)==0);
        memcpy(checkpoint,nor,sizeof nor);
        for (int phase=0;phase<=(int)((sizeof next+255)/256)+1;phase++) {
            memcpy(nor,checkpoint,sizeof nor);cut=phase;
            int rc=st_save(obj,next,sizeof next);cut=-1;
            assert(st_load(obj,got,sizeof got)==sizeof got);
            assert(!memcmp(got,rc?old:next,sizeof got));
            assert(!memcmp(nor+0xDC000,checkpoint+0xDC000,0x4000));
            assert(!memcmp(nor,checkpoint,0x4000));
        }
        memcpy(nor,checkpoint,sizeof nor);assert(st_save(obj,next,sizeof next)==0);
        st_hdr_t h;int current=st_current(obj,&h);assert(current>=0);
        nor[st_sector(obj,(uint32_t)current)+ST_PAYLOAD_OFF+200]^=1;
        assert(st_load(obj,got,sizeof got)==sizeof got && !memcmp(got,old,sizeof got));
    }
    puts("profile storage: full project, all A/B write phases, corruption fallback, reserved regions passed");
    return 0;
}
