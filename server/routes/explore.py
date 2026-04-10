import os
import shutil
from flask import Blueprint, request, jsonify
from db import get_connection

bp = Blueprint('explore', __name__)

SHARED_UPLOADS_DIR = os.path.join(os.path.dirname(__file__), '..', 'uploads', 'shared_photos')
PHOTO_UPLOADS_DIR = os.path.join(os.path.dirname(__file__), '..', 'uploads', 'photos')


@bp.route('/top', methods=['GET'])
def get_top_binders():
    conn = get_connection()
    binders = [dict(r) for r in conn.execute('''
        SELECT b.*, u.name as owner_name, u.picture as owner_picture,
            COALESCE(AVG(r.score), 0) as avg_rating,
            COUNT(r.id) as rating_count,
            (SELECT COUNT(*) FROM pages WHERE binder_id = b.id) as page_count,
            (SELECT COUNT(*) FROM pages p JOIN slots s ON s.page_id = p.id WHERE p.binder_id = b.id) as card_count
        FROM binders b
        LEFT JOIN users u ON b.user_id = u.id
        LEFT JOIN ratings r ON r.binder_id = b.id
        WHERE b.is_public = 1
        GROUP BY b.id
        ORDER BY avg_rating DESC, rating_count DESC
        LIMIT 20
    ''').fetchall()]
    conn.close()
    return jsonify(binders)


@bp.route('/search', methods=['GET'])
def search_binders():
    q = request.args.get('q', '')
    if not q.strip():
        return jsonify([])

    term = f'%{q.strip()}%'
    conn = get_connection()
    binders = [dict(r) for r in conn.execute('''
        SELECT b.*, u.name as owner_name, u.picture as owner_picture,
            COALESCE(AVG(r.score), 0) as avg_rating,
            COUNT(r.id) as rating_count,
            (SELECT COUNT(*) FROM pages WHERE binder_id = b.id) as page_count,
            (SELECT COUNT(*) FROM pages p JOIN slots s ON s.page_id = p.id WHERE p.binder_id = b.id) as card_count
        FROM binders b
        LEFT JOIN users u ON b.user_id = u.id
        LEFT JOIN ratings r ON r.binder_id = b.id
        WHERE b.is_public = 1 AND (b.name LIKE ? OR b.description LIKE ?)
        GROUP BY b.id
        ORDER BY avg_rating DESC
        LIMIT 20
    ''', (term, term)).fetchall()]
    conn.close()
    return jsonify(binders)


@bp.route('/friends/<int:user_id>', methods=['GET'])
def get_friends_binders(user_id):
    conn = get_connection()
    binders = [dict(r) for r in conn.execute('''
        SELECT b.*, u.name as owner_name, u.picture as owner_picture,
            COALESCE(AVG(r.score), 0) as avg_rating,
            COUNT(r.id) as rating_count,
            (SELECT COUNT(*) FROM pages WHERE binder_id = b.id) as page_count,
            (SELECT COUNT(*) FROM pages p JOIN slots s ON s.page_id = p.id WHERE p.binder_id = b.id) as card_count
        FROM binders b
        JOIN follows f ON f.following_id = b.user_id AND f.follower_id = ?
        LEFT JOIN users u ON b.user_id = u.id
        LEFT JOIN ratings r ON r.binder_id = b.id
        WHERE b.is_public = 1
        GROUP BY b.id
        ORDER BY b.updated_at DESC
        LIMIT 50
    ''', (user_id,)).fetchall()]
    conn.close()
    return jsonify(binders)


