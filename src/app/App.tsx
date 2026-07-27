import { useState } from 'react';
import { Upload } from '../features/upload/Upload';
import { Crop } from '../features/crop/Crop';
import { Export } from '../features/pdf/Export';
import { useAppStore } from './store';

export default function App() {
  const sourceImages = useAppStore((state) => state.sourceImages);
  const removeSourceImage = useAppStore((state) => state.removeSourceImage);

  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);

  // Auto-select first image if none selected
  if (!selectedImageId && sourceImages.length > 0) {
    setSelectedImageId(sourceImages[0].id);
  } else if (selectedImageId && !sourceImages.find(img => img.id === selectedImageId)) {
    setSelectedImageId(sourceImages.length > 0 ? sourceImages[0].id : null);
  }

  const selectedImage = sourceImages.find(img => img.id === selectedImageId);

  return (
    <div className="flex h-screen w-full bg-zinc-950 text-zinc-100 overflow-hidden font-sans">
      
      {/* LEFT SIDEBAR: UPLOAD & GALLERY */}
      <div className="w-[340px] lg:w-[370px] h-full flex flex-col border-r border-zinc-800 bg-zinc-900/50 overflow-y-auto custom-scrollbar z-10 shadow-xl shrink-0">
        
        {/* HEADER */}
        <div className="p-6 border-b border-zinc-800 bg-zinc-900 sticky top-0 z-20 flex flex-col gap-1">
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
            Passport Photo Generator
          </h1>
          <p className="text-sm text-zinc-400 font-medium">Fast, simple PDF layouts for printing.</p>
        </div>
        
        <div className="flex-1 flex flex-col p-6 gap-8">
          
          <section>
            <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-4">1. Upload Image</h2>
            <Upload />
          </section>
          
          {sourceImages.length > 0 && (
            <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider mb-3">Your Images</h2>
              <ul className="space-y-3">
                {sourceImages.map((img) => (
                  <li key={img.id} className={`flex items-center gap-4 p-3 rounded-lg border transition-all duration-200 cursor-pointer ${selectedImageId === img.id ? 'border-blue-500 bg-blue-500/10 shadow-[0_0_15px_rgba(59,130,246,0.1)]' : 'border-zinc-800 bg-zinc-950 hover:border-zinc-600'}`} onClick={() => setSelectedImageId(img.id)}>
                    <div className="w-14 h-14 bg-zinc-900 rounded flex-shrink-0 overflow-hidden shadow-inner">
                      <img src={img.url} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-zinc-200 truncate mb-1">{img.filename}</p>
                      <p className="text-xs text-zinc-500">{(img.size / 1024).toFixed(0)} KB</p>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); removeSourceImage(img.id); }} className="p-2 text-zinc-500 hover:text-red-400 hover:bg-red-400/10 rounded-md transition-colors" title="Remove image">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

        </div>
      </div>

      {/* CENTER MAIN WORKSPACE: CROP EDITOR */}
      <div className="flex-1 h-full bg-zinc-950 flex flex-col relative overflow-hidden">
        <div className="h-16 border-b border-zinc-800 flex items-center justify-center bg-zinc-900 shadow-sm shrink-0">
          <h2 className="text-base font-semibold text-zinc-300">2. Adjust Crop Area</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto p-8 flex flex-col items-center justify-center relative">
          {!selectedImage ? (
            <div className="w-full max-w-md">
              <Upload />
              <p className="text-zinc-500 text-sm text-center mt-4">Upload a photo to begin cropping.</p>
            </div>
          ) : (
            <Crop 
              key={selectedImage.id} 
              sourceImage={selectedImage} 
              onCropGenerated={() => {
                const currentIndex = sourceImages.findIndex(img => img.id === selectedImageId);
                if (currentIndex >= 0 && currentIndex < sourceImages.length - 1) {
                  setSelectedImageId(sourceImages[currentIndex + 1].id);
                }
              }}
              onPrevImage={() => {
                const currentIndex = sourceImages.findIndex(img => img.id === selectedImageId);
                if (currentIndex > 0) setSelectedImageId(sourceImages[currentIndex - 1].id);
              }}
              onNextImage={() => {
                const currentIndex = sourceImages.findIndex(img => img.id === selectedImageId);
                if (currentIndex >= 0 && currentIndex < sourceImages.length - 1) {
                  setSelectedImageId(sourceImages[currentIndex + 1].id);
                }
              }}
              hasPrevImage={sourceImages.findIndex(img => img.id === selectedImageId) > 0}
              hasNextImage={sourceImages.findIndex(img => img.id === selectedImageId) >= 0 && sourceImages.findIndex(img => img.id === selectedImageId) < sourceImages.length - 1}
            />
          )}
        </div>
      </div>

      {/* RIGHT SIDEBAR: EXPORT SETTINGS */}
      <div className="w-[400px] lg:w-[450px] h-full flex flex-col border-l border-zinc-800 bg-zinc-900/50 overflow-y-auto custom-scrollbar z-10 shadow-xl shrink-0">
        <div className="h-16 border-b border-zinc-800 flex items-center justify-center bg-zinc-900 shadow-sm shrink-0">
          <h2 className="text-base font-semibold text-zinc-300">3. Export Settings</h2>
        </div>
        <div className="flex-1 p-6">
          <Export />
        </div>
      </div>

    </div>
  );
}
