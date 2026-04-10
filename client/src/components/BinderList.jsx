import { useState, useEffect } from 'react';
import * as api from '../api';

function BinderCard({ binder, onClick, onDelete, showOwner }) {
  const coverImg = binder.cover_image;
  return (
    <div className="binder-card" onClick={onClick}>
      <div className="binder-card-cover">
        {coverImg ? (
          <img src={coverImg} alt="" loading="lazy" className={binder.cover_is_custom ? '' : 'fallback-cover'} />
        ) : (
          <div className="binder-card-cover-empty">
            <span>No cards yet</span>
          </div>
        )}
      </div>
      <div className="binder-card-body">
        <h3>{binder.name}</h3>
        {showOwner && binder.owner_name && (
          <span className="binder-card-owner">
            {binder.owner_picture && <img src={binder.owner_picture} alt="" referrerPolicy="no-referrer" />}
            {binder.owner_name}
          </span>
        )}
        <div className="binder-card-meta">
          <span>{binder.card_count || 0} cards</span>
          {binder.avg_rating > 0 && (
            <span className="binder-card-rating">
              {'★'.repeat(Math.round(binder.avg_rating))}{'☆'.repeat(5 - Math.round(binder.avg_rating))}
              <span className="binder-card-rating-count">({binder.rating_count})</span>
            </span>
          )}
        </div>
      </div>
      {onDelete && (
        <button
          className="btn-delete-binder"
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          title="Delete binder"
        >
          &times;
        </button>
      )}
    </div>
  );
}

