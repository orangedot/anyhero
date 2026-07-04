export const SCALES = {
  b9_am: {
    id: 'b9_am',
    label: "Hokema B9 - A Minor",
    notes: [
      { id: 'A4_L', note: 'A4', midi: 69 },
      { id: 'C5_L', note: 'C5', midi: 72 },
      { id: 'C4_C', note: 'C4', midi: 60 },
      { id: 'A4_R', note: 'A4', midi: 69 },
      { id: 'A3_R', note: 'A3', midi: 57 },
      { id: 'F4_R', note: 'F4', midi: 65 },
      { id: 'E4_R', note: 'E4', midi: 64 },
      { id: 'E5_R', note: 'E5', midi: 76 },
      { id: 'B4_R', note: 'B4', midi: 71 }
    ]
  },
  hokema_b7: {
    id: 'hokema_b7',
    label: "Hokema B7 - Pentatonic",
    notes: [
      { id: 'E4', note: 'E4', midi: 64 },
      { id: 'G4', note: 'G4', midi: 67 },
      { id: 'D5', note: 'D5', midi: 74 },
      { id: 'E5', note: 'E5', midi: 76 }, // Highest
      { id: 'C5', note: 'C5', midi: 72 },
      { id: 'A4', note: 'A4', midi: 69 },
      { id: 'A3', note: 'A3', midi: 45 }  // Lowest/Deepest
    ]
  },
  generic_17_c: {
    id: 'generic_17_c',
    label: "Standard 17-Key (C Major)",
    notes: [
      { id: 'D6', note: 'D6', midi: 86 },
      { id: 'B5', note: 'B5', midi: 83 },
      { id: 'G5', note: 'G5', midi: 79 },
      { id: 'E5', note: 'E5', midi: 76 },
      { id: 'C5', note: 'C5', midi: 72 },
      { id: 'A4', note: 'A4', midi: 69 },
      { id: 'F4', note: 'F4', midi: 65 },
      { id: 'D4', note: 'D4', midi: 62 },
      { id: 'C4', note: 'C4', midi: 60 }, // Center
      { id: 'E4', note: 'E4', midi: 64 },
      { id: 'G4', note: 'G4', midi: 67 },
      { id: 'B4', note: 'B4', midi: 71 },
      { id: 'D5', note: 'D5', midi: 74 },
      { id: 'F5', note: 'F5', midi: 77 },
      { id: 'A5', note: 'A5', midi: 81 },
      { id: 'C6', note: 'C6', midi: 84 },
      { id: 'E6', note: 'E6', midi: 88 }
    ]
  },
  // Placeholder for user custom scale
  custom: {
    id: 'custom',
    label: "Custom Setup",
    notes: [] // Will be populated by user
  }
};