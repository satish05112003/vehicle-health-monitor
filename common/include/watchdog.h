#ifndef WATCHDOG_H
#define WATCHDOG_H

#include <stdint.h>
#include <stdbool.h>

typedef struct {
    uint32_t timeout_ms;
    void   (*timeout_callback)(void *ctx);
    void    *ctx;
} WatchdogConfig_t;

void watchdog_init(WatchdogConfig_t *cfg);
void watchdog_kick(void);
void watchdog_start(void);
void watchdog_stop(void);
bool watchdog_is_expired(void);

#endif /* WATCHDOG_H */