function SharedPhotoCard({ photo, user, userBinders, onSaved, onTagClick }) {
  const [saving, setSaving] = useState(false);
  const [targetBinder, setTargetBinder] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [editingTags, setEditingTags] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState(photo.tags || []);

  const isOwner = user && user.id === photo.user_id;
  const previewPiece = photo.pieces && photo.pieces[0];

  const handleSave = async (binderId) => {
    setSaving(true);
    try {
      await api.saveSharedPhoto(photo.id, binderId);
      setShowPicker(false);
      if (onSaved) onSaved(photo);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Remove this shared photo?')) return;
    await api.deleteSharedPhoto(photo.id, user.id);
    if (onSaved) onSaved(photo, true);
  };

  const handleTagKeyDown = async (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const newTag = tagInput.trim().toLowerCase().replace(/,/g, '');
      if (newTag && !tags.includes(newTag)) {
        const updated = [...tags, newTag];
        setTags(updated);
        setTagInput('');
        await api.updateSharedPhotoTags(photo.id, user.id, updated);
      } else {
        setTagInput('');
      }
    }
  };

  const handleRemoveTag = async (tagToRemove) => {
    const updated = tags.filter(t => t !== tagToRemove);
    setTags(updated);
    await api.updateSharedPhotoTags(photo.id, user.id, updated);
  };

  return (
    <div className="shared-photo-card">
      <div className="shared-photo-preview">
        {previewPiece ? (
          <img src={previewPiece.image_path} alt={photo.name} loading="lazy" />
        ) : (
          <div className="shared-photo-empty">No preview</div>
        )}
        {photo.size_rows > 1 || photo.size_cols > 1 ? (
          <span className="shared-photo-size">{photo.size_rows}x{photo.size_cols}</span>
        ) : null}
      </div>
      <div className="shared-photo-info">
        <span className="shared-photo-name">{photo.name}</span>
        <span className="shared-photo-owner">
          {photo.owner_picture && <img src={photo.owner_picture} alt="" referrerPolicy="no-referrer" />}
          {photo.owner_name}
        </span>
      </div>

      {/* Tags display */}
      {tags.length > 0 && (
        <div className="shared-photo-tags">
          {tags.map(t => (
            <button key={t} className="tag-pill" onClick={() => onTagClick && onTagClick(t)}>
              {t}
              {isOwner && editingTags && (
                <span className="tag-remove" onClick={(e) => { e.stopPropagation(); handleRemoveTag(t); }}>&times;</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Tag editing for owner */}
      {isOwner && editingTags && (
        <div className="shared-photo-tag-edit">
          <input
            type="text"
            className="tag-input"
            placeholder="Add tag..."
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
          />
        </div>
      )}

      <div className="shared-photo-actions">
        {user && !showPicker && (
          <button className="shared-photo-save-btn" onClick={() => {
            if (userBinders.length === 1) {
              handleSave(userBinders[0].id);
            } else {
              setShowPicker(true);
            }
          }} disabled={saving || !userBinders.length}>
            {saving ? 'Saving...' : 'Save to Binder'}
          </button>
        )}
        {showPicker && (
          <div className="shared-photo-binder-picker">
            <select value={targetBinder} onChange={(e) => setTargetBinder(e.target.value)}>
              <option value="">Pick a binder...</option>
              {userBinders.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <button onClick={() => handleSave(targetBinder)} disabled={!targetBinder || saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button className="shared-photo-cancel" onClick={() => setShowPicker(false)}>Cancel</button>
          </div>
        )}
        {isOwner && (
          <>
            <button
              className="shared-photo-tag-btn"
              onClick={() => setEditingTags(e => !e)}
              title="Edit tags"
            >
              #
            </button>
            <button className="shared-photo-delete-btn" onClick={handleDelete} title="Remove shared photo">&times;</button>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── MICHI LAB TAB ─── */
function MichiLabTab({ user }) {
  const [sharedPhotos, setSharedPhotos] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(true);
  const [userBinders, setUserBinders] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [activeTag, setActiveTag] = useState('');

  const loadPhotos = (tag = '') => {
    setPhotosLoading(true);
    api.getSharedPhotos(tag).then(data => {
      setSharedPhotos(Array.isArray(data) ? data : []);
      setPhotosLoading(false);
    });
  };

  useEffect(() => {
    loadPhotos();
    api.getSharedPhotoTags().then(data => setAllTags(Array.isArray(data) ? data : []));
  }, []);

  useEffect(() => {
    if (user) {
      api.getBinders(user.id).then(data => setUserBinders(Array.isArray(data) ? data : []));
    }
  }, [user]);

  const handleTagFilter = (tag) => {
    const next = activeTag === tag ? '' : tag;
    setActiveTag(next);
    loadPhotos(next);
  };

  const handlePhotoAction = (photo, deleted) => {
    if (deleted) {
      setSharedPhotos(prev => prev.filter(p => p.id !== photo.id));
    }
  };

  return (
    <div className="home-tab-content michi-lab">
      <div className="michi-lab-header">
        <p className="michi-lab-desc">Community photo cards shared by collectors. Tag, browse, and save to your binders.</p>
      </div>

      {/* Tag filter bar */}
      {allTags.length > 0 && (
        <div className="tag-filter-bar">
          <span className="tag-filter-label"># Tags</span>
          <div className="tag-filter-list">
            {allTags.map(t => (
              <button
                key={t.tag}
                className={`tag-filter-pill ${activeTag === t.tag ? 'active' : ''}`}
                onClick={() => handleTagFilter(t.tag)}
              >
                {t.tag}
                <span className="tag-filter-count">{t.count}</span>
              </button>
            ))}
          </div>
          {activeTag && (
            <button className="tag-filter-clear" onClick={() => handleTagFilter(activeTag)}>Clear</button>
          )}
        </div>
      )}

      {/* Photo grid */}
      {photosLoading ? (
        <p className="home-empty">Loading shared photos...</p>
      ) : sharedPhotos.length === 0 ? (
        <p className="home-empty">
          {activeTag
            ? `No photos tagged "${activeTag}" yet.`
            : 'No shared photos yet. Share your Michi method photos from the photo panel in your binder!'}
        </p>
      ) : (
        <div className="shared-photos-grid">
          {sharedPhotos.map(p => (
            <SharedPhotoCard
              key={p.id}
              photo={p}
              user={user}
              userBinders={userBinders}
              onSaved={handlePhotoAction}
              onTagClick={handleTagFilter}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── BROWSE TAB ─── */
function BrowseTab({ onSelectBinder, user }) {
  const [topBinders, setTopBinders] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getTopBinders().then(data => {
      setTopBinders(Array.isArray(data) ? data : []);
      setLoading(false);
    });
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) { setSearchResults(null); return; }
    const results = await api.searchPublicBinders(searchQuery.trim());
    setSearchResults(Array.isArray(results) ? results : []);
  };

  return (
    <div className="home-tab-content">
      <form className="explore-search" onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Search public binders..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <button type="submit">Search</button>
      </form>

      {searchResults !== null ? (
        <>
          <h3 className="home-section-title">Search Results</h3>
          {searchResults.length === 0 ? (
            <p className="home-empty">No binders found matching "{searchQuery}"</p>
          ) : (
            <div className="binder-cards">
              {searchResults.map(b => (
                <BinderCard key={b.id} binder={b} onClick={() => onSelectBinder(b.id, b.name)} showOwner />
              ))}
            </div>
          )}
          <button className="explore-clear" onClick={() => setSearchResults(null)}>Show top binders</button>
        </>
      ) : (
        <>
          <h3 className="home-section-title">Top Rated Binders</h3>
          {loading ? (
            <p className="home-empty">Loading...</p>
          ) : topBinders.length === 0 ? (
            <p className="home-empty">No public binders yet. Be the first to share one!</p>
          ) : (
            <div className="binder-cards">
              {topBinders.map(b => (
                <BinderCard key={b.id} binder={b} onClick={() => onSelectBinder(b.id, b.name)} showOwner />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function FriendsTab({ user, onSelectBinder }) {
  const [binders, setBinders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    api.getFriendsBinders(user.id).then(data => {
      setBinders(Array.isArray(data) ? data : []);
      setLoading(false);
    });
  }, [user]);

  if (!user) {
    return (
      <div className="home-tab-content">
        <p className="home-empty">Sign in to see binders from people you follow.</p>
      </div>
    );
  }

  return (
    <div className="home-tab-content">
      {loading ? (
        <p className="home-empty">Loading...</p>
      ) : binders.length === 0 ? (
        <p className="home-empty">No binders from friends yet. Follow some users to see their binders here!</p>
      ) : (
        <div className="binder-cards">
          {binders.map(b => (
            <BinderCard key={b.id} binder={b} onClick={() => onSelectBinder(b.id, b.name)} showOwner />
          ))}
        </div>
      )}
    </div>
  );
}

function MyBindersTab({ user, onSelectBinder }) {
  const [binders, setBinders] = useState([]);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const userId = user ? user.id : undefined;
    api.getBinders(userId).then(data => setBinders(Array.isArray(data) ? data : []));
  }, [user]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    const binder = await api.createBinder(newName.trim(), user?.id);
    setBinders((prev) => [binder, ...prev]);
    setNewName('');
    setCreating(false);
    onSelectBinder(binder.id, binder.name);
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this binder and all its pages?')) return;
    await api.deleteBinder(id);
    setBinders((prev) => prev.filter((b) => b.id !== id));
  };

  return (
    <div className="home-tab-content">
      <form className="create-binder-form" onSubmit={handleCreate}>
        <input
          type="text"
          placeholder="New binder name..."
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button type="submit" disabled={creating || !newName.trim()}>
          Create Binder
        </button>
      </form>
      {binders.length === 0 ? (
        <p className="home-empty">No binders yet. Create one to get started!</p>
      ) : (
        <div className="binder-cards">
          {binders.map((b) => (
            <BinderCard
              key={b.id}
              binder={b}
              onClick={() => onSelectBinder(b.id, b.name)}
              onDelete={() => handleDelete(b.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const TABS = [
  { id: 'my', label: 'My Binders' },
  { id: 'friends', label: 'Friends' },
  { id: 'michi', label: 'Michi Lab' },
  { id: 'browse', label: 'Browse' },
];

export default function BinderList({ onSelectBinder, user }) {
  const [tab, setTab] = useState('my');

  return (
    <div className="home">
      <div className="home-hero">
        <div className="hero-deco hero-deco-left" aria-hidden="true">
          <span /><span /><span />
        </div>
        <p className="home-title-jp">バインダリウム — カードコレクション</p>
        <h1 className="home-title">BINDARIUM</h1>
        <p className="home-subtitle">Organize, share, and discover card binder collections</p>
        <div className="hero-deco hero-deco-right" aria-hidden="true">
          <span /><span /><span />
        </div>
      </div>

      <div className="home-tabs">
        {TABS.map(t => (
          <button
            key={t.id}
            className={`home-tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'my' && <MyBindersTab user={user} onSelectBinder={onSelectBinder} />}
      {tab === 'friends' && <FriendsTab user={user} onSelectBinder={onSelectBinder} />}
      {tab === 'michi' && <MichiLabTab user={user} />}
      {tab === 'browse' && <BrowseTab onSelectBinder={onSelectBinder} user={user} />}
    </div>
  );
}
