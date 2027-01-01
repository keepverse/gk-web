#!/usr/bin/env python3
"""Records the pages of a real server as the fixture, so that the client is always drawn with true content.

    record.py URL SAVE            SAVE must stand before its rewards: a won contract whose find is not chosen yet,
                                  at level 3 or more, so that captains are on the board.

It reads every page, takes the first find, and reads what follows. The result is src/fixture/recorded.json."""
import json
import pathlib
import sys
import urllib.request

if len(sys.argv) != 3:
    sys.exit(__doc__)
url, save = sys.argv[1].rstrip("/"), sys.argv[2]


def call(verb, **ask):
    body = json.dumps({"save": save, "give": None, **ask}).encode()
    request = urllib.request.Request(f"{url}/api/play/{verb}", body, {"content-type": "application/json"})
    answer = json.load(urllib.request.urlopen(request))
    if answer["refusal"]:
        sys.exit(f"{verb} {ask}: {answer['refusal']}")
    return answer["value"]


pages = {page: call("read", page=page) for page in ("title", "creation", "drop", "hero")}
pages["title"]["saves"] = [s for s in pages["title"]["saves"] if s["id"] == save]
call("send", command="drop.take", give={"item": pages["drop"]["items"][0]["item"]["id"]})
pages |= {page: call("read", page=page) for page in ("camp", "contracts")}
compendium = call("read", page="compendium")
target = pathlib.Path(__file__).resolve().parent.parent / "src" / "fixture" / "recorded.json"
target.write_text(json.dumps(pages, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
(target.parent / "compendium.json").write_text(json.dumps(compendium, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"wrote {target} and compendium.json beside it")
