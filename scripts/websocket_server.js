const http = require("http");
const fs = require("fs");
const path = require("path");

// Standalone minimal WebSocket server implementation to avoid external dependencies
// This allows the demo to run natively on Windows/Linux out of the box without compiling native add-ons.
const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("SVHM WebSocket Server is online.\n");
});

const clients = new Set();
let mockTelemetryInterval = null;

// Simple WebSocket handshake parser
server.on("upgrade", (req, socket, head) => {
  if (req.headers["upgrade"] !== "websocket") {
    socket.destroy();
    return;
  }

  const key = req.headers["sec-websocket-key"];
  const acceptKey = require("crypto")
    .createHash("sha1")
    .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11", "binary")
    .digest("base64");

  const headers = [
    "HTTP/1.1 101 Switching Protocols",
    "Upgrade: websocket",
    "Connection: Upgrade",
    `Sec-WebSocket-Accept: ${acceptKey}`
  ];

  socket.write(headers.join("\r\n") + "\r\n\r\n");
  clients.add(socket);
  console.log(`[WS] Client connected. Active clients: ${clients.size}`);

  socket.on("data", (buffer) => {
    // Basic WebSocket frame decoder
    const firstByte = buffer[0];
    const isFinalFrame = (firstByte & 0x80) !== 0;
    const opCode = firstByte & 0x0F;

    if (opCode === 0x08) {
      // Close frame
      clients.delete(socket);
      console.log(`[WS] Client closed connection.`);
      return;
    }

    if (opCode !== 0x01) return; // Text only

    const secondByte = buffer[1];
    const isMasked = (secondByte & 0x80) !== 0;
    let payloadLen = secondByte & 0x7F;
    let offset = 2;

    if (payloadLen === 126) {
      payloadLen = buffer.readUInt16BE(2);
      offset = 4;
    } else if (payloadLen === 127) {
      // Not handling >65KB payloads
      return;
    }

    let masks;
    if (isMasked) {
      masks = buffer.slice(offset, offset + 4);
      offset += 4;
    }

    const payload = buffer.slice(offset, offset + payloadLen);
    let decoded = "";

    if (isMasked) {
      for (let i = 0; i < payload.length; i++) {
        decoded += String.fromCharCode(payload[i] ^ masks[i % 4]);
      }
    } else {
      decoded = payload.toString("utf8");
    }

    try {
      const msg = JSON.parse(decoded);
      console.log(`[WS] Received message:`, msg);

      // Handle direct commands (e.g. fault injections)
      if (msg.type === "INJECT_FAULT") {
        // Write fault state to IPC file (/tmp/ecu_faults.bin)
        const faultFile = "/tmp/ecu_faults.bin";
        try {
          fs.writeFileSync(faultFile, JSON.stringify({ activeFaults: msg.activeFaults }));
          console.log(`[WS] Wrote faults state to ${faultFile}`);
        } catch (e) {
          // Fallback if /tmp does not exist (Windows compatibility)
          console.log(`[WS] Skipped writing faults to /tmp on Windows environment.`);
        }
        
        // Echo back to all clients
        broadcast({ type: "FAULT_UPDATE", activeFaults: msg.activeFaults });
      }
    } catch (e) {
      console.error("[WS] Failed to decode JSON message", e);
    }
  });

  socket.on("close", () => {
    clients.delete(socket);
    console.log(`[WS] Client disconnected.`);
  });

  socket.on("error", (err) => {
    clients.delete(socket);
    console.error(`[WS] Socket error:`, err);
  });
});

function broadcast(obj) {
  const payload = JSON.stringify(obj);
  const payLen = Buffer.byteLength(payload);
  let header;

  if (payLen <= 125) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // Final text frame
    header[1] = payLen;
  } else if (payLen <= 65535) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(payLen, 2);
  } else {
    return; // Over limit
  }

  const frame = Buffer.concat([header, Buffer.from(payload)]);

  for (const client of clients) {
    try {
      client.write(frame);
    } catch (e) {
      clients.delete(client);
    }
  }
}

// Periodically broadcast system logs and telemetry heartbeat frames
function startTelemetryTick() {
  if (mockTelemetryInterval) clearInterval(mockTelemetryInterval);
  
  mockTelemetryInterval = setInterval(() => {
    if (clients.size === 0) return;

    // Simulate CAN network traffic flow packets
    const canFrames = [
      { id: "0x180", src: "BRAKE_ECU (0x10)", payload: "96 5F 14 00 00 A1 B2 C3", status: "OK" },
      { id: "0x280", src: "ABS_ECU (0x20)", payload: "00 00 00 45 C2 98 A1 E3", status: "OK" },
      { id: "0x380", src: "AIRBAG_ECU (0x30)", payload: "08 00 A2 B3 C4 00 00 00", status: "OK" },
      { id: "0x480", src: "ENGINE_ECU (0x40)", payload: "2E 55 12 00 00 98 DE F2", status: "OK" },
      { id: "0x580", src: "FUEL_ECU (0x50)", payload: "4B 12 00 00 00 00 00 00", status: "OK" },
      { id: "0x680", src: "BATTERY_ECU (0x60)", payload: "50 8E 19 00 00 45 A6 C2", status: "OK" }
    ];

    const randomFrame = canFrames[Math.floor(Math.random() * canFrames.length)];
    const timeStr = new Date().toLocaleTimeString([], { hour12: false }) + 
      `.${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`;

    broadcast({
      type: "CAN_BUS_HEARTBEAT",
      timestamp: timeStr,
      frame: {
        timestamp: timeStr,
        id: randomFrame.id,
        src: randomFrame.src,
        dest: "0x70",
        payload: randomFrame.payload,
        status: randomFrame.status
      }
    });
  }, 1000);
}

server.listen(4000, () => {
  console.log("[SERVER] SVHM Diagnostics WebSocket gateway running on port 4000");
  startTelemetryTick();
});
