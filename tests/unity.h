#ifndef UNITY_H
#define UNITY_H

#include <stdbool.h>

void UnityBegin(const char *filename);
int  UnityEnd(void);
void UnityAssertEqualNumber(long expected, long actual, const char *msg, unsigned int line);
void UnityAssertTrue(bool condition, const char *msg, unsigned int line);

#define UNITY_BEGIN() UnityBegin(__FILE__)
#define UNITY_END()   UnityEnd()

#define RUN_TEST(func) \
    do { \
        printf("Running " #func "...\n"); \
        func(); \
    } while(0)

#define TEST_ASSERT_EQUAL(expected, actual) \
    UnityAssertEqualNumber((long)(expected), (long)(actual), "Expected equal numbers", __LINE__)

#define TEST_ASSERT_EQUAL_HEX8(expected, actual) \
    UnityAssertEqualNumber((long)(expected), (long)(actual), "Expected equal HEX8 numbers", __LINE__)

#define TEST_ASSERT_TRUE(condition) \
    UnityAssertTrue((bool)(condition), "Expected TRUE", __LINE__)

#define TEST_ASSERT_FALSE(condition) \
    UnityAssertTrue(!(bool)(condition), "Expected FALSE", __LINE__)

#endif /* UNITY_H */
