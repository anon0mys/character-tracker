/** Longest edge photos are shrunk to before upload: legible, and cheap to send. */
const MAX_EDGE = 2000;
const JPEG_QUALITY = 0.85;

/** A phone photo as a JPEG no bigger than MAX_EDGE, upright per its EXIF. */
const shrink = async (file: File): Promise<Blob> => {
  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
    );
    return blob ?? file;
  } catch {
    return file; // a format the browser can't decode: let the server judge it
  }
};

export default shrink;
