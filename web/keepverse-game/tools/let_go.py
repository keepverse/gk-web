#!/usr/bin/env python3
"""Opens every page of the book, twice around, and fails when something of a page is still there after it was left.

    let_go.py [ROUNDS]      needs Node, and a Chromium as for play.py; takes a minute or two without a graphics card

Pages are found by their folder, so a new one is walked through without a word here. Only what climbs from round to round, or
outlives the closed book, is a fault: what was drawn once may be kept, up to a limit."""
import os
import pathlib
import shutil
import socket
import subprocess
import sys
import tempfile
import time

import play

HOME = pathlib.Path(__file__).resolve().parent.parent
NAMES = {"contexts": "WebGL contexts", "sounds": "open sound contexts", "roots": "pages and the bookmark", "frames": "drawings asked for while still", "listeners": "listeners on the document", "pictures": "MB of drawn pictures"}


def main():
    rounds = int(sys.argv[1]) if len(sys.argv) > 1 else 2
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    at = pathlib.Path(tempfile.mkdtemp(prefix="let-go-"))
    server = subprocess.Popen(["node", "node_modules/vite/bin/vite.js", "--mode", "fixture", "--host", "127.0.0.1", "--port", str(port), "--strictPort"], cwd=HOME, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.environ["KEEPVERSE_BROWSER_FLAGS"] = "--js-flags=--expose-gc --autoplay-policy=no-user-gesture-required " + os.environ.get("KEEPVERSE_BROWSER_FLAGS", "")
    page = None
    try:
        for _ in range(200):
            try:
                socket.create_connection(("127.0.0.1", port), 1).close()
                break
            except OSError:
                time.sleep(0.1)
        page = play.open_page(at, f"http://127.0.0.1:{port}/embed/let-go.html", "640x360")
        page.socket.settimeout(1200)
        for _ in range(600):
            if page.run("typeof walk === 'function'"):
                break
            time.sleep(0.1)
        found = page.run(f"walk({rounds})")
    finally:
        if page:
            page.do("Browser.close")
        server.terminate()
        shutil.rmtree(at, ignore_errors=True)
    print(f"{len(found['pages'])} pages: {', '.join(found['pages'])}")
    print(f"{'':32}" + "".join(f"round {n + 1:<5}" for n in range(rounds)) + "closed")
    for key, name in NAMES.items():
        print(f"{name:32}" + "".join(f"{r[key]:<11}" for r in found["after"]) + str(found["end"][key]))
    first, last, end = found["after"][0], found["after"][-1], found["end"]
    faults = [f"{name}: {last[key]} while one page is open" for key, name, most in (("contexts", NAMES["contexts"], 1), ("roots", NAMES["roots"], 2)) if last[key] > most]
    faults += [f"{NAMES['listeners']}: {first['listeners']}, then {last['listeners']}"] if last["listeners"] > first["listeners"] else []
    faults += [f"{NAMES['pictures']}: {first['pictures']}, then {last['pictures']}"] if last["pictures"] > first["pictures"] * 1.1 + 5 else []
    faults += [f"{NAMES[key]} after the book was closed: {end[key]}" for key in ("contexts", "sounds", "roots", "frames", "listeners") if end[key]]
    for fault in faults:
        print("LEFT BEHIND", fault)
    sys.exit(1 if faults else 0)


if __name__ == "__main__":
    main()
