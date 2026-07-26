import { useRef, useState, type FC, type ChangeEvent } from 'react';
import { useAppStore } from '../../app/store';
import type { SourceImage } from '../../shared/types';

export const Upload: FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const addSourceImage = useAppStore((state) => state.addSourceImage);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    // Process each selected file
    Array.from(files).forEach((file) => {
      const isHeic = file.name.toLowerCase().endsWith('.heic') || file.name.toLowerCase().endsWith('.heif');
      
      if (isHeic) {
        processHeicFile(file);
        return;
      }

      // Basic validation
      if (!file.type.startsWith('image/')) return;

      const url = URL.createObjectURL(file);
      const img = new Image();
      
      img.onload = () => {
        const newImage: SourceImage = {
          id: crypto.randomUUID(),
          url,
          filename: file.name,
          width: img.width,
          height: img.height,
          mimeType: file.type,
          size: file.size,
        };
        addSourceImage(newImage);
      };
      
      img.onerror = () => {
        URL.revokeObjectURL(url);
        console.error("Failed to load image metadata for", file.name);
      };
      
      img.src = url;
    });

    // Reset input so the same file can be selected again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const processHeicFile = async (file: File) => {
    setIsProcessing(true);
    try {
      const buffer = await file.arrayBuffer();
      const worker = new Worker(new URL('./heicWorker.ts', import.meta.url), { type: 'module' });
      
      const imageData = await new Promise<ImageData>((resolve, reject) => {
        worker.onmessage = (e) => {
          if (e.data.success) {
            resolve(e.data.imageData);
          } else {
            reject(new Error(e.data.error));
          }
          worker.terminate();
        };
        worker.onerror = (e) => {
          reject(e);
          worker.terminate();
        };
        worker.postMessage({ buffer });
      });

      const canvas = document.createElement('canvas');
      canvas.width = imageData.width;
      canvas.height = imageData.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("Could not get canvas context");
      
      ctx.putImageData(imageData, 0, 0);
      
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => {
          if (b) resolve(b);
          else reject(new Error("Canvas toBlob failed"));
        }, 'image/jpeg', 0.95);
      });
      
      // Cleanup GPU memory
      canvas.width = 0;
      canvas.height = 0;

      const url = URL.createObjectURL(blob);
      const newImage: SourceImage = {
        id: crypto.randomUUID(),
        url,
        filename: file.name.replace(/\.heic$/i, '.jpg').replace(/\.heif$/i, '.jpg'),
        width: imageData.width,
        height: imageData.height,
        mimeType: 'image/jpeg',
        size: blob.size,
      };
      
      addSourceImage(newImage);
    } catch (err) {
      console.error("Failed to process HEIC image", err);
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div style={{ border: '1px solid #444', borderRadius: '8px', padding: '20px', marginBottom: '30px', background: '#222' }}>
      <h2 style={{ fontSize: '1.2rem', marginBottom: '15px' }}>Upload Feature (Logic Test)</h2>
      {isProcessing && <p style={{ color: '#ffa500', marginBottom: '15px' }}>Processing HEIC image... (this may take a few seconds)</p>}
      <input 
        type="file" 
        accept="image/*,.heic,.heif" 
        multiple 
        ref={fileInputRef}
        onChange={handleFileChange} 
      />
    </div>
  );
};
