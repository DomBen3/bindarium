export default function CardSearchResult({ card, onSelect }) {
  const handleDragStart = (e) => {
    e.dataTransfer.effectAllowed = 'all';
    e.dataTransfer.setData('text/plain', JSON.stringify({
      type: 'search',
      card,
    }));
  };

  return (
    <div
      className="search-result"
      draggable
      onClick={() => onSelect(card)}
      onDragStart={handleDragStart}
    >
      <img src={card.imageSmall} alt={card.name} loading="lazy" draggable={false} />
      <div className="search-result-info">
        <span className="search-result-name">{card.name}</span>
        <span className="search-result-set">{card.set}</span>
        {card.rarity && <span className="search-result-rarity">{card.rarity}</span>}
      </div>
    </div>
  );
}
