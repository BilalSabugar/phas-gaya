// Catches text shared from other apps and keeps it on the device.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "POST" || url.origin !== self.location.origin || url.pathname !== "/share") return;
  e.respondWith((async () => {
    const f = await e.request.formData();
    const text = ["title", "text", "url"].map((k) => f.get(k)).filter((v) => typeof v === "string" && v).join("\n").slice(0, 5000);
    const box = await caches.open("shared");
    await box.put("/shared-text", new Response(text));
    return Response.redirect("/?shared=1", 303);
  })());
});
