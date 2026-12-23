import assert from "node:assert/strict";
import test from "node:test";
import { cleanPhotos, MAX_PHOTOS, sharedPhotos, splitReply } from "./personaPhotos.js";

const sofa = { url: "https://example.com/a.jpg", name: "Blue sofa", type: "image" };
const tour = { url: "https://example.com/b.mp4", name: "Shop tour", type: "video" };

test("the assistant gets no photos while the switch is off", () => {
  assert.deepEqual(sharedPhotos({ shareImage: false, images: [sofa] }), []);
  assert.deepEqual(sharedPhotos({ images: [sofa] }), []);
  assert.deepEqual(sharedPhotos({ shareImage: true, images: [sofa, tour] }), [sofa, tour]);
  assert.deepEqual(sharedPhotos(undefined), []);
});

test("saved photos are cleaned, and old URL-only ones still work", () => {
  assert.deepEqual(cleanPhotos([sofa.url, "javascript:alert(1)", null, { name: "no url" }]), [
    { url: sofa.url, name: "", type: "image" },
  ]);
  assert.equal(cleanPhotos(Array(20).fill(sofa)).length, MAX_PHOTOS);
  assert.equal(cleanPhotos([{ ...sofa, name: " Blue\n sofa " }])[0].name, "Blue sofa");
});

test("photo tags become photos and never show up in the text", () => {
  assert.deepEqual(splitReply("Here it is: [SHARE_IMAGE:0] Nice? [SHARE_IMAGE:0]", [sofa, tour]), {
    content: "Here it is: Nice?",
    images: [sofa],
  });
  assert.deepEqual(splitReply("[SHARE_IMAGE:1]", [sofa, tour]), { content: "", images: [tour] });
  assert.deepEqual(splitReply("Sorry [SHARE_IMAGE:7]", [sofa]), { content: "Sorry", images: [] });
});
