from backend.app import create_app
from backend.config import Config

app = create_app()

if __name__ == "__main__":
    print(f"Car rental system is running at http://127.0.0.1:{Config.PORT}.")
    app.run(host="127.0.0.1", port=Config.PORT, debug=False)
