import os
from flask import Flask, send_from_directory
from dotenv import load_dotenv

from db import init_db
from routes.binders import bp as binders_bp
from routes.pages import bp as pages_bp
from routes.slots import bp as slots_bp
from routes.cards import bp as cards_bp
from routes.photos import bp as photos_bp
from routes.auth import bp as auth_bp
from routes.explore import bp as explore_bp

load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

app = Flask(__name__)
app.url_map.strict_slashes = False
app.config['MAX_CONTENT_LENGTH'] = 10 * 1024 * 1024  # 10MB

# Register blueprints
app.register_blueprint(binders_bp, url_prefix='/api/binders')
app.register_blueprint(pages_bp, url_prefix='/api')
app.register_blueprint(slots_bp, url_prefix='/api')
app.register_blueprint(cards_bp, url_prefix='/api/cards')
app.register_blueprint(photos_bp, url_prefix='/api')
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(explore_bp, url_prefix='/api/explore')

UPLOADS_DIR = os.path.join(os.path.dirname(__file__), 'uploads')


@app.route('/uploads/<path:filename>')
def serve_upload(filename):
    return send_from_directory(UPLOADS_DIR, filename)


# Production: serve built client
if os.environ.get('NODE_ENV') == 'production':
    CLIENT_DIST = os.path.join(os.path.dirname(__file__), '..', 'client', 'dist')

    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve_client(path):
        file_path = os.path.join(CLIENT_DIST, path)
        if path and os.path.isfile(file_path):
            return send_from_directory(CLIENT_DIST, path)
        return send_from_directory(CLIENT_DIST, 'index.html')


if __name__ == '__main__':
    init_db()
    port = int(os.environ.get('PORT', 3001))
    app.run(host='0.0.0.0', port=port, debug=True)
