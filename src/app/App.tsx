import { useState, useEffect, useRef } from 'react';
import { Upload } from '../features/upload/Upload';
import { Crop } from '../features/crop/Crop';
import { Export } from '../features/pdf/Export';
import { NotFound } from './NotFound';
import { useAppStore } from './store';
import { triggerHaptic } from '../shared/utils';
import { Image as ImageIcon, Crop as CropIcon, Settings, X, ShieldCheck, CheckCircle2, ChevronLeft, Info } from 'lucide-react';

export default function App() {
  const sourceImages = useAppStore((state) => state.sourceImages);
  const editedImages = useAppStore((state) => state.editedImages);
  const removeSourceImage = useAppStore((state) => state.removeSourceImage);

  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [is404, setIs404] = useState(false);
  const [mobileView, setMobileView] = useState<'upload' | 'editor'>('upload');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const prevSourceImagesLength = useRef(sourceImages.length);

  useEffect(() => {
    const handleLocationChange = () => {
      if (window.location.pathname !== '/') {
        setIs404(true);
      } else {
        setIs404(false);
      }
    };

    handleLocationChange();
    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash === '#settings') {
        setIsSettingsOpen(true);
        setMobileView('editor');
      } else if (hash === '#editor') {
        setIsSettingsOpen(false);
        setMobileView('editor');
      } else {
        setIsSettingsOpen(false);
        setMobileView('upload');
      }
    };

    // Run on initial load
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#upload');
    }
    handleHashChange();

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (sourceImages.length > prevSourceImagesLength.current && mobileView === 'upload') {
      window.location.hash = 'editor';
    }
    if (sourceImages.length === 0 && window.location.hash !== '#upload') {
      window.location.hash = 'upload';
    }
    prevSourceImagesLength.current = sourceImages.length;
  }, [sourceImages.length, mobileView]);



  // Auto-select first image if none selected, or fix stale selection
  useEffect(() => {
    if (!selectedImageId && sourceImages.length > 0) {
      setSelectedImageId(sourceImages[0].id);
    } else if (selectedImageId && !sourceImages.some(img => img.id === selectedImageId)) {
      setSelectedImageId(sourceImages.length > 0 ? sourceImages[0].id : null);
    }
  }, [selectedImageId, sourceImages]);

  const selectedImage = sourceImages.find(img => img.id === selectedImageId);
  const selectedIndex = sourceImages.findIndex(img => img.id === selectedImageId);

  if (is404) {
    return <NotFound />;
  }

  return (
    <div className="flex h-screen w-full bg-black text-zinc-100 overflow-hidden font-sans selection:bg-accent selection:text-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      
      {/* LEFT SIDEBAR: UPLOAD & GALLERY */}
      <div className={`w-full md:w-85 lg:w-92.5 h-full flex-col border-r border-zinc-800/60 bg-zinc-900 overflow-y-auto custom-scrollbar z-10 shrink-0 ${mobileView === 'upload' ? 'flex' : 'hidden md:flex'}`}>
        
        {/* HEADER */}
        <div className="p-7 sticky top-0 z-20 flex flex-col items-center justify-center gap-2 bg-black border-b border-zinc-800/50 shadow-md">
          <img src="/PhotoPrintLogo.png" alt="PhotoPrint" className="h-12 w-auto drop-shadow-[0_0_15px_rgba(235,94,40,0.35)] mb-1" />
          <div className="flex flex-col items-center gap-1.5">
            <h1 className="text-2xl font-extrabold tracking-tight bg-linear-to-br from-white via-zinc-200 to-zinc-500 bg-clip-text text-transparent leading-none drop-shadow-sm">PhotoPrint</h1>
            <p className="text-[10px] text-zinc-500 font-bold tracking-[0.25em] uppercase text-center">Print-Ready PDF Sheets</p>
          </div>
        </div>
        
        <div className="flex-1 flex flex-col p-6 gap-8">
          
          <section>
            <div className="flex items-center gap-2 mb-4">
              <ImageIcon size={16} className="text-zinc-400" />
              <h2 className="text-xs font-semibold text-zinc-400 uppercase tracking-widest">Upload Image</h2>
            </div>
            <Upload />
            <div 
              tabIndex={0} 
              onClick={() => setShowTooltip(!showTooltip)}
              onBlur={() => setShowTooltip(false)}
              className="flex items-center justify-center gap-2 mt-5 text-zinc-500 select-none group/tooltip relative cursor-help w-max mx-auto hover:text-zinc-300 transition-colors outline-none"
            >
              <ShieldCheck size={18} className="text-emerald-500/90" />
              <span className="text-sm font-semibold tracking-wide">Processed locally on your device.</span>
              <Info size={16} className="text-zinc-500 opacity-70 group-hover/tooltip:opacity-100 transition-opacity" />
              
              <div className={`absolute left-1/2 -translate-x-1/2 top-full mt-3 hidden group-hover/tooltip:block w-max p-4 bg-zinc-800/95 backdrop-blur-md text-[13px] text-zinc-300 rounded-xl shadow-2xl z-50 text-left border border-zinc-700/80 font-medium leading-relaxed whitespace-nowrap ${showTooltip ? 'block!' : ''}`}>
                <ul className="space-y-2.5">
                  <li className="flex items-center gap-2.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></div>
                    <span><strong className="text-white font-semibold">100% Client-side processing.</strong></span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></div>
                    <span>No data or image leaves the device.</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></div>
                    <span>Works fully offline after site is loaded.</span>
                  </li>
                </ul>
              </div>
            </div>
          </section>
          
          {sourceImages.length > 0 && (
            <section className="mt-2">
              <h2 className="text-xs font-semibold text-zinc-400 uppercase tracking-widest mb-4">Gallery</h2>
              <ul className="space-y-2">
                {sourceImages.map((img) => (
                  <li 
                    key={img.id} 
                    className={`group flex items-center gap-4 p-3 rounded-xl border transition-all duration-300 cursor-pointer ${selectedImageId === img.id ? 'border-accent bg-zinc-800/60 tactile-panel shadow-[0_0_15px_rgba(235,94,40,0.1)]' : 'border-zinc-800/40 bg-zinc-900/20 tactile-panel hover:bg-zinc-800/40'}`} 
                    onClick={() => { 
                      setSelectedImageId(img.id);
                      window.location.hash = 'editor';
                    }}
                  >
                    <div className="w-14 h-14 bg-zinc-800 rounded-xl shrink-0 border border-zinc-700/50 tactile-panel p-1 flex items-center justify-center overflow-hidden relative">
                      <img src={img.url} alt={img.filename} className="w-full h-full object-cover rounded-xl" />
                      {editedImages.some(ei => ei.sourceImageId === img.id) && (
                        <div className="absolute top-0 right-0 bg-emerald-500 text-white rounded-bl-lg rounded-tr-lg p-0.5 shadow-sm">
                          <CheckCircle2 size={12} strokeWidth={3} />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-bold truncate mb-0.5 transition-colors ${selectedImageId === img.id ? 'text-white' : 'text-zinc-300 group-hover:text-zinc-100'}`}>{img.filename}</p>
                      <p className="text-xs text-zinc-500 font-semibold tracking-wide">{(img.size / 1024).toFixed(0)} KB</p>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); triggerHaptic(); removeSourceImage(img.id); }} className="p-2 mr-1 text-zinc-400 hover:text-white hover:bg-red-500 rounded-xl transition-all duration-200 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 tactile-btn bg-zinc-800 shadow-md" title="Remove image">
                      <X size={16} strokeWidth={2.5} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* MOBILE ONLY FOOTER */}
          <div className="xl:hidden mt-auto pt-12 pb-6 flex justify-center text-center select-none opacity-70 hover:opacity-100 transition-opacity">
            <p className="text-xs text-zinc-400 uppercase tracking-widest">
              Developed by <strong className="text-accent font-bold">Omwardhan Mishra</strong>
            </p>
          </div>
        </div>

        {/* MOBILE: GO TO EDITOR BUTTON */}
        {sourceImages.length > 0 && (
          <div className="xl:hidden p-6 pt-4 sticky bottom-0 bg-linear-to-t from-zinc-900 via-zinc-900 to-transparent z-20 mt-auto">
            <button
              onClick={() => { window.location.hash = 'editor'; }}
              className="w-full flex items-center justify-center gap-2 bg-accent text-white px-5 py-4 rounded-xl text-base font-bold transition-all shadow-xl shadow-accent/20 tactile-btn-accent border-t border-white/20 hover:brightness-110"
            >
              <CropIcon size={20} /> Back to Editor
            </button>
          </div>
        )}
      </div>

      {/* CENTER MAIN WORKSPACE: CROP EDITOR */}
      <div className={`w-full xl:flex-1 h-full bg-black flex-col relative overflow-hidden ${mobileView === 'editor' ? 'flex' : 'hidden xl:flex'}`}>
        {/* Mobile Header */}
        <div className="xl:hidden h-14 border-b border-zinc-800/50 bg-black flex items-center justify-between px-4 shrink-0 shadow-sm z-20">
          <button onClick={() => { triggerHaptic(); window.location.hash = 'upload'; }} className="flex items-center gap-1 text-[11px] font-semibold text-zinc-300 bg-zinc-900/80 border border-zinc-800/80 px-2.5 py-1.5 rounded-lg hover:bg-zinc-800 hover:text-white transition-all shadow-sm">
            <ChevronLeft size={14} /> Gallery
          </button>
          <div className="flex items-center gap-2">
            <CropIcon size={14} className="text-accent" />
            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.2em]">Editor</span>
          </div>
          <button onClick={() => { triggerHaptic(); window.location.hash = 'settings'; }} className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300 bg-zinc-900/80 border border-zinc-800/80 px-2.5 py-1.5 rounded-lg hover:bg-zinc-800 hover:text-white transition-all shadow-sm">
            <Settings size={14} /> Settings
          </button>
        </div>

        {/* Desktop Header */}
        <div className="hidden xl:flex h-14 items-center justify-center shrink-0">
          <div className="flex items-center gap-2 mt-4 opacity-80 select-none">
            <CropIcon size={16} className="text-accent" />
            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.2em]">Adjust Composition</span>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-8 flex flex-col items-center justify-center relative">
          {!selectedImage ? (
            <div className="w-full h-full max-w-3xl max-h-150 opacity-40 transition-opacity hover:opacity-100 flex items-center justify-center p-4">
              <Upload className="w-full h-full flex-1" />
            </div>
          ) : (
            <Crop 
              key={selectedImage.id} 
              sourceImage={selectedImage} 
              onCropGenerated={() => {
                const currentEdited = useAppStore.getState().editedImages;
                
                let nextIndex = -1;
                // Search from current+1 to end for uncropped
                for (let i = selectedIndex + 1; i < sourceImages.length; i++) {
                  if (!currentEdited.some(ei => ei.sourceImageId === sourceImages[i].id)) {
                    nextIndex = i;
                    break;
                  }
                }
                // If not found, wrap around from 0 to current-1
                if (nextIndex === -1) {
                  for (let i = 0; i < selectedIndex; i++) {
                    if (!currentEdited.some(ei => ei.sourceImageId === sourceImages[i].id)) {
                      nextIndex = i;
                      break;
                    }
                  }
                }

                if (nextIndex !== -1) {
                  setSelectedImageId(sourceImages[nextIndex].id);
                }
              }}
              onPrevImage={() => {
                if (selectedIndex > 0) setSelectedImageId(sourceImages[selectedIndex - 1].id);
              }}
              onNextImage={() => {
                if (selectedIndex >= 0 && selectedIndex < sourceImages.length - 1) {
                  setSelectedImageId(sourceImages[selectedIndex + 1].id);
                }
              }}
              hasPrevImage={selectedIndex > 0}
              hasNextImage={selectedIndex >= 0 && selectedIndex < sourceImages.length - 1}
            />
          )}
        </div>
      </div>

      {/* RIGHT SIDEBAR: EXPORT CONFIG */}
      <div className={`fixed inset-0 z-40 bg-zinc-900 flex-col overflow-y-auto custom-scrollbar transition-transform duration-300 xl:relative xl:w-100 2xl:w-105 xl:h-full xl:border-l xl:border-zinc-800/60 xl:shrink-0 xl:translate-x-0 ${isSettingsOpen ? 'translate-x-0' : 'translate-x-full xl:translate-x-0'} xl:flex`}>
        {/* Header with Safe Area Padding */}
        <div className="bg-black border-b border-zinc-800/50 shrink-0 shadow-md pt-[env(safe-area-inset-top)]">
          <div className="h-14 xl:h-16 flex items-center justify-between xl:justify-start px-6">
            <div className="flex items-center gap-2 xl:mt-1 opacity-80 select-none">
              <Settings size={16} className="text-accent" />
              <h2 className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.2em]">Export Settings</h2>
            </div>
            <button onClick={() => { window.history.back(); }} className="xl:hidden p-2 -mr-2 text-zinc-400 hover:text-white transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="flex-1 p-6 flex flex-col">
          <Export />
          
          <div className="mt-auto pt-10 pb-2 flex justify-center text-center select-none opacity-70 hover:opacity-100 transition-opacity">
            <p className="text-xs text-zinc-400 uppercase tracking-widest">
              Developed by <strong className="text-accent font-bold">Omwardhan Mishra</strong>
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
