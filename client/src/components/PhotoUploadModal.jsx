import { useState, useRef, useEffect } from 'react';

const SIZE_OPTIONS = [
  { label: '1x1', rows: 1, cols: 1 },
  { label: '1x2', rows: 1, cols: 2 },
  { label: '2x1', rows: 2, cols: 1 },
  { label: '2x2', rows: 2, cols: 2 },
];

export default function PhotoUploadModal({ open, onClose, onCreateCard, uploading }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [name, setName] = useState('');
  const [sizeIdx, setSizeIdx] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(50);
  const [imgAspect, setImgAspect] = useState(null);
  const fileInputRef = useRef(null);
  const cropRef = useRef(null);

  const selectedSize = SIZE_OPTIONS[sizeIdx];

  // Compute contain zoom (full image fits)
  const containerAspect = (selectedSize.cols * 5) / (selectedSize.rows * 7);
  const containZoom = imgAspect
    ? (imgAspect > containerAspect
        ? containerAspect / imgAspect
        : imgAspect / containerAspect)
    : 1;
  const minZoom = Math.round(containZoom * 100) / 100;
  const effectiveZoom = Math.max(zoom, minZoom);

  // Compute image display dimensions for the crop preview
  let imgStyle = {};
  if (imgAspect) {
    let baseW, baseH;
    if (imgAspect > containerAspect) {
      baseW = (imgAspect / containerAspect) * 100;
      baseH = 100;
    } else {
      baseW = 100;
      baseH = (containerAspect / imgAspect) * 100;
    }
    const displayW = baseW * effectiveZoom;
    const displayH = baseH * effectiveZoom;
    const overflowX = Math.max(0, displayW - 100);
    const overflowY = Math.max(0, displayH - 100);
    const imgLeft = displayW >= 100 ? -(overflowX * posX / 100) : (100 - displayW) / 2;
    const imgTop = displayH >= 100 ? -(overflowY * posY / 100) : (100 - displayH) / 2;
    imgStyle = {
      width: `${displayW}%`,
      height: `${displayH}%`,
      left: `${imgLeft}%`,
      top: `${imgTop}%`,
    };
  }

  // Build per-piece preview styles for the binder preview
  const piecePreviewStyles = [];
  if (imgAspect) {
    const pieceContainerAspect = 5 / 7;
    for (let r = 0; r < selectedSize.rows; r++) {
      for (let c = 0; c < selectedSize.cols; c++) {
        // Each piece shows its portion of the full crop
        let baseW, baseH;
        if (imgAspect > containerAspect) {
          baseW = (imgAspect / containerAspect) * 100;
          baseH = 100;
        } else {
          baseW = 100;
          baseH = (containerAspect / imgAspect) * 100;
        }
        const displayW = baseW * effectiveZoom;
        const displayH = baseH * effectiveZoom;
        const overflowX = Math.max(0, displayW - 100);
        const overflowY = Math.max(0, displayH - 100);
        const fullLeft = displayW >= 100 ? -(overflowX * posX / 100) : (100 - displayW) / 2;
        const fullTop = displayH >= 100 ? -(overflowY * posY / 100) : (100 - displayH) / 2;

        // Scale: piece is 1/cols wide, 1/rows tall of the full crop area
        const pieceW = displayW * selectedSize.cols;
        const pieceH = displayH * selectedSize.rows;
        const pieceLeft = fullLeft * selectedSize.cols - c * 100;
        const pieceTop = fullTop * selectedSize.rows - r * 100;

        piecePreviewStyles.push({
          row: r, col: c,
          style: {
            width: `${pieceW}%`,
            height: `${pieceH}%`,
            left: `${pieceLeft}%`,
            top: `${pieceTop}%`,
          },
        });
      }
    }
  }

  const handleFileSelect = (f) => {
    if (!f || !f.type.startsWith('image/')) return;
    setFile(f);
    const url = URL.createObjectURL(f);
    setPreview(url);
    setZoom(1);
    setPosX(50);
    setPosY(50);
    const img = new Image();
    img.onload = () => setImgAspect(img.naturalWidth / img.naturalHeight);
    img.src = url;
  };

  const clearForm = () => {
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setName('');
    setSizeIdx(0);
    setZoom(1);
    setPosX(50);
    setPosY(50);
    setImgAspect(null);
  };

  const handleCreate = async () => {
    if (!file) return;
    await onCreateCard(file, name || file.name.replace(/\.\w+$/, ''), selectedSize.rows, selectedSize.cols, { zoom: effectiveZoom, posX, posY });
    clearForm();
    onClose();
  };

  const handleCropMouseDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY, posX, posY };

    const onMove = (ev) => {
      const rect = cropRef.current.getBoundingClientRect();
      const dx = ev.clientX - start.x;
      const dy = ev.clientY - start.y;
      setPosX(Math.max(0, Math.min(100, start.posX - (dx / rect.width) * 100)));
      setPosY(Math.max(0, Math.min(100, start.posY - (dy / rect.height) * 100)));
    };

    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  const handleClose = () => {
    clearForm();
    onClose();
  };

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') handleClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="modal-dialog photo-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Create Photo Card</h3>
          <button className="modal-close" onClick={handleClose}>&times;</button>
        </div>

        <div className="modal-body">
          {/* Left column: upload + controls */}
          <div className="photo-modal-controls">
            {/* Upload area */}
            <div
              className={`photo-upload-area ${dragOver ? 'drag-over' : ''} ${preview ? 'has-preview' : ''}`}
              onClick={() => !preview && fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files[0];
                if (f) handleFileSelect(f);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => handleFileSelect(e.target.files[0])}
              />
              {preview ? (
                <div className="photo-preview-container">
                  <div
                    className="photo-crop-area"
                    ref={cropRef}
                    style={{ aspectRatio: `${selectedSize.cols * 5} / ${selectedSize.rows * 7}` }}
                    onMouseDown={handleCropMouseDown}
                  >
                    <img
                      src={preview}
                      alt="Preview"
                      className="photo-crop-img"
                      style={imgStyle}
                      draggable={false}
                    />
                    {selectedSize.cols > 1 && Array.from({ length: selectedSize.cols - 1 }, (_, i) => (
                      <div
                        key={`v${i}`}
                        className="photo-grid-line photo-grid-line-v"
                        style={{ left: `${((i + 1) / selectedSize.cols) * 100}%` }}
                      />
                    ))}
                    {selectedSize.rows > 1 && Array.from({ length: selectedSize.rows - 1 }, (_, i) => (
                      <div
                        key={`h${i}`}
                        className="photo-grid-line photo-grid-line-h"
                        style={{ top: `${((i + 1) / selectedSize.rows) * 100}%` }}
                      />
                    ))}
                  </div>
                  <button className="photo-preview-clear" onClick={(e) => {
                    e.stopPropagation();
                    clearForm();
                    // Re-select a new file if desired
                  }}>&times;</button>
                </div>
              ) : (
                <div className="photo-upload-placeholder">
                  <span className="photo-upload-icon">+</span>
                  <span>Drop image or click to upload</span>
                </div>
              )}
            </div>

            {/* Zoom control */}
            {preview && (
              <div className="photo-zoom-control">
                <span className="photo-zoom-icon">-</span>
                <input
                  type="range"
                  min={minZoom}
                  max="5"
                  step="0.01"
                  value={effectiveZoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                />
                <span className="photo-zoom-icon">+</span>
              </div>
            )}

            {/* Position controls */}
            {preview && (
              <div className="photo-position-controls">
                <div className="photo-position-row">
                  <label>Horizontal</label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={posX}
                    onChange={(e) => setPosX(parseFloat(e.target.value))}
                  />
                </div>
                <div className="photo-position-row">
                  <label>Vertical</label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={posY}
                    onChange={(e) => setPosY(parseFloat(e.target.value))}
                  />
                </div>
                <button className="photo-reset-btn" onClick={() => { setZoom(1); setPosX(50); setPosY(50); }}>
                  Reset Position
                </button>
              </div>
            )}

            {/* Size selector */}
            <div className="photo-size-selector">
              {SIZE_OPTIONS.map((opt, i) => (
                <button
                  key={opt.label}
                  className={`photo-size-btn ${i === sizeIdx ? 'active' : ''}`}
                  onClick={() => setSizeIdx(i)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Name input */}
            <input
              type="text"
              className="photo-name-input"
              placeholder="Name (optional)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* Right column: binder preview */}
          <div className="photo-modal-preview">
            <h4>Binder Preview</h4>
            <div className="binder-preview-frame">
              <div
                className="binder-preview-grid"
                style={{
                  gridTemplateColumns: `repeat(${selectedSize.cols}, 1fr)`,
                  gridTemplateRows: `repeat(${selectedSize.rows}, 1fr)`,
                }}
              >
                {piecePreviewStyles.map((p, idx) => (
                  <div key={idx} className="binder-preview-slot">
                    {preview ? (
                      <div className="binder-preview-piece">
                        <img
                          src={preview}
                          alt=""
                          style={p.style}
                          draggable={false}
                        />
                      </div>
                    ) : (
                      <div className="binder-preview-empty">+</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <p className="binder-preview-hint">
              This is how your photo will look as {selectedSize.rows}x{selectedSize.cols} card{selectedSize.rows * selectedSize.cols > 1 ? 's' : ''} in the binder.
            </p>
          </div>
        </div>

        <div className="modal-footer">
          <button className="modal-cancel-btn" onClick={handleClose}>Cancel</button>
          <button
            className="photo-create-btn"
            onClick={handleCreate}
            disabled={!file || uploading}
          >
            {uploading ? 'Creating...' : 'Create Card'}
          </button>
        </div>
      </div>
    </div>
  );
}
