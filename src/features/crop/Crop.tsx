import { useState, useRef, useMemo, type FC, type PointerEvent } from 'react';
import type { SourceImage, EditedImage } from '../../shared/types';
import { generateCroppedImage } from './cropImage';
import { useAppStore } from '../../app/store';
import { generateId, triggerHaptic } from '../../shared/utils';
import { ChevronLeft, ChevronRight, FileText, Loader2, Crop as CropIcon } from 'lucide-react';

interface CropProps {
  sourceImage: SourceImage;
  onCropGenerated?: () => void;
  onNextImage?: () => void;
  onPrevImage?: () => void;
  hasNextImage?: boolean;
  hasPrevImage?: boolean;
}

function toMm(value: number, unit: 'mm' | 'in' | 'cm'): number {
  if (unit === 'cm') return value * 10;
  if (unit === 'in') return value * 25.4;
  return value;
}

export const Crop: FC<CropProps> = ({ sourceImage, onCropGenerated, onNextImage, onPrevImage, hasNextImage, hasPrevImage }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [resizeHandle, setResizeHandle] = useState<'nw' | 'ne' | 'sw' | 'se' | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [initialBox, setInitialBox] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [startX, setStartX] = useState(0);
  const [startY, setStartY] = useState(0);
  const [cropBox, setCropBox] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<'standard' | 'us' | 'custom'>('standard');
  const [customWidth, setCustomWidth] = useState<number>(35);
  const [customHeight, setCustomHeight] = useState<number>(45);
  const [customUnit, setCustomUnit] = useState<'mm' | 'in' | 'cm'>('mm');
  
  const containerRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);

  const addEditedImage = useAppStore(state => state.addEditedImage);
  const addPrintItem = useAppStore(state => state.addPrintItem);
  const removeEditedImage = useAppStore(state => state.removeEditedImage);
  const sourceImages = useAppStore(state => state.sourceImages);
  const editedImages = useAppStore(state => state.editedImages);

  const getAspectRatio = (): number => {
    if (selectedPreset === 'standard') return 35 / 45;
    if (selectedPreset === 'us') return 1;
    return customWidth / customHeight;
  };

  const allCropped = useMemo(() => {
    return sourceImages.length > 0 && sourceImages.every(img => 
      editedImages.some(ei => ei.sourceImageId === img.id)
    );
  }, [sourceImages, editedImages]);

  const handleMouseDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    if (activePointerId.current !== null && e.pointerId !== activePointerId.current) return;
    activePointerId.current = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}

    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    if (
      cropBox.width > 0 &&
      x >= cropBox.x && x <= cropBox.x + cropBox.width &&
      y >= cropBox.y && y <= cropBox.y + cropBox.height
    ) {
      setIsMoving(true);
      setDragOffset({ x: x - cropBox.x, y: y - cropBox.y });
    } else {
      setStartX(x);
      setStartY(y);
      setCropBox({ x, y, width: 0, height: 0 });
      setIsDragging(true);
    }
  };

  const handleResizeStart = (e: PointerEvent<HTMLDivElement>, handle: 'nw' | 'ne' | 'sw' | 'se') => {
    e.stopPropagation();
    if (!containerRef.current) return;
    if (activePointerId.current !== null && e.pointerId !== activePointerId.current) return;
    activePointerId.current = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}

    const rect = containerRef.current.getBoundingClientRect();
    setStartX(e.clientX - rect.left);
    setStartY(e.clientY - rect.top);
    setIsResizing(true);
    setResizeHandle(handle);
    setInitialBox({ ...cropBox });
  };

  const handleMouseMove = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null && e.pointerId !== activePointerId.current) return;
    if ((!isDragging && !isMoving && !isResizing) || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;

    if (isResizing && resizeHandle) {
      let dx = currentX - startX;
      let dy = currentY - startY;

      const aspectRatio = getAspectRatio();

      let newBox = { ...initialBox };
      let dw = 0;
      let dh = 0;

      if (resizeHandle === 'se') { dw = dx; dh = dy; }
      else if (resizeHandle === 'sw') { dw = -dx; dh = dy; }
      else if (resizeHandle === 'ne') { dw = dx; dh = -dy; }
      else if (resizeHandle === 'nw') { dw = -dx; dh = -dy; }

      let absDw = Math.abs(dw);
      let absDh = Math.abs(dh);
      if (absDw / aspectRatio > absDh) absDh = absDw / aspectRatio;
      else absDw = absDh * aspectRatio;

      let finalDw = dw < 0 ? -absDw : absDw;
      let finalDh = dh < 0 ? -absDh : absDh;

      if (initialBox.width + finalDw < 20 || initialBox.height + finalDh < 20) return;

      if (resizeHandle === 'se') {
        newBox.width = initialBox.width + finalDw;
        newBox.height = initialBox.height + finalDh;
      } else if (resizeHandle === 'sw') {
        newBox.width = initialBox.width + finalDw;
        newBox.height = initialBox.height + finalDh;
        newBox.x = initialBox.x - finalDw;
      } else if (resizeHandle === 'ne') {
        newBox.width = initialBox.width + finalDw;
        newBox.height = initialBox.height + finalDh;
        newBox.y = initialBox.y - finalDh;
      } else if (resizeHandle === 'nw') {
        newBox.width = initialBox.width + finalDw;
        newBox.height = initialBox.height + finalDh;
        newBox.x = initialBox.x - finalDw;
        newBox.y = initialBox.y - finalDh;
      }

      if (newBox.x < 0 || newBox.y < 0 || newBox.x + newBox.width > rect.width || newBox.y + newBox.height > rect.height) {
        return;
      }

      setCropBox(newBox);
    } else if (isMoving) {
      let newX = currentX - dragOffset.x;
      let newY = currentY - dragOffset.y;

      // Keep within bounds
      if (newX < 0) newX = 0;
      if (newY < 0) newY = 0;
      if (newX + cropBox.width > rect.width) newX = rect.width - cropBox.width;
      if (newY + cropBox.height > rect.height) newY = rect.height - cropBox.height;

      setCropBox(prev => ({ ...prev, x: newX, y: newY }));
    } else if (isDragging) {
      let dx = currentX - startX;
      let dy = currentY - startY;
      
      const aspectRatio = getAspectRatio();
      
      let absDx = Math.abs(dx);
      let absDy = Math.abs(dy);

      // Determine dominant axis to keep box attached to mouse
      if (absDx / aspectRatio > absDy) {
        absDy = absDx / aspectRatio;
      } else {
        absDx = absDy * aspectRatio;
      }

      // Restore direction
      let finalWidth = dx < 0 ? -absDx : absDx;
      let finalHeight = dy < 0 ? -absDy : absDy;

      setCropBox({
        x: finalWidth < 0 ? startX + finalWidth : startX,
        y: finalHeight < 0 ? startY + finalHeight : startY,
        width: Math.abs(finalWidth),
        height: Math.abs(finalHeight)
      });
    }
  };

  const handleMouseUp = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null && e.pointerId !== activePointerId.current) return;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    activePointerId.current = null;

    setIsDragging(false);
    setIsMoving(false);
    setIsResizing(false);
    setResizeHandle(null);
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

      const editedImageId = generateId();
      const targetDimensions = selectedPreset === 'custom' 
          ? { width: toMm(customWidth, customUnit), height: toMm(customHeight, customUnit), unit: 'mm' as const }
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
        cropArea: actualCrop,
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
        id: generateId(),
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
    <div className="flex flex-col items-center w-full max-w-3xl mx-auto h-full justify-center">
      
      {/* CROP SETTINGS */}
      <div className="w-full flex flex-wrap items-center justify-between mb-8 bg-zinc-900 border border-zinc-800/50 rounded-xl p-2.5 tactile-panel gap-3 shrink-0">
        <div className="relative grid grid-cols-3 bg-black/60 p-1.5 rounded-xl border border-zinc-800/50 w-full sm:w-120 shrink-0 tactile-recessed">
          <div 
            className="absolute top-1.5 bottom-1.5 bg-zinc-800 rounded-lg shadow-md tactile-btn transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] pointer-events-none"
            style={{ 
              width: 'calc((100% - 12px) / 3)', 
              left: '6px',
              transform: `translateX(${['standard', 'us', 'custom'].indexOf(selectedPreset) * 100}%)` 
            }}
          />
          {(['standard', 'us', 'custom'] as const).map(preset => (
            <button
              key={preset}
              onClick={() => {
                triggerHaptic();
                setSelectedPreset(preset);
              }}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1 px-1 sm:px-2 py-1.5 sm:py-2 text-[11px] sm:text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 ${
                selectedPreset === preset 
                  ? 'text-white' 
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/20'
              }`}
            >
              {preset === 'standard' && (
                <>
                  <span className="font-semibold sm:font-medium leading-none">Standard</span>
                  <span className="text-[9px] sm:text-sm opacity-70 sm:opacity-100 leading-none">(35x45mm)</span>
                </>
              )}
              {preset === 'us' && (
                <>
                  <span className="font-semibold sm:font-medium leading-none">US</span>
                  <span className="text-[9px] sm:text-sm opacity-70 sm:opacity-100 leading-none">(2x2")</span>
                </>
              )}
              {preset === 'custom' && (
                <>
                  <span className="font-semibold sm:font-medium leading-none">Custom</span>
                  <span className="text-[9px] sm:hidden opacity-70 leading-none">(Size)</span>
                </>
              )}
            </button>
          ))}
        </div>

        {selectedPreset === 'custom' && (
          <div className="flex gap-2 items-center px-2 shrink-0 bg-black/60 p-1.5 rounded-xl border border-zinc-800/50 tactile-recessed">
            <span className="text-zinc-500 text-xs font-medium uppercase">W:</span>
            <input 
              type="number" 
              value={customWidth} 
              onChange={(e) => setCustomWidth(Number(e.target.value) || 1)}
              className="w-14 bg-transparent border-none px-1 py-1 text-zinc-200 text-sm text-center outline-none focus:ring-1 focus:ring-accent rounded transition-all"
            />
            <span className="text-zinc-600 text-xs">×</span>
            <span className="text-zinc-500 text-xs font-medium uppercase">H:</span>
            <input 
              type="number" 
              value={customHeight} 
              onChange={(e) => setCustomHeight(Number(e.target.value) || 1)}
              className="w-14 bg-transparent border-none px-1 py-1 text-zinc-200 text-sm text-center outline-none focus:ring-1 focus:ring-accent rounded transition-all"
            />
            <div className="w-px h-4 bg-zinc-800 mx-1"></div>
            <select
              value={customUnit}
              onChange={(e) => setCustomUnit(e.target.value as 'mm' | 'in' | 'cm')}
              className="bg-transparent border-none px-1 py-1 text-zinc-400 text-sm outline-none focus:text-zinc-200 cursor-pointer appearance-none"
            >
              <option value="mm" className="bg-zinc-900 text-zinc-200">mm</option>
              <option value="cm" className="bg-zinc-900 text-zinc-200">cm</option>
              <option value="in" className="bg-zinc-900 text-zinc-200">inch</option>
            </select>
          </div>
        )}

        <div className="flex gap-1.5 sm:ml-auto">
          <button 
            disabled={!hasPrevImage} 
            onClick={() => { triggerHaptic(); onPrevImage?.(); }}
            className="p-2.5 bg-black/60 border border-zinc-800/50 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 transition-all focus:outline-none focus:ring-2 focus:ring-accent/50 tactile-btn"
            title="Previous Image"
          >
            <ChevronLeft size={18} strokeWidth={2.5} />
          </button>
          <button 
            disabled={!hasNextImage} 
            onClick={() => { triggerHaptic(); onNextImage?.(); }}
            className="p-2.5 bg-black/60 border border-zinc-800/50 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 transition-all focus:outline-none focus:ring-2 focus:ring-accent/50 tactile-btn"
            title="Next Image"
          >
            <ChevronRight size={18} strokeWidth={2.5} />
          </button>
        </div>
      </div>

      {/* CANVAS */}
      <div className="w-full flex-1 flex items-center justify-center bg-zinc-950 rounded-xl overflow-hidden border border-zinc-800/50 shadow-inner p-4 min-h-75 tactile-recessed">
        <div 
          ref={containerRef}
          onPointerDown={handleMouseDown}
          onPointerMove={handleMouseMove}
          onPointerUp={handleMouseUp}
          onPointerCancel={handleMouseUp}
          className={`relative inline-block select-none group shadow-2xl rounded-xl overflow-hidden border border-zinc-800/50 touch-none ${isMoving ? 'cursor-move' : 'cursor-crosshair'}`}
        >
          <img 
            src={sourceImage.url} 
            alt="Source" 
            draggable={false}
            className="block max-w-full max-h-[55vh] object-contain" 
          />
          
          {/* Helper overlay */}
          {cropBox.width === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-300">
              <div className="bg-zinc-800 text-zinc-200 text-sm px-6 py-3 rounded-xl border border-zinc-700/50 tactile-panel font-medium tracking-wide whitespace-nowrap flex items-center gap-2">
                <CropIcon size={16} className="text-zinc-400" />
                Click and drag to crop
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
              className="border-[1.5px] border-accent pointer-events-auto cursor-move shadow-[0_0_0_9999px_rgba(0,0,0,0.7)] box-border bg-transparent ring-1 ring-white/20"
              onPointerDown={() => {
                // We let it bubble so the container's handleMouseDown processes it, 
                // but the cursor-move on this div makes it discoverable.
              }}
            >
              {/* Rule of Thirds Grid */}
              <div className="absolute inset-0 flex flex-col justify-evenly pointer-events-none opacity-30 mix-blend-overlay">
                <div className="w-full h-px bg-white"></div>
                <div className="w-full h-px bg-white"></div>
              </div>
              <div className="absolute inset-0 flex justify-evenly pointer-events-none opacity-30 mix-blend-overlay">
                <div className="h-full w-px bg-white"></div>
                <div className="h-full w-px bg-white"></div>
              </div>
              
              {/* Corner Handles */}
              <div onPointerDown={(e) => handleResizeStart(e, 'nw')} className="absolute -top-2 -left-2 w-4 h-4 bg-accent border-[2.5px] border-white rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.5)] cursor-nwse-resize"></div>
              <div onPointerDown={(e) => handleResizeStart(e, 'ne')} className="absolute -top-2 -right-2 w-4 h-4 bg-accent border-[2.5px] border-white rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.5)] cursor-nesw-resize"></div>
              <div onPointerDown={(e) => handleResizeStart(e, 'sw')} className="absolute -bottom-2 -left-2 w-4 h-4 bg-accent border-[2.5px] border-white rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.5)] cursor-nesw-resize"></div>
              <div onPointerDown={(e) => handleResizeStart(e, 'se')} className="absolute -bottom-2 -right-2 w-4 h-4 bg-accent border-[2.5px] border-white rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.5)] cursor-nwse-resize"></div>
            </div>
          )}
        </div>
      </div>

      {/* ACTION BUTTONS */}
      <div className="sticky sm:static -bottom-8 sm:bottom-auto -mb-8 sm:mb-0 -mx-8 sm:mx-0 px-8 sm:px-0 z-20 pt-12 sm:pt-2 pb-8 sm:pb-0 w-[calc(100%+4rem)] sm:w-full bg-linear-to-t from-black via-black/95 to-transparent sm:bg-none flex justify-center gap-4 sm:gap-5 shrink-0 mt-auto sm:mt-8 pointer-events-none sm:pointer-events-auto">
        <button 
          onClick={() => { triggerHaptic(30); handleGenerateCrop(); }} 
          disabled={isProcessing || cropBox.width === 0}
          className={`flex-1 flex items-center justify-center gap-2 px-4 sm:px-6 py-3.5 rounded-xl text-sm font-bold tracking-wide whitespace-nowrap transition-all duration-300 pointer-events-auto
            ${(isProcessing || cropBox.width === 0) 
              ? 'bg-zinc-900/50 text-zinc-600 border border-zinc-800/50 cursor-not-allowed' 
              : 'bg-linear-to-b from-accent to-[#d5491a] hover:brightness-110 text-white shadow-xl shadow-accent/20 tactile-btn-accent border-t border-white/20 cursor-pointer'
            }
          `}
        >
          {isProcessing ? (
            <><Loader2 size={18} className="animate-spin" /> Processing...</>
          ) : (
            <><CropIcon size={18} /> Queue Crop</>
          )}
        </button>
        <button
          onClick={() => {
            triggerHaptic(30);
            if (!allCropped) {
              alert('Please crop all uploaded photos before generating the PDF.');
            } else {
              document.getElementById('generate-pdf-btn')?.click();
            }
          }}
          className={`flex-1 flex items-center justify-center gap-2 px-4 sm:px-6 py-3.5 rounded-xl text-sm font-bold tracking-wide whitespace-nowrap transition-all duration-300 pointer-events-auto
            ${!allCropped 
              ? 'bg-transparent border border-zinc-800/50 text-zinc-600 cursor-not-allowed' 
              : 'bg-linear-to-b from-zinc-200 to-zinc-300 text-black border-t border-white/80 hover:from-white hover:to-zinc-200 shadow-xl shadow-white/5 tactile-btn cursor-pointer'
            }
          `}
          title={!allCropped ? "Crop all uploaded photos first" : "Generate Print Sheet"}
        >
          <FileText size={18} /> Generate PDF
        </button>
      </div>
    </div>
  );
}
