#include "unity.h"
#include <stdio.h>
#include <stdlib.h>

static int g_test_failures = 0;
static const char *g_test_file = "";

void UnityBegin(const char *filename) {
    g_test_failures = 0;
    g_test_file = filename;
    printf("\n=== Testing %s ===\n", filename);
}

int UnityEnd(void) {
    printf("=== Test Results for %s: %d Failures ===\n\n", g_test_file, g_test_failures);
    return g_test_failures > 0 ? 1 : 0;
}

void UnityAssertEqualNumber(long expected, long actual, const char *msg, unsigned int line) {
    if (expected != actual) {
        printf("  %s:%d: FAIL: %s (Expected %ld, Got %ld)\n", g_test_file, line, msg, expected, actual);
        g_test_failures++;
    } else {
        printf("  %s:%d: PASS\n", g_test_file, line);
    }
}

void UnityAssertTrue(bool condition, const char *msg, unsigned int line) {
    if (!condition) {
        printf("  %s:%d: FAIL: %s\n", g_test_file, line, msg);
        g_test_failures++;
    } else {
        printf("  %s:%d: PASS\n", g_test_file, line);
    }
}
