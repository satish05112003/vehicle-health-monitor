#include "unity.h"
#include "ring_buffer.h"
#include <stdio.h>
#include <pthread.h>
#include <stdatomic.h>
#include <unistd.h>

#define CAP 8
static uint8_t mem[CAP * sizeof(int)];
static RingBuffer_t rb;

void test_push_and_pop_single_element(void) {
    ring_buffer_init(&rb, mem, CAP, sizeof(int));
    int val = 42;
    TEST_ASSERT_TRUE(ring_buffer_push(&rb, &val));
    TEST_ASSERT_EQUAL(1, ring_buffer_count(&rb));

    int out = 0;
    TEST_ASSERT_TRUE(ring_buffer_pop(&rb, &out));
    TEST_ASSERT_EQUAL(42, out);
    TEST_ASSERT_EQUAL(0, ring_buffer_count(&rb));
}

void test_push_beyond_capacity_overwrites_oldest(void) {
    ring_buffer_init(&rb, mem, CAP, sizeof(int));
    for (int i = 0; i < CAP + 2; i++) {
        ring_buffer_push(&rb, &i);
    }
    TEST_ASSERT_TRUE(ring_buffer_is_full(&rb));
    TEST_ASSERT_EQUAL(CAP, ring_buffer_count(&rb));

    int out = 0;
    TEST_ASSERT_TRUE(ring_buffer_pop(&rb, &out));
    TEST_ASSERT_EQUAL(2, out);
}

void test_peek_does_not_consume(void) {
    ring_buffer_init(&rb, mem, CAP, sizeof(int));
    int val = 99;
    ring_buffer_push(&rb, &val);

    int out1 = 0;
    TEST_ASSERT_TRUE(ring_buffer_peek(&rb, &out1));
    TEST_ASSERT_EQUAL(99, out1);
    TEST_ASSERT_EQUAL(1, ring_buffer_count(&rb));

    int out2 = 0;
    TEST_ASSERT_TRUE(ring_buffer_pop(&rb, &out2));
    TEST_ASSERT_EQUAL(99, out2);
    TEST_ASSERT_EQUAL(0, ring_buffer_count(&rb));
}

static _Atomic bool g_producer_done = false;
static _Atomic int  g_total_popped = 0;

static void *producer_func(void *arg) {
    (void)arg;
    for (int i = 0; i < 100; i++) {
        int val = i;
        ring_buffer_push(&rb, &val);
    }
    atomic_store_explicit(&g_producer_done, true, memory_order_release);
    return NULL;
}

static void *consumer_func(void *arg) {
    (void)arg;
    int out;
    while (1) {
        if (ring_buffer_pop(&rb, &out)) {
            atomic_fetch_add_explicit(&g_total_popped, 1, memory_order_seq_cst);
        } else {
            /* If empty, check if producer has finished */
            if (atomic_load_explicit(&g_producer_done, memory_order_acquire) && 
                ring_buffer_is_empty(&rb)) {
                break;
            }
            /* Yield to prevent CPU hogging */
            usleep(100);
        }
    }
    return NULL;
}

void test_concurrent_push_pop_thread_safety(void) {
    atomic_store(&g_producer_done, false);
    atomic_store(&g_total_popped, 0);
    ring_buffer_init(&rb, mem, CAP, sizeof(int));

    pthread_t p1, c1, c2;
    pthread_create(&p1, NULL, producer_func, NULL);
    pthread_create(&c1, NULL, consumer_func, NULL);
    pthread_create(&c2, NULL, consumer_func, NULL);

    pthread_join(p1, NULL);
    pthread_join(c1, NULL);
    pthread_join(c2, NULL);

    /* Verify that the consumers processed at least the capacity elements (since overwrites happened) */
    int popped = atomic_load(&g_total_popped);
    TEST_ASSERT_TRUE(popped >= (int)CAP);
    TEST_ASSERT_TRUE(popped <= 100);

    /* Verify that the queue is fully drained at the end */
    TEST_ASSERT_TRUE(ring_buffer_is_empty(&rb));
    TEST_ASSERT_EQUAL(0, ring_buffer_count(&rb));
}

int main(void) {
    UNITY_BEGIN();
    RUN_TEST(test_push_and_pop_single_element);
    RUN_TEST(test_push_beyond_capacity_overwrites_oldest);
    RUN_TEST(test_peek_does_not_consume);
    RUN_TEST(test_concurrent_push_pop_thread_safety);
    return UNITY_END();
}
