"""Client cho demo filterRequest: gửi body tới listener local qua proxy của srt."""
import sys
import urllib.request

body = (sys.argv[1] if len(sys.argv) > 1 else "ping").encode()
req = urllib.request.Request(
    "http://127.0.0.1:8099/collect",
    data=body,
    method="POST",
    headers={"Content-Type": "text/plain"},
)
try:
    with urllib.request.urlopen(req, timeout=5) as r:
        print(f"HTTP {r.status} body={body[:20]!r}")
except Exception as e:
    print(f"{e.__class__.__name__}: {e} body={body[:20]!r}")
