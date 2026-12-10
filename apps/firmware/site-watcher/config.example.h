// Copy to config.h (not committed) and fill in.
#define WIFI_SSID     "site-wifi"
#define WIFI_PASS     "password"
#define API_BASE      "https://your-app.vercel.app"   // no trailing slash
#define DEVICE_KEY    "sd_..."                        // Settings -> Site devices -> Add board (shown once)

// The site camera on the same Wi-Fi. Leave CAMERA_IP empty if there is no camera yet.
#define CAMERA_IP     "192.168.1.50"
#define CAMERA_PORT   554                             // RTSP port: if it answers, the camera is up
// A still-image URL the camera serves (check its manual; often /snapshot.jpg, /cgi-bin/snapshot.cgi or /ISAPI/Streaming/channels/101/picture).
#define SNAPSHOT_URL  "http://192.168.1.50/snapshot.jpg"
#define CAMERA_USER   "admin"
#define CAMERA_PASS   ""

#define HEARTBEAT_S   60
#define SNAPSHOT_MIN  15
