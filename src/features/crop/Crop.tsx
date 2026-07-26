import { useState, useRef, type FC, type MouseEvent } from 'react';
import type { SourceImage, EditedImage } from '../../shared/types';
import { generateCroppedImage } from './cropImage';
import { useAppStore } from '../../app/store';

interface CropProps {
  sourceImage: SourceImage;
  onCropGenerated?: () => void;
}

export const Crop: FC<CropProps> = ({ sourceImage, onCropGenerated }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [startY, setStartY] = useState(0);
  const [cropBox, setCropBox] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<'standard' | 'us' | 'custom'>('standard');
  const [customWidth, setCustomWidth] = useState<number>(40);
  const [customHeight, setCustomHeight] = useState<number>(40);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const addEditedImage = useAppStore(state => state.addEditedImage);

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

    // Support dragging in any direction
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
      // Calculate ratio between displayed image size and actual image size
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

      const editedImage: EditedImage = {
        id: crypto.randomUUID(),
        sourceImageId: sourceImage.id,
        cropArea: {
          x: actualCrop.x,
          y: actualCrop.y,
          width: actualCrop.width,
          height: actualCrop.height
        },
        blob,
        previewUrl: url,
        targetDimensions: selectedPreset === 'custom' 
          ? { width: customWidth, height: customHeight, unit: 'mm' }
          : selectedPreset === 'us' 
            ? { width: 51, height: 51, unit: 'mm' } 
            : { width: 35, height: 45, unit: 'mm' },
        width: Math.round(actualCrop.width),
        height: Math.round(actualCrop.height),
        mimeType: 'image/jpeg',
        size: blob.size,
      };

      addEditedImage(editedImage);
      onCropGenerated?.();
    } catch (error) {
      console.error("Failed to generate crop", error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div style={{ border: '1px solid #444', borderRadius: '8px', padding: '20px', marginBottom: '30px', background: '#222' }}>
      <h2 style={{ fontSize: '1.2rem', marginBottom: '15px' }}>Crop Feature (Native DOM Drag)</h2>
      
      <div style={{ marginBottom: '15px' }}>
        <strong>Crop Size: </strong>
        <label style={{ marginRight: '15px' }}>
          <input 
            type="radio" 
            name="preset" 
            checked={selectedPreset === 'standard'} 
            onChange={() => setSelectedPreset('standard')} 
          />
          Standard (35x45mm)
        </label>
        <label>
          <input 
            type="radio" 
            name="preset" 
            checked={selectedPreset === 'us'} 
            onChange={() => setSelectedPreset('us')} 
          />
          US Passport (2x2 inch)
        </label>
        <label>
          <input 
            type="radio" 
            name="preset" 
            checked={selectedPreset === 'custom'} 
            onChange={() => setSelectedPreset('custom')} 
          />
          Custom
        </label>
      </div>

      {selectedPreset === 'custom' && (
        <div style={{ marginBottom: '15px', display: 'flex', gap: '10px', alignItems: 'center' }}>
          <label>Width (mm):</label>
          <input 
            type="number" 
            value={customWidth} 
            onChange={(e) => setCustomWidth(Number(e.target.value) || 1)}
            style={{ width: '60px', background: '#333', color: '#fff', border: '1px solid #555', padding: '4px' }}
          />
          <label>Height (mm):</label>
          <input 
            type="number" 
            value={customHeight} 
            onChange={(e) => setCustomHeight(Number(e.target.value) || 1)}
            style={{ width: '60px', background: '#333', color: '#fff', border: '1px solid #555', padding: '4px' }}
          />
        </div>
      )}

      <div  
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{ 
          position: 'relative', 
          display: 'inline-block',
          cursor: 'crosshair',
          userSelect: 'none',
          maxWidth: '100%',
          border: '1px dashed #555'
        }}
      >
        <img 
          src={sourceImage.url} 
          alt="Source" 
          draggable={false}
          style={{ display: 'block', maxWidth: '100%', maxHeight: '600px' }} 
        />
        
        {cropBox.width > 0 && cropBox.height > 0 && (
          <div 
            style={{
              position: 'absolute',
              left: cropBox.x,
              top: cropBox.y,
              width: cropBox.width,
              height: cropBox.height,
              border: '2px solid #00ff00',
              backgroundColor: 'rgba(0, 255, 0, 0.2)',
              pointerEvents: 'none'
            }}
          />
        )}
      </div>

      <div style={{ marginTop: '15px' }}>
        <button onClick={handleGenerateCrop} disabled={isProcessing || cropBox.width === 0}>
          {isProcessing ? 'Processing...' : 'Generate Crop'}
        </button>
      </div>
    </div>
  );
};
