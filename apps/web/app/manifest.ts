import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { id: "/app", name: "Site Diary", short_name: "Site Diary", start_url: "/app", scope: "/", display: "standalone", background_color: "#EEF1F6", theme_color: "#1F3A93",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }, { src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
    shortcuts: [{ name: "Daily update", url: "/app/daily/new" }, { name: "Attendance", url: "/app/workers" }, { name: "Add photo or bill", url: "/app/add" }] };
}
