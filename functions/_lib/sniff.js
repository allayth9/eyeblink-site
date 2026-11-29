// What a file really is, from its first bytes (not its name or the type the browser sent): an upload must be what it says.
// fits(bytes, extOrMime) → true when the first bytes (64 are plenty) match the declared kind.
const at = (b, i, ...v) => v.every((x, k) => b[i + k] === x);
const str = (b, i, s) => at(b, i, ...[...s].map(c => c.charCodeAt(0)));
// one word per family of formats
export function sniff(b){
  if (!b || !b.length) return "empty";
  if (at(b, 0, 0xFF, 0xD8, 0xFF)) return "jpeg";
  if (at(b, 0, 0x89, 0x50, 0x4E, 0x47)) return "png";
  if (str(b, 0, "GIF8")) return "gif";
  if (str(b, 0, "RIFF")) return str(b, 8, "WEBP") ? "webp" : str(b, 8, "WAVE") ? "wav" : str(b, 8, "AVI ") ? "avi" : "riff";
  if (["ftyp", "moov", "mdat", "wide", "free", "skip", "pnot"].some(a => str(b, 4, a))) return "isobmff";   // mp4, mov (older cameras start with moov/mdat/wide), m4v, m4a, heic, avif
  if (at(b, 0, 0x1A, 0x45, 0xDF, 0xA3)) return "ebml";          // webm, mkv
  if (str(b, 0, "%PDF")) return "pdf";
  if (str(b, 0, "%!PS") || at(b, 0, 0xC5, 0xD0, 0xD3, 0xC6)) return "ps";
  if (at(b, 0, 0x50, 0x4B, 0x03, 0x04) || at(b, 0, 0x50, 0x4B, 0x05, 0x06)) return "zip";   // zip, docx, xlsx, pptx, drp
  if (str(b, 0, "Rar!")) return "rar";
  if (at(b, 0, 0x37, 0x7A, 0xBC, 0xAF, 0x27, 0x1C)) return "7z";
  if (at(b, 0, 0x1F, 0x8B)) return "gzip";                      // a Premiere project
  if (at(b, 0, 0xD0, 0xCF, 0x11, 0xE0)) return "ole";           // old doc, xls, ppt
  if (str(b, 0, "ID3") || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0 && (b[1] & 0x06) !== 0)) return "mpeg-audio";   // mp3 (also matches adts aac)
  if (b[0] === 0xFF && (b[1] & 0xF6) === 0xF0) return "adts";   // aac
  if (str(b, 0, "FORM")) return "iff";                          // aiff
  if (str(b, 0, "RIFX")) return "rifx";                         // After Effects project
  if (str(b, 0, "fLaC")) return "flac";
  if (str(b, 0, "OggS")) return "ogg";
  if (str(b, 0, "8BPS")) return "psd";
  if (str(b, 0, "II*\0") || str(b, 0, "MM\0*")) return "tiff";
  if (at(b, 0, 0x06, 0x0E, 0x2B, 0x34)) return "mxf";
  if (at(b, 0, 0x00, 0x01, 0x00, 0x00) || str(b, 0, "true") || str(b, 0, "ttcf")) return "ttf";
  if (str(b, 0, "OTTO")) return "otf";
  if (str(b, 0, "wOFF")) return "woff";
  if (str(b, 0, "wOF2")) return "woff2";
  if (str(b, 0, "{\\rtf")) return "rtf";
  // plain text: no NUL and no other control bytes besides tab, line feed, carriage return (UTF-8 above 0x7F is fine)
  for (const x of b) if (x === 0 || (x < 0x20 && x !== 9 && x !== 10 && x !== 13)) return "binary";
  return "text";
}
const TEXT = ["text"];
// declared kind (extension or MIME type) → the families its bytes may belong to
const OK = {
  jpg: ["jpeg"], jpeg: ["jpeg"], png: ["png"], gif: ["gif"], webp: ["webp"], heic: ["isobmff"], heif: ["isobmff"], avif: ["isobmff"],
  tif: ["tiff"], tiff: ["tiff"], psd: ["psd"], svg: TEXT,
  mp4: ["isobmff"], mov: ["isobmff"], m4v: ["isobmff"], quicktime: ["isobmff"], webm: ["ebml"], mxf: ["mxf"], avi: ["avi"],
  mp3: ["mpeg-audio"], mpeg: ["mpeg-audio"], wav: ["wav"], "x-wav": ["wav"], aac: ["adts", "mpeg-audio", "isobmff"], m4a: ["isobmff"],
  aif: ["iff"], aiff: ["iff"], flac: ["flac"], ogg: ["ogg"],
  pdf: ["pdf"], ai: ["pdf", "ps"], eps: ["ps"], doc: ["ole"], xls: ["ole"], ppt: ["ole"], docx: ["zip"], xlsx: ["zip"], pptx: ["zip"],
  zip: ["zip"], "x-zip-compressed": ["zip"], rar: ["rar"], "7z": ["7z"], ttf: ["ttf"], otf: ["otf"], woff: ["woff"], woff2: ["woff2"],
  rtf: ["rtf"], prproj: ["gzip", "text"], aep: ["rifx"], drp: ["zip", "gzip", "binary"],   // drp: a DaVinci project has no fixed signature
  txt: TEXT, plain: TEXT, srt: TEXT, vtt: TEXT, csv: TEXT, json: TEXT,
};
export function fits(bytes, declared){
  const k = String(declared || "").toLowerCase().replace(/^.*[./]/, "").replace(/\+xml$/, "");   // "image/svg+xml" → "svg", "x.mp4" → "mp4"
  const want = OK[k]; if (!want) return false;
  if (want === TEXT && (at(bytes, 0, 0xFF, 0xFE) || at(bytes, 0, 0xFE, 0xFF))) return k !== "svg";   // UTF-16 text (Excel's «Unicode text»)
  const got = sniff(bytes);
  if (got === "text" && k === "svg") return /<svg[\s>]/i.test(new TextDecoder().decode(bytes)) || /^\s*(<\?xml|<!--)/.test(new TextDecoder().decode(bytes));
  return want.includes(got);
}
