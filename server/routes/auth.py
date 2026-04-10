import os
from flask import Blueprint, request, jsonify
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from db import get_connection

bp = Blueprint('auth', __name__)


@bp.route('/google', methods=['POST'])
def google_login():
    data = request.get_json()
    credential = data.get('credential')
    if not credential:
        return jsonify({'error': 'Missing credential'}), 400

    client_id = os.environ.get('GOOGLE_CLIENT_ID')
    if not client_id:
        return jsonify({'error': 'Google Client ID not configured'}), 500

    try:
        idinfo = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            client_id
        )

        google_id = idinfo['sub']
        email = idinfo['email']
        name = idinfo.get('name', '')
        picture = idinfo.get('picture', '')

        conn = get_connection()
        user = conn.execute('SELECT * FROM users WHERE google_id = ?', (google_id,)).fetchone()

        if user:
            conn.execute(
                'UPDATE users SET name = ?, picture = ?, email = ? WHERE google_id = ?',
                (name, picture, email, google_id)
            )
            conn.commit()
            user = dict(conn.execute('SELECT * FROM users WHERE google_id = ?', (google_id,)).fetchone())
        else:
            c = conn.cursor()
            c.execute(
                'INSERT INTO users (google_id, email, name, picture) VALUES (?, ?, ?, ?)',
                (google_id, email, name, picture)
            )
            conn.commit()
            user = dict(conn.execute('SELECT * FROM users WHERE id = ?', (c.lastrowid,)).fetchone())

        conn.close()
        return jsonify({
            'user': {
                'id': user['id'],
                'email': user['email'],
                'name': user['name'],
                'picture': user['picture'],
            }
        })
    except Exception as err:
        print(f'Google auth error: {err}')
        return jsonify({'error': 'Invalid credential'}), 401
