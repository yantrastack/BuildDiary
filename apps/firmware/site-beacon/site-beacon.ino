// Site beacon (second ESP32, powered at site). It only advertises over Bluetooth.
// The phone app sees it when marking attendance, so "on site" is proof by being near the beacon, not just GPS.
// Arduino IDE: board "ESP32 Dev Module", core esp32 by Espressif 3.x. Change BEACON_NAME only if you also change it in the app.
#include <BLEDevice.h>
#include <BLEAdvertising.h>

#define BEACON_NAME "SiteDiary-Beacon"

void setup() {
  BLEDevice::init(BEACON_NAME);
  BLEAdvertising* adv = BLEDevice::getAdvertising();
  BLEAdvertisementData data;
  data.setName(BEACON_NAME);
  data.setFlags(0x06);
  adv->setAdvertisementData(data);
  adv->setMinInterval(0x320);  // 500 ms: low power, still found within a few seconds
  adv->setMaxInterval(0x640);
  adv->start();
}

void loop() { delay(10000); }
