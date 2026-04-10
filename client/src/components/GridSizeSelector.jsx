const GRID_OPTIONS = [
  { label: '2 x 2', rows: 2, cols: 2 },
  { label: '3 x 3', rows: 3, cols: 3 },
  { label: '3 x 4', rows: 3, cols: 4 },
  { label: '4 x 3', rows: 4, cols: 3 },
  { label: '4 x 4', rows: 4, cols: 4 },
  { label: '4 x 5', rows: 4, cols: 5 },
  { label: '5 x 4', rows: 5, cols: 4 },
];

export default function GridSizeSelector({ gridRows, gridCols, onChange }) {
  const currentValue = `${gridRows}x${gridCols}`;

  const handleChange = (e) => {
    const [rows, cols] = e.target.value.split('x').map(Number);
    onChange(rows, cols);
  };

  return (
    <div className="grid-size-selector">
      <label>Grid:</label>
      <select value={currentValue} onChange={handleChange}>
        {GRID_OPTIONS.map((opt) => (
          <option key={`${opt.rows}x${opt.cols}`} value={`${opt.rows}x${opt.cols}`}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
