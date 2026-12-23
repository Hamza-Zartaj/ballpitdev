export const MAX_PHOTOS = 8;

/** Photos are saved as { url, name, type }. Older personas saved only the URL. */
export const cleanPhotos = (photos) =>
  (Array.isArray(photos) ? photos : [])
    .map((photo) => (typeof photo === "string" ? { url: photo } : photo ?? {}))
    .filter(({ url }) => typeof url === "string" && url.length <= 2000 && /^https?:\/\//.test(url))
    .slice(0, MAX_PHOTOS)
    .map(({ url, name, type }) => ({
      url,
      name: String(name ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
      type: type === "video" ? "video" : "image",
    }));

/** What the assistant may send: nothing at all while the host's switch is off. */
export const sharedPhotos = (persona) => (persona?.shareImage === true ? cleanPhotos(persona.images) : []);

/** Takes the [SHARE_IMAGE:N] tags out of a reply and returns the photos they point to. */
export const splitReply = (text, photos) => {
  const wanted = new Set([...text.matchAll(/\[SHARE_IMAGE:(\d+)\]/g)].map((match) => photos[match[1]]));
  wanted.delete(undefined);
  return {
    content: text.replace(/[ \t]*\[SHARE_IMAGE:\d+\]/g, "").trim(),
    images: [...wanted],
  };
};
