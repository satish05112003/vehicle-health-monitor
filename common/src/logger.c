#include "logger.h"
#include <stdio.h>
#include <stdlib.h>
#include <stdarg.h>
#include <time.h>
#include <string.h>
#include <pthread.h>

static LogLevel_t g_min_level = LOG_INFO;
char g_ecu_name[32] = "";
static pthread_mutex_t g_log_mutex = PTHREAD_MUTEX_INITIALIZER;

void logger_init(const char *ecu_name, LogLevel_t min_level) {
    pthread_mutex_lock(&g_log_mutex);
    g_min_level = min_level;
    if (ecu_name) {
        strncpy(g_ecu_name, ecu_name, sizeof(g_ecu_name) - 1);
        g_ecu_name[sizeof(g_ecu_name) - 1] = '\0';
    } else {
        g_ecu_name[0] = '\0';
    }
    pthread_mutex_unlock(&g_log_mutex);
}

void logger_set_level(LogLevel_t level) {
    pthread_mutex_lock(&g_log_mutex);
    g_min_level = level;
    pthread_mutex_unlock(&g_log_mutex);
}

static const char *level_to_string(LogLevel_t level) {
    switch (level) {
        case LOG_DEBUG: return "DEBUG";
        case LOG_INFO:  return "INFO";
        case LOG_WARN:  return "WARN";
        case LOG_ERROR: return "ERROR";
        case LOG_FATAL: return "FATAL";
        default:        return "UNKNOWN";
    }
}

void logger_log(LogLevel_t level, const char *fmt, ...) {
    pthread_mutex_lock(&g_log_mutex);
    if (level < g_min_level) {
        pthread_mutex_unlock(&g_log_mutex);
        return;
    }

    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    unsigned long long timestamp_ms = (unsigned long long)(ts.tv_sec) * 1000 + 
                                       (unsigned long long)(ts.tv_nsec) / 1000000;

    fprintf(stderr, "[%llu ms] [%s] [%s] ", timestamp_ms, level_to_string(level), g_ecu_name);

    va_list args;
    va_start(args, fmt);
    vfprintf(stderr, fmt, args);
    va_end(args);

    fprintf(stderr, "\n");
    fflush(stderr);

    pthread_mutex_unlock(&g_log_mutex);

    if (level == LOG_FATAL) {
        abort();
    }
}
