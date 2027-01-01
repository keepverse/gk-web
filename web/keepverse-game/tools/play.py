#!/usr/bin/env python3
"""Plays the game in a browser without a window: one command, one action, one picture. Needs Python and a Chromium.

    play.py open URL [--size 1600x900]   starts a browser on a page (add ?still to the address: a picture then takes a second)
    play.py look [NAME]                  what can be read and pressed, with its place; the picture goes to NAME.png
    play.py click X Y | TEXT             presses a place, or the first thing that says TEXT
    play.py move X Y                     rests the pointer there
    play.py drag X Y X2 Y2 | wheel X Y BY | key NAME | type TEXT
    play.py wait TEXT [SECONDS]          until TEXT can be read
    play.py eval SCRIPT                  for whoever builds the game, never for whoever tests it by playing
    play.py close

--at DIR keeps one browser apart from another: its pictures, its profile (so its saves) and its address. Default ./play.
A second `open` there closes the first, and a browser nobody has used for fifteen minutes closes itself.
The browser is KEEPVERSE_BROWSER, or a Chromium that Playwright has put in its cache. KEEPVERSE_BROWSER_FLAGS adds flags:
in a container without user namespaces it needs --no-sandbox, and then only for pages of your own."""
import argparse
import base64
import json
import os
import pathlib
import signal
import socket
import struct
import subprocess
import sys
import time
import urllib.request

READ = r"""(() => {
  const out = [], seen = new Set(), wide = innerWidth, high = innerHeight;
  const shown = e => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > .05 && b.width > 1 && b.height > 1 && b.right > 0 && b.bottom > 0 && b.left < wide && b.top < high ? b : null; };
  const walk = (node, dim) => {
    if (node.nodeType === 3) { const text = node.textContent.trim().replace(/\s+/g, ' '); if (!text || dim) return; const r = document.createRange(); r.selectNode(node); const b = r.getBoundingClientRect(); if (b.width > 1 && b.right > 0 && b.left < wide && b.bottom > 0 && b.top < high) out.push({ kind: '', text, x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }); return; }
    if (node.nodeType === 11) { node.childNodes.forEach(c => walk(c, dim)); return; }
    if (node.nodeType !== 1 || ['STYLE', 'SCRIPT', 'SVG', 'svg'].includes(node.tagName)) return;
    const s = getComputedStyle(node); if (s.display === 'none' || s.visibility === 'hidden') return;
    const faint = dim || Number(s.opacity) < .05;
    const press = !faint && node.matches('button, a[href], [role=button], [role=option], [role=radio], [role=tab], [role=application], input, select, textarea, [tabindex="0"]');
    if (press && !seen.has(node)) {
      seen.add(node);
      const b = shown(node), text = (node.getAttribute('aria-label') ?? node.innerText ?? node.value ?? '').trim().replace(/\s+/g, ' ');
      if (b) { const how = [node.getAttribute('aria-disabled') === 'true' || node.disabled ? 'off' : '', node.getAttribute('aria-pressed') === 'true' || node.getAttribute('aria-selected') === 'true' || node.getAttribute('aria-checked') === 'true' ? 'on' : ''].filter(Boolean).join(' ');
        out.push({ kind: node.tagName === 'INPUT' || node.tagName === 'TEXTAREA' ? 'field' : 'press', how, text: text.slice(0, 200), x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }); }
      if (node.getAttribute('role') !== 'application') return;
    }
    if (node.shadowRoot) walk(node.shadowRoot, faint);
    node.childNodes.forEach(c => walk(c, faint));
  };
  if (document.body) walk(document.body, false);
  return out;
})()"""


