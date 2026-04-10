import { useState, useRef, useEffect } from 'react';
import { GoogleLogin } from '@react-oauth/google';

export default function ProfileMenu({ user, onLogin, onLogout }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  if (!user) {
    return (
      <div className="profile-menu" ref={menuRef}>
        <button className="profile-btn" onClick={() => setOpen(o => !o)} title="Sign in">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </button>
        {open && (
          <div className="profile-dropdown">
            <p className="profile-dropdown-title">Sign In</p>
            <GoogleLogin
              onSuccess={(resp) => {
                onLogin(resp.credential);
                setOpen(false);
              }}
              onError={() => console.error('Google login failed')}
              size="medium"
              theme="filled_black"
              shape="pill"
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="profile-menu" ref={menuRef}>
      <button className="profile-btn profile-btn-avatar" onClick={() => setOpen(o => !o)} title={user.name}>
        {user.picture ? (
          <img src={user.picture} alt={user.name} referrerPolicy="no-referrer" />
        ) : (
          <span className="profile-initial">{user.name?.[0] || '?'}</span>
        )}
      </button>
      {open && (
        <div className="profile-dropdown">
          <div className="profile-info">
            {user.picture && <img src={user.picture} alt="" className="profile-info-avatar" referrerPolicy="no-referrer" />}
            <div>
              <p className="profile-info-name">{user.name}</p>
              <p className="profile-info-email">{user.email}</p>
            </div>
          </div>
          <button className="profile-logout-btn" onClick={() => { onLogout(); setOpen(false); }}>
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
}
