import { useState, useRef, type FC, type MouseEvent } from 'react';
import type { SourceImage, EditedImage } from '../../shared/types';
import { generateCroppedImage } from './cropImage';
import { useAppStore } from '../../app/store';

interface CropProps {
  sourceImage: SourceImage;
  onCropGenerated?: () => void;
  onNextImage?: () => void;
  onPrevImage?: () => void;
  hasNextImage?: boolean;
  hasPrevImage?: boolean;
}

export const Crop: FC<CropProps> = ({ sourceImage, onCropGenerated, onNextImage, onPrevImage, hasNextImage, hasPrevImage }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [startY, setStartY] = useState(0);
  const [cropBox, setCropBox] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<'standard' | 'us' | 'custom'>('standard');
  const [customWidth, setCustomWidth] = useState<number>(35);
  const [customHeight, setCustomHeight] = useState<number>(45);
  const [customUnit, setCustomUnit] = useState<'mm' | 'in' | 'cm'>('mm');
  
  const containerRef = useRef<HTMLDivElement>(null);
  const addEditedImage = useAppStore(state => state.addEditedImage);
  const addPrintItem = useAppStore(state => state.addPrintItem);
  const removeEditedImage = useAppStore(state => state.removeEditedImage);
  const sourceImages = useAppStore(state => state.sourceImages);
  const editedImages = useAppStore(state => state.editedImages);

  const allCropped = sourceImages.length > 0 && sourceImages.every(img => 
    editedImages.some(ei => ei.sourceImageId === img.id)
  );

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setStartX(x);
    setStartY(y);
    setCropBox({ x, y, width: 0, height: 0 });
    setIsDragging(true);
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const currentX = e.clientX - rect.left;

    let width = currentX - startX;
    let aspectRatio = 1;
    if (selectedPreset === 'us') aspectRatio = 1;
    else if (selectedPreset === 'standard') aspectRatio = 35 / 45;
    else aspectRatio = customWidth / customHeight;
    
    let height = width / aspectRatio;

    setCropBox({
      x: width < 0 ? startX + width : startX,
      y: height < 0 ? startY + height : startY,
      width: Math.abs(width),
      height: Math.abs(height)
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleGenerateCrop = async () => {
    if (cropBox.width === 0 || cropBox.height === 0 || !containerRef.current) return;
    
    setIsProcessing(true);
    try {
      const rect = containerRef.current.getBoundingClientRect();
      const scaleX = sourceImage.width / rect.width;
      const scaleY = sourceImage.height / rect.height;

      const actualCrop = {
        x: cropBox.x * scaleX,
        y: cropBox.y * scaleY,
        width: cropBox.width * scaleX,
        height: cropBox.height * scaleY
      };

      const blob = await generateCroppedImage(sourceImage.url, actualCrop);
      const url = URL.createObjectURL(blob);

      const editedImageId = crypto.randomUUID();
      const targetDimensions = selectedPreset === 'custom' 
          ? { 
              width: customUnit === 'cm' ? customWidth * 10 : customUnit === 'in' ? customWidth * 25.4 : customWidth, 
              height: customUnit === 'cm' ? customHeight * 10 : customUnit === 'in' ? customHeight * 25.4 : customHeight, 
              unit: 'mm' as const 
            }
          : selectedPreset === 'us' 
            ? { width: 51, height: 51, unit: 'mm' as const } 
            : { width: 35, height: 45, unit: 'mm' as const };

      const editedImages = useAppStore.getState().editedImages;
      const printItems = useAppStore.getState().printItems;
      const existingEditedImage = editedImages.find(ei => ei.sourceImageId === sourceImage.id);
      
      let existingCopies = 1;
      
      if (existingEditedImage) {
        const existingPrintItem = printItems.find(pi => pi.editedImageId === existingEditedImage.id);
        if (existingPrintItem) {
          existingCopies = existingPrintItem.copies;
        }
        removeEditedImage(existingEditedImage.id);
      }

      const editedImage: EditedImage = {
        id: editedImageId,
        sourceImageId: sourceImage.id,
        cropArea: {
          x: actualCrop.x,
          y: actualCrop.y,
          width: actualCrop.width,
          height: actualCrop.height
        },
        blob,
        previewUrl: url,
        targetDimensions,
        width: Math.round(actualCrop.width),
        height: Math.round(actualCrop.height),
        mimeType: 'image/jpeg',
        size: blob.size,
      };

      addEditedImage(editedImage);
      
      // AUTO-QUEUE
      addPrintItem({
        id: crypto.randomUUID(),
        editedImageId,
        copies: existingCopies,
        targetDimensions
      });

      onCropGenerated?.();
    } catch (error) {
      console.error("Failed to generate crop", error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col items-center w-full max-w-3xl mx-auto">
      
      {/* CROP SETTINGS */}
      <div className="w-full flex flex-wrap items-center justify-between mb-6 bg-zinc-900 border border-zinc-800 rounded-lg p-2 shadow-sm gap-3">
        <div className="flex bg-zinc-950 p-1 rounded-md border border-zinc-800 w-full sm:w-auto">
          {(['standard', 'us', 'custom'] as const).map(preset => (
            <button
              key={preset}
              onClick={() => setSelectedPreset(preset)}
              className={`flex-1 sm:flex-none px-4 py-2 text-sm font-medium rounded-sm transition-colors ${
                selectedPreset === preset 
                  ? 'bg-zinc-800 text-zinc-100 shadow' 
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
              }`}
            >
              {preset === 'standard' && 'Standard (35x45mm)'}
              {preset === 'us' && 'US (2x2")'}
              {preset === 'custom' && 'Custom Size'}
            </button>
          ))}
        </div>

        {selectedPreset === 'custom' && (
          <div className="flex gap-2 items-center px-1 shrink-0">
            <span className="text-zinc-400 text-sm">W:</span>
            <input 
              type="number" 
              value={customWidth} 
              onChange={(e) => setCustomWidth(Number(e.target.value) || 1)}
              className="w-16 bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-zinc-200 text-sm text-center outline-none focus:border-blue-500"
            />
            <span className="text-zinc-600">×</span>
            <span className="text-zinc-400 text-sm">H:</span>
            <input 
              type="number" 
              value={customHeight} 
              onChange={(e) => setCustomHeight(Number(e.target.value) || 1)}
              className="w-16 bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-zinc-200 text-sm text-center outline-none focus:border-blue-500"
            />
            <select
              value={customUnit}
              onChange={(e) => setCustomUnit(e.target.value as 'mm' | 'in' | 'cm')}
              className="bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-zinc-400 text-sm outline-none focus:border-blue-500 ml-1"
            >
              <option value="mm">mm</option>
              <option value="cm">cm</option>
              <option value="in">inch</option>
            </select>
          </div>
        )}

        <div className="flex gap-2 sm:ml-auto">
          <button 
            disabled={!hasPrevImage} 
            onClick={onPrevImage}
            className="p-2 bg-zinc-950 border border-zinc-800 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 disabled:opacity-30 transition-colors flex items-center justify-center"
            title="Previous Image"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
          </button>
          <button 
            disabled={!hasNextImage} 
            onClick={onNextImage}
            className="p-2 bg-zinc-950 border border-zinc-800 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 disabled:opacity-30 transition-colors flex items-center justify-center"
            title="Next Image"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
        </div>
      </div>

      {/* CANVAS */}
      <div className="w-full flex items-center justify-center bg-zinc-900/50 rounded-lg overflow-hidden border border-zinc-800 shadow-inner" style={{ minHeight: '300px' }}>
        <div 
          ref={containerRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className="relative inline-block cursor-crosshair select-none group"
        >
          <img 
            src={sourceImage.url} 
            alt="Source" 
            draggable={false}
            className="block max-w-full max-h-[60vh] object-contain rounded-md" 
          />
          
          {/* Helper overlay */}
          {cropBox.width === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="bg-zinc-950/80 backdrop-blur text-zinc-200 text-sm px-6 py-3 rounded-full border border-zinc-800 shadow-xl font-medium tracking-wide whitespace-nowrap">
                Click and drag to select crop area
              </div>
            </div>
          )}
          
          {/* The Crop Box */}
          {cropBox.width > 0 && cropBox.height > 0 && (
            <div 
              style={{
                position: 'absolute',
                left: cropBox.x,
                top: cropBox.y,
                width: cropBox.width,
                height: cropBox.height,
              }}
              className="border-2 border-blue-500 bg-blue-500/10 pointer-events-none shadow-[0_0_0_9999px_rgba(0,0,0,0.6)]"
            >
              {/* Simple handles for visibility */}
              <div className="absolute -top-1 -left-1 w-2 h-2 bg-white border border-blue-500"></div>
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-white border border-blue-500"></div>
              <div className="absolute -bottom-1 -left-1 w-2 h-2 bg-white border border-blue-500"></div>
              <div className="absolute -bottom-1 -right-1 w-2 h-2 bg-white border border-blue-500"></div>
            </div>
          )}
        </div>
      </div>

      {/* ACTION BUTTONS */}
      <div className="mt-8 flex justify-center w-full gap-4">
        <button 
          onClick={handleGenerateCrop} 
          disabled={isProcessing || cropBox.width === 0}
          className={`px-8 py-3 rounded-lg text-base font-semibold shadow-lg transition-all duration-200
            ${(isProcessing || cropBox.width === 0) 
              ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' 
              : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-900/50 hover:shadow-blue-500/30'
            }
          `}
        >
          {isProcessing ? 'Processing Image...' : 'Crop & Add to Print Queue'}
        </button>
        <button
          onClick={() => {
            if (!allCropped) {
              alert('Please crop all uploaded photos before generating the PDF.');
            } else {
              document.getElementById('generate-pdf-btn')?.click();
            }
          }}
          className={`px-8 py-3 rounded-lg text-base font-semibold shadow-lg transition-all duration-200
            ${!allCropped 
              ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' 
              : 'bg-zinc-100 text-zinc-900 hover:bg-white hover:shadow-[0_0_20px_rgba(255,255,255,0.15)]'
            }
          `}
          title={!allCropped ? "Crop all uploaded photos first" : "Generate Print Sheet"}
        >
          Generate PDF
        </button>
      </div>
    </div>
  );
};
