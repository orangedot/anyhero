import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SCALES } from '../utils/scales';

export { SCALES };

const useTunerStore = create(
  persist(
    (set, get) => ({
      currentScaleId: 'b9_am',
      
      // Calibrations: { scaleId: { noteMidi: offsetCents } }
      calibrations: {},
      
      // Custom Scale Definition
      customNotes: [], 

      setScale: (id) => set({ currentScaleId: id }),

      setCalibration: (scaleId, noteMidi, cents) => set((state) => ({
        calibrations: {
          ...state.calibrations,
          [scaleId]: {
            ...(state.calibrations[scaleId] || {}),
            [noteMidi]: cents
          }
        }
      })),

      // Allow user to define their own lanes
      setCustomNotes: (notes) => set({ customNotes: notes }),

      addCustomNote: (midi, note) => set((state) => {
        const newNote = {
          id: `custom_${midi}_${Date.now()}`,
          note: note,
          midi: midi
        };
        return {
          customNotes: [...state.customNotes, newNote]
        };
      }),

      removeCustomNote: (id) => set((state) => ({
        customNotes: state.customNotes.filter(n => n.id !== id)
      })),

      moveCustomNote: (id, direction) => set((state) => {
        const idx = state.customNotes.findIndex(n => n.id === id);
        if (idx === -1) return {};
        const targetIdx = idx + direction;
        if (targetIdx < 0 || targetIdx >= state.customNotes.length) return {};
        
        const newNotes = [...state.customNotes];
        const temp = newNotes[idx];
        newNotes[idx] = newNotes[targetIdx];
        newNotes[targetIdx] = temp;
        return { customNotes: newNotes };
      }),

      // Selector
      getActiveLanes: () => {
        const state = get();
        let rawNotes = [];
        
        if (state.currentScaleId === 'custom') {
            rawNotes = state.customNotes;
        } else {
            rawNotes = SCALES[state.currentScaleId]?.notes || SCALES['b9_am'].notes;
        }

        const scaleCalib = state.calibrations[state.currentScaleId] || {};

        return rawNotes.map((n, i) => ({
          ...n,
          laneIndex: i,
          calibrationOffset: scaleCalib[n.midi] || 0
        }));
      }
    }),
    { name: 'kalimba-tuner-store' }
  )
);

export default useTunerStore;