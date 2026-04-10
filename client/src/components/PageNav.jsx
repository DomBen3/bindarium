import GridSizeSelector from './GridSizeSelector';

export default function PageNav({ pages, leftIndex, gridRows, gridCols, onPrev, onNext, onAddPage, onChangeGridSize }) {
  const leftNum = leftIndex + 1;
  const rightNum = leftIndex + 2;
  const total = pages.length;

  return (
    <div className="page-nav">
      <button disabled={leftIndex === 0} onClick={onPrev}>
        &larr; Prev
      </button>
      <span className="page-indicator">
        {rightNum <= total
          ? `Pages ${leftNum}–${rightNum} of ${total}`
          : `Page ${leftNum} of ${total}`}
      </span>
      <button disabled={leftIndex + 2 >= total} onClick={onNext}>
        Next &rarr;
      </button>
      <button className="btn-add-page" onClick={onAddPage}>
        + Page
      </button>
      <GridSizeSelector
        gridRows={gridRows}
        gridCols={gridCols}
        onChange={onChangeGridSize}
      />
    </div>
  );
}
