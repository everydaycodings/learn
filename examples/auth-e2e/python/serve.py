# Runs the FastAPI example by hand. Needs the listings copied into app/ first: sh ../check.sh authconfig authroutes
#   AUTH_SECRET=$(openssl rand -base64 32) .venv/bin/uvicorn serve:app --port 3001
# The cookies are Secure and named __Host-, so use https (a reverse proxy) or a browser that treats localhost as secure.
import os

from app.authconfig import Settings
from app.authroutes import create_app

secret = os.environ.get("AUTH_SECRET")
if not secret:
    raise SystemExit("set AUTH_SECRET to 32 random bytes, for example: openssl rand -base64 32")
app = create_app(Settings(
    base_url=os.environ.get("BASE_URL", "http://localhost:3001"), secret=secret, db_path=os.environ.get("DB_FILE", "auth-python.db"),
    send_mail=lambda m: print(f"[mail to {m['to']}] {m['kind']}: {m['url']}"),  # the example prints the link; a real sender sends it
))
