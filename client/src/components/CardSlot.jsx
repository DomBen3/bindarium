import { useState } from 'react';

export default function CardSlot({ row, col, pageId, card, isSelected, onClick, onRemove, onDrop }) {
  const filled = !!card;
  const [dragOver, setDragOver] = useState(false);

  const handleDragStart = (e) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({
      type: 'slot',
      row, col, pageId,
      card,
    }));
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    try {
      const dragData = JSON.parse(e.dataTransfer.getData('text/plain'));
      onDrop(row, col, pageId, dragData);
    } catch {}
  };

  return (
    <div
      className={`card-slot ${filled ? 'filled' : ''} ${isSelected ? 'selected' : ''} ${dragOver ? 'drag-over' : ''}`}
      draggable={filled}
      onClick={() => onClick(row, col)}
      onDragStart={filled ? handleDragStart : undefined}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {filled ? (
        <>
          <img
            src={card.card_image_small}
            alt={card.card_name}
            loading="lazy"
            draggable={false}
          />
          <button
            className="slot-remove"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(row, col);
            }}
            title="Remove card"
          >
            &times;
          </button>
        </>
      ) : (
        <span className="slot-placeholder">+</span>
      )}
    </div>
  );
}
