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
  const setExportQuality = useAppStore(state => state.setExportQuality);
  const setDrawPhotoFrame = useAppStore(state => state.setDrawPhotoFrame);
  const updatePrintItemCopies = useAppStore(state => state.updatePrintItemCopies);
  const removePrintItem = useAppStore(state => state.removePrintItem);
  
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [autoFill, setAutoFill] = useState(true);

  // Revoke PDF preview Object URL on unmount to prevent Blob memory leak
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
        // Auto-distribute to fill exactly 1 page equally, handling mixed sizes perfectly
        // by simulating the actual layout engine.
        let distributedItems = printItems.map(item => ({ ...item, copies: 1 }));
        
        // If we already overflow at 1 copy per item, we just keep it as 1 copy.
        const initialTest = calculateLayout(distributedItems, sheetLayout);
        
        if (initialTest.pages.length <= 1) {
          let currentBaseCopies = 1;
          
          // Find the maximum base copies where everyone gets the exact same amount
          while (true) {
            const testItems = printItems.map(item => ({ ...item, copies: currentBaseCopies + 1 }));
            const result = calculateLayout(testItems, sheetLayout);
            if (result.pages.length > 1) {
              break;
            }
            currentBaseCopies++;
            distributedItems = testItems;
          }

          // Try to add remainder copies sequentially to fill any remaining small gaps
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

      // 1. Run Final Layout Engine
      const layoutResult = calculateLayout(finalItemsToLayout, sheetLayout);

      // 2. Map LayoutResult to PdfInstructions by attaching the Blobs
      const pdfPages: PdfPageInstruction[] = layoutResult.pages.map(page => {
        const instructions: PdfInstruction[] = page.items.map(item => {
          // Find the PrintItem to get the EditedImageId
          const printItem = printItems.find(pi => pi.id === item.printItemId);
          if (!printItem) throw new Error("PrintItem not found");
          
          // Find the EditedImage to get the Blob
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

      // 3. Generate PDF Blob
      const pdfBlob = await generatePdf(pdfPages, sheetLayout.pageSize, {
        drawPhotoFrame: sheetLayout.drawPhotoFrame,
        exportQuality: sheetLayout.exportQuality
      });

      // 4. Update UI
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
    <div style={{ border: '1px solid #444', borderRadius: '8px', padding: '20px', background: '#222', marginBottom: '30px' }}>
      <h2 style={{ fontSize: '1.2rem', marginBottom: '15px' }}>Export Engine (PDF)</h2>
      
      <div style={{ marginBottom: '20px', display: 'flex', gap: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
        <strong>Paper Size:</strong>
        <select 
          onChange={(e) => {
            const [w, h] = e.target.value.split(',').map(Number);
            // Respect the current orientation when changing paper size
            const isLandscape = sheetLayout.pageSize.width > sheetLayout.pageSize.height;
            if (isLandscape) {
              setPageDimensions(Math.max(w, h), Math.min(w, h));
            } else {
              setPageDimensions(Math.min(w, h), Math.max(w, h));
            }
          }}
          style={{ padding: '4px', background: '#333', color: '#fff', border: '1px solid #555', borderRadius: '4px' }}
          value={`${Math.min(sheetLayout.pageSize.width, sheetLayout.pageSize.height)},${Math.max(sheetLayout.pageSize.width, sheetLayout.pageSize.height)}`}
        >
          <option value="210,297">A4 (210x297mm)</option>
          <option value="297,420">A3 (297x420mm)</option>
          <option value="216,279">US Letter (216x279mm)</option>
          <option value="216,356">US Legal (216x356mm)</option>
          <option value="102,152">4x6" Photo (102x152mm)</option>
        </select>

        <strong>Orientation:</strong>
        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
          <input 
            type="radio" 
            name="orientation" 
            checked={sheetLayout.pageSize.width <= sheetLayout.pageSize.height} 
            onChange={() => setOrientation('portrait')}
          />
          Portrait
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
          <input 
            type="radio" 
            name="orientation" 
            checked={sheetLayout.pageSize.width > sheetLayout.pageSize.height} 
            onChange={() => setOrientation('landscape')}
          />
          Landscape
        </label>
      </div>

      <div style={{ marginBottom: '20px', display: 'flex', gap: '15px', alignItems: 'center' }}>
        <strong>Cut Line Style:</strong>
        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
          <input 
            type="radio" 
            name="cutLineStyle" 
            checked={!sheetLayout.drawCutLines} 
            onChange={() => setDrawCutLines(false)}
          />
          None
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
          <input 
            type="radio" 
            name="cutLineStyle" 
            checked={sheetLayout.drawCutLines && sheetLayout.cutLineStyle === 'dashed-grid'} 
            onChange={() => {
              setDrawCutLines(true);
              setCutLineStyle('dashed-grid');
            }}
          />
          Dashed Grid
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
          <input 
            type="radio" 
            name="cutLineStyle" 
            checked={sheetLayout.drawCutLines && sheetLayout.cutLineStyle === 'corner-marks'} 
            onChange={() => {
              setDrawCutLines(true);
              setCutLineStyle('corner-marks');
            }}
          />
          Corner Marks
        </label>
      </div>

      <div style={{ marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
          <strong>Export Quality:</strong>
          {(['fast', 'good', 'best', 'original', 'custom'] as const).map(preset => (
            <label key={preset} style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', textTransform: 'capitalize' }}>
              <input 
                type="radio" 
                name="exportQuality" 
                checked={sheetLayout.exportQuality.preset === preset} 
                onChange={() => setExportQuality({ 
                  preset, 
                  customDpi: preset === 'custom' ? (sheetLayout.exportQuality.customDpi || 300) : undefined,
                  customJpegQuality: preset === 'custom' ? (sheetLayout.exportQuality.customJpegQuality || 0.85) : undefined
                })}
              />
              {preset}
            </label>
          ))}
        </div>
        
        {sheetLayout.exportQuality.preset === 'custom' && (
          <div style={{ padding: '10px', background: '#333', borderRadius: '4px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ width: '120px' }}>Max DPI:</label>
              <input 
                type="range" 
                min="72" max="1200" step="1"
                value={sheetLayout.exportQuality.customDpi || 300}
                onChange={e => setExportQuality({ ...sheetLayout.exportQuality, customDpi: parseInt(e.target.value) })}
                style={{ flex: 1 }}
              />
              <span style={{ width: '50px', textAlign: 'right' }}>{sheetLayout.exportQuality.customDpi || 300}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ width: '120px' }}>JPEG Quality:</label>
              <input 
                type="range" 
                min="0.1" max="1.0" step="0.01"
                value={sheetLayout.exportQuality.customJpegQuality || 0.85}
                onChange={e => setExportQuality({ ...sheetLayout.exportQuality, customJpegQuality: parseFloat(e.target.value) })}
                style={{ flex: 1 }}
              />
              <span style={{ width: '50px', textAlign: 'right' }}>{Math.round((sheetLayout.exportQuality.customJpegQuality || 0.85) * 100)}%</span>
            </div>
          </div>
        )}
      </div>

      <div style={{ marginBottom: '20px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', padding: '10px', background: '#333', borderRadius: '4px' }}>
          <input 
            type="checkbox" 
            checked={autoFill} 
            onChange={(e) => setAutoFill(e.target.checked)} 
          />
          <strong>Auto-Fill Single Page</strong>
          <span style={{ fontSize: '0.9em', color: '#aaa' }}>(Automatically calculates quantities to perfectly pack 1 sheet)</span>
        </label>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', padding: '10px', background: '#333', borderRadius: '4px' }}>
          <input 
            type="checkbox" 
            checked={sheetLayout.drawPhotoFrame} 
            onChange={(e) => setDrawPhotoFrame(e.target.checked)} 
          />
          <strong>Draw Black Frame on Photos</strong>
          <span style={{ fontSize: '0.9em', color: '#aaa' }}>(Adds a 0.2mm solid black border exactly on the photo edge)</span>
        </label>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ fontSize: '1rem', marginBottom: '10px' }}>Print Queue ({printItems.length} items)</h3>
        {printItems.length === 0 ? (
          <p style={{ color: '#aaa', fontStyle: 'italic' }}>Queue is empty. Add crops from the tool above.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {printItems.map((item) => {
              const image = editedImages.find(img => img.id === item.editedImageId);
              return (
                <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '15px', padding: '10px', background: '#111', borderRadius: '4px' }}>
                  {image && (
                    <img src={image.previewUrl} alt="queue item" style={{ width: '40px', height: '40px', objectFit: 'contain', background: '#000' }} />
                  )}
                  <div style={{ flex: 1 }}>
                    <span style={{ fontSize: '0.9em', color: '#ccc' }}>Size: {item.targetDimensions.width}x{item.targetDimensions.height}mm</span>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <label style={{ fontSize: '0.9em', color: autoFill ? '#666' : '#fff' }}>Copies:</label>
                    <input 
                      type="number" 
                      min="1"
                      value={item.copies} 
                      disabled={autoFill}
                      onChange={(e) => updatePrintItemCopies(item.id, parseInt(e.target.value) || 1)}
                      style={{ 
                        width: '60px', 
                        padding: '4px',
                        background: autoFill ? '#222' : '#fff',
                        color: autoFill ? '#666' : '#000',
                        border: '1px solid #444',
                        borderRadius: '4px'
                      }} 
                    />
                    <button 
                      onClick={() => removePrintItem(item.id)}
                      style={{ padding: '4px 8px', fontSize: '0.8em', background: '#550000', border: 'none' }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <button 
        onClick={handleGeneratePdf} 
        disabled={isGenerating || printItems.length === 0}
        style={{ width: '100%', padding: '12px', fontSize: '1.1rem', background: '#00cc66', color: '#000', fontWeight: 'bold', border: 'none', borderRadius: '4px', cursor: printItems.length > 0 ? 'pointer' : 'not-allowed' }}
      >
        {isGenerating ? 'Generating...' : 'Run Engine & Generate PDF'}
      </button>

      {pdfPreviewUrl && (
        <div style={{ marginTop: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h3 style={{ margin: 0 }}>PDF Preview</h3>
            <a 
              href={pdfPreviewUrl} 
              download="A4_PDF_photoprint.pages.dev.pdf"
              style={{
                display: 'inline-block',
                padding: '8px 16px',
                background: '#00cc66',
                color: '#000',
                textDecoration: 'none',
                fontWeight: 'bold',
                borderRadius: '4px'
              }}
            >
              Download PDF
            </a>
          </div>
          <iframe 
            src={pdfPreviewUrl} 
            width="100%" 
            height="600px" 
            style={{ border: '1px solid #555', background: 'white', borderRadius: '4px' }}
          />
        </div>
      )}
    </div>
  );
};
