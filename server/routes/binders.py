import os
import re
import base64
from flask import Blueprint, request, jsonify
from db import get_connection

bp = Blueprint('binders', __name__)

COVERS_DIR = os.path.join(os.path.dirname(__file__), '..', 'uploads', 'covers')

BINDER_COLS = 'b.id, b.name, b.is_public, b.description, b.cover_image, b.user_id, b.created_at, b.updated_at'


def to_slug(name):
    return re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', name.lower()))


def row_to_dict(row):
    if row is None:
        return None
    return dict(row)


def rows_to_list(rows):
    return [dict(r) for r in rows]


def enrich_binder(conn, b):
    b = dict(b)
    owner = None
    if b.get('user_id'):
        row = conn.execute('SELECT name, picture FROM users WHERE id = ?', (b['user_id'],)).fetchone()
        if row:
            owner = dict(row)

    pages = rows_to_list(conn.execute(
        'SELECT id, page_number, grid_rows, grid_cols FROM pages WHERE binder_id = ? ORDER BY page_number',
        (b['id'],)
    ).fetchall())

    rating = dict(conn.execute(
        'SELECT COALESCE(AVG(score),0) as avg_rating, COUNT(*) as rating_count FROM ratings WHERE binder_id = ?',
        (b['id'],)
    ).fetchone())

    cover = b.get('cover_image')
    if not cover:
        first_slot = conn.execute('''
            SELECT s.card_image_small FROM slots s
            JOIN pages p ON p.id = s.page_id
            WHERE p.binder_id = ?
            ORDER BY p.page_number, s.row_index, s.col_index LIMIT 1
        ''', (b['id'],)).fetchone()
        cover = dict(first_slot)['card_image_small'] if first_slot else None

    card_count = dict(conn.execute(
        'SELECT COUNT(*) as c FROM slots s JOIN pages p ON p.id = s.page_id WHERE p.binder_id = ?',
        (b['id'],)
    ).fetchone())['c']

    return {
        **b,
        'pages': pages,
        'owner_name': owner['name'] if owner else None,
        'owner_picture': owner['picture'] if owner else None,
        'avg_rating': rating['avg_rating'],
        'rating_count': rating['rating_count'],
        'card_count': card_count,
        'cover_image': cover,
    }


@bp.route('/', methods=['GET'])
def list_binders():
    user_id = request.args.get('userId')
    conn = get_connection()
    if user_id:
        binders = conn.execute(
            f'SELECT {BINDER_COLS} FROM binders b WHERE b.user_id = ? ORDER BY b.updated_at DESC',
            (user_id,)
        ).fetchall()
    else:
        binders = conn.execute(
            f'SELECT {BINDER_COLS} FROM binders b ORDER BY b.updated_at DESC'
        ).fetchall()

    result = []
    for b in binders:
        b = dict(b)
        cover = b.get('cover_image')
        cover_is_custom = bool(cover)
        if not cover:
            first_slot = conn.execute('''
                SELECT s.card_image_small FROM slots s
                JOIN pages p ON p.id = s.page_id
                WHERE p.binder_id = ?
                ORDER BY p.page_number, s.row_index, s.col_index LIMIT 1
            ''', (b['id'],)).fetchone()
            cover = dict(first_slot)['card_image_small'] if first_slot else None

        card_count = dict(conn.execute(
            'SELECT COUNT(*) as c FROM slots s JOIN pages p ON p.id = s.page_id WHERE p.binder_id = ?',
            (b['id'],)
        ).fetchone())['c']

        result.append({**b, 'cover_image': cover, 'cover_is_custom': cover_is_custom, 'card_count': card_count})

    conn.close()
    return jsonify(result)


@bp.route('/', methods=['POST'])
def create_binder():
    data = request.get_json()
    name = data.get('name', 'My Binder')
    user_id = data.get('userId')
    is_public = 1 if data.get('isPublic') else 0
    description = data.get('description', '')

    conn = get_connection()
    c = conn.cursor()
    c.execute(
        'INSERT INTO binders (name, user_id, is_public, description) VALUES (?, ?, ?, ?)',
        (name, user_id, is_public, description)
    )
    binder_id = c.lastrowid
    binder = row_to_dict(conn.execute(
        f'SELECT {BINDER_COLS} FROM binders b WHERE b.id = ?', (binder_id,)
    ).fetchone())
    c.execute(
        'INSERT INTO pages (binder_id, page_number, grid_rows, grid_cols) VALUES (?, 1, 3, 3)',
        (binder_id,)
    )
    conn.commit()
    conn.close()
    return jsonify(binder), 201


