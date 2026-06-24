FROM ubuntu:22.04

# Avoid prompt during installations
ENV DEBIAN_FRONTEND=noninteractive

# Install dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    cmake \
    ninja-build \
    can-utils \
    gdb \
    valgrind \
    cppcheck \
    clang \
    clang-format \
    python3 \
    python3-pip \
    iproute2 \
    libssl-dev \
    && rm -rf /var/lib/apt/lists/*

# Install ceedling (Unity test suite helper)
RUN pip3 install ceedling

WORKDIR /workspace

# Copy files
COPY . .

# Build project
RUN mkdir build && cd build && cmake .. -G Ninja && ninja

CMD ["/bin/bash"]
