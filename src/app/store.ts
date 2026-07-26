import { create } from 'zustand';
import type { SourceImage, EditedImage, PrintItem, SheetLayout, ExportQuality } from '../shared/types';

interface AppState {
  sourceImages: SourceImage[];
  editedImages: EditedImage[];
  printItems: PrintItem[];
  sheetLayout: SheetLayout;
  
  // Actions
  addSourceImage: (image: SourceImage) => void;
  removeSourceImage: (id: string) => void;
  addEditedImage: (image: EditedImage) => void;
  removeEditedImage: (id: string) => void;
  addPrintItem: (item: PrintItem) => void;
  removePrintItem: (id: string) => void;
  updatePrintItemCopies: (id: string, copies: number) => void;
  clearPrintItems: () => void;
  setOrientation: (orientation: 'portrait' | 'landscape') => void;
  setPageDimensions: (width: number, height: number) => void;
  setCutLineStyle: (style: 'dashed-grid' | 'corner-marks') => void;
  setDrawCutLines: (draw: boolean) => void;
  setDrawPhotoFrame: (draw: boolean) => void;
  setExportQuality: (quality: ExportQuality) => void;
}

export const useAppStore = create<AppState>((set) => ({
  sourceImages: [],
  editedImages: [],
  printItems: [],
  sheetLayout: {
    pageSize: { width: 210, height: 297, unit: 'mm' }, // A4 default
    spacingMm: 5,
    drawCutLines: true,
    cutLineStyle: 'dashed-grid',
    drawPhotoFrame: true,
    exportQuality: { preset: 'original' },
  },

  addSourceImage: (image) => 
    set((state) => ({ sourceImages: [...state.sourceImages, image] })),
    
  removeSourceImage: (id) =>
    set((state) => {
      const imageToRemove = state.sourceImages.find(img => img.id === id);
      if (imageToRemove) {
        URL.revokeObjectURL(imageToRemove.url);
      }
      return {
        sourceImages: state.sourceImages.filter(img => img.id !== id),
        // Also remove any child edited images
        editedImages: state.editedImages.filter(img => {
          if (img.sourceImageId === id) {
            URL.revokeObjectURL(img.previewUrl);
            return false;
          }
          return true;
        })
      };
    }),

  addEditedImage: (image) =>
    set((state) => ({ editedImages: [...state.editedImages, image] })),

  removeEditedImage: (id) =>
    set((state) => {
      const imageToRemove = state.editedImages.find(img => img.id === id);
      if (imageToRemove) {
        URL.revokeObjectURL(imageToRemove.previewUrl);
      }
      return {
        editedImages: state.editedImages.filter(img => img.id !== id),
        // Also remove dependent print items
        printItems: state.printItems.filter(item => item.editedImageId !== id)
      };
    }),

  addPrintItem: (item) =>
    set((state) => ({ printItems: [...state.printItems, item] })),

  removePrintItem: (id) =>
    set((state) => ({ printItems: state.printItems.filter(item => item.id !== id) })),

  updatePrintItemCopies: (id, copies) =>
    set((state) => ({
      printItems: state.printItems.map(item => 
        item.id === id ? { ...item, copies } : item
      )
    })),

  clearPrintItems: () =>
    set(() => ({ printItems: [] })),

  setOrientation: (orientation) => 
    set((state) => {
      const currentWidth = state.sheetLayout.pageSize.width;
      const currentHeight = state.sheetLayout.pageSize.height;
      const isCurrentlyPortrait = currentWidth <= currentHeight;
      
      if (orientation === 'portrait' && !isCurrentlyPortrait) {
        return { sheetLayout: { ...state.sheetLayout, pageSize: { ...state.sheetLayout.pageSize, width: currentHeight, height: currentWidth } } };
      }
      if (orientation === 'landscape' && isCurrentlyPortrait) {
        return { sheetLayout: { ...state.sheetLayout, pageSize: { ...state.sheetLayout.pageSize, width: currentHeight, height: currentWidth } } };
      }
      return state;
    }),

  setPageDimensions: (width, height) =>
    set((state) => ({
      sheetLayout: {
        ...state.sheetLayout,
        pageSize: { ...state.sheetLayout.pageSize, width, height }
      }
    })),

  setCutLineStyle: (style) =>
    set((state) => ({
      sheetLayout: { ...state.sheetLayout, cutLineStyle: style }
    })),

  setDrawCutLines: (draw) =>
    set((state) => ({
      sheetLayout: { ...state.sheetLayout, drawCutLines: draw }
    })),

  setDrawPhotoFrame: (draw) =>
    set((state) => ({
      sheetLayout: { ...state.sheetLayout, drawPhotoFrame: draw }
    })),

  setExportQuality: (quality) =>
    set((state) => ({
      sheetLayout: { ...state.sheetLayout, exportQuality: quality }
    })),
}));
