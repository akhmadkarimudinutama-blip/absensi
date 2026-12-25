const M='https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13/';
const FILE=['./','index.html','app.js','manifest.json','ikon-192.png','ikon-512.png',M+'dist/face-api.js',
...['tiny_face_detector','face_landmark_68_tiny','face_recognition'].flatMap(n=>[M+`model/${n}_model-weights_manifest.json`,M+`model/${n}_model.bin`])];
self.addEventListener('install',e=>e.waitUntil(caches.open('absensi-v1').then(c=>c.addAll(FILE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))));