@bp.route('/rate', methods=['POST'])
def rate_binder():
    data = request.get_json()
    binder_id = data.get('binderId')
    user_id = data.get('userId')
    score = data.get('score')

    if not binder_id or not user_id or not score:
        return jsonify({'error': 'Missing fields'}), 400
    if score < 1 or score > 5:
        return jsonify({'error': 'Score must be 1-5'}), 400

    conn = get_connection()
    existing = conn.execute(
        'SELECT id FROM ratings WHERE binder_id = ? AND user_id = ?', (binder_id, user_id)
    ).fetchone()

    if existing:
        conn.execute('UPDATE ratings SET score = ? WHERE id = ?', (score, dict(existing)['id']))
    else:
        conn.execute('INSERT INTO ratings (binder_id, user_id, score) VALUES (?, ?, ?)',
                      (binder_id, user_id, score))
    conn.commit()

    avg = dict(conn.execute(
        'SELECT AVG(score) as avg_rating, COUNT(*) as count FROM ratings WHERE binder_id = ?',
        (binder_id,)
    ).fetchone())
    conn.close()
    return jsonify({'avg_rating': avg['avg_rating'], 'rating_count': avg['count']})


@bp.route('/follow', methods=['POST'])
def follow_user():
    data = request.get_json()
    follower_id = data.get('followerId')
    following_id = data.get('followingId')

    if not follower_id or not following_id:
        return jsonify({'error': 'Missing fields'}), 400
    if follower_id == following_id:
        return jsonify({'error': 'Cannot follow yourself'}), 400

    conn = get_connection()
    try:
        conn.execute('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)',
                      (follower_id, following_id))
        conn.commit()
    except Exception:
        pass  # already following
    conn.close()
    return jsonify({'ok': True})


@bp.route('/unfollow', methods=['POST'])
def unfollow_user():
    data = request.get_json()
    follower_id = data.get('followerId')
    following_id = data.get('followingId')

    conn = get_connection()
    conn.execute('DELETE FROM follows WHERE follower_id = ? AND following_id = ?',
                  (follower_id, following_id))
    conn.commit()
    conn.close()
    return jsonify({'ok': True})


@bp.route('/following/<int:user_id>', methods=['GET'])
def get_following(user_id):
    conn = get_connection()
    users = [dict(r) for r in conn.execute('''
        SELECT u.id, u.name, u.picture
        FROM follows f
        JOIN users u ON u.id = f.following_id
        WHERE f.follower_id = ?
        ORDER BY u.name
    ''', (user_id,)).fetchall()]
    conn.close()
    return jsonify(users)


@bp.route('/shared-photos', methods=['GET'])
def get_shared_photos():
    tag = request.args.get('tag', '').strip().lower()

    conn = get_connection()
    if tag:
        photos = [dict(r) for r in conn.execute('''
            SELECT sp.*, u.name as owner_name, u.picture as owner_picture
            FROM shared_photos sp
            JOIN users u ON sp.user_id = u.id
            JOIN shared_photo_tags t ON t.shared_photo_id = sp.id
            WHERE LOWER(t.tag) = ?
            GROUP BY sp.id
            ORDER BY sp.created_at DESC
            LIMIT 50
        ''', (tag,)).fetchall()]
    else:
        photos = [dict(r) for r in conn.execute('''
            SELECT sp.*, u.name as owner_name, u.picture as owner_picture
            FROM shared_photos sp
            JOIN users u ON sp.user_id = u.id
            ORDER BY sp.created_at DESC
            LIMIT 50
        ''').fetchall()]

    for photo in photos:
        photo['pieces'] = [dict(r) for r in conn.execute(
            'SELECT id, piece_row, piece_col, image_path FROM shared_photo_pieces WHERE shared_photo_id = ? ORDER BY piece_row, piece_col',
            (photo['id'],)
        ).fetchall()]
        photo['tags'] = [row['tag'] for row in conn.execute(
            'SELECT tag FROM shared_photo_tags WHERE shared_photo_id = ? ORDER BY tag',
            (photo['id'],)
        ).fetchall()]

    conn.close()
    return jsonify(photos)


@bp.route('/shared-photos/tags', methods=['GET'])
def get_all_tags():
    conn = get_connection()
    rows = conn.execute('''
        SELECT tag, COUNT(*) as count
        FROM shared_photo_tags
        GROUP BY LOWER(tag)
        ORDER BY count DESC, tag ASC
        LIMIT 50
    ''').fetchall()
    tags = [{'tag': row['tag'], 'count': row['count']} for row in rows]
    conn.close()
    return jsonify(tags)


