from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory

from .config import Config
from .database import close_db, init_db
from .routes import admin, auth, cars, notifications, owner, rentals, support

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"


def create_app(test_config=None):
    app = Flask(__name__, static_folder=str(FRONTEND_DIR), static_url_path="")
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    app.teardown_appcontext(close_db)
    app.register_blueprint(auth.bp)
    app.register_blueprint(cars.bp)
    app.register_blueprint(rentals.bp)
    app.register_blueprint(owner.bp)
    app.register_blueprint(admin.bp)
    app.register_blueprint(notifications.bp)
    app.register_blueprint(support.bp)

    @app.before_request
    def handle_api_preflight():
        # The React frontend may run on a different port during development.
        if request.method == "OPTIONS" and request.path.startswith("/api/"):
            return app.make_default_options_response()
        return None

    @app.after_request
    def add_api_cors_headers(response):
        if request.path.startswith("/api/"):
            response.headers["Access-Control-Allow-Origin"] = "*"
            response.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
            response.headers["Access-Control-Allow-Methods"] = (
                "GET, POST, PUT, PATCH, DELETE, OPTIONS"
            )
        return response

    @app.get("/api/health")
    def health():
        return jsonify(
            status="ok",
            service="car-rental-api",
            roles=["admin", "owner", "user"],
            features=[
                "jwt-auth", "cars", "rentals", "owner-panel", "admin-panel",
                "notifications", "support", "favorites", "demo-payment",
            ],
        )

    @app.get("/")
    def index():
        return send_from_directory(FRONTEND_DIR, "index.html")

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify(error="The requested route was not found."), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify(error="The request method is not allowed for this route."), 405

    with app.app_context():
        init_db()

    return app
