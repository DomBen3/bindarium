import os
import base64
from flask import Blueprint, request, jsonify
from db import get_connection

bp = Blueprint('photos', __name__)

UPLOADS_DIR = os.path.join(os.path.dirname(__file__), '..', 'uploads', 'photos')


@bp.route('/binders/<int:binder_id>/photos', methods=['GET'])
def list_photos(binder_id):
    conn = get_connection()
    cards = [dict(r) for r in conn.execute(
        'SELECT id, binder_id, name, size_rows, size_cols, created_at FROM photo_cards WHERE binder_id = ? ORDER BY created_at DESC',
        (binder_id,)
    ).fetchall()]

    for card in cards:
        card['pieces'] = [dict(r) for r in conn.execute(
            'SELECT id, piece_row, piece_col, image_path FROM photo_card_pieces WHERE photo_card_id = ? ORDER BY piece_row, piece_col',
            (card['id'],)
        ).fetchall()]

    conn.close()
    return jsonify(cards)


@bp.route('/binders/<int:binder_id>/photos', methods=['POST'])
def create_photo(binder_id):
    data = request.get_json()
    name = data.get('name', 'Custom Photo')
    rows = data.get('rows', 1)
    cols = data.get('cols', 1)
    pieces = data.get('pieces', [])

    if not pieces:
        return jsonify({'error': 'No pieces provided'}), 400

    os.makedirs(UPLOADS_DIR, exist_ok=True)

    conn = get_connection()
    c = conn.cursor()
    c.execute(
        'INSERT INTO photo_cards (binder_id, name, size_rows, size_cols) VALUES (?, ?, ?, ?)',
        (binder_id, name, rows, cols)
    )
    photo_card_id = c.lastrowid

    saved_pieces = []
    for piece in pieces:
        row = piece['row']
        col = piece['col']
        data_url = piece['dataUrl']

        import re
        match = re.match(r'^data:image/\w+;base64,(.+)$', data_url)
        if not match:
            continue

        buffer = base64.b64decode(match.group(1))
        filename = f'{photo_card_id}_{row}_{col}.jpg'
        file_path = os.path.join(UPLOADS_DIR, filename)

        with open(file_path, 'wb') as f:
            f.write(buffer)

        image_path = f'/uploads/photos/{filename}'
        c.execute(
            'INSERT INTO photo_card_pieces (photo_card_id, piece_row, piece_col, image_path) VALUES (?, ?, ?, ?)',
            (photo_card_id, row, col, image_path)
        )
        piece_id = c.lastrowid
        saved_pieces.append({'id': piece_id, 'piece_row': row, 'piece_col': col, 'image_path': image_path})

    conn.commit()

    card = dict(conn.execute(
        'SELECT id, binder_id, name, size_rows, size_cols, created_at FROM photo_cards WHERE id = ?',
        (photo_card_id,)
    ).fetchone())
    card['pieces'] = saved_pieces
    conn.close()
    return jsonify(card), 201


@bp.route('/photos/<int:photo_id>', methods=['DELETE'])
def delete_photo(photo_id):
    conn = get_connection()
    pieces = conn.execute(
        'SELECT image_path FROM photo_card_pieces WHERE photo_card_id = ?', (photo_id,)
    ).fetchall()

    for piece in pieces:
        file_path = os.path.join(os.path.dirname(__file__), '..', dict(piece)['image_path'].lstrip('/'))
        if os.path.exists(file_path):
            os.unlink(file_path)

    conn.execute('DELETE FROM photo_card_pieces WHERE photo_card_id = ?', (photo_id,))
    conn.execute('DELETE FROM photo_cards WHERE id = ?', (photo_id,))
    conn.commit()
    conn.close()
    return '', 204
