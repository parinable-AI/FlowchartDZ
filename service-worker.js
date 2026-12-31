
const CACHE_NAME = "flowchart-dz-v17";

const FILES_TO_CACHE = [
    "./",
    "./index.html",
    "./css/style.css",
    "./js/app.js",
    "./js/i18n.js",
    "./js/interpreter.js",
    "./js/algorithm.js",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png",
    "./fonts/plex-arabic-400.woff2",
    "./fonts/plex-arabic-600.woff2",
    "./fonts/plex-arabic-700.woff2",
    "./fonts/plex-latin-400.woff2",
    "./fonts/plex-latin-600.woff2",
    "./fonts/plex-latin-700.woff2"
];

// تثبيت وتخزين ملفات التطبيق
self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            // نحمّل النسخ الجديدة من الخادم لا من ذاكرة المتصفح
            return cache.addAll(FILES_TO_CACHE.map(url => new Request(url, { cache: "reload" })));
        })
    );

    self.skipWaiting();
});

// تفعيل النسخة الجديدة
self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys
                    .filter(key => key.startsWith("flowchart-dz-") && key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            );
        })
    );

    self.clients.claim();
});

// العمل دون إنترنت
self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    event.respondWith(
        caches.match(event.request).then(cached => {
            return cached || fetch(event.request);
        })
    );
});
