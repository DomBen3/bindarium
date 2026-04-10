import CardSlot from './CardSlot';

export default function PageGrid({ gridRows, gridCols, slots, selectedSlot, pageId, onSlotClick, onRemoveCard, onDrop }) {
  const cells = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const key = `${r},${c}`;
      const card = slots[key] || null;
      const isSelected = selectedSlot &&
        selectedSlot.row === r &&
        selectedSlot.col === c &&
        selectedSlot.pageId === pageId;
      cells.push(
        <CardSlot
          key={key}
          row={r}
          col={c}
          pageId={pageId}
          card={card}
          isSelected={isSelected}
          onClick={(row, col) => onSlotClick(row, col, pageId)}
          onRemove={(row, col) => onRemoveCard(row, col, pageId)}
          onDrop={onDrop}
        />
      );
    }
  }

  return (
    <div
      className="page-grid"
      style={{
        gridTemplateColumns: `repeat(${gridCols}, 1fr)`,
        gridTemplateRows: `repeat(${gridRows}, 1fr)`,
      }}
    >
      {cells}
    </div>
  );
}
