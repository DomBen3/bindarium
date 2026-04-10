import { useState, useEffect, useCallback } from 'react';
import * as api from '../api';

export function useBinder(binderId) {
  const [binder, setBinder] = useState(null);
  const [pages, setPages] = useState([]);
  // leftIndex is always even (0, 2, 4...) — the left page of a spread
  const [leftIndex, setLeftIndex] = useState(0);
  const [leftSlots, setLeftSlots] = useState({});
  const [rightSlots, setRightSlots] = useState({});
  // selectedSlot includes pageId so we know which page to place into
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loading, setLoading] = useState(true);

  // Fetch binder and pages on mount
  useEffect(() => {
    if (!binderId) return;
    setLoading(true);
    api.getBinder(binderId).then(data => {
      setBinder(data);
      setPages(data.pages || []);
      setLeftIndex(0);
      setLoading(false);
    });
  }, [binderId]);

  const leftPage = pages[leftIndex] || null;
  const rightPage = pages[leftIndex + 1] || null;

  // Fetch left page slots
  useEffect(() => {
    if (!leftPage) { setLeftSlots({}); return; }
    api.getSlots(leftPage.id).then(slotList => {
      const map = {};
      for (const s of slotList) map[`${s.row_index},${s.col_index}`] = s;
      setLeftSlots(map);
    });
  }, [leftPage?.id]);

  // Fetch right page slots
  useEffect(() => {
    if (!rightPage) { setRightSlots({}); return; }
    api.getSlots(rightPage.id).then(slotList => {
      const map = {};
      for (const s of slotList) map[`${s.row_index},${s.col_index}`] = s;
      setRightSlots(map);
    });
  }, [rightPage?.id]);

  const selectSlot = useCallback((row, col, pageId) => {
    setSelectedSlot(prev => {
      if (prev && prev.row === row && prev.col === col && prev.pageId === pageId) return null;
      return { row, col, pageId };
    });
  }, []);

  const placeCardInSlot = useCallback(async (row, col, card) => {
    if (!selectedSlot) return;
    const { pageId } = selectedSlot;
    const slot = await api.placeCard(pageId, row, col, card);
    if (leftPage && pageId === leftPage.id) {
      setLeftSlots(prev => ({ ...prev, [`${row},${col}`]: slot }));
    } else if (rightPage && pageId === rightPage.id) {
      setRightSlots(prev => ({ ...prev, [`${row},${col}`]: slot }));
    }
    setSelectedSlot(null);
  }, [selectedSlot, leftPage, rightPage]);

  // Convert a stored slot card to the shape api.placeCard expects
  function toApiCard(c) {
    return { id: c.card_id, name: c.card_name, imageSmall: c.card_image_small, imageLarge: c.card_image_large };
  }

  const dropCard = useCallback(async (destRow, destCol, destPageId, dragData) => {
    const slotsForPage = (pid) =>
      leftPage && pid === leftPage.id ? leftSlots :
      rightPage && pid === rightPage.id ? rightSlots : {};

    const setSlotsForPage = (pid, updater) => {
      if (leftPage && pid === leftPage.id) setLeftSlots(updater);
      else if (rightPage && pid === rightPage.id) setRightSlots(updater);
    };

    if (dragData.type === 'search') {
      const slot = await api.placeCard(destPageId, destRow, destCol, dragData.card);
      setSlotsForPage(destPageId, prev => ({ ...prev, [`${destRow},${destCol}`]: slot }));

    } else if (dragData.type === 'slot') {
      const { row: srcRow, col: srcCol, pageId: srcPageId, card: srcCard } = dragData;
      if (srcRow === destRow && srcCol === destCol && srcPageId === destPageId) return;

      const destCard = slotsForPage(destPageId)[`${destRow},${destCol}`] || null;

      // Place source card into destination
      const newDest = await api.placeCard(destPageId, destRow, destCol, toApiCard(srcCard));
      setSlotsForPage(destPageId, prev => ({ ...prev, [`${destRow},${destCol}`]: newDest }));

      if (destCard) {
        // Swap: move dest card back into source slot
        const newSrc = await api.placeCard(srcPageId, srcRow, srcCol, toApiCard(destCard));
        setSlotsForPage(srcPageId, prev => ({ ...prev, [`${srcRow},${srcCol}`]: newSrc }));
      } else {
        // Move: clear the source slot
        await api.removeCard(srcPageId, srcRow, srcCol);
        setSlotsForPage(srcPageId, prev => {
          const n = { ...prev };
          delete n[`${srcRow},${srcCol}`];
          return n;
        });
      }
    }
    setSelectedSlot(null);
  }, [leftPage, rightPage, leftSlots, rightSlots]);

  const removeCardFromSlot = useCallback(async (row, col, pageId) => {
    await api.removeCard(pageId, row, col);
    if (leftPage && pageId === leftPage.id) {
      setLeftSlots(prev => { const n = { ...prev }; delete n[`${row},${col}`]; return n; });
    } else if (rightPage && pageId === rightPage.id) {
      setRightSlots(prev => { const n = { ...prev }; delete n[`${row},${col}`]; return n; });
    }
  }, [leftPage, rightPage]);

  const addNewPage = useCallback(async (gridRows = 3, gridCols = 3) => {
    if (!binderId) return;
    const page = await api.addPage(binderId, gridRows, gridCols);
    setPages(prev => {
      const next = [...prev, page];
      // Navigate to the spread containing the new page
      const newIdx = next.length - 1;
      setLeftIndex(newIdx % 2 === 0 ? newIdx : newIdx - 1);
      return next;
    });
    setSelectedSlot(null);
  }, [binderId]);

  const deletePage = useCallback(async (pageId) => {
    if (pages.length <= 1) return;
    await api.deletePage(pageId);
    setPages(prev => {
      const next = prev.filter(p => p.id !== pageId);
      setLeftIndex(li => {
        const maxLeft = Math.max(0, next.length - 1);
        const clamped = Math.min(li, maxLeft);
        return clamped % 2 === 0 ? clamped : Math.max(0, clamped - 1);
      });
      return next;
    });
    setSelectedSlot(null);
  }, [pages.length]);

  const changeGridSize = useCallback(async (gridRows, gridCols) => {
    if (!binderId) return;
    // Update all pages and redistribute cards across them
    const updatedPages = await api.updateBinderGridSize(binderId, gridRows, gridCols);
    setPages(updatedPages);

    // Refresh slots for the currently visible pages
    const newLeft = updatedPages[leftIndex] || null;
    const newRight = updatedPages[leftIndex + 1] || null;
    if (newLeft) {
      const slotList = await api.getSlots(newLeft.id);
      const map = {};
      for (const s of slotList) map[`${s.row_index},${s.col_index}`] = s;
      setLeftSlots(map);
    } else {
      setLeftSlots({});
    }
    if (newRight) {
      const slotList = await api.getSlots(newRight.id);
      const map = {};
      for (const s of slotList) map[`${s.row_index},${s.col_index}`] = s;
      setRightSlots(map);
    } else {
      setRightSlots({});
    }
    setSelectedSlot(null);
  }, [binderId, leftIndex]);

  const renameBinder = useCallback(async (newName) => {
    if (!binderId || !newName.trim()) return;
    const updated = await api.renameBinder(binderId, newName.trim());
    setBinder(prev => ({ ...prev, name: updated.name }));
  }, [binderId]);

  const goToPrev = useCallback(() => setLeftIndex(i => Math.max(0, i - 2)), []);
  const goToNext = useCallback(() => {
    setPages(prev => {
      setLeftIndex(i => {
        const next = i + 2;
        return next < prev.length ? next : i;
      });
      return prev;
    });
  }, []);

  return {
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
  };
}