class Page:
    """The browser's own protocol over one socket: enough of a WebSocket for text both ways."""

    def __init__(self, url):
        host, path = url.removeprefix("ws://").split("/", 1)
        name, port = host.split(":")
        self.socket = socket.create_connection((name, int(port)), 60)
        key = base64.b64encode(os.urandom(16)).decode()
        self.socket.sendall(f"GET /{path} HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n".encode())
        self.file = self.socket.makefile("rb")
        if b"101" not in self.file.readline():
            sys.exit("the browser does not answer; open it again")
        while self.file.readline().strip():
            pass
        self.asked = 0

    def do(self, method, **params):
        self.asked += 1
        data = json.dumps({"id": self.asked, "method": method, "params": params}).encode()
        size = len(data)
        head = bytes([0x81]) + (bytes([0x80 | size]) if size < 126 else bytes([0xFE]) + struct.pack(">H", size) if size < 65536 else bytes([0xFF]) + struct.pack(">Q", size))
        mask = os.urandom(4)
        self.socket.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))
        while True:
            answer = json.loads(self.read())
            if answer.get("id") == self.asked:
                if "error" in answer:
                    sys.exit(f"{method}: {answer['error']['message']}")
                return answer["result"]

    def read(self):
        whole = b""
        while True:
            first, second = self.file.read(2)
            size = second & 0x7F
            size = struct.unpack(">H", self.file.read(2))[0] if size == 126 else struct.unpack(">Q", self.file.read(8))[0] if size == 127 else size
            part = self.file.read(size)
            if first & 0x0F in (0, 1):
                whole += part
                if first & 0x80:
                    return whole

    def run(self, script):
        result = self.do("Runtime.evaluate", expression=script, returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in result:
            sys.exit(result["exceptionDetails"].get("exception", {}).get("description", "the script failed"))
        return result["result"].get("value")

    def mouse(self, kind, x, y, **more):
        self.do("Input.dispatchMouseEvent", type=kind, x=x, y=y, **more)

    def click(self, x, y):
        self.mouse("mouseMoved", x, y)
        time.sleep(0.05)
        self.mouse("mousePressed", x, y, button="left", buttons=1, clickCount=1)
        self.mouse("mouseReleased", x, y, button="left", clickCount=1)

    def key(self, name):
        named = {"Enter": (13, "\r"), "Escape": (27, ""), "Tab": (9, ""), "Space": (32, " "), "ArrowLeft": (37, ""), "ArrowUp": (38, ""), "ArrowRight": (39, ""), "ArrowDown": (40, ""), "Backspace": (8, "")}
        code, text = named.get(name, (ord(name.upper()[0]), name))
        key = " " if name == "Space" else name
        self.do("Input.dispatchKeyEvent", type="keyDown" if text else "rawKeyDown", key=key, code=name, windowsVirtualKeyCode=code, **({"text": text} if text else {}))
        self.do("Input.dispatchKeyEvent", type="keyUp", key=key, code=name, windowsVirtualKeyCode=code)

    def rest(self, most=20):
        """Waits until there is something to read and it has stopped changing."""
        before, end = None, time.time() + most
        while time.time() < end:
            now = json.dumps(self.run(READ))
            if now == before and now != "[]":
                return
            before = now
            time.sleep(0.25)


def browser():
    given = os.environ.get("KEEPVERSE_BROWSER")
    if given:
        return given
    homes = [pathlib.Path.home() / ".cache/ms-playwright", pathlib.Path(os.environ.get("LOCALAPPDATA", "/nowhere")) / "ms-playwright", pathlib.Path.home() / "Library/Caches/ms-playwright"]
    for home in homes:
        for name in ("chrome-headless-shell*", "chrome", "chrome.exe", "Chromium"):
            found = sorted(p for p in home.glob(f"chromium*/*/{name}") if p.is_file() and os.access(p, os.X_OK))
            if found:
                return str(found[-1])
    sys.exit("no Chromium found: set KEEPVERSE_BROWSER to one")


IDLE = 15 * 60


def watch(at):
    """Runs beside the browser until it has gone: every command touches browser.json, and that is the clock."""
    process = json.loads((at / "browser.json").read_text())["process"]
    while alive(process):
        if time.time() - (at / "browser.json").stat().st_mtime > IDLE:
            return end(process)
        time.sleep(20)


def alive(process):
    try:
        os.kill(process, 0)
        return True
    except OSError:
        return False


def end(process):
    try:
        os.kill(process, signal.SIGTERM)
    except OSError:
        pass


def connect(at):
    try:
        os.utime(at / "browser.json")
        port = json.loads((at / "browser.json").read_text())["port"]
        tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json", timeout=10))
    except (OSError, ValueError):
        sys.exit(f"no browser at {at}: open a page first")
    return Page(next(t for t in tabs if t["type"] == "page")["webSocketDebuggerUrl"])


def open_page(at, url, size):
    wide, high = map(int, size.split("x"))
    (at / "profile").mkdir(parents=True, exist_ok=True)
    try:
        connect(at).do("Browser.close")
    except (SystemExit, OSError, StopIteration):
        pass
    (at / "browser.json").unlink(missing_ok=True)
    found = at / "profile" / "DevToolsActivePort"
    found.unlink(missing_ok=True)
    flags = ["--headless", "--remote-debugging-port=0", "--remote-allow-origins=*", f"--user-data-dir={at / 'profile'}", f"--window-size={wide},{high}", "--hide-scrollbars", "--mute-audio", "--no-first-run",
             "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist", *os.environ.get("KEEPVERSE_BROWSER_FLAGS", "").split()]
    with open(at / "browser.log", "wb") as log:
        process = subprocess.Popen([browser(), *flags, "about:blank"], stdout=log, stderr=log, start_new_session=True)
    for _ in range(200):
        if found.exists() and found.read_text().count("\n"):
            break
        time.sleep(0.05)
    else:
        sys.exit(f"the browser did not start: see {at / 'browser.log'}")
    (at / "browser.json").write_text(json.dumps({"port": int(found.read_text().split()[0]), "process": process.pid}))
    subprocess.Popen([sys.executable, __file__, "watch", "--at", str(at)], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    page = connect(at)
    page.do("Emulation.setDeviceMetricsOverride", width=wide, height=high, deviceScaleFactor=1, mobile=False)
    page.do("Page.navigate", url=url)
    return page


def look(page, at, name):
    page.run("dispatchEvent(new Event('keepverse:draw'))")
    picture = base64.b64decode(page.do("Page.captureScreenshot", format="png")["data"])
    (at / f"{name}.png").write_bytes(picture)
    for line in page.run(READ):
        print(f"{line['x']:>5},{line['y']:<5}{'[' + line['kind'] + (' ' + line['how'] if line.get('how') else '') + '] ' if line['kind'] else '  '}{line['text']}")
    print(f"picture: {at / name}.png")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("what", choices=["open", "look", "click", "move", "drag", "wheel", "key", "type", "wait", "eval", "close", "watch"])
    parser.add_argument("with_", metavar="...", nargs="*")
    parser.add_argument("--at", type=pathlib.Path, default=pathlib.Path("play"))
    parser.add_argument("--size", default="1600x900")
    given = parser.parse_args()
    at, what, rest = given.at.resolve(), given.what, given.with_
    at.mkdir(parents=True, exist_ok=True)
    if what == "open":
        page = open_page(at, rest[0], given.size)
        page.rest()
        return look(page, at, "look")
    if what == "watch":
        return watch(at)
    page = connect(at)
    if what == "look":
        look(page, at, rest[0] if rest else "look")
    elif what == "click":
        if len(rest) == 2 and all(r.lstrip("-").isdigit() for r in rest):
            page.click(int(rest[0]), int(rest[1]))
        else:
            text = " ".join(rest).lower()
            things = page.run(READ)
            hit = next((t for t in things if t["kind"] and t["text"].lower() == text), None) or next((t for t in things if t["kind"] and text in t["text"].lower()), None) or next((t for t in things if text in t["text"].lower()), None)
            if not hit:
                sys.exit(f"nothing here says '{text}'")
            page.click(hit["x"], hit["y"])
            print(f"pressed '{hit['text'][:60]}' at {hit['x']},{hit['y']}")
        page.rest()
    elif what == "move":
        page.mouse("mouseMoved", int(rest[0]), int(rest[1]))
        time.sleep(0.6)
    elif what == "drag":
        x, y, x2, y2 = map(int, rest)
        page.mouse("mouseMoved", x, y)
        page.mouse("mousePressed", x, y, button="left", buttons=1, clickCount=1)
        for i in range(1, 9):
            page.mouse("mouseMoved", x + (x2 - x) * i // 8, y + (y2 - y) * i // 8, button="left", buttons=1)
        page.mouse("mouseReleased", x2, y2, button="left", clickCount=1)
    elif what == "wheel":
        page.mouse("mouseWheel", int(rest[0]), int(rest[1]), deltaX=0, deltaY=int(rest[2]))
    elif what == "key":
        page.key(rest[0])
        page.rest()
    elif what == "type":
        page.do("Input.insertText", text=" ".join(rest))
    elif what == "wait":
        text, end = rest[0].lower(), time.time() + float(rest[1] if len(rest) > 1 else 30)
        while not any(text in t["text"].lower() for t in page.run(READ)):
            if time.time() > end:
                sys.exit(f"'{rest[0]}' did not appear")
            time.sleep(0.2)
    elif what == "eval":
        print(json.dumps(page.run(" ".join(rest)), ensure_ascii=False))
    elif what == "close":
        page.do("Browser.close")


if __name__ == "__main__":
    main()
