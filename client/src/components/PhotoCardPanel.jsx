import { useState } from 'react';
import { usePhotoCards } from '../hooks/usePhotoCards';
import PhotoUploadModal from './PhotoUploadModal';
import * as api from '../api';

export default function PhotoCardPanel({ binderId, selectedSlot, onPlaceCard, user }) {
  const { photoCards, loading, uploading, uploadPhoto, deletePhotoCard, getPieceLabel } = usePhotoCards(binderId);
  const [modalOpen, setModalOpen] = useState(false);
  const [sharingId, setSharingId] = useState(null);
  const [shareTagsInput, setShareTagsInput] = useState('');
  const [shareTagsFor, setShareTagsFor] = useState(null);

  const startShare = (cardId) => {
    setShareTagsFor(cardId);
    setShareTagsInput('');
  };

  const handleShare = async () => {
    if (!user || !shareTagsFor) return;
    setSharingId(shareTagsFor);
    try {
      const tags = shareTagsInput.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
      await api.sharePhoto(shareTagsFor, user.id, tags);
      alert('Photo shared to Michi Lab!');
    } catch (e) {
      alert('Failed to share photo.');
    } finally {
      setSharingId(null);
      setShareTagsFor(null);
      setShareTagsInput('');
    }
  };

  const handlePlacePiece = (piece, photoCard) => {
    if (!selectedSlot) return;
    const label = getPieceLabel(piece.piece_row, piece.piece_col, photoCard.size_rows, photoCard.size_cols);
    const displayName = label ? `${photoCard.name} - ${label}` : photoCard.name;
    onPlaceCard(selectedSlot.row, selectedSlot.col, {
      id: `photo_piece_${piece.id}`,
      name: displayName,
      imageSmall: piece.image_path,
      imageLarge: piece.image_path,
    });
  };

  const handlePieceDragStart = (e, piece, photoCard) => {
    const label = getPieceLabel(piece.piece_row, piece.piece_col, photoCard.size_rows, photoCard.size_cols);
    const displayName = label ? `${photoCard.name} - ${label}` : photoCard.name;
    e.dataTransfer.effectAllowed = 'all';
    e.dataTransfer.setData('text/plain', JSON.stringify({
      type: 'search',
      card: {
        id: `photo_piece_${piece.id}`,
        name: displayName,
        imageSmall: piece.image_path,
        imageLarge: piece.image_path,
      },
    }));
  };

  return (
    <div className="photo-panel">
      <h3>Photos</h3>

      <button className="photo-add-btn" onClick={() => setModalOpen(true)}>
        + Add Photo
      </button>

      {/* Hint */}
      {!selectedSlot && photoCards.length > 0 && (
        <p className="search-hint">Click a slot to place a photo card.</p>
      )}

      {/* Photo library */}
      {loading && <p className="search-loading">Loading photos...</p>}
      <div className="photo-library">
        {photoCards.map((card) => (
          <div key={card.id} className="photo-card-group">
            <div className="photo-card-group-header">
              <span className="photo-card-group-name">{card.name}</span>
              <span className="photo-card-group-size">{card.size_rows}x{card.size_cols}</span>
              {user && (
                <button
                  className="photo-card-group-share"
                  onClick={() => startShare(card.id)}
                  disabled={sharingId === card.id}
                  title="Share photo to Michi Lab"
                >
                  {sharingId === card.id ? '...' : '↗'}
                </button>
              )}
              <button
                className="photo-card-group-delete"
                onClick={() => deletePhotoCard(card.id)}
                title="Delete photo card"
              >
                &times;
              </button>
            </div>
            <div className="photo-pieces-list">
              {card.pieces.map((piece) => {
                const label = getPieceLabel(piece.piece_row, piece.piece_col, card.size_rows, card.size_cols);
                return (
                  <div
                    key={piece.id}
                    className="photo-piece-item"
                    draggable
                    onClick={() => handlePlacePiece(piece, card)}
                    onDragStart={(e) => handlePieceDragStart(e, piece, card)}
                  >
                    <img
                      src={piece.image_path}
                      alt={label || card.name}
                      loading="lazy"
                      draggable={false}
                    />
                    <div className="photo-piece-info">
                      <span className="photo-piece-name">{card.name}</span>
                      {label && <span className="photo-piece-label">{label}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Share tags prompt */}
      {shareTagsFor && (
        <div className="share-tags-prompt">
          <p className="share-tags-label">Add tags (comma separated):</p>
          <input
            type="text"
            className="share-tags-input"
            placeholder="e.g. pikachu, fire, gen1"
            value={shareTagsInput}
            onChange={(e) => setShareTagsInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleShare(); }}
            autoFocus
          />
          <div className="share-tags-actions">
            <button className="share-tags-go" onClick={handleShare} disabled={!!sharingId}>
              {sharingId ? 'Sharing...' : 'Share'}
            </button>
            <button className="share-tags-cancel" onClick={() => setShareTagsFor(null)}>Cancel</button>
          </div>
        </div>
      )}

      <PhotoUploadModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreateCard={uploadPhoto}
        uploading={uploading}
      />
    </div>
  );
}
