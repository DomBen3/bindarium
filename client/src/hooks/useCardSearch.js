import { useState, useEffect, useRef, useCallback } from 'react';
import { searchCards } from '../api';

export function useCardSearch() {
  const [query, setQuery] = useState('');
  const [setId, setSetId] = useState('');
  const [rarity, setRarity] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const timeoutRef = useRef(null);

  // Reset and search from page 1 whenever filters change
  useEffect(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    const hasFilters = setId || rarity;
    if (query.trim().length < 1 && !hasFilters) {
      setResults([]);
      setTotalCount(0);
      setHasMore(false);
      setPage(1);
      return;
    }

    setLoading(true);
    setPage(1);
    timeoutRef.current = setTimeout(async () => {
      try {
        const data = await searchCards({ query: query.trim(), setId, rarity, page: 1 });
        setResults(data.data || []);
        setTotalCount(data.data?.length || 0);
        setHasMore(data.hasMore || false);
      } catch {
        setResults([]);
        setHasMore(false);
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [query, setId, rarity]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const data = await searchCards({ query: query.trim(), setId, rarity, page: nextPage });
      const newCards = data.data || [];
      setResults(prev => [...prev, ...newCards]);
      setTotalCount(prev => prev + newCards.length);
      setHasMore(data.hasMore || false);
      setPage(nextPage);
    } catch {
      // keep existing results
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, page, query, setId, rarity]);

  return { query, setQuery, setId, setSetId, rarity, setRarity, results, loading, loadingMore, totalCount, hasMore, loadMore };
}