@bp.route('/shared-photos/<int:shared_id>/tags', methods=['PUT'])
def update_shared_photo_tags(shared_id):
    data = request.get_json()
    user_id = data.get('userId')
    tags = data.get('tags', [])

    conn = get_connection()
    shared = conn.execute('SELECT * FROM shared_photos WHERE id = ?', (shared_id,)).fetchone()
    if not shared:
        conn.close()
        return jsonify({'error': 'Not found'}), 404
    if dict(shared)['user_id'] != user_id:
        conn.close()
        return jsonify({'error': 'Not your photo'}), 403

    conn.execute('DELETE FROM shared_photo_tags WHERE shared_photo_id = ?', (shared_id,))
    for tag in tags:
        tag = tag.strip().lower()
        if tag:
            conn.execute(
                'INSERT INTO shared_photo_tags (shared_photo_id, tag) VALUES (?, ?)',
                (shared_id, tag)
            )
    conn.commit()

    updated_tags = [row['tag'] for row in conn.execute(
        'SELECT tag FROM shared_photo_tags WHERE shared_photo_id = ? ORDER BY tag',
        (shared_id,)
    ).fetchall()]
    conn.close()
    return jsonify({'tags': updated_tags})


@bp.route('/share-photo', methods=['POST'])
def share_photo():
    data = request.get_json()
    photo_card_id = data.get('photoCardId')
    user_id = data.get('userId')

    if not photo_card_id or not user_id:
        return jsonify({'error': 'Missing fields'}), 400

    conn = get_connection()
    photo_card = conn.execute('SELECT * FROM photo_cards WHERE id = ?', (photo_card_id,)).fetchone()
    if not photo_card:
        conn.close()
        return jsonify({'error': 'Photo card not found'}), 404
    photo_card = dict(photo_card)

    pieces = [dict(r) for r in conn.execute(
        'SELECT * FROM photo_card_pieces WHERE photo_card_id = ?', (photo_card_id,)
    ).fetchall()]
    if not pieces:
        conn.close()
        return jsonify({'error': 'Photo has no pieces'}), 400

    os.makedirs(SHARED_UPLOADS_DIR, exist_ok=True)

    c = conn.cursor()
    c.execute(
        'INSERT INTO shared_photos (user_id, name, size_rows, size_cols) VALUES (?, ?, ?, ?)',
        (user_id, photo_card['name'], photo_card['size_rows'], photo_card['size_cols'])
    )
    shared_id = c.lastrowid

    saved_pieces = []
    for piece in pieces:
        src_path = os.path.join(os.path.dirname(__file__), '..', piece['image_path'].lstrip('/'))
        filename = f'{shared_id}_{piece["piece_row"]}_{piece["piece_col"]}.jpg'
        dest_path = os.path.join(SHARED_UPLOADS_DIR, filename)

        if os.path.exists(src_path):
            shutil.copy2(src_path, dest_path)

        image_path = f'/uploads/shared_photos/{filename}'
        c.execute(
            'INSERT INTO shared_photo_pieces (shared_photo_id, piece_row, piece_col, image_path) VALUES (?, ?, ?, ?)',
            (shared_id, piece['piece_row'], piece['piece_col'], image_path)
        )
        piece_id = c.lastrowid
        saved_pieces.append({
            'id': piece_id,
            'piece_row': piece['piece_row'],
            'piece_col': piece['piece_col'],
            'image_path': image_path,
        })

    # Save tags if provided
    tags = data.get('tags', [])
    saved_tags = []
    for tag in tags:
        tag = tag.strip().lower()
        if tag:
            c.execute(
                'INSERT INTO shared_photo_tags (shared_photo_id, tag) VALUES (?, ?)',
                (shared_id, tag)
            )
            saved_tags.append(tag)

    conn.commit()

    owner = conn.execute('SELECT name, picture FROM users WHERE id = ?', (user_id,)).fetchone()
    owner = dict(owner) if owner else {}
    conn.close()

    return jsonify({
        'id': shared_id,
        'user_id': user_id,
        'name': photo_card['name'],
        'size_rows': photo_card['size_rows'],
        'size_cols': photo_card['size_cols'],
        'owner_name': owner.get('name', ''),
        'owner_picture': owner.get('picture', ''),
        'pieces': saved_pieces,
        'tags': saved_tags,
    }), 201


