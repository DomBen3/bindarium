from flask import Blueprint, request, jsonify
from db import get_connection

bp = Blueprint('slots', __name__)


@bp.route('/pages/<int:page_id>/slots', methods=['GET'])
def get_slots(page_id):
    conn = get_connection()
    slots = [dict(r) for r in conn.execute(
        'SELECT id, row_index, col_index, card_id, card_name, card_image_small, card_image_large FROM slots WHERE page_id = ?',
        (page_id,)
    ).fetchall()]
    conn.close()
    return jsonify(slots)


@bp.route('/pages/<int:page_id>/slots/<int:row>/<int:col>', methods=['PUT'])
def place_card(page_id, row, col):
    data = request.get_json()
    card_id = data['cardId']
    card_name = data['cardName']
    card_image_small = data['cardImageSmall']
    card_image_large = data.get('cardImageLarge')

    conn = get_connection()
    conn.execute('DELETE FROM slots WHERE page_id = ? AND row_index = ? AND col_index = ?',
                  (page_id, row, col))
    conn.execute(
        'INSERT INTO slots (page_id, row_index, col_index, card_id, card_name, card_image_small, card_image_large) VALUES (?, ?, ?, ?, ?, ?, ?)',
        (page_id, row, col, card_id, card_name, card_image_small, card_image_large)
    )
    conn.commit()

    slot = dict(conn.execute(
        'SELECT id, row_index, col_index, card_id, card_name, card_image_small, card_image_large FROM slots WHERE page_id = ? AND row_index = ? AND col_index = ?',
        (page_id, row, col)
    ).fetchone())
    conn.close()
    return jsonify(slot)


@bp.route('/pages/<int:page_id>/slots/<int:row>/<int:col>', methods=['DELETE'])
def remove_card(page_id, row, col):
    conn = get_connection()
    conn.execute('DELETE FROM slots WHERE page_id = ? AND row_index = ? AND col_index = ?',
                  (page_id, row, col))
    conn.commit()
    conn.close()
    return '', 204
