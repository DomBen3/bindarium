const BASE = '/api';

async function request(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  return res.json();
}

// Auth
export function googleLogin(credential) {
  return request('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
}

// Cards
export function searchCards({ query = '', setId = '', rarity = '', page = 1 } = {}) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (setId) params.set('setId', setId);
  if (rarity) params.set('rarity', rarity);
  params.set('page', page);
  return request(`/cards/search?${params}`);
}

export function getSets() {
  return request('/cards/sets');
}

export function getRarities() {
  return request('/cards/rarities');
}

// Binders
export function getBinders(userId) {
  const params = userId ? `?userId=${userId}` : '';
  return request(`/binders${params}`);
}

export function createBinder(name, userId, isPublic = false) {
  return request('/binders', {
    method: 'POST',
    body: JSON.stringify({ name, userId, isPublic }),
  });
}

export function updateBinder(id, data) {
  return request(`/binders/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function getBinder(id) {
  return request(`/binders/${id}`);
}

export function getBinderBySlug(slug) {
  return request(`/binders/by-slug/${encodeURIComponent(slug)}`);
}

export function renameBinder(id, name) {
  return request(`/binders/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name }),
  });
}

export function deleteBinder(id) {
  return request(`/binders/${id}`, { method: 'DELETE' });
}

export function uploadBinderCover(id, imageDataUrl) {
  return request(`/binders/${id}/cover`, {
    method: 'PUT',
    body: JSON.stringify({ image: imageDataUrl }),
  });
}

export function removeBinderCover(id) {
  return request(`/binders/${id}/cover`, { method: 'DELETE' });
}

// Pages
export function getPages(binderId) {
  return request(`/binders/${binderId}/pages`);
}

export function addPage(binderId, gridRows = 3, gridCols = 3) {
  return request(`/binders/${binderId}/pages`, {
    method: 'POST',
    body: JSON.stringify({ gridRows, gridCols }),
  });
}

export function updateBinderGridSize(binderId, gridRows, gridCols) {
  return request(`/binders/${binderId}/grid-size`, {
    method: 'PUT',
    body: JSON.stringify({ gridRows, gridCols }),
  });
}

export function deletePage(pageId) {
  return request(`/pages/${pageId}`, { method: 'DELETE' });
}

// Slots
export function getSlots(pageId) {
  return request(`/pages/${pageId}/slots`);
}

export function placeCard(pageId, row, col, card) {
  return request(`/pages/${pageId}/slots/${row}/${col}`, {
    method: 'PUT',
    body: JSON.stringify({
      cardId: card.id,
      cardName: card.name,
      cardImageSmall: card.imageSmall,
      cardImageLarge: card.imageLarge,
    }),
  });
}

export function removeCard(pageId, row, col) {
  return request(`/pages/${pageId}/slots/${row}/${col}`, { method: 'DELETE' });
}

// Photo Cards
export function getPhotoCards(binderId) {
  return request(`/binders/${binderId}/photos`);
}

export function createPhotoCard(binderId, { name, rows, cols, pieces }) {
  return request(`/binders/${binderId}/photos`, {
    method: 'POST',
    body: JSON.stringify({ name, rows, cols, pieces }),
  });
}

export function deletePhotoCard(id) {
  return request(`/photos/${id}`, { method: 'DELETE' });
}

// Explore
export function getTopBinders() {
  return request('/explore/top');
}

export function searchPublicBinders(q) {
  return request(`/explore/search?q=${encodeURIComponent(q)}`);
}

export function getFriendsBinders(userId) {
  return request(`/explore/friends/${userId}`);
}

export function rateBinder(binderId, userId, score) {
  return request('/explore/rate', {
    method: 'POST',
    body: JSON.stringify({ binderId, userId, score }),
  });
}

export function followUser(followerId, followingId) {
  return request('/explore/follow', {
    method: 'POST',
    body: JSON.stringify({ followerId, followingId }),
  });
}

export function unfollowUser(followerId, followingId) {
  return request('/explore/unfollow', {
    method: 'POST',
    body: JSON.stringify({ followerId, followingId }),
  });
}

export function getFollowing(userId) {
  return request(`/explore/following/${userId}`);
}

// Shared Photos
export function getSharedPhotos(tag = '') {
  const params = tag ? `?tag=${encodeURIComponent(tag)}` : '';
  return request(`/explore/shared-photos${params}`);
}

export function getSharedPhotoTags() {
  return request('/explore/shared-photos/tags');
}

export function sharePhoto(photoCardId, userId, tags = []) {
  return request('/explore/share-photo', {
    method: 'POST',
    body: JSON.stringify({ photoCardId, userId, tags }),
  });
}

export function updateSharedPhotoTags(sharedPhotoId, userId, tags) {
  return request(`/explore/shared-photos/${sharedPhotoId}/tags`, {
    method: 'PUT',
    body: JSON.stringify({ userId, tags }),
  });
}

export function saveSharedPhoto(sharedPhotoId, binderId) {
  return request('/explore/save-shared-photo', {
    method: 'POST',
    body: JSON.stringify({ sharedPhotoId, binderId }),
  });
}

export function deleteSharedPhoto(id, userId) {
  return request(`/explore/shared-photos/${id}`, {
    method: 'DELETE',
    body: JSON.stringify({ userId }),
  });
}
