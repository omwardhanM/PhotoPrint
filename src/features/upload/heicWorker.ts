import heicDecode from 'heic-decode';

self.onmessage = async (e: MessageEvent) => {
  const { buffer } = e.data;
  
  try {
    const uint8Array = new Uint8Array(buffer);
    const { width, height, data } = await heicDecode({ buffer: uint8Array });
    
    // heic-decode returns a flat Uint8Array (RGBA)
    // ImageData requires a Uint8ClampedArray
    const clampedData = new Uint8ClampedArray(data);
    const imageData = new ImageData(clampedData, width, height);
    
    self.postMessage({ success: true, imageData });
  } catch (error) {
    self.postMessage({ 
      success: false, 
      error: error instanceof Error ? error.message : "Failed to decode HEIC file" 
    });
  }
};
