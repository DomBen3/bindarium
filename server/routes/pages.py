import math
from flask import Blueprint, request, jsonify
from db import get_connection

bp = Blueprint('pages', __name__)


@bp.route('/binders/<int:binder_id>/pages', methods=['GET'])
def list_pages(binder_id):
    conn = get_connection()
    pages = [dict(r) for r in conn.execute(
        'SELECT id, page_number, grid_rows, grid_cols FROM pages WHERE binder_id = ? ORDER BY page_number',
        (binder_id,)
    ).fetchall()]
    conn.close()
    return jsonify(pages)


@bp.route('/binders/<int:binder_id>/pages', methods=['POST'])
def add_page(binder_id):
    data = request.get_json() or {}
    grid_rows = data.get('gridRows', 3)
    grid_cols = data.get('gridCols', 3)

    conn = get_connection()
    last = conn.execute(
        'SELECT MAX(page_number) as max_page FROM pages WHERE binder_id = ?', (binder_id,)
    ).fetchone()
    next_page = (dict(last)['max_page'] or 0) + 1

    c = conn.cursor()
    c.execute(
        'INSERT INTO pages (binder_id, page_number, grid_rows, grid_cols) VALUES (?, ?, ?, ?)',
        (binder_id, next_page, grid_rows, grid_cols)
    )
    page_id = c.lastrowid
    conn.commit()

    page = dict(conn.execute(
        'SELECT id, page_number, grid_rows, grid_cols FROM pages WHERE id = ?', (page_id,)
    ).fetchone())
    conn.close()
    return jsonify(page), 201


@bp.route('/binders/<int:binder_id>/grid-size', methods=['PUT'])
def update_grid_size(binder_id):
    data = request.get_json()
    grid_rows = data['gridRows']
    grid_cols = data['gridCols']

    conn = get_connection()
    pages = [dict(r) for r in conn.execute(
        'SELECT id, page_number, grid_rows, grid_cols FROM pages WHERE binder_id = ? ORDER BY page_number',
        (binder_id,)
    ).fetchall()]

    if not pages:
        conn.close()
        return jsonify({'error': 'No pages found'}), 404

    # Collect ALL cards across all pages in order
    all_cards = []
    for page in pages:
        slots = [dict(r) for r in conn.execute(
            'SELECT card_id, card_name, card_image_small, card_image_large FROM slots WHERE page_id = ? ORDER BY row_index, col_index',
            (page['id'],)
        ).fetchall()]
        all_cards.extend(slots)

    # Clear all slots across all pages
    for page in pages:
        conn.execute('DELETE FROM slots WHERE page_id = ?', (page['id'],))

    # Update all pages to new grid size
    for page in pages:
        conn.execute('UPDATE pages SET grid_rows = ?, grid_cols = ? WHERE id = ?',
                      (grid_rows, grid_cols, page['id']))

    # Redistribute cards across pages, creating new pages if needed
    slots_per_page = grid_rows * grid_cols
    pages_needed = math.ceil(len(all_cards) / slots_per_page) if all_cards else 1

    while len(pages) < pages_needed:
        next_page_num = len(pages) + 1
        c = conn.cursor()
        c.execute(
            'INSERT INTO pages (binder_id, page_number, grid_rows, grid_cols) VALUES (?, ?, ?, ?)',
            (binder_id, next_page_num, grid_rows, grid_cols)
        )
        new_id = c.lastrowid
        new_page = dict(conn.execute(
            'SELECT id, page_number, grid_rows, grid_cols FROM pages WHERE id = ?', (new_id,)
        ).fetchone())
        pages.append(new_page)

    # Place cards into slots
    for i, card in enumerate(all_cards):
        page_idx = i // slots_per_page
        slot_idx = i % slots_per_page
        row = slot_idx // grid_cols
        col = slot_idx % grid_cols
        conn.execute(
            'INSERT INTO slots (page_id, row_index, col_index, card_id, card_name, card_image_small, card_image_large) VALUES (?, ?, ?, ?, ?, ?, ?)',
            (pages[page_idx]['id'], row, col, card['card_id'], card['card_name'],
             card['card_image_small'], card['card_image_large'])
        )

    conn.commit()

    updated_pages = [dict(r) for r in conn.execute(
        'SELECT id, page_number, grid_rows, grid_cols FROM pages WHERE binder_id = ? ORDER BY page_number',
        (binder_id,)
    ).fetchall()]
    conn.close()
    return jsonify(updated_pages)


@bp.route('/pages/<int:page_id>', methods=['DELETE'])
def delete_page(page_id):
    conn = get_connection()
    conn.execute('DELETE FROM slots WHERE page_id = ?', (page_id,))
    conn.execute('DELETE FROM pages WHERE id = ?', (page_id,))
    conn.commit()
    conn.close()
    return '', 204
