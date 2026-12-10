// Site watcher (ESP32 on mains power at site, no battery).
// Every minute: heartbeat to the app -> the app knows power + internet are up; a gap = power cut or net down.
// It also checks the camera answers on the LAN, and every 15 minutes posts a camera snapshot.
// Arduino IDE: board "ESP32 Dev Module", core esp32 by Espressif 3.x. No extra libraries.
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include "config.h"

uint32_t lastBeat = 0, lastSnap = 0;

bool cameraUp() {
  if (strlen(CAMERA_IP) == 0) return false;
  WiFiClient c;
  bool ok = c.connect(CAMERA_IP, CAMERA_PORT, 2000);
  c.stop();
  return ok;
}

void beat() {
  WiFiClientSecure tls;
  tls.setInsecure();  // shortcut: no certificate pinning; pin the Vercel root CA if the board ever sits on an untrusted network
  HTTPClient http;
  http.begin(tls, String(API_BASE) + "/api/v1/devices/heartbeat");
  http.addHeader("Authorization", String("Device ") + DEVICE_KEY);
  http.addHeader("Content-Type", "application/json");
  String cam = strlen(CAMERA_IP) ? (cameraUp() ? "\"up\"" : "\"down\"") : "null";
  String body = String("{\"uptimeS\":") + (millis() / 1000) + ",\"camera\":" + cam + ",\"rssi\":" + WiFi.RSSI() + "}";
  int code = http.POST(body);
  Serial.printf("heartbeat %d\n", code);
  http.end();
}

void snapshot() {
  if (strlen(CAMERA_IP) == 0) return;
  HTTPClient cam;
  cam.begin(SNAPSHOT_URL);
  if (strlen(CAMERA_USER)) cam.setAuthorization(CAMERA_USER, CAMERA_PASS);  // shortcut: basic auth only; cameras that need digest auth need a proxy or the camera's own cloud
  int code = cam.GET();
  int len = cam.getSize();
  if (code != 200 || len <= 0 || len > 3 * 1024 * 1024) { Serial.printf("snapshot get %d len %d\n", code, len); cam.end(); return; }
  uint8_t* buf = (uint8_t*)ps_malloc(len);
  if (!buf) buf = (uint8_t*)malloc(len);
  if (!buf) { Serial.println("no memory for snapshot"); cam.end(); return; }
  WiFiClient* s = cam.getStreamPtr();
  int got = 0;
  uint32_t until = millis() + 10000;
  while (got < len && millis() < until) { int n = s->read(buf + got, len - got); if (n > 0) got += n; else delay(5); }
  cam.end();
  if (got == len) {
    WiFiClientSecure tls;
    tls.setInsecure();
    HTTPClient up;
    up.begin(tls, String(API_BASE) + "/api/v1/devices/snapshot");
    up.addHeader("Authorization", String("Device ") + DEVICE_KEY);
    up.addHeader("Content-Type", "image/jpeg");
    Serial.printf("snapshot post %d\n", up.POST(buf, len));
    up.end();
  }
  free(buf);
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    static uint32_t since = millis();
    if (millis() - since > 120000) ESP.restart();  // Wi-Fi router may have rebooted after a power cut
    delay(500);
    return;
  }
  uint32_t now = millis();
  if (lastBeat == 0 || now - lastBeat >= HEARTBEAT_S * 1000UL) { lastBeat = now; beat(); }
  if (lastSnap == 0 || now - lastSnap >= SNAPSHOT_MIN * 60000UL) { lastSnap = now; snapshot(); }
  delay(200);
}
