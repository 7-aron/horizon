// Keeps Horizon on the phone, so it opens at once and works with no connection.
// Becomes sw.js in the home-screen copy, where site.mjs fills in every file and its fingerprint.
const FILES = {
 "assets/AlbertSans_400Regular.ttf": "53a8cd67becf52f4",
 "assets/AlbertSans_500Medium.ttf": "f319706ff233d434",
 "assets/AlbertSans_600SemiBold.ttf": "4f073e442d4164c1",
 "assets/back-icon-mask.png": "9adb8c5efca932e2",
 "assets/back-icon.png": "84cf5eb3b20250f6",
 "assets/clear-icon.png": "d03a5cd7a66ef10c",
 "assets/close-icon.png": "b1bc1810ca23e2c3",
 "assets/course/alone.jpg": "f8dc2d9a5e9072fd",
 "assets/course/alone.mp3": "b85af148f93733cd",
 "assets/course/arrive.jpg": "14b033e41079437a",
 "assets/course/arrive.mp3": "dede714f863f9b7e",
 "assets/course/body.jpg": "42702d5655df0f26",
 "assets/course/body.mp3": "f940940b5b304e36",
 "assets/course/breath.jpg": "6e4a8ea8955036d9",
 "assets/course/breath.mp3": "11b419ac4be90c22",
 "assets/course/listen.jpg": "4fb8826537d73de8",
 "assets/course/listen.mp3": "7126745f556948f3",
 "assets/course/room.jpg": "fa0f407b2e9155b7",
 "assets/course/room.mp3": "5fc03f7c3b9b0fb3",
 "assets/course/wander.jpg": "c81b67dc29c86c66",
 "assets/course/wander.mp3": "63db5faf0cf6153a",
 "assets/mark.png": "7e99aacb909df5e4",
 "assets/mood/clear.jpg": "febdb35b056c44af",
 "assets/mood/fair.jpg": "2ff97af7aeca0e07",
 "assets/mood/grey.jpg": "adf5c1dd58a641af",
 "assets/mood/rain.jpg": "1291db1e6a89da99",
 "assets/mood/storm.jpg": "bbec7e1cdf6a191f",
 "assets/scenes/cloud.jpg": "a9e97ab8ff3f0524",
 "assets/scenes/dawn.jpg": "e379abc5fa6ebf7d",
 "assets/scenes/moon.jpg": "546cab2b068f9f5e",
 "assets/scenes/noon.jpg": "45ccab25f504416a",
 "assets/scenes/still.jpg": "01cc4701c4edf58d",
 "assets/scenes/tide.jpg": "875fc4f46ce86ad0",
 "assets/search-icon.png": "5d075e0c287c4f44",
 "assets/sleep/brook.jpg": "d07b4758f7c13bf5",
 "assets/sleep/camp.jpg": "d72233db6166166e",
 "assets/sleep/deep.jpg": "e3bdc40abc6d1d19",
 "assets/sleep/ferry.jpg": "e556d6f0f5dd8135",
 "assets/sleep/gale.jpg": "9ad9a1d0b129fb24",
 "assets/sleep/hut.jpg": "949fede546176b8b",
 "assets/sleep/night.jpg": "2dea0c53e9c71a10",
 "assets/sleep/river.jpg": "43794d67ae7fed3c",
 "assets/sleep/roof.jpg": "9f5a2c18b40984c8",
 "assets/sleep/tide.jpg": "3c65131fe522dd57",
 "assets/sounds/crickets.mp3": "b9f24cc44dfb4946",
 "assets/sounds/fire.mp3": "029705adfe67a54b",
 "assets/sounds/rain.mp3": "e5eeac51723c6cd5",
 "assets/sounds/stream.mp3": "2b28da3a45345809",
 "assets/sounds/waves.mp3": "be156c716d33fe0e",
 "assets/sounds/wind.mp3": "56a635914ae0b13c",
 "assets/stories/ferry.mp3": "b06f73e3e1db13b9",
 "assets/stories/hut.mp3": "0a2b2e00906929c7",
 "assets/stories/river.mp3": "32c61ec780b3b51d",
 "canvaskit.wasm": "eb68c7a7f602d8cb",
 "index.html": "6d004239b55cda56",
 "js/app.js": "0de14dc256e96af4"
};
const HOME = self.registration.scope;
/** The voices: long, and not needed to open. Fetched once everything else is in. */
const LATER = /^assets\/(stories|course)\/.*\.mp3$/;
const store = caches.open('horizon');
// Kept under its fingerprint: two versions can sit side by side, and what has not changed is never fetched twice.
const keyOf = (path) => `${HOME}${path}?v=${FILES[path]}`;

async function bring(path) {
  const got = await fetch(HOME + path, { cache: 'no-cache' });
  if (!got.ok) throw new Error(`${path}: ${got.status}`);
  const body = await got.arrayBuffer();
  const print = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
  const file = new Response(body, { headers: { 'Content-Type': got.headers.get('Content-Type') || 'application/octet-stream' } });
  // Just after an update a server can still hand out the old file. Keeping that would mix two versions for good.
  if (print !== FILES[path]) throw Object.assign(new Error(`${path} is not the one expected`), { file });
  await (await store).put(keyOf(path), file.clone());
  return file;
}
const have = async (path) => (await store).match(keyOf(path));
const keep = async (path) => { if (!(await have(path))) await bring(path); };

async function give(path) {
  const kept = await have(path);
  if (kept) return kept;
  try {
    return await bring(path);
  } catch (e) {
    if (e.file) return e.file;
    throw e;
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all(Object.keys(FILES).filter((p) => !LATER.test(p)).map(keep)));
});

// A new version waits until the app has been closed, so nothing changes under you mid-breath.
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const at = await store;
    const wanted = new Set(Object.keys(FILES).map(keyOf));
    await Promise.all((await at.keys()).filter((k) => !wanted.has(k.url)).map((k) => at.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data !== 'the rest') return;
  e.waitUntil((async () => {
    for (const path of Object.keys(FILES)) await keep(path).catch(() => {});
  })());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(HOME)) return;
  const asked = e.request.url.slice(HOME.length).replace(/[?#].*/, '');
  const path = e.request.mode === 'navigate' ? 'index.html' : asked;
  if (path in FILES) e.respondWith(give(path));
});