@bp.route('/by-slug/<slug>', methods=['GET'])
def get_binder_by_slug(slug):
    conn = get_connection()
    binders = conn.execute(f'SELECT {BINDER_COLS} FROM binders b').fetchall()
    binder = None
    for b in binders:
        if to_slug(dict(b)['name']) == slug:
            binder = b
            break
    if not binder:
        conn.close()
        return jsonify({'error': 'Binder not found'}), 404
    result = enrich_binder(conn, binder)
    conn.close()
    return jsonify(result)


@bp.route('/<int:binder_id>', methods=['GET'])
def get_binder(binder_id):
    conn = get_connection()
    binder = conn.execute(
        f'SELECT {BINDER_COLS} FROM binders b WHERE b.id = ?', (binder_id,)
    ).fetchone()
    if not binder:
        conn.close()
        return jsonify({'error': 'Binder not found'}), 404
    result = enrich_binder(conn, binder)
    conn.close()
    return jsonify(result)


@bp.route('/<int:binder_id>', methods=['PUT'])
def update_binder(binder_id):
    data = request.get_json()
    conn = get_connection()

    if 'name' in data:
        conn.execute('UPDATE binders SET name = ?, updated_at = datetime("now") WHERE id = ?',
                      (data['name'], binder_id))
    if 'isPublic' in data:
        conn.execute('UPDATE binders SET is_public = ?, updated_at = datetime("now") WHERE id = ?',
                      (1 if data['isPublic'] else 0, binder_id))
    if 'description' in data:
        conn.execute('UPDATE binders SET description = ?, updated_at = datetime("now") WHERE id = ?',
                      (data['description'], binder_id))
    conn.commit()

    binder = row_to_dict(conn.execute(
        f'SELECT {BINDER_COLS} FROM binders b WHERE b.id = ?', (binder_id,)
    ).fetchone())
    conn.close()

    if not binder:
        return jsonify({'error': 'Binder not found'}), 404
    return jsonify(binder)


@bp.route('/<int:binder_id>/cover', methods=['PUT'])
def upload_cover(binder_id):
    data = request.get_json()
    image = data.get('image')
    if not image:
        return jsonify({'error': 'Missing image'}), 400

    conn = get_connection()
    binder = row_to_dict(conn.execute('SELECT id, cover_image FROM binders WHERE id = ?', (binder_id,)).fetchone())
    if not binder:
        conn.close()
        return jsonify({'error': 'Binder not found'}), 404

    os.makedirs(COVERS_DIR, exist_ok=True)

    # Delete old cover if exists
    if binder.get('cover_image'):
        old_path = os.path.join(os.path.dirname(__file__), '..', binder['cover_image'].lstrip('/'))
        if os.path.exists(old_path):
            os.unlink(old_path)

    match = re.match(r'^data:image/(\w+);base64,(.+)$', image)
    if not match:
        conn.close()
        return jsonify({'error': 'Invalid image format'}), 400

    ext = 'jpg' if match.group(1) == 'jpeg' else match.group(1)
    import time
    filename = f'cover_{binder_id}_{int(time.time() * 1000)}.{ext}'
    file_path = os.path.join(COVERS_DIR, filename)

    with open(file_path, 'wb') as f:
        f.write(base64.b64decode(match.group(2)))

    public_path = f'/uploads/covers/{filename}'
    conn.execute('UPDATE binders SET cover_image = ?, updated_at = datetime("now") WHERE id = ?',
                  (public_path, binder_id))
    conn.commit()

    updated = row_to_dict(conn.execute(
        f'SELECT {BINDER_COLS} FROM binders b WHERE b.id = ?', (binder_id,)
    ).fetchone())
    conn.close()
    return jsonify(updated)


@bp.route('/<int:binder_id>/cover', methods=['DELETE'])
def remove_cover(binder_id):
    conn = get_connection()
    binder = row_to_dict(conn.execute('SELECT id, cover_image FROM binders WHERE id = ?', (binder_id,)).fetchone())
    if not binder:
        conn.close()
        return jsonify({'error': 'Binder not found'}), 404

    if binder.get('cover_image'):
        old_path = os.path.join(os.path.dirname(__file__), '..', binder['cover_image'].lstrip('/'))
        if os.path.exists(old_path):
            os.unlink(old_path)

    conn.execute('UPDATE binders SET cover_image = NULL, updated_at = datetime("now") WHERE id = ?', (binder_id,))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@bp.route('/<int:binder_id>', methods=['DELETE'])
def delete_binder(binder_id):
    conn = get_connection()
    pages = conn.execute('SELECT id FROM pages WHERE binder_id = ?', (binder_id,)).fetchall()
    for page in pages:
        conn.execute('DELETE FROM slots WHERE page_id = ?', (dict(page)['id'],))
    conn.execute('DELETE FROM ratings WHERE binder_id = ?', (binder_id,))
    conn.execute('DELETE FROM pages WHERE binder_id = ?', (binder_id,))
    conn.execute('DELETE FROM binders WHERE id = ?', (binder_id,))
    conn.commit()
    conn.close()
    return '', 204
