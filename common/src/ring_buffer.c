#include "ring_buffer.h"
#include <string.h>

void ring_buffer_init(RingBuffer_t *rb, void *mem, size_t capacity, size_t elem_sz) {
    rb->buffer = (uint8_t *)mem;
    rb->capacity = capacity;
    rb->element_size = elem_sz;
    atomic_init(&rb->head, 0);
    atomic_init(&rb->tail, 0);
}

bool ring_buffer_push(RingBuffer_t *rb, const void *element) {
    size_t current_head = atomic_load_explicit(&rb->head, memory_order_relaxed);
    size_t current_tail = atomic_load_explicit(&rb->tail, memory_order_relaxed);

    if (current_head - current_tail >= rb->capacity) {
        /* Full! Overwrite the oldest element by advancing tail */
        size_t next_tail = current_tail + 1;
        while (!atomic_compare_exchange_weak_explicit(&rb->tail, &current_tail, next_tail,
                                                      memory_order_release, memory_order_relaxed)) {
            current_tail = atomic_load_explicit(&rb->tail, memory_order_relaxed);
            if (current_head - current_tail < rb->capacity) {
                break; /* Someone popped, no longer full */
            }
            next_tail = current_tail + 1;
        }
    }

    size_t write_idx = current_head & (rb->capacity - 1);
    memcpy(&rb->buffer[write_idx * rb->element_size], element, rb->element_size);
    atomic_store_explicit(&rb->head, current_head + 1, memory_order_release);
    return true;
}

bool ring_buffer_pop(RingBuffer_t *rb, void *element) {
    size_t current_tail = atomic_load_explicit(&rb->tail, memory_order_relaxed);
    size_t current_head = atomic_load_explicit(&rb->head, memory_order_acquire);

    if (current_tail == current_head) {
        return false; /* Empty */
    }

    size_t read_idx = current_tail & (rb->capacity - 1);
    memcpy(element, &rb->buffer[read_idx * rb->element_size], rb->element_size);

    if (atomic_compare_exchange_strong_explicit(&rb->tail, &current_tail, current_tail + 1,
                                                memory_order_release, memory_order_relaxed)) {
        return true;
    }
    return false;
}

bool ring_buffer_peek(RingBuffer_t *rb, void *element) {
    size_t current_tail = atomic_load_explicit(&rb->tail, memory_order_relaxed);
    size_t current_head = atomic_load_explicit(&rb->head, memory_order_acquire);

    if (current_tail == current_head) {
        return false; /* Empty */
    }

    size_t read_idx = current_tail & (rb->capacity - 1);
    memcpy(element, &rb->buffer[read_idx * rb->element_size], rb->element_size);
    return true;
}

size_t ring_buffer_count(const RingBuffer_t *rb) {
    size_t current_head = atomic_load_explicit(&rb->head, memory_order_relaxed);
    size_t current_tail = atomic_load_explicit(&rb->tail, memory_order_relaxed);
    return (current_head - current_tail);
}

bool ring_buffer_is_empty(const RingBuffer_t *rb) {
    size_t current_head = atomic_load_explicit(&rb->head, memory_order_relaxed);
    size_t current_tail = atomic_load_explicit(&rb->tail, memory_order_relaxed);
    return (current_head == current_tail);
}

bool ring_buffer_is_full(const RingBuffer_t *rb) {
    size_t current_head = atomic_load_explicit(&rb->head, memory_order_relaxed);
    size_t current_tail = atomic_load_explicit(&rb->tail, memory_order_relaxed);
    return (current_head - current_tail >= rb->capacity);
}
