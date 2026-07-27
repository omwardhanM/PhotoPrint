import { useRef, useState, type FC, type ChangeEvent } from 'react';
import { useAppStore } from '../../app/store';
import type { SourceImage } from '../../shared/types';

export const Upload: FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const addSourceImage = useAppStore((state) => state.addSourceImage);

  const processFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const currentNames = new Set(useAppStore.getState().sourceImages.map(img => img.filename));

    const getUniqueFilename = (originalName: string) => {
      let name = originalName;
      let counter = 1;

      while (currentNames.has(name)) {
        name = `${counter}_${originalName}`;
        counter++;
      }
      currentNames.add(name);
      return name;
    };

    Array.from(files).forEach((file) => {
      const isHeic = file.name.toLowerCase().endsWith('.heic') || file.name.toLowerCase().endsWith('.heif');
      let baseFileName = file.name;
      if (isHeic) {
        baseFileName = file.name.replace(/\.heic$/i, '.jpg').replace(/\.heif$/i, '.jpg');
      }
      const finalName = getUniqueFilename(baseFileName);

      if (isHeic) {
        processHeicFile(file, finalName);
        return;
      }

      if (!file.type.startsWith('image/')) return;

      const url = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        const newImage: SourceImage = {
          id: crypto.randomUUID(),
          url,
          filename: finalName,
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

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    processFiles(event.target.files);
  };

  const processHeicFile = async (file: File, finalName: string) => {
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

      canvas.width = 0;
      canvas.height = 0;

      const url = URL.createObjectURL(blob);
      const newImage: SourceImage = {
        id: crypto.randomUUID(),
        url,
        filename: finalName,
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
    <div 
      className={`relative flex flex-col items-center justify-center p-8 min-h-[160px] rounded-xl border-2 transition-all duration-200 cursor-pointer shadow-sm
        ${isDragging ? 'border-blue-500 bg-blue-500/10' : 'border-dashed border-zinc-700 hover:border-zinc-500 bg-zinc-950'}
      `}
      onClick={() => fileInputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => { e.preventDefault(); setIsDragging(false); processFiles(e.dataTransfer.files); }}
    >
      <input 
        type="file" 
        accept="image/*,.heic,.heif" 
        multiple 
        ref={fileInputRef}
        onChange={handleFileChange} 
        className="hidden"
      />
      
      {isProcessing ? (
        <div className="flex flex-col items-center text-blue-500">
          <svg className="animate-spin w-8 h-8 mb-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-sm font-semibold tracking-wide">Processing Image...</span>
        </div>
      ) : (
        <>
          <div className={`mb-3 transition-colors duration-200 ${isDragging ? 'text-blue-500' : 'text-zinc-400'}`}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
          </div>
          <div className="text-base text-zinc-200 font-semibold mb-1">
            Click or drag image here
          </div>
          <div className="text-xs text-zinc-500 font-medium">
            Supports JPG, PNG, HEIC and more
          </div>
        </>
      )}
    </div>
  );
};
