import { useState, useEffect, useCallback } from 'react';
import * as api from '../api';

const PIECE_WIDTH = 250;
const PIECE_HEIGHT = 350; // 5:7 aspect ratio

function getPieceLabel(row, col, rows, cols) {
  if (rows === 1 && cols === 1) return '';
  const rowLabel = rows > 1 ? (row === 0 ? 'Top' : 'Bottom') : '';
  const colLabel = cols > 1 ? (col === 0 ? 'Left' : 'Right') : '';
  return [rowLabel, colLabel].filter(Boolean).join(' ');
}

function sliceImage(imageElement, rows, cols, crop = {}) {
  return new Promise((resolve) => {
    const { zoom = 1, posX = 50, posY = 50 } = crop;
    const natW = imageElement.naturalWidth;
    const natH = imageElement.naturalHeight;
    const totalAspect = (cols * 5) / (rows * 7);

    // Cover crop: largest area matching totalAspect within image
    let coverW, coverH;
    if (natW / natH > totalAspect) {
      coverH = natH;
      coverW = natH * totalAspect;
    } else {
      coverW = natW;
      coverH = natW / totalAspect;
    }

    // Want frame at current zoom (zoom=1 is cover, zoom<1 zooms out)
    const wantW = coverW / zoom;
    const wantH = coverH / zoom;

    // Actual image crop clamped to image bounds
    const cropW = Math.min(wantW, natW);
    const cropH = Math.min(wantH, natH);

    // Image position within full image
    const availX = Math.max(0, natW - cropW);
    const availY = Math.max(0, natH - cropH);
    const imgStartX = availX * (posX / 100);
    const imgStartY = availY * (posY / 100);

    // Image offset within the want frame (centered when zoomed out)
    const imgInFrameX = (wantW - cropW) / 2;
    const imgInFrameY = (wantH - cropH) / 2;

    const pW = wantW / cols;
    const pH = wantH / rows;

    const canvas = document.createElement('canvas');
    canvas.width = PIECE_WIDTH;
    canvas.height = PIECE_HEIGHT;
    const ctx = canvas.getContext('2d');

    const pieces = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, PIECE_WIDTH, PIECE_HEIGHT);

        // Piece bounds in want-frame coords
        const px = c * pW;
        const py = r * pH;

        // Intersect piece with image region in the frame
        const intL = Math.max(px, imgInFrameX);
        const intT = Math.max(py, imgInFrameY);
        const intR = Math.min(px + pW, imgInFrameX + cropW);
        const intB = Math.min(py + pH, imgInFrameY + cropH);

        if (intR > intL && intB > intT) {
          ctx.drawImage(
            imageElement,
            imgStartX + (intL - imgInFrameX), imgStartY + (intT - imgInFrameY),
            intR - intL, intB - intT,
            ((intL - px) / pW) * PIECE_WIDTH, ((intT - py) / pH) * PIECE_HEIGHT,
            ((intR - intL) / pW) * PIECE_WIDTH, ((intB - intT) / pH) * PIECE_HEIGHT
          );
        }

        pieces.push({
          row: r,
          col: c,
          dataUrl: canvas.toDataURL('image/jpeg', 0.9),
        });
      }
    }

    resolve(pieces);
  });
}

export function usePhotoCards(binderId) {
  const [photoCards, setPhotoCards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!binderId) return;
    setLoading(true);
    api.getPhotoCards(binderId).then(data => {
      setPhotoCards(Array.isArray(data) ? data : []);
      setLoading(false);
    });
  }, [binderId]);

  const uploadPhoto = useCallback(async (file, name, rows, cols, crop = {}) => {
    if (!binderId || !file) return;
    setUploading(true);

    try {
      // Load image from file
      const img = new Image();
      const url = URL.createObjectURL(file);

      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });

      // Slice into pieces using canvas (crop controls zoom/pan)
      const pieces = await sliceImage(img, rows, cols, crop);
      URL.revokeObjectURL(url);

      // Upload to server
      const card = await api.createPhotoCard(binderId, { name, rows, cols, pieces });
      setPhotoCards(prev => [card, ...prev]);
    } finally {
      setUploading(false);
    }
  }, [binderId]);

  const deletePhotoCard = useCallback(async (id) => {
    await api.deletePhotoCard(id);
    setPhotoCards(prev => prev.filter(c => c.id !== id));
  }, []);

  return { photoCards, loading, uploading, uploadPhoto, deletePhotoCard, getPieceLabel };
}
