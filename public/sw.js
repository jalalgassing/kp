// Service worker PEMBERSIH (sementara). PWA sudah dihapus dari proyek ini.
// File ini membuat browser yang masih menyimpan service worker lama
// menghapus cache-nya lalu mematikan dirinya sendiri.
// Boleh dihapus setelah beberapa minggu / setelah semua perangkat sudah dibuka ulang.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: "window" });
      clients.forEach((c) => c.navigate(c.url));
    })()
  );
});
