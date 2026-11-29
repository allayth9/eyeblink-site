// Guards the upload content check: a file is what its first bytes say, not what its name says.
// Run: node dev/test-sniff.mjs  (no dependencies)
import assert from "node:assert/strict";
const { fits, sniff } = await import("../functions/_lib/sniff.js");
const B = (...parts) => Uint8Array.from(parts.flatMap(p => typeof p === "string" ? [...new TextEncoder().encode(p)] : p));
const pad = b => b.slice(0, 64);   // the server reads the first 64 bytes (or fewer, for a short file)

const real = {
  jpg: B([0xFF, 0xD8, 0xFF, 0xE0]), png: B([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A]), gif: B("GIF89a"), webp: B("RIFF", [1, 2, 3, 4], "WEBPVP8 "),
  mp4: B([0, 0, 0, 0x18], "ftypmp42"), mov: B([0, 0, 0, 0x14], "ftypqt  "), "video/quicktime": B([0, 0, 0, 0x14], "ftypqt  "), heic: B([0, 0, 0, 0x18], "ftypheic"),
  webm: B([0x1A, 0x45, 0xDF, 0xA3]), mp3: B("ID3", [4, 0]), wav: B("RIFF", [1, 2, 3, 4], "WAVEfmt "), pdf: B("%PDF-1.7"), ai: B("%PDF-1.5"),
  eps: B("%!PS-Adobe-3.0 EPSF"), docx: B([0x50, 0x4B, 0x03, 0x04]), doc: B([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1]), zip: B([0x50, 0x4B, 0x03, 0x04]),
  rar: B("Rar!", [0x1A, 7]), "7z": B([0x37, 0x7A, 0xBC, 0xAF, 0x27, 0x1C]), psd: B("8BPS"), tiff: B("II*", [0]), flac: B("fLaC"), ogg: B("OggS"),
  aiff: B("FORM", [0, 0, 0, 8], "AIFF"), ttf: B([0, 1, 0, 0]), otf: B("OTTO"), woff2: B("wOF2"), prproj: B([0x1F, 0x8B, 8]), aep: B("RIFX"),
  srt: B("1\n00:00:01,000 --> 00:00:02,000\nمرحبا\n"), "text/plain": B("hello\r\nworld\t!"), svg: B("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
  "image/svg+xml": B("<?xml version='1.0'?><svg></svg>"), aac: B([0xFF, 0xF1, 0x50, 0x80]), "audio/mpeg": B([0xFF, 0xFB, 0x90, 0x64]),
};
Object.assign(real, { "mov ": B([0, 0, 0, 8], "wide", [0, 0, 0, 0], "mdat"), txt: B([0xFF, 0xFE, 0x68, 0, 0x69, 0]), ttf: B("ttcf", [0, 1]), drp: B([0x50, 0x4B, 3, 4]) });
for (const [k, b] of Object.entries(real)) assert.equal(fits(pad(b), k.trim()), true, k + " is accepted as itself");

// disguises: a page, a program or a script under an innocent name
const page = B("<!doctype html><script>alert(1)</script>"), exe = B("MZ", [0x90, 0, 3, 0]), sh = B("#!/bin/sh\nrm -rf /\n");
for (const k of ["jpg", "png", "mp4", "pdf", "zip", "mov", "image/jpeg", "video/mp4", "application/pdf"]) {
  assert.equal(fits(pad(page), k), false, "an html page named ." + k + " is refused");
  assert.equal(fits(pad(exe), k), false, "a program named ." + k + " is refused");
}
assert.equal(fits(pad(real.png), "jpg"), false, "a png named .jpg is refused (it is not what it says)");
assert.equal(fits(pad(exe), "txt"), false, "binary named .txt is refused");
assert.equal(fits(pad(page), "svg"), false, "an html page named .svg is refused");
assert.equal(fits(pad(real.jpg), "exe"), false, "a kind we never take is refused");
assert.equal(fits(new Uint8Array(0), "jpg"), false, "an empty file is refused");
assert.equal(sniff(pad(sh)), "text");   // allowed only where text is (txt, srt, csv…): served as a download, never as a page
console.log("upload content check: ok");
