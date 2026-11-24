import React, { useState } from 'react';
import useTunerStore, { SCALES } from '../../store/tunerStore';
import { buildScaleShareUrl } from '../../utils/scaleShare';
import ModalDialog from './ModalDialog';
import { IconCheck, IconX, IconTrash } from './Icons';

export default function ModelSelectorModal({ isOpen, onClose, currentScaleId, onSelectScale }) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [copiedLink, setCopiedLink] = useState(false);
  const savedInstruments = useTunerStore(s => s.savedInstruments || []);
  const deleteSavedInstrument = useTunerStore(s => s.deleteSavedInstrument);
  const getActiveLanes = useTunerStore(s => s.getActiveLanes);
  const getScaleInfo = useTunerStore(s => s.getScaleInfo);

  const handleCopyShareLink = async () => {
    const url = buildScaleShareUrl({
      currentScaleId,
      activeScaleMeta: getScaleInfo(currentScaleId),
      lanes: getActiveLanes()
    });
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      window.prompt('Copy share link:', url);
    }
  };

  const baseCategories = ['All', 'Hokema B-Series', 'Hokema Sansula', 'Standard & Custom'];
  const categories = savedInstruments.length > 0
    ? ['All', 'My Instruments', 'Hokema B-Series', 'Hokema Sansula', 'Standard & Custom']
    : baseCategories;

  const allScales = [...savedInstruments, ...Object.values(SCALES)];

  const filteredScales = activeCategory === 'All'
    ? allScales
    : allScales.filter(s => s.category === activeCategory);

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      titleId="model-dialog-title"
      variant="sheet"
    >
      <div className="sheet-drag-handle" />

      <div className="dialog-header">
        <div className="dialog-title-wrap">
          <h3 id="model-dialog-title">Select Kalimba Instrument</h3>
          <span className="dialog-subtitle">Choose your model or a saved custom instrument</span>
        </div>
        <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
          <IconX size={18} />
        </button>
      </div>

      <div className="dialog-tabs-bar">
        {categories.map(cat => (
          <button
            key={cat}
            type="button"
            className={`dialog-tab-pill ${activeCategory === cat ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat)}
          >
            {cat === 'All' ? 'All Models' : cat}
          </button>
        ))}
      </div>

      <div className="dialog-scroll-body studio-scroll">
        <div className="model-cards-list">
          {filteredScales.map(scale => {
            const isSelected = scale.id === currentScaleId;
            const tineCount = scale.notes?.length || 0;
            const isUserSaved = scale.category === 'My Instruments';
            return (
              <div key={scale.id} className={`model-card-row ${isSelected ? 'selected' : ''}`}>
                <button
                  type="button"
                  className={`model-card-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    onSelectScale(scale.id);
                    onClose();
                  }}
                >
                  <div className="model-card-main">
                    <div className="model-card-title-row">
                      <span className="model-card-name">{scale.label}</span>
                      {isSelected && (
                        <span className="model-active-check">
                          <IconCheck size={14} />
                          Active
                        </span>
                      )}
                    </div>
                    <div className="model-card-tags">
                      <span className="model-tag">
                        {tineCount > 0 ? `${tineCount} Tines` : 'Custom Keys'}
                      </span>
                      <span className="model-tag">{scale.category}</span>
                    </div>
                  </div>
                </button>
                {isUserSaved && (
                  <button
                    type="button"
                    className="btn-icon model-delete-btn"
                    onClick={() => deleteSavedInstrument(scale.id)}
                    aria-label={`Delete ${scale.label}`}
                    title={`Delete ${scale.label}`}
                  >
                    <IconTrash size={16} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="dialog-footer-share">
        <button type="button" className="btn btn-secondary share-link-btn" onClick={handleCopyShareLink}>
          {copiedLink ? <IconCheck size={15} /> : null}
          <span>{copiedLink ? 'Share Link Copied' : 'Copy Share Link'}</span>
        </button>
      </div>
    </ModalDialog>
  );
}
