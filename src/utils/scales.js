export const SCALES = {
  b9_am: {
    id: 'b9_am',
    label: "Hokema B9 - A Minor (Standard)",
    category: "Hokema B-Series",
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
  hokema_b5: {
    id: 'hokema_b5',
    label: "Hokema B5 - F Minor (5-Key)",
    category: "Hokema B-Series",
    notes: [
      { id: 'G#5', note: 'G#5', midi: 80 },
      { id: 'C5_L', note: 'C5', midi: 72 },
      { id: 'F4', note: 'F4', midi: 65 },
      { id: 'F5', note: 'F5', midi: 77 },
      { id: 'C6', note: 'C6', midi: 84 }
    ]
  },
  hokema_b7: {
    id: 'hokema_b7',
    label: "Hokema B7 - C Pentatonic (7-Key)",
    category: "Hokema B-Series",
    notes: [
      { id: 'E4', note: 'E4', midi: 64 },
      { id: 'G4', note: 'G4', midi: 67 },
      { id: 'D5', note: 'D5', midi: 74 },
      { id: 'E5', note: 'E5', midi: 76 }, // Highest
      { id: 'C5', note: 'C5', midi: 72 },
      { id: 'A4', note: 'A4', midi: 69 },
      { id: 'A3', note: 'A3', midi: 57 }  // Deepest root A3
    ]
  },
  hokema_b11: {
    id: 'hokema_b11',
    label: "Hokema B11 Melody - G Major (11-Key)",
    category: "Hokema B-Series",
    notes: [
      { id: 'G5', note: 'G5', midi: 79 },
      { id: 'A4', note: 'A4', midi: 69 },
      { id: 'E5', note: 'E5', midi: 76 },
      { id: 'D4', note: 'D4', midi: 62 },
      { id: 'C5', note: 'C5', midi: 72 },
      { id: 'G3', note: 'G3', midi: 55 },
      { id: 'D5', note: 'D5', midi: 74 },
      { id: 'G4', note: 'G4', midi: 67 },
      { id: 'F#5', note: 'F#5', midi: 78 },
      { id: 'B4', note: 'B4', midi: 71 },
      { id: 'A5', note: 'A5', midi: 81 }
    ]
  },
  hokema_b15: {
    id: 'hokema_b15',
    label: "Hokema B15 - G Major (15-Key)",
    category: "Hokema B-Series",
    notes: [
      { id: 'F#5', note: 'F#5', midi: 78 },
      { id: 'E5', note: 'E5', midi: 76 },
      { id: 'D5', note: 'D5', midi: 74 },
      { id: 'C5', note: 'C5', midi: 72 },
      { id: 'B4', note: 'B4', midi: 71 },
      { id: 'A4', note: 'A4', midi: 69 },
      { id: 'G4', note: 'G4', midi: 67 },
      { id: 'G3', note: 'G3', midi: 55 }, // Center Low G
      { id: 'A3', note: 'A3', midi: 57 },
      { id: 'B3', note: 'B3', midi: 59 },
      { id: 'C4', note: 'C4', midi: 60 },
      { id: 'D4', note: 'D4', midi: 62 },
      { id: 'E4', note: 'E4', midi: 64 },
      { id: 'F#4', note: 'F#4', midi: 66 },
      { id: 'G5_R', note: 'G5', midi: 79 }
    ]
  },
  hokema_b17: {
    id: 'hokema_b17',
    label: "Hokema B17 - C Major (17-Key)",
    category: "Hokema B-Series",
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
  hokema_b17_mini: {
    id: 'hokema_b17_mini',
    label: "Hokema B17 Mini - C Major (17-Key)",
    category: "Hokema B-Series",
    notes: [
      { id: 'D6', note: 'D6', midi: 86 },
      { id: 'B5', note: 'B5', midi: 83 },
      { id: 'G5', note: 'G5', midi: 79 },
      { id: 'E5', note: 'E5', midi: 76 },
      { id: 'C5', note: 'C5', midi: 72 },
      { id: 'A4', note: 'A4', midi: 69 },
      { id: 'F4', note: 'F4', midi: 65 },
      { id: 'D4', note: 'D4', midi: 62 },
      { id: 'C4', note: 'C4', midi: 60 },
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
  hokema_twin: {
    id: 'hokema_twin',
    label: "Hokema Twin - A Minor (2x 9-Key)",
    category: "Hokema B-Series",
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
  sansula_basic: {
    id: 'sansula_basic',
    label: "Hokema Sansula Basic / Renaissance - A Minor",
    category: "Hokema Sansula",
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
  sansula_melody: {
    id: 'sansula_melody',
    label: "Hokema Sansula Melody - G Major (11-Key)",
    category: "Hokema Sansula",
    notes: [
      { id: 'G5', note: 'G5', midi: 79 },
      { id: 'A4', note: 'A4', midi: 69 },
      { id: 'E5', note: 'E5', midi: 76 },
      { id: 'D4', note: 'D4', midi: 62 },
      { id: 'C5', note: 'C5', midi: 72 },
      { id: 'G3', note: 'G3', midi: 55 },
      { id: 'D5', note: 'D5', midi: 74 },
      { id: 'G4', note: 'G4', midi: 67 },
      { id: 'F#5', note: 'F#5', midi: 78 },
      { id: 'B4', note: 'B4', midi: 71 },
      { id: 'A5', note: 'A5', midi: 81 }
    ]
  },
  generic_17_c: {
    id: 'generic_17_c',
    label: "Standard 17-Key (C Major)",
    category: "Standard & Custom",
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
  custom: {
    id: 'custom',
    label: "Custom Setup (Build Your Own)",
    category: "Standard & Custom",
    notes: [] // Will be populated by user
  }
};
