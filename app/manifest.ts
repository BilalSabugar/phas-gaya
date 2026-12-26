import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Phas Gaya", short_name: "Phas Gaya", description: "Check a suspicious message, get help after a fraud, and trap the scammer.",
    id: "/", start_url: "/", scope: "/", display: "standalone", background_color: "#ffc51f", theme_color: "#c8171e",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    share_target: { action: "/share", method: "post", enctype: "multipart/form-data", params: { title: "title", text: "text", url: "url" } },
  };
}
