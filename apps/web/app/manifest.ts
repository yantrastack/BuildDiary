import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Site Diary", short_name: "Site Diary", start_url: "/app", display: "standalone", background_color: "#EEF1F6", theme_color: "#1F3A93",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
