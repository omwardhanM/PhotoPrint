import { useState, useEffect } from 'react';
import { Upload } from '../features/upload/Upload';
import { Crop } from '../features/crop/Crop';
import { Export } from '../features/pdf/Export';
import { useAppStore } from './store';
import type { PrintItem } from '../shared/types';

function App() {
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);

  const sourceImages = useAppStore((state) => state.sourceImages);
  const removeSourceImage = useAppStore((state) => state.removeSourceImage);
  
  const editedImages = useAppStore((state) => state.editedImages);
  const removeEditedImage = useAppStore((state) => state.removeEditedImage);
  const addPrintItem = useAppStore((state) => state.addPrintItem);

  // Auto-select the first image if nothing is selected and images exist
  useEffect(() => {
    if (!selectedImageId && sourceImages.length > 0) {
      setSelectedImageId(sourceImages[0].id);
    } else if (sourceImages.length === 0) {
      setSelectedImageId(null);
    }
  }, [sourceImages, selectedImageId]);

  const selectedImage = sourceImages.find(img => img.id === selectedImageId);

  const handleQueueCrop = (editedImageId: string) => {
    const editedImage = editedImages.find(img => img.id === editedImageId);
    if (!editedImage) return;

    const item: PrintItem = {
      id: crypto.randomUUID(),
      editedImageId,
      targetDimensions: editedImage.targetDimensions, 
      copies: 1, // Will be overridden by auto-fill logic in Export
    };
    addPrintItem(item);
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '40px 20px' }}>
      <h1 style={{ marginBottom: '30px' }}>A4 Passport Photo Generator (Engine First Mode)</h1>
      
      <Upload />

      {selectedImage && (
        <Crop 
          key={selectedImage.id} 
          sourceImage={selectedImage} 
          onCropGenerated={() => {
            const currentIndex = sourceImages.findIndex(img => img.id === selectedImageId);
            if (currentIndex >= 0 && currentIndex < sourceImages.length - 1) {
              setSelectedImageId(sourceImages[currentIndex + 1].id);
            }
          }}
        />
      )}

      <Export />

      <div style={{ border: '1px solid #444', borderRadius: '8px', padding: '20px', background: '#222', marginBottom: '30px' }}>
        <h2 style={{ fontSize: '1.2rem', marginBottom: '15px' }}>Global State Debug: Source Images</h2>
        {sourceImages.length === 0 ? (
          <p>No images uploaded yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {sourceImages.map((img) => (
              <li key={img.id} style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '10px', borderBottom: '1px solid #444', paddingBottom: '10px' }}>
                <img 
                  src={img.url} 
                  alt={img.filename} 
                  style={{ width: '100px', height: '100px', objectFit: 'contain', background: '#333' }} 
                />
                <div>
                  <p><strong>ID:</strong> {img.id}</p>
                  <p><strong>Filename:</strong> {img.filename}</p>
                  <p><strong>Dimensions:</strong> {img.width}x{img.height}</p>
                  <p><strong>Type:</strong> {img.mimeType}</p>
                  <p><strong>Size:</strong> {(img.size / 1024).toFixed(1)} KB</p>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                    <button 
                      onClick={() => setSelectedImageId(img.id)}
                      style={{ background: selectedImageId === img.id ? '#00aa00' : '#333' }}
                    >
                      {selectedImageId === img.id ? 'Selected' : 'Select'}
                    </button>
                    <button onClick={() => removeSourceImage(img.id)}>Remove</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div style={{ border: '1px solid #444', borderRadius: '8px', padding: '20px', background: '#222' }}>
        <h2 style={{ fontSize: '1.2rem', marginBottom: '15px' }}>Global State Debug: Edited Images (Crops)</h2>
        {editedImages.length === 0 ? (
          <p>No crops generated yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {editedImages.map((img) => (
              <li key={img.id} style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '10px', borderBottom: '1px solid #444', paddingBottom: '10px' }}>
                <img 
                  src={img.previewUrl} 
                  alt="Crop preview" 
                  style={{ width: '100px', height: '100px', objectFit: 'contain', background: '#333' }} 
                />
                <div>
                  <p><strong>ID:</strong> {img.id}</p>
                  <p><strong>Source ID:</strong> {img.sourceImageId}</p>
                  <p><strong>Dimensions:</strong> {img.width}x{img.height}</p>
                  <p><strong>Size:</strong> {(img.size / 1024).toFixed(1)} KB</p>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                    <button onClick={() => handleQueueCrop(img.id)} style={{ background: '#007bff' }}>
                      Add to Sheet
                    </button>
                    <button onClick={() => removeEditedImage(img.id)}>Remove</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default App;
