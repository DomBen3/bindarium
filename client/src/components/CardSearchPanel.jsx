import { useEffect, useState } from 'react';
import { useCardSearch } from '../hooks/useCardSearch';
import CardSearchResult from './CardSearchResult';
import { getSets, getRarities } from '../api';

export default function CardSearchPanel({ selectedSlot, onPlaceCard }) {
  const { query, setQuery, setId, setSetId, rarity, setRarity, results, loading, loadingMore, totalCount, hasMore, loadMore } = useCardSearch();
  const [sets, setSets] = useState([]);
  const [rarities, setRarities] = useState([]);

  useEffect(() => {
    getSets().then(data => setSets(Array.isArray(data) ? data : []));
    getRarities().then(data => setRarities(Array.isArray(data) ? data : []));
  }, []);

  const handleSelect = (card) => {
    if (!selectedSlot) return;
    onPlaceCard(selectedSlot.row, selectedSlot.col, card);
  };

  return (
    <div className="search-panel">
      <h3>Search Cards</h3>

      <input
        type="text"
        className="search-input"
        placeholder="Pokemon name..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="search-filters">
        <select
          className="search-filter-select"
          value={setId}
          onChange={(e) => setSetId(e.target.value)}
        >
          <option value="">All Sets</option>
          {sets.map(s => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>

        <select
          className="search-filter-select"
          value={rarity}
          onChange={(e) => setRarity(e.target.value)}
        >
          <option value="">All Rarities</option>
          {rarities.map(r => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </div>

      {!selectedSlot && (
        <p className="search-hint">Click a slot on the grid to place a card.</p>
      )}
      {selectedSlot && (
        <p className="search-hint search-hint-active">
          Placing in Page {/* page label shown below */} Row {selectedSlot.row + 1}, Col {selectedSlot.col + 1}
        </p>
      )}

      {loading && <p className="search-loading">Searching...</p>}
      {!loading && results.length > 0 && (
        <p className="search-count">
          {totalCount} shown{hasMore ? ' — more available' : ''}
        </p>
      )}

      <div className="search-results">
        {results.map((card) => (
          <CardSearchResult key={card.id} card={card} onSelect={handleSelect} />
        ))}
        {hasMore && (
          <button
            className="btn-load-more"
            onClick={loadMore}
            disabled={loadingMore}
          >
            {loadingMore ? 'Loading...' : 'Load More'}
          </button>
        )}
      </div>
    </div>
  );
}
