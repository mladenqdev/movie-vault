import sharp from "sharp";
import { InputError } from "./api";

const MAX_PIXELS = 16_000_000;
export async function validateImage(bytes: Buffer, mime: string) {
  const signature = bytes.subarray(0, 12);
  const format = signature.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ? "jpeg"
    : signature.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? "png"
    : /^GIF8[79]a/.test(signature.toString("ascii")) ? "gif"
    : signature.toString("ascii", 0, 4) === "RIFF" && signature.toString("ascii", 8, 12) === "WEBP" ? "webp" : null;
  if (!format || mime !== `image/${format}`) throw new InputError("Invalid image content or type");
  try {
    const decoder = sharp(bytes, { animated: true, limitInputPixels: MAX_PIXELS, failOn: "warning" });
    const metadata = await decoder.metadata();
    if (!metadata.width || !metadata.height || metadata.width * metadata.height > MAX_PIXELS || metadata.format !== format) throw new Error("Invalid image dimensions");
    // Metadata alone does not validate compressed pixels. Decode all frames.
    await decoder.stats();
  } catch { throw new InputError("Image is corrupt or exceeds the 16 megapixel limit"); }
}
