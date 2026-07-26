interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export async function generateCroppedImage(imageUrl: string, crop: CropArea): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error("Could not get canvas context"));
        return;
      }

      // Ensure we don't try to crop outside the image bounds
      const safeX = Math.max(0, crop.x);
      const safeY = Math.max(0, crop.y);
      const safeWidth = Math.min(img.width - safeX, crop.width);
      const safeHeight = Math.min(img.height - safeY, crop.height);

      if (safeWidth <= 0 || safeHeight <= 0) {
        reject(new Error("Invalid crop dimensions"));
        return;
      }

      canvas.width = safeWidth;
      canvas.height = safeHeight;

      ctx.drawImage(
        img,
        safeX, safeY, safeWidth, safeHeight, // Source coordinates
        0, 0, safeWidth, safeHeight          // Destination coordinates on canvas
      );

      canvas.toBlob((blob) => {
        // Release canvas GPU memory
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) {
          reject(new Error("Canvas toBlob failed"));
          return;
        }
        resolve(blob);
      }, 'image/jpeg', 0.95);
    };

    img.onerror = () => {
      reject(new Error("Failed to load image for cropping"));
    };

    img.src = imageUrl;
  });
}
