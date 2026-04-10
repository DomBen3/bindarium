import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), 'data', 'binder.db')


def get_connection():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON')
    return conn


def init_db():
    conn = get_connection()
    c = conn.cursor()

    c.execute('''
        CREATE TABLE IF NOT EXISTS binders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL DEFAULT 'My Binder',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS pages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            binder_id INTEGER NOT NULL REFERENCES binders(id) ON DELETE CASCADE,
            page_number INTEGER NOT NULL,
            grid_rows INTEGER NOT NULL DEFAULT 3,
            grid_cols INTEGER NOT NULL DEFAULT 3,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE(binder_id, page_number)
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS slots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            page_id INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
            row_index INTEGER NOT NULL,
            col_index INTEGER NOT NULL,
            card_id TEXT NOT NULL,
            card_name TEXT NOT NULL,
            card_image_small TEXT NOT NULL,
            card_image_large TEXT,
            added_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE(page_id, row_index, col_index)
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS photo_cards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            binder_id INTEGER NOT NULL REFERENCES binders(id) ON DELETE CASCADE,
            name TEXT NOT NULL DEFAULT 'Custom Photo',
            size_rows INTEGER NOT NULL DEFAULT 1,
            size_cols INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS photo_card_pieces (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            photo_card_id INTEGER NOT NULL REFERENCES photo_cards(id) ON DELETE CASCADE,
            piece_row INTEGER NOT NULL,
            piece_col INTEGER NOT NULL,
            image_path TEXT NOT NULL,
            UNIQUE(photo_card_id, piece_row, piece_col)
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            google_id TEXT UNIQUE NOT NULL,
            email TEXT NOT NULL,
            name TEXT NOT NULL,
            picture TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS ratings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            binder_id INTEGER NOT NULL REFERENCES binders(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            score INTEGER NOT NULL CHECK(score >= 1 AND score <= 5),
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE(binder_id, user_id)
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS follows (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE(follower_id, following_id)
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS shared_photos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL DEFAULT 'Shared Photo',
            size_rows INTEGER NOT NULL DEFAULT 1,
            size_cols INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS shared_photo_pieces (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shared_photo_id INTEGER NOT NULL REFERENCES shared_photos(id) ON DELETE CASCADE,
            piece_row INTEGER NOT NULL,
            piece_col INTEGER NOT NULL,
            image_path TEXT NOT NULL,
            UNIQUE(shared_photo_id, piece_row, piece_col)
        )
    ''')

    c.execute('''
        CREATE TABLE IF NOT EXISTS shared_photo_tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            shared_photo_id INTEGER NOT NULL REFERENCES shared_photos(id) ON DELETE CASCADE,
            tag TEXT NOT NULL
        )
    ''')

    c.execute('''
        CREATE INDEX IF NOT EXISTS idx_shared_photo_tags_tag ON shared_photo_tags(tag)
    ''')

    c.execute('''
        CREATE INDEX IF NOT EXISTS idx_shared_photo_tags_photo ON shared_photo_tags(shared_photo_id)
    ''')

    # Add columns to binders if they don't exist
    existing = {row[1] for row in c.execute('PRAGMA table_info(binders)').fetchall()}
    if 'user_id' not in existing:
        c.execute('ALTER TABLE binders ADD COLUMN user_id INTEGER REFERENCES users(id)')
    if 'is_public' not in existing:
        c.execute('ALTER TABLE binders ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0')
    if 'description' not in existing:
        c.execute('ALTER TABLE binders ADD COLUMN description TEXT NOT NULL DEFAULT ""')
    if 'cover_image' not in existing:
        c.execute('ALTER TABLE binders ADD COLUMN cover_image TEXT')

    conn.commit()
    conn.close()
