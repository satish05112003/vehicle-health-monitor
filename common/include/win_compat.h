#ifndef WIN_COMPAT_H
#define WIN_COMPAT_H

#ifdef _WIN32
#include <windows.h>
#include <time.h>

#define CLOCK_MONOTONIC 1

static inline int clock_gettime(int clk_id, struct timespec *tp) {
    (void)clk_id;
    static LARGE_INTEGER freq;
    static int has_freq = 0;
    if (!has_freq) {
        QueryPerformanceFrequency(&freq);
        has_freq = 1;
    }
    LARGE_INTEGER count;
    QueryPerformanceCounter(&count);
    tp->tv_sec = count.QuadPart / freq.QuadPart;
    tp->tv_nsec = (long)(((count.QuadPart % freq.QuadPart) * 1000000000LL) / freq.QuadPart);
    return 0;
}
#endif /* _WIN32 */

#endif /* WIN_COMPAT_H */
