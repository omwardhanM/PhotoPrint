import { useState, useEffect, type FC } from 'react';
import { useAppStore } from '../../app/store';
import { calculateLayout } from '../sheet/arrangePhotos';
import { generatePdf } from './generatePdf';
import type { PdfInstruction, PdfPageInstruction } from '../../shared/types';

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

      if (pdfPreviewUrl) {
        URL.revokeObjectURL(pdfPreviewUrl);
      }
      setPdfPreviewUrl(URL.createObjectURL(pdfBlob));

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
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-semibold text-zinc-300">Queued Photos</h3>
            <span className="text-xs font-medium text-zinc-500 bg-zinc-800 px-2 py-0.5 rounded-full">{printItems.length} items</span>
          </div>
          <div className="space-y-2 max-h-[200px] overflow-y-auto custom-scrollbar pr-2 -mr-2">
            {printItems.map(item => {
              const editedImage = editedImages.find(ei => ei.id === item.editedImageId);
              if (!editedImage) return null;
              
              return (
                <div key={item.id} className="flex items-center gap-3 bg-zinc-950 border border-zinc-800 rounded-lg p-2">
                  <div className="w-10 h-10 bg-zinc-900 rounded overflow-hidden shadow-inner flex-shrink-0">
                    <img src={editedImage.previewUrl} className="w-full h-full object-contain" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-zinc-300 font-medium">{editedImage.targetDimensions.width}x{editedImage.targetDimensions.height}mm</p>
                  </div>
                  
                  {/* Copies Control */}
                  <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-700 rounded-md overflow-hidden">
                    <button 
                      disabled={autoFill || item.copies <= 1}
                      onClick={() => updatePrintItemCopies(item.id, item.copies - 1)}
                      className="px-2 py-1 text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 transition-colors"
                    >-</button>
                    <span className={`text-xs font-mono w-4 text-center ${autoFill ? 'text-zinc-600' : 'text-zinc-200'}`}>
                      {autoFill ? '∞' : item.copies}
                    </span>
                    <button 
                      disabled={autoFill}
                      onClick={() => updatePrintItemCopies(item.id, item.copies + 1)}
                      className="px-2 py-1 text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 transition-colors"
                    >+</button>
                  </div>
                  
                  <button 
                    onClick={() => removePrintItem(item.id)}
                    className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-400/10 rounded-md transition-colors"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                  </button>
                </div>
              );
            })}
          </div>
          {autoFill && (
            <div className="mt-4 p-3 bg-blue-900/20 border border-blue-900/50 rounded-lg flex items-start gap-3">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-400 mt-0.5 shrink-0"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
              <p className="text-sm text-blue-300/90 leading-relaxed">
                Manual quantity disabled while "Smart Auto-Fill & Arrange" is enabled.
              </p>
            </div>)}
        </div>
      )}

      {/* EXPORT CONFIG */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 shadow-sm">
        <div className="space-y-5">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300 block">Paper Size</label>
            <select 
              onChange={(e) => {
                const [w, h] = e.target.value.split(',').map(Number);
                const isLandscape = sheetLayout.pageSize.width > sheetLayout.pageSize.height;
                if (isLandscape) setPageDimensions(Math.max(w, h), Math.min(w, h));
                else setPageDimensions(Math.min(w, h), Math.max(w, h));
              }}
              className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5 text-zinc-100 text-sm outline-none focus:border-blue-500 transition-colors cursor-pointer"
              value={`${Math.min(sheetLayout.pageSize.width, sheetLayout.pageSize.height)},${Math.max(sheetLayout.pageSize.width, sheetLayout.pageSize.height)}`}
            >
              <option value="210,297">A4 (210 × 297 mm)</option>
              <option value="297,420">A3 (297 × 420 mm)</option>
              <option value="102,152">4x6 Photo (102 × 152 mm)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300 block">Orientation</label>
            <div className="flex bg-zinc-950 p-1 rounded-lg border border-zinc-700">
              <button 
                onClick={() => setOrientation('portrait')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${sheetLayout.pageSize.width <= sheetLayout.pageSize.height ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}
              >
                Portrait
              </button>
              <button 
                onClick={() => setOrientation('landscape')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${sheetLayout.pageSize.width > sheetLayout.pageSize.height ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}
              >
                Landscape
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300 block">Cut Marks</label>
            <div className="flex bg-zinc-950 p-1 rounded-lg border border-zinc-700">
              <button onClick={() => setDrawCutLines(false)} className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${!sheetLayout.drawCutLines ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}>None</button>
              <button onClick={() => { setDrawCutLines(true); setCutLineStyle('dashed-grid'); }} className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${sheetLayout.drawCutLines && sheetLayout.cutLineStyle === 'dashed-grid' ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}>Grid</button>
              <button onClick={() => { setDrawCutLines(true); setCutLineStyle('corner-marks'); }} className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors ${sheetLayout.drawCutLines && sheetLayout.cutLineStyle === 'corner-marks' ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}>Corners</button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-300 block">Print Quality</label>
            <div className="flex bg-zinc-950 p-1 rounded-lg border border-zinc-700 flex-wrap gap-1">
              <button onClick={() => setExportQuality({ preset: 'fast' })} className={`flex-1 min-w-[60px] py-2 text-sm font-medium rounded-md transition-colors ${sheetLayout.exportQuality.preset === 'fast' ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}>Fast</button>
              <button onClick={() => setExportQuality({ preset: 'good' })} className={`flex-1 min-w-[60px] py-2 text-sm font-medium rounded-md transition-colors ${sheetLayout.exportQuality.preset === 'good' ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}>Good</button>
              <button onClick={() => setExportQuality({ preset: 'best' })} className={`flex-1 min-w-[60px] py-2 text-sm font-medium rounded-md transition-colors ${sheetLayout.exportQuality.preset === 'best' ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}>Best</button>
              <button onClick={() => setExportQuality({ preset: 'original' })} className={`flex-1 min-w-[60px] py-2 text-sm font-medium rounded-md transition-colors ${sheetLayout.exportQuality.preset === 'original' ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}>Max</button>
              <button onClick={() => setExportQuality({ preset: 'custom', customDpi: 300, customJpegQuality: 0.9 })} className={`flex-1 min-w-[60px] py-2 text-sm font-medium rounded-md transition-colors ${sheetLayout.exportQuality.preset === 'custom' ? 'bg-zinc-800 text-zinc-100 shadow' : 'text-zinc-400 hover:text-zinc-200'}`}>Custom</button>
            </div>
            
            {sheetLayout.exportQuality.preset === 'custom' && (
              <div className="flex gap-3 mt-3 bg-zinc-950 border border-zinc-800 rounded-lg p-3">
                <div className="flex-1 space-y-1">
                  <label className="text-xs text-zinc-500">DPI</label>
                  <input 
                    type="number" 
                    value={sheetLayout.exportQuality.customDpi || 300}
                    onChange={(e) => setExportQuality({ ...sheetLayout.exportQuality, customDpi: Number(e.target.value) })}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-zinc-200 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex-1 space-y-1">
                  <label className="text-xs text-zinc-500">JPEG Quality</label>
                  <input 
                    type="number" 
                    step="0.1"
                    min="0.1"
                    max="1.0"
                    value={sheetLayout.exportQuality.customJpegQuality || 0.9}
                    onChange={(e) => setExportQuality({ ...sheetLayout.exportQuality, customJpegQuality: Number(e.target.value) })}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-zinc-200 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 pt-2">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-3 cursor-pointer group">
                <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${autoFill ? 'bg-blue-600 border-blue-600 text-white' : 'border-zinc-600 bg-zinc-900 group-hover:border-zinc-400'}`}>
                  {autoFill && <svg viewBox="0 0 14 14" fill="none" className="w-3.5 h-3.5"><path d="M3 8L6 11L11 3.5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"></path></svg>}
                </div>
                <input type="checkbox" checked={autoFill} onChange={(e) => {
                  setAutoFill(e.target.checked);
                  // Reset copies to 1 if auto-fill is turned off so users don't get huge unexpected numbers
                  if (!e.target.checked) {
                    printItems.forEach(item => updatePrintItemCopies(item.id, 1));
                  }
                }} className="hidden" />
                <span className="text-sm font-medium text-zinc-300 select-none">Smart Auto-Fill & Arrange</span>
              </label>
              <div className="relative group/tooltip flex items-center justify-center cursor-help">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-500 hover:text-zinc-300 transition-colors"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover/tooltip:block w-64 p-2 bg-zinc-800 text-xs text-zinc-200 rounded shadow-xl z-50 text-center">
                  Automatically fills and arranges as many photo copies as possible on a single page. Turn this off to manually choose the number of copies for each photo.
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-zinc-800"></div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-3 cursor-pointer group">
                <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${sheetLayout.drawPhotoFrame ? 'bg-blue-600 border-blue-600 text-white' : 'border-zinc-600 bg-zinc-900 group-hover:border-zinc-400'}`}>
                  {sheetLayout.drawPhotoFrame && <svg viewBox="0 0 14 14" fill="none" className="w-3.5 h-3.5"><path d="M3 8L6 11L11 3.5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor"></path></svg>}
                </div>
                <input type="checkbox" checked={sheetLayout.drawPhotoFrame} onChange={(e) => setDrawPhotoFrame(e.target.checked)} className="hidden" />
                <span className="text-sm font-medium text-zinc-300 select-none">Add Black Border on each Photo</span>
              </label>
              <div className="relative group/tooltip flex items-center justify-center cursor-help">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-500 hover:text-zinc-300 transition-colors"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover/tooltip:block w-48 p-2 bg-zinc-800 text-xs text-zinc-200 rounded shadow-xl z-50 text-center">
                  Adds a thin border around each photo in the final print.
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-zinc-800"></div>
                </div>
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
      {pdfPreviewUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl w-full max-w-5xl h-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-950">
              <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                PDF Preview
              </h3>
              <div className="flex items-center gap-3">
                <a 
                  href={pdfPreviewUrl} 
                  download="Passport_Photos.pdf"
                  className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-md text-sm font-semibold transition-colors shadow-sm shadow-blue-900/20"
                >
                  Download PDF
                </a>
                <button 
                  onClick={() => setPdfPreviewUrl(null)}
                  className="p-2 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-md transition-colors"
                  aria-label="Close"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>
            </div>
            <iframe 
              src={pdfPreviewUrl} 
              className="w-full flex-1 bg-zinc-900"
            />
          </div>
        </div>
      )}
    </div>
  );
};
