# ESP32 firmware

Two boards, no extra hardware to buy.

| Board | Sketch | What it does |
|---|---|---|
| ESP32 #1, at site on mains power | `site-watcher` | Heartbeat every minute (gap = power cut or internet down), checks the site camera on the LAN, posts a camera snapshot every 15 minutes. |
| ESP32 #2, at site | `site-beacon` | Bluetooth beacon. The app sees it when marking attendance ("on site" proof). |

## Flash

1. Arduino IDE → Boards Manager → install **esp32 by Espressif** (3.x). Board: **ESP32 Dev Module**.
2. In the web app: **Settings → Site devices → Add board**. Copy the key; it is shown once.
3. `site-watcher`: copy `config.example.h` to `config.h`, fill Wi-Fi, `API_BASE`, `DEVICE_KEY`, camera IP and snapshot URL. `config.h` is git-ignored.
4. Upload. Serial monitor at 115200 should show `heartbeat 200`.
5. **Site status** in the app turns green. If the board goes quiet for 5 minutes, owner and engineer get an alert (needs the `/api/cron/watch` job every 5 minutes, see the main README).

## Camera

Two-way voice and live view stay in the camera's own app (that needs the vendor's cloud and is not something to rebuild).
This app keeps a timeline of snapshots and alerts when the camera drops off the Wi-Fi.
Pick a camera that offers a plain JPEG snapshot URL and RTSP (most ONVIF cameras do). Snapshot with digest auth is not supported by the sketch.
