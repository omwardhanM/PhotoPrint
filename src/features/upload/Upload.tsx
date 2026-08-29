import { useRef, useState, type FC, type ChangeEvent } from 'react';
import { useAppStore } from '../../app/store';
import { triggerHaptic, generateId } from '../../shared/utils';
import type { SourceImage } from '../../shared/types';
import { UploadCloud, Loader2 } from 'lucide-react';

export const Upload: FC<{ className?: string }> = ({ className = '' }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const addSourceImage = useAppStore((state) => state.addSourceImage);

  const processFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    
    triggerHaptic(15);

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
          id: generateId(),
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
        id: generateId(),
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
      className={`relative flex flex-col items-center justify-center p-8 min-h-[160px] rounded-xl border-2 transition-all duration-300 cursor-pointer shadow-sm group tactile-recessed
        ${isDragging ? 'border-accent bg-accent/10 glow-accent' : 'border-dashed border-zinc-700/60 hover:border-zinc-500/60 hover:bg-black/60 bg-black/40'}
        ${className}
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
        <div className="flex flex-col items-center text-accent">
          <Loader2 className="w-8 h-8 mb-3 animate-spin opacity-80" strokeWidth={2} />
          <span className="text-sm font-semibold tracking-wide">Processing Image...</span>
        </div>
      ) : (
        <>
          <div className={`mb-3 transition-all duration-300 transform group-hover:-translate-y-1 ${isDragging ? 'text-accent scale-110' : 'text-zinc-500 group-hover:text-zinc-400'}`}>
            <UploadCloud size={36} strokeWidth={1.5} />
          </div>
          <div className={`text-base font-semibold mb-1 transition-colors ${isDragging ? 'text-accent' : 'text-zinc-200'}`}>
            Click or drag image here
          </div>
          <div className="text-xs text-zinc-500 font-medium tracking-wide">
            Supports JPG, PNG, HEIC and more
          </div>
        </>
      )}
    </div>
  );
};
