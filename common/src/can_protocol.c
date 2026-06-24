#include "can_protocol.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <poll.h>
#include <time.h>

#ifdef __linux__
#include <sys/socket.h>
#include <sys/ioctl.h>
#include <net/if.h>
#endif

int can_socket_open(const char *ifname) {
#ifdef __linux__
    int sock_fd = socket(PF_CAN, SOCK_RAW, CAN_RAW);
    if (sock_fd < 0) {
        perror("CAN socket open: socket");
        return -1;
    }

    struct ifreq ifr;
    memset(&ifr, 0, sizeof(ifr));
    strncpy(ifr.ifr_name, ifname, IFNAMSIZ - 1);
    if (ioctl(sock_fd, SIOCGIFINDEX, &ifr) < 0) {
        perror("CAN socket open: ioctl SIOCGIFINDEX");
        close(sock_fd);
        return -1;
    }

    struct sockaddr_can addr;
    memset(&addr, 0, sizeof(addr));
    addr.can_family = AF_CAN;
    addr.can_ifindex = ifr.ifr_ifindex;

    if (bind(sock_fd, (struct sockaddr *)&addr, sizeof(addr)) < 0) {
        perror("CAN socket open: bind");
        close(sock_fd);
        return -1;
    }

    /* Recv own messages should be off by default to avoid receiving back what we sent */
    int recv_own_msgs = 0;
    if (setsockopt(sock_fd, SOL_CAN_RAW, CAN_RAW_RECV_OWN_MSGS, &recv_own_msgs, sizeof(recv_own_msgs)) < 0) {
        perror("CAN socket open: setsockopt RECV_OWN_MSGS");
    }

    return sock_fd;
#else
    (void)ifname;
    return 100; /* Dummy descriptor for non-Linux */
#endif
}

int can_socket_close(int sock_fd) {
#ifdef __linux__
    if (sock_fd >= 0) {
        return close(sock_fd);
    }
    return 0;
#else
    (void)sock_fd;
    return 0;
#endif
}

int can_send_frame(int sock_fd, uint32_t can_id, const uint8_t *data, uint8_t dlc) {
#ifdef __linux__
    struct can_frame frame;
    memset(&frame, 0, sizeof(frame));
    frame.can_id = can_id;
    frame.can_dlc = dlc;
    if (dlc > 8) {
        dlc = 8;
    }
    memcpy(frame.data, data, dlc);

    ssize_t nbytes = write(sock_fd, &frame, sizeof(struct can_frame));
    if (nbytes != sizeof(struct can_frame)) {
        perror("CAN send frame: write");
        return -1;
    }
    return 0;
#else
    (void)sock_fd;
    (void)can_id;
    (void)data;
    (void)dlc;
    return 0;
#endif
}

int can_recv_frame(int sock_fd, struct can_frame *frame, uint32_t timeout_ms) {
#ifdef __linux__
    struct pollfd pfd;
    pfd.fd = sock_fd;
    pfd.events = POLLIN;

    int ret = poll(&pfd, 1, (int)timeout_ms);
    if (ret < 0) {
        perror("CAN recv frame: poll");
        return -1;
    } else if (ret == 0) {
        /* Timeout */
        return 0;
    }

    if (pfd.revents & POLLIN) {
        ssize_t nbytes = read(sock_fd, frame, sizeof(struct can_frame));
        if (nbytes < 0) {
            perror("CAN recv frame: read");
            return -1;
        }
        return (int)nbytes;
    }
    return 0;
#else
    (void)sock_fd;
    (void)frame;
    /* Sleep to simulate waiting */
    struct timespec ts;
    ts.tv_sec = (time_t)(timeout_ms / 1000);
    ts.tv_nsec = (long)((timeout_ms % 1000) * 1000000);
    nanosleep(&ts, NULL);
    return 0;
#endif
}

void can_set_filter(int sock_fd, uint32_t id, uint32_t mask) {
#ifdef __linux__
    struct can_filter rfilter[1];
    rfilter[0].can_id   = id;
    rfilter[0].can_mask = mask;
    if (setsockopt(sock_fd, SOL_CAN_RAW, CAN_RAW_FILTER, &rfilter, sizeof(rfilter)) < 0) {
        perror("CAN set filter: setsockopt CAN_RAW_FILTER");
    }
#else
    (void)sock_fd;
    (void)id;
    (void)mask;
#endif
}

uint16_t can_compute_crc16(const uint8_t *data, size_t len) {
    uint16_t crc = 0xFFFF;
    for (size_t i = 0; i < len; i++) {
        crc ^= (uint16_t)(data[i] << 8);
        for (int bit = 0; bit < 8; bit++) {
            if (crc & 0x8000) {
                crc = (uint16_t)((crc << 1) ^ 0x1021);
            } else {
                crc = (uint16_t)(crc << 1);
            }
        }
    }
    return crc;
}
