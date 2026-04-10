import { useState, useRef } from 'react';
import { useBinder } from '../hooks/useBinder';
import * as api from '../api';
import PageGrid from './PageGrid';
import CardSearchPanel from './CardSearchPanel';
import PhotoCardPanel from './PhotoCardPanel';
import PageNav from './PageNav';

function PageSide({ page, slots, selectedSlot, onSlotClick, onRemoveCard, onDeletePage, onDrop, canDelete }) {
  if (!page) {
    return (
      <div className="page-side page-side-empty">
        <p className="empty-page-hint">No page here</p>
      </div>
    );
  }

  return (
    <div className="page-side">
      {canDelete && (
        <button
          className="btn-delete-page"
          onClick={() => onDeletePage(page.id)}
          title="Delete page"
        >
          &times;
        </button>
      )}
      <PageGrid
        gridRows={page.grid_rows}
        gridCols={page.grid_cols}
        slots={slots}
        selectedSlot={selectedSlot}
        pageId={page.id}
        onSlotClick={onSlotClick}
        onRemoveCard={onRemoveCard}
        onDrop={onDrop}
      />
    </div>
  );
}

export default function BinderView({ binderId, onBack, user }) {
  const {
    binder,
    pages,
    leftIndex,
    leftPage,
    rightPage,
    leftSlots,
    rightSlots,
    selectedSlot,
    selectSlot,
    placeCardInSlot,
    dropCard,
    removeCardFromSlot,
    addNewPage,
    deletePage,
    changeGridSize,
    renameBinder,
    goToPrev,
    goToNext,
    loading,
  } = useBinder(binderId);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [coverUploading, setCoverUploading] = useState(false);
  const inputRef = useRef(null);
  const coverInputRef = useRef(null);

  const startEditing = () => {
    setEditName(binder.name);
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const commitName = () => {
    setEditing(false);
    if (editName.trim() && editName.trim() !== binder.name) {
      renameBinder(editName.trim());
    }
  };

  const handleCoverSelect = async (e) => {
    const file = e.target.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    setCoverUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      await api.uploadBinderCover(binderId, reader.result);
      // Refresh binder data
      const updated = await api.getBinder(binderId);
      if (updated) binder.cover_image = updated.cover_image;
      setCoverUploading(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  if (loading) return <div className="loading">Loading binder...</div>;
  if (!binder) return <div className="loading">Binder not found.</div>;

  // Use the first page's grid size as the current binder-wide size
  const currentGridRows = pages[0]?.grid_rows || 3;
  const currentGridCols = pages[0]?.grid_cols || 3;

  return (
    <div className="binder-view">
      <div className="binder-header">
        <button className="btn-back" onClick={onBack}>&larr; All Binders</button>
        {editing ? (
          <input
            ref={inputRef}
            className="binder-name-input"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitName();
              if (e.key === 'Escape') setEditing(false);
            }}
            autoFocus
          />
        ) : (
          <h2 className="binder-name-editable" onClick={startEditing} title="Click to rename">
            {binder.name}
          </h2>
        )}
        <button
          className="btn-cover-upload"
          onClick={() => coverInputRef.current?.click()}
          disabled={coverUploading}
          title="Set cover image"
        >
          {coverUploading ? '...' : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
          )}
        </button>
        <input
          ref={coverInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleCoverSelect}
        />
      </div>

      <PageNav
        pages={pages}
        leftIndex={leftIndex}
        gridRows={currentGridRows}
        gridCols={currentGridCols}
        onPrev={goToPrev}
        onNext={goToNext}
        onAddPage={() => addNewPage()}
        onChangeGridSize={changeGridSize}
      />

      <div className="binder-content">
        <PhotoCardPanel
          binderId={binderId}
          selectedSlot={selectedSlot}
          onPlaceCard={placeCardInSlot}
          user={user}
        />
        <div className="binder-stage">
          <div className="binder-spread">
            <PageSide
              page={leftPage}
              slots={leftSlots}
              selectedSlot={selectedSlot}
              onSlotClick={selectSlot}
              onRemoveCard={removeCardFromSlot}
              onDeletePage={deletePage}
              onDrop={dropCard}
              canDelete={pages.length > 1}
            />
            <div className="binder-spine" />
            <PageSide
              page={rightPage}
              slots={rightSlots}
              selectedSlot={selectedSlot}
              onSlotClick={selectSlot}
              onRemoveCard={removeCardFromSlot}
              onDeletePage={deletePage}
              onDrop={dropCard}
              canDelete={pages.length > 1}
            />
          </div>
        </div>
        <CardSearchPanel
          selectedSlot={selectedSlot}
          onPlaceCard={placeCardInSlot}
        />
      </div>
    </div>
  );
}
