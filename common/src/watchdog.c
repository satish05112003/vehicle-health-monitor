#include "watchdog.h"
#include <stdio.h>
#include <pthread.h>
#include <time.h>
#include <unistd.h>

static struct timespec g_last_kick_time;
static pthread_mutex_t g_wd_mutex = PTHREAD_MUTEX_INITIALIZER;
static bool            g_wd_running = false;
static bool            g_wd_expired = false;
static WatchdogConfig_t g_wd_config;
static pthread_t       g_wd_thread;

static void *watchdog_thread_func(void *arg) {
    (void)arg;
    while (1) {
        pthread_mutex_lock(&g_wd_mutex);
        if (!g_wd_running) {
            pthread_mutex_unlock(&g_wd_mutex);
            break;
        }

        struct timespec now;
        clock_gettime(CLOCK_MONOTONIC, &now);

        double elapsed_ms = (now.tv_sec - g_last_kick_time.tv_sec) * 1000.0 +
                            (now.tv_nsec - g_last_kick_time.tv_nsec) / 1000000.0;

        if (elapsed_ms > g_wd_config.timeout_ms) {
            g_wd_expired = true;
            g_wd_running = false;
            fprintf(stderr, "WATCHDOG EXPIRED\n");
            if (g_wd_config.timeout_callback) {
                g_wd_config.timeout_callback(g_wd_config.ctx);
            }
            pthread_mutex_unlock(&g_wd_mutex);
            break;
        }

        pthread_mutex_unlock(&g_wd_mutex);

        /* Sleep 5ms before checking again to reduce CPU load */
        struct timespec ts = {0, 5000000};
        nanosleep(&ts, NULL);
    }
    return NULL;
}

void watchdog_init(WatchdogConfig_t *cfg) {
    pthread_mutex_lock(&g_wd_mutex);
    g_wd_config = *cfg;
    g_wd_running = false;
    g_wd_expired = false;
    clock_gettime(CLOCK_MONOTONIC, &g_last_kick_time);
    pthread_mutex_unlock(&g_wd_mutex);
}

void watchdog_kick(void) {
    pthread_mutex_lock(&g_wd_mutex);
    clock_gettime(CLOCK_MONOTONIC, &g_last_kick_time);
    g_wd_expired = false;
    pthread_mutex_unlock(&g_wd_mutex);
}

void watchdog_start(void) {
    pthread_mutex_lock(&g_wd_mutex);
    if (!g_wd_running) {
        g_wd_running = true;
        g_wd_expired = false;
        clock_gettime(CLOCK_MONOTONIC, &g_last_kick_time);
        pthread_create(&g_wd_thread, NULL, watchdog_thread_func, NULL);
    }
    pthread_mutex_unlock(&g_wd_mutex);
}

void watchdog_stop(void) {
    pthread_t thread_to_join = 0;
    pthread_mutex_lock(&g_wd_mutex);
    if (g_wd_running) {
        g_wd_running = false;
        thread_to_join = g_wd_thread;
    }
    pthread_mutex_unlock(&g_wd_mutex);

    if (thread_to_join != 0) {
        pthread_join(thread_to_join, NULL);
    }
}

bool watchdog_is_expired(void) {
    pthread_mutex_lock(&g_wd_mutex);
    bool expired = g_wd_expired;
    pthread_mutex_unlock(&g_wd_mutex);
    return expired;
}
