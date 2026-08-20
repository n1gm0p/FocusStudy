const TARGET_PX = 300;
const JPEG_QUALITY = 0.82;
const FEED_MAX_WIDTH = 800;
const FEED_JPEG_QUALITY = 0.7;

/** Center-crop a still image to a 300×300 JPEG data URL. */
export function compressImageToAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Choose an image"));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const canvas = document.createElement("canvas");
      canvas.width = TARGET_PX;
      canvas.height = TARGET_PX;
      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Could not process image"));
        return;
      }

      const edge = Math.min(image.width, image.height);
      const sourceX = (image.width - edge) / 2;
      const sourceY = (image.height - edge) / 2;

      context.drawImage(
        image,
        sourceX,
        sourceY,
        edge,
        edge,
        0,
        0,
        TARGET_PX,
        TARGET_PX,
      );

      resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image"));
    };

    image.src = objectUrl;
  });
}

/** Scale a still image to max width 800px as a JPEG data URL. */
export function compressImageToFeedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Choose an image"));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const scale =
        image.width > FEED_MAX_WIDTH ? FEED_MAX_WIDTH / image.width : 1;
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Could not process image"));
        return;
      }

      context.drawImage(image, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", FEED_JPEG_QUALITY));
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image"));
    };

    image.src = objectUrl;
  });
}
