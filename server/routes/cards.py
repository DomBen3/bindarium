import os
from flask import Blueprint, request, jsonify
import requests as http_requests

bp = Blueprint('cards', __name__)

API_BASE = 'https://api.pokemontcg.io/v2'


def api_headers():
    api_key = os.environ.get('POKEMON_TCG_API_KEY', '')
    return {'X-Api-Key': api_key} if api_key else {}


@bp.route('/search', methods=['GET'])
def search_cards():
    q = request.args.get('q', '')
    set_id = request.args.get('setId', '')
    rarity = request.args.get('rarity', '')
    page = request.args.get('page', '1')

    parts = []
    if q and len(q.strip()) >= 1:
        parts.append(f'name:{http_requests.utils.quote(q.strip())}*')
    if set_id:
        parts.append(f'set.id:{set_id}')

    if not parts and not rarity:
        return jsonify({'data': [], 'totalCount': 0, 'page': 1, 'pageSize': 250, 'hasMore': False})

    try:
        q_param = f'&q={"%20".join(parts)}' if parts else ''
        url = f'{API_BASE}/cards?pageSize=250&page={page}&orderBy=-set.releaseDate{q_param}'
        response = http_requests.get(url, headers=api_headers())
        json_data = response.json()

        cards = []
        for card in json_data.get('data', []):
            cards.append({
                'id': card.get('id'),
                'name': card.get('name'),
                'set': card.get('set', {}).get('name'),
                'setId': card.get('set', {}).get('id'),
                'series': card.get('set', {}).get('series'),
                'number': card.get('number'),
                'rarity': card.get('rarity'),
                'imageSmall': card.get('images', {}).get('small'),
                'imageLarge': card.get('images', {}).get('large'),
            })

        if rarity:
            r = rarity.strip()
            cards = [c for c in cards if c.get('rarity') == r]

        cards.reverse()

        total_from_api = json_data.get('totalCount', 0)
        api_page = json_data.get('page', 1)
        api_page_size = json_data.get('pageSize', 250)
        has_more = api_page * api_page_size < total_from_api

        return jsonify({
            'data': cards,
            'totalCount': len(cards),
            'totalFromApi': total_from_api,
            'page': api_page,
            'pageSize': api_page_size,
            'hasMore': has_more,
        })
    except Exception as err:
        print(f'Pokemon TCG API error: {err}')
        return jsonify({'error': 'Failed to fetch cards from Pokemon TCG API'}), 502


@bp.route('/sets', methods=['GET'])
def get_sets():
    try:
        url = f'{API_BASE}/sets?orderBy=-releaseDate&pageSize=250'
        response = http_requests.get(url, headers=api_headers())
        json_data = response.json()
        sets = [{
            'id': s.get('id'),
            'name': s.get('name'),
            'series': s.get('series'),
            'releaseDate': s.get('releaseDate'),
        } for s in json_data.get('data', [])]
        return jsonify(sets)
    except Exception as err:
        print(f'Pokemon TCG sets error: {err}')
        return jsonify({'error': 'Failed to fetch sets'}), 502


@bp.route('/rarities', methods=['GET'])
def get_rarities():
    try:
        url = f'{API_BASE}/rarities'
        response = http_requests.get(url, headers=api_headers())
        json_data = response.json()
        return jsonify(json_data.get('data', []))
    except Exception as err:
        print(f'Pokemon TCG rarities error: {err}')
        return jsonify({'error': 'Failed to fetch rarities'}), 502