@bp.route('/save-shared-photo', methods=['POST'])
def save_shared_photo():
    data = request.get_json()
    shared_photo_id = data.get('sharedPhotoId')
    binder_id = data.get('binderId')

    if not shared_photo_id or not binder_id:
        return jsonify({'error': 'Missing fields'}), 400

    conn = get_connection()
    shared = conn.execute('SELECT * FROM shared_photos WHERE id = ?', (shared_photo_id,)).fetchone()
    if not shared:
        conn.close()
        return jsonify({'error': 'Shared photo not found'}), 404
    shared = dict(shared)

    pieces = [dict(r) for r in conn.execute(
        'SELECT * FROM shared_photo_pieces WHERE shared_photo_id = ?', (shared_photo_id,)
    ).fetchall()]

    os.makedirs(PHOTO_UPLOADS_DIR, exist_ok=True)

    c = conn.cursor()
    c.execute(
        'INSERT INTO photo_cards (binder_id, name, size_rows, size_cols) VALUES (?, ?, ?, ?)',
        (binder_id, shared['name'], shared['size_rows'], shared['size_cols'])
    )
    photo_card_id = c.lastrowid

    saved_pieces = []
    for piece in pieces:
        src_path = os.path.join(os.path.dirname(__file__), '..', piece['image_path'].lstrip('/'))
        filename = f'{photo_card_id}_{piece["piece_row"]}_{piece["piece_col"]}.jpg'
        dest_path = os.path.join(PHOTO_UPLOADS_DIR, filename)

        if os.path.exists(src_path):
            shutil.copy2(src_path, dest_path)

        image_path = f'/uploads/photos/{filename}'
        c.execute(
            'INSERT INTO photo_card_pieces (photo_card_id, piece_row, piece_col, image_path) VALUES (?, ?, ?, ?)',
            (photo_card_id, piece['piece_row'], piece['piece_col'], image_path)
        )
        piece_id = c.lastrowid
        saved_pieces.append({
            'id': piece_id,
            'piece_row': piece['piece_row'],
            'piece_col': piece['piece_col'],
            'image_path': image_path,
        })

    conn.commit()
    conn.close()

    return jsonify({
        'id': photo_card_id,
        'binder_id': binder_id,
        'name': shared['name'],
        'size_rows': shared['size_rows'],
        'size_cols': shared['size_cols'],
        'pieces': saved_pieces,
    }), 201


@bp.route('/shared-photos/<int:shared_id>', methods=['DELETE'])
def delete_shared_photo(shared_id):
    data = request.get_json()
    user_id = data.get('userId')

    conn = get_connection()
    shared = conn.execute('SELECT * FROM shared_photos WHERE id = ?', (shared_id,)).fetchone()
    if not shared:
        conn.close()
        return jsonify({'error': 'Not found'}), 404
    shared = dict(shared)

    if shared['user_id'] != user_id:
        conn.close()
        return jsonify({'error': 'Not your shared photo'}), 403

    pieces = conn.execute(
        'SELECT image_path FROM shared_photo_pieces WHERE shared_photo_id = ?', (shared_id,)
    ).fetchall()
    for piece in pieces:
        file_path = os.path.join(os.path.dirname(__file__), '..', dict(piece)['image_path'].lstrip('/'))
        if os.path.exists(file_path):
            os.unlink(file_path)

    conn.execute('DELETE FROM shared_photo_pieces WHERE shared_photo_id = ?', (shared_id,))
    conn.execute('DELETE FROM shared_photos WHERE id = ?', (shared_id,))
    conn.commit()
    conn.close()
    return '', 204
