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

      // Per-scale Upper/Lower tine tier flip: { scaleId: boolean }
      flippedTiers: {},

      // Custom Scale Definition (active scratchpad)
      customNotes: [],

      // User-named saved custom instruments: [{ id, label, category: 'My Instruments', notes }]
      savedInstruments: [],

      setScale: (id) => set({ currentScaleId: id }),

      toggleFlipTiers: (scaleId) => set((state) => ({
        flippedTiers: {
          ...(state.flippedTiers || {}),
          [scaleId]: !state.flippedTiers?.[scaleId]
        }
      })),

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
          note,
          midi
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

      toggleCustomNoteTier: (id) => set((state) => {
        const isFlipped = Boolean(state.flippedTiers?.[state.currentScaleId]);
        return {
          customNotes: state.customNotes.map((n, idx) => {
            if (n.id !== id) return n;
            const defaultUpper = idx % 2 === 1;
            const currentBaseUpper = n.tier === 'upper' ? true : n.tier === 'lower' ? false : defaultUpper;
            const currentEffectiveUpper = isFlipped ? !currentBaseUpper : currentBaseUpper;
            const nextEffectiveUpper = !currentEffectiveUpper;
            const nextBaseUpper = isFlipped ? !nextEffectiveUpper : nextEffectiveUpper;
            return { ...n, tier: nextBaseUpper ? 'upper' : 'lower' };
          })
        };
      }),

      saveCustomInstrument: (name) => {
        const cleanName = (name || '').trim();
        if (!cleanName) return null;
        const state = get();
        const sourceNotes = state.customNotes.length > 0
          ? state.customNotes
          : (state.savedInstruments.find(s => s.id === state.currentScaleId)?.notes || []);
        if (sourceNotes.length === 0) return null;

        const id = `my_inst_${Date.now()}`;
        const newInst = {
          id,
          label: cleanName,
          category: 'My Instruments',
          notes: sourceNotes.map((n, idx) => ({
            ...n,
            id: `${id}_${idx}_${n.midi}`
          }))
        };
        const currentFlipped = Boolean(state.flippedTiers?.[state.currentScaleId]);
        set({
          savedInstruments: [...(state.savedInstruments || []), newInst],
          currentScaleId: id,
          flippedTiers: {
            ...(state.flippedTiers || {}),
            [id]: currentFlipped
          }
        });
        return newInst;
      },

      deleteSavedInstrument: (id) => set((state) => ({
        savedInstruments: (state.savedInstruments || []).filter(s => s.id !== id),
        currentScaleId: state.currentScaleId === id ? 'b9_am' : state.currentScaleId
      })),

      getScaleInfo: (scaleId) => {
        const state = get();
        const targetId = scaleId || state.currentScaleId;
        const saved = (state.savedInstruments || []).find(s => s.id === targetId);
        if (saved) return saved;
        return SCALES[targetId] || SCALES.b9_am;
      },

      // Selector
      getActiveLanes: () => {
        const state = get();
        let rawNotes = [];

        if (state.currentScaleId === 'custom') {
          rawNotes = state.customNotes;
        } else {
          const saved = (state.savedInstruments || []).find(s => s.id === state.currentScaleId);
          rawNotes = saved ? saved.notes : (SCALES[state.currentScaleId]?.notes || SCALES.b9_am.notes);
        }

        const scaleCalib = state.calibrations[state.currentScaleId] || {};
        const isFlipped = Boolean(state.flippedTiers?.[state.currentScaleId]);

        return rawNotes.map((n, i) => {
          const defaultUpper = i % 2 === 1;
          const baseUpper = n.tier === 'upper' ? true : n.tier === 'lower' ? false : defaultUpper;
          return {
            ...n,
            laneIndex: i,
            calibrationOffset: scaleCalib[n.midi] || 0,
            isUpperTier: isFlipped ? !baseUpper : baseUpper
          };
        });
      }
    }),
    { name: 'kalimba-tuner-store' }
  )
);

export default useTunerStore;
