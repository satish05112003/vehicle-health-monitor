#ifndef RING_BUFFER_H
#define RING_BUFFER_H

#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>
#include <stdatomic.h>

typedef struct {
    uint8_t  *buffer;
    size_t    capacity;      /* Must be a power of 2 */
    size_t    element_size;
    _Atomic size_t head;
    _Atomic size_t tail;
} RingBuffer_t;

void   ring_buffer_init(RingBuffer_t *rb, void *mem, size_t capacity, size_t elem_sz);
bool   ring_buffer_push(RingBuffer_t *rb, const void *element);
bool   ring_buffer_pop(RingBuffer_t *rb, void *element);
bool   ring_buffer_peek(RingBuffer_t *rb, void *element);
size_t ring_buffer_count(const RingBuffer_t *rb);
bool   ring_buffer_is_empty(const RingBuffer_t *rb);
bool   ring_buffer_is_full(const RingBuffer_t *rb);

#endif /* RING_BUFFER_H */
