import { useState, useEffect, useRef, type FC } from 'react';
import { createPortal } from 'react-dom';
import { useAppStore } from '../../app/store';
import { calculateLayout } from '../sheet/arrangePhotos';
import { generatePdf } from './generatePdf';
import type { PdfInstruction, PdfPageInstruction } from '../../shared/types';
import { triggerHaptic } from '../../shared/utils';
import { X, Minus, Plus, Info, Layers, Settings2, FileDown, Eye } from 'lucide-react';

const PAPER_SIZES = [
  { label: 'A4 (210 × 297 mm)', w: 210, h: 297 },
  { label: 'A3 (297 × 420 mm)', w: 297, h: 420 },
  { label: '4x6 Photo (102 × 152 mm)', w: 102, h: 152 },
] as const;

const getDynamicFilename = () => {
  const date = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `PhotoPrint_${yyyy}${mm}${dd}_${hh}${min}.pdf`;
};

export const Export: FC = () => {
  const printItems = useAppStore(state => state.printItems);
  const sheetLayout = useAppStore(state => state.sheetLayout);
  const editedImages = useAppStore(state => state.editedImages);
  const setOrientation = useAppStore(state => state.setOrientation);
  const setPageDimensions = useAppStore(state => state.setPageDimensions);
  const setCutLineStyle = useAppStore(state => state.setCutLineStyle);
  const setDrawCutLines = useAppStore(state => state.setDrawCutLines);
  const setDrawPhotoFrame = useAppStore(state => state.setDrawPhotoFrame);
  const setExportQuality = useAppStore(state => state.setExportQuality);
  const updatePrintItemCopies = useAppStore(state => state.updatePrintItemCopies);
  const removePrintItem = useAppStore(state => state.removePrintItem);
  
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [autoFill, setAutoFill] = useState(true);
  const [isPaperSizeOpen, setIsPaperSizeOpen] = useState(false);
  const [showAutoFillTooltip, setShowAutoFillTooltip] = useState(false);
  const [showBorderTooltip, setShowBorderTooltip] = useState(false);
  const paperSizeRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (paperSizeRef.current && !paperSizeRef.current.contains(event.target as Node)) {
        setIsPaperSizeOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (pdfPreviewUrl) setPdfPreviewUrl(null);
        else if (isPaperSizeOpen) setIsPaperSizeOpen(false);
      }
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [pdfPreviewUrl, isPaperSizeOpen]);

  const currentPaperSize = PAPER_SIZES.find(p => 
    (p.w === Math.min(sheetLayout.pageSize.width, sheetLayout.pageSize.height) && 
     p.h === Math.max(sheetLayout.pageSize.width, sheetLayout.pageSize.height))
  ) || PAPER_SIZES[0];

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) {
        URL.revokeObjectURL(pdfPreviewUrl);
      }
    };
  }, [pdfPreviewUrl]);

  const handleGeneratePdf = async () => {
    if (printItems.length === 0) return;
    
    setIsGenerating(true);
    try {
      let finalItemsToLayout = printItems;

      if (autoFill) {
        let distributedItems = printItems.map(item => ({ ...item, copies: 1 }));
        const initialTest = calculateLayout(distributedItems, sheetLayout);
        
        if (initialTest.pages.length <= 1) {
          let currentBaseCopies = 1;
          
          while (true) {
            const testItems = printItems.map(item => ({ ...item, copies: currentBaseCopies + 1 }));
            const result = calculateLayout(testItems, sheetLayout);
            if (result.pages.length > 1) {
              break;
            }
            currentBaseCopies++;
            distributedItems = testItems;
          }

          for (let i = 0; i < distributedItems.length; i++) {
            while (true) {
              const testItems = [...distributedItems];
              testItems[i] = { ...testItems[i], copies: testItems[i].copies + 1 };
              
              const result = calculateLayout(testItems, sheetLayout);
              if (result.pages.length > 1) {
                break;
              }
              distributedItems = testItems;
            }
          }
        }
        finalItemsToLayout = distributedItems;
      }

      const layoutResult = calculateLayout(finalItemsToLayout, sheetLayout);

      const pdfPages: PdfPageInstruction[] = layoutResult.pages.map(page => {
        const instructions: PdfInstruction[] = page.items.map(item => {
          const printItem = printItems.find(pi => pi.id === item.printItemId);
          if (!printItem) throw new Error("PrintItem not found");
          
          const editedImage = editedImages.find(ei => ei.id === printItem.editedImageId);
          if (!editedImage) throw new Error("EditedImage not found");

          return {
            blob: editedImage.blob,
            x: item.x,
            y: item.y,
            width: item.width,
            height: item.height
          };
        });
        
        return { items: instructions, cutLines: page.cutLines };
      });

      const pdfBlob = await generatePdf(pdfPages, sheetLayout.pageSize, {
        drawPhotoFrame: sheetLayout.drawPhotoFrame,
        exportQuality: sheetLayout.exportQuality
      });

      const url = URL.createObjectURL(pdfBlob);

      // On mobile web (smaller than md breakpoint 768px), download directly and skip preview modal
      if (window.innerWidth < 768) {
        const a = document.createElement('a');
        a.href = url;
        a.download = getDynamicFilename();
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        if (pdfPreviewUrl) {
          URL.revokeObjectURL(pdfPreviewUrl);
        }
        setPdfPreviewUrl(url);
      }

    } catch (err) {
      console.error("Failed to generate PDF:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex flex-col h-full gap-6">
      {/* QUEUE MANAGER */}
      {printItems.length > 0 && (
        <div className="bg-zinc-800/60 border border-zinc-700/50 rounded-xl p-5 tactile-panel">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold text-zinc-300 flex items-center gap-2">
              <Layers size={16} className="text-accent" /> Queued Photos
            </h3>
            <span className="text-[11px] font-bold text-zinc-400 bg-black px-2 py-0.5 rounded-xl border border-zinc-800/50">
              {printItems.length} items
            </span>
          </div>
          <div className="space-y-2.5 max-h-55 overflow-y-auto custom-scrollbar pr-2 -mr-2">
            {printItems.map(item => {
              const editedImage = editedImages.find(ei => ei.id === item.editedImageId);
              if (!editedImage) return null;
              
              return (
                <div key={item.id} className="group flex items-center gap-3 bg-black/50 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors rounded-xl p-2.5">
                  <div className="w-10 h-10 bg-black rounded-xl overflow-hidden shadow-inner shrink-0 border border-zinc-800/50">
                    <img src={editedImage.previewUrl} alt="Cropped preview" className="w-full h-full object-contain" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-zinc-300 font-medium tracking-wide">{editedImage.targetDimensions.width} × {editedImage.targetDimensions.height} mm</p>
                  </div>
                  
                  {/* Copies Control */}
                  <div className="flex items-center gap-1 bg-black border border-zinc-800/50 rounded-xl p-0.5 shadow-inner">
                    <button 
                      disabled={autoFill || item.copies <= 1}
                      onClick={() => {
                        triggerHaptic();
                        updatePrintItemCopies(item.id, item.copies - 1);
                      }}
                      className="p-1 text-zinc-500 hover:text-white hover:bg-zinc-800/80 rounded disabled:opacity-30 transition-all focus:outline-none"
                    ><Minus size={14} strokeWidth={3} /></button>
                    <span className={`text-xs font-semibold font-mono w-5 text-center select-none ${autoFill ? 'text-zinc-600' : 'text-zinc-200'}`}>
                      {autoFill ? '∞' : item.copies}
                    </span>
                    <button 
                      disabled={autoFill}
                      onClick={() => {
                        triggerHaptic();
                        updatePrintItemCopies(item.id, item.copies + 1);
                      }}
                      className="p-1 text-zinc-500 hover:text-white hover:bg-zinc-800/80 rounded disabled:opacity-30 transition-all focus:outline-none"
                    ><Plus size={14} strokeWidth={3} /></button>
                  </div>
                  
                  <button 
                    onClick={() => {
                      triggerHaptic();
                      removePrintItem(item.id);
                    }}
                    className="p-1.5 text-zinc-600 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <X size={16} strokeWidth={2.5} />
                  </button>
                </div>
              );
            })}
          </div>
          {autoFill && (
            <div className="mt-4 p-3 bg-black/40 border border-zinc-800/50 rounded-xl flex items-start gap-3 tactile-recessed">
              <Info size={16} className="text-zinc-500 mt-0.5 shrink-0" strokeWidth={2.5} />
              <p className="text-xs text-zinc-400 leading-relaxed font-medium">
                Manual quantity is disabled while <strong className="text-zinc-300">Smart Auto-Fill</strong> is active.
              </p>
            </div>)}
        </div>
      )}

      {/* EXPORT CONFIG */}
      <div className="bg-zinc-800/60 border border-zinc-700/50 rounded-xl p-5 tactile-panel">
        <div className="flex items-center gap-2 mb-5">
          <Settings2 size={16} className="text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-300">Configuration</h3>
        </div>
        
        <div className="space-y-6">
          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-zinc-500 uppercase tracking-widest block">Paper Size</label>
            <div className="relative" ref={paperSizeRef}>
              <div 
                onClick={() => {
                  triggerHaptic();
                  setIsPaperSizeOpen(!isPaperSizeOpen);
                }}
                className={`w-full bg-black/60 border ${isPaperSizeOpen ? 'border-accent' : 'border-zinc-800/50 hover:border-zinc-700/50'} rounded-xl px-4 py-3 text-zinc-200 text-sm outline-none transition-all cursor-pointer shadow-inner flex justify-between items-center tactile-recessed`}
              >
                <span>{currentPaperSize.label}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-300 ${isPaperSizeOpen ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"></polyline></svg>
              </div>
              
              {isPaperSizeOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-zinc-800 border border-zinc-700/80 rounded-xl shadow-xl z-50 p-1.5 tactile-panel animate-in fade-in slide-in-from-top-2 duration-200">
                  {PAPER_SIZES.map(size => (
                    <div 
                      key={size.label}
                      onClick={() => {
                        triggerHaptic();
                        const isLandscape = sheetLayout.pageSize.width > sheetLayout.pageSize.height;
                        if (isLandscape) setPageDimensions(Math.max(size.w, size.h), Math.min(size.w, size.h));
                        else setPageDimensions(Math.min(size.w, size.h), Math.max(size.w, size.h));
                        setIsPaperSizeOpen(false);
                      }}
                      className={`px-3 py-2 text-sm cursor-pointer transition-colors flex items-center justify-between rounded-lg ${currentPaperSize.label === size.label ? 'bg-zinc-700/60 text-accent font-semibold' : 'text-zinc-300 hover:bg-zinc-700/30 hover:text-white'}`}
                    >
                      {size.label}
                      {currentPaperSize.label === size.label && <div className="w-1.5 h-1.5 rounded-full bg-accent shadow-[0_0_8px_rgba(235,94,40,0.8)]"></div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-zinc-500 uppercase tracking-widest block">Orientation</label>
            <div className="relative grid grid-cols-2 bg-black/60 p-1.5 rounded-xl border border-zinc-800/50 shadow-inner tactile-recessed">
              <div 
                className="absolute top-1.5 bottom-1.5 bg-zinc-800 rounded-lg shadow-md tactile-btn transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] pointer-events-none"
                style={{ 
                  width: 'calc((100% - 12px) / 2)', 
                  left: '6px',
                  transform: `translateX(${sheetLayout.pageSize.width <= sheetLayout.pageSize.height ? 0 : 100}%)` 
                }}
              />
              <button 
                onClick={() => { triggerHaptic(); setOrientation('portrait'); }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 ${sheetLayout.pageSize.width <= sheetLayout.pageSize.height ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                Portrait
              </button>
              <button 
                onClick={() => { triggerHaptic(); setOrientation('landscape'); }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 ${sheetLayout.pageSize.width > sheetLayout.pageSize.height ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                Landscape
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-zinc-500 uppercase tracking-widest block">Cut Marks</label>
            <div className="relative grid grid-cols-3 bg-black/60 p-1.5 rounded-xl border border-zinc-800/50 shadow-inner tactile-recessed">
              <div 
                className="absolute top-1.5 bottom-1.5 bg-zinc-800 rounded-lg shadow-md tactile-btn transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] pointer-events-none"
                style={{ 
                  width: 'calc((100% - 12px) / 3)', 
                  left: '6px',
                  transform: `translateX(${!sheetLayout.drawCutLines ? 0 : sheetLayout.cutLineStyle === 'dashed-grid' ? 100 : 200}%)` 
                }}
              />
              <button onClick={() => { triggerHaptic(); setDrawCutLines(false); }} className={`py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 whitespace-nowrap ${!sheetLayout.drawCutLines ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>None</button>
              <button onClick={() => { triggerHaptic(); setDrawCutLines(true); setCutLineStyle('dashed-grid'); }} className={`py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 whitespace-nowrap ${sheetLayout.drawCutLines && sheetLayout.cutLineStyle === 'dashed-grid' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>Grid</button>
              <button onClick={() => { triggerHaptic(); setDrawCutLines(true); setCutLineStyle('corner-marks'); }} className={`py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 whitespace-nowrap ${sheetLayout.drawCutLines && sheetLayout.cutLineStyle === 'corner-marks' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>Corners</button>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-zinc-500 uppercase tracking-widest block">Print Quality</label>
            <div className="relative grid grid-cols-5 bg-black/60 p-1.5 rounded-xl border border-zinc-800/50 shadow-inner tactile-recessed">
              <div 
                className="absolute top-1.5 bottom-1.5 bg-zinc-800 rounded-lg shadow-md tactile-btn transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] pointer-events-none"
                style={{ 
                  width: 'calc((100% - 12px) / 5)', 
                  left: '6px',
                  transform: `translateX(${['fast', 'good', 'best', 'original', 'custom'].indexOf(sheetLayout.exportQuality.preset) * 100}%)` 
                }}
              />
              <button onClick={() => { triggerHaptic(); setExportQuality({ preset: 'fast' }); }} className={`py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 whitespace-nowrap ${sheetLayout.exportQuality.preset === 'fast' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>Fast</button>
              <button onClick={() => { triggerHaptic(); setExportQuality({ preset: 'good' }); }} className={`py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 whitespace-nowrap ${sheetLayout.exportQuality.preset === 'good' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>Good</button>
              <button onClick={() => { triggerHaptic(); setExportQuality({ preset: 'best' }); }} className={`py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 whitespace-nowrap ${sheetLayout.exportQuality.preset === 'best' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>Best</button>
              <button onClick={() => { triggerHaptic(); setExportQuality({ preset: 'original' }); }} className={`py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 whitespace-nowrap ${sheetLayout.exportQuality.preset === 'original' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>Max</button>
              <button onClick={() => { triggerHaptic(); setExportQuality({ preset: 'custom', customDpi: 300, customJpegQuality: 0.9 }); }} className={`py-2 text-sm font-medium rounded-lg transition-colors duration-300 relative z-10 whitespace-nowrap ${sheetLayout.exportQuality.preset === 'custom' ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>Custom</button>
            </div>
            
            {sheetLayout.exportQuality.preset === 'custom' && (
              <div className="flex gap-3 mt-3 bg-black/60 border border-zinc-800/50 rounded-xl p-3 shadow-inner tactile-recessed">
                <div className="flex-1 space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500">DPI</label>
                  <input 
                    type="number" 
                    value={sheetLayout.exportQuality.customDpi || 300}
                    onChange={(e) => setExportQuality({ ...sheetLayout.exportQuality, customDpi: Number(e.target.value) })}
                    className="w-full bg-zinc-900 border border-zinc-700/50 rounded-lg px-3 py-2 text-zinc-200 text-sm outline-none focus:ring-1 focus:ring-accent transition-all"
                  />
                </div>
                <div className="flex-1 space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500">JPEG Quality</label>
                  <div className="relative">
                    <input 
                      type="number" 
                      step="1"
                      min="1"
                      max="100"
                      value={Math.round((sheetLayout.exportQuality.customJpegQuality || 0.9) * 100)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val !== '') {
                          setExportQuality({ ...sheetLayout.exportQuality, customJpegQuality: Math.max(1, Math.min(100, Number(val))) / 100 });
                        }
                      }}
                      className="w-full bg-zinc-900 border border-zinc-700/50 rounded-lg pl-3 pr-7 py-2 text-zinc-200 text-sm outline-none focus:ring-1 focus:ring-accent transition-all"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm pointer-events-none font-medium">%</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4 pt-4 border-t border-zinc-800/50">
            <div 
              tabIndex={0} 
              onClick={() => setShowAutoFillTooltip(!showAutoFillTooltip)}
              onBlur={() => setShowAutoFillTooltip(false)}
              className="flex items-center gap-3 group/tooltip relative outline-none"
            >
              <label className="flex items-center gap-3 cursor-pointer group flex-1">
                <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all duration-200 ${autoFill ? 'bg-accent border-accent text-white shadow-md shadow-accent/20 tactile-btn-accent' : 'border-zinc-600 bg-black group-hover:border-zinc-400 tactile-recessed'}`}>
                  {autoFill && <svg viewBox="0 0 14 14" fill="none" className="w-3.5 h-3.5"><path d="M3 8L6 11L11 3.5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"></path></svg>}
                </div>
                <input type="checkbox" checked={autoFill} onChange={(e) => {
                  triggerHaptic();
                  setAutoFill(e.target.checked);
                  if (!e.target.checked) {
                    printItems.forEach(item => updatePrintItemCopies(item.id, 1));
                  }
                }} className="hidden" />
                <span className="text-sm font-medium text-zinc-300 select-none">Smart Auto-Fill & Arrange</span>
              </label>
              <Info size={16} className="text-zinc-600 cursor-help" />
              <div className={`absolute right-0 bottom-full mb-2 hidden group-hover/tooltip:block w-64 p-3 bg-zinc-800 text-xs text-zinc-200 rounded-xl shadow-xl z-50 text-left border border-zinc-700 font-medium leading-relaxed ${showAutoFillTooltip ? 'block!' : ''}`}>
                Automatically fills and arranges as many photo copies as possible on a single page. Turn this off to manually choose the number of copies for each photo.
              </div>
            </div>

            <div 
              tabIndex={0} 
              onClick={() => setShowBorderTooltip(!showBorderTooltip)}
              onBlur={() => setShowBorderTooltip(false)}
              className="flex items-center gap-3 group/tooltip relative outline-none"
            >
              <label className="flex items-center gap-3 cursor-pointer group flex-1">
                <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all duration-200 ${sheetLayout.drawPhotoFrame ? 'bg-accent border-accent text-white shadow-md shadow-accent/20 tactile-btn-accent' : 'border-zinc-600 bg-black group-hover:border-zinc-400 tactile-recessed'}`}>
                  {sheetLayout.drawPhotoFrame && <svg viewBox="0 0 14 14" fill="none" className="w-3.5 h-3.5"><path d="M3 8L6 11L11 3.5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"></path></svg>}
                </div>
                <input type="checkbox" checked={sheetLayout.drawPhotoFrame} onChange={(e) => { triggerHaptic(); setDrawPhotoFrame(e.target.checked); }} className="hidden" />
                <span className="text-sm font-medium text-zinc-300 select-none">Add Black Border on each Photo</span>
              </label>
              <Info size={16} className="text-zinc-600 cursor-help" />
              <div className={`absolute right-0 bottom-full mb-2 hidden group-hover/tooltip:block w-52 p-3 bg-zinc-800 text-xs text-zinc-200 rounded-xl shadow-xl z-50 text-left border border-zinc-700 font-medium leading-relaxed ${showBorderTooltip ? 'block!' : ''}`}>
                Adds a thin solid border around each photo in the final print.
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <button 
        id="generate-pdf-btn"
        onClick={handleGeneratePdf} 
        disabled={isGenerating || printItems.length === 0}
        className="hidden"
      />

      {/* PDF Modal overlay */}
      {pdfPreviewUrl && createPortal(
        <div role="dialog" aria-label="PDF Preview" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 sm:p-8 animate-in fade-in duration-300">
          <div className="bg-zinc-900 border border-zinc-800/80 rounded-xl w-full max-w-5xl h-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden scale-in-center">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800/80 bg-zinc-900 shadow-md">
              <h3 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
                <Eye size={18} className="text-accent" />
                Preview & Export
              </h3>
              <div className="flex items-center gap-3">
                <a 
                  href={pdfPreviewUrl} 
                  download={getDynamicFilename()}
                  className="hidden sm:flex items-center gap-2 bg-accent hover:bg-accent/90 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-accent/20 tactile-btn-accent"
                >
                  <FileDown size={16} /> Download PDF
                </a>
                <div className="hidden sm:block w-px h-6 bg-zinc-800 mx-1"></div>
                <button 
                  onClick={() => setPdfPreviewUrl(null)}
                  className="p-2.5 text-zinc-400 hover:text-white hover:bg-zinc-800/80 rounded-xl transition-all"
                  aria-label="Close"
                >
                  <X size={18} strokeWidth={2.5} />
                </button>
              </div>
            </div>
            <iframe 
              src={pdfPreviewUrl}
              title="PDF Preview" 
              className="hidden md:block w-full flex-1 bg-zinc-950/50"
            />
            <div className="md:hidden flex-1 flex flex-col items-center justify-center p-8 text-center bg-zinc-950/50">
              <FileDown size={48} className="text-accent mb-4 opacity-80" />
              <h4 className="text-lg font-bold text-white mb-2">Your PDF is Ready!</h4>
              <p className="text-sm text-zinc-400 mb-8 max-w-xs leading-relaxed">
                Mobile browsers cannot preview PDFs directly. Tap the button below to save or view your file.
              </p>
              <a 
                href={pdfPreviewUrl} 
                download={getDynamicFilename()}
                className="flex items-center justify-center gap-2 bg-accent hover:bg-accent/90 text-white px-8 py-4 rounded-xl text-base font-bold transition-all shadow-lg shadow-accent/20 tactile-btn-accent w-full max-w-xs"
              >
                <FileDown size={20} /> Download PDF
              </a>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
