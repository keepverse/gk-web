#!/usr/bin/env python3
"""Records the pages of a real server as the fixture, so that the client is always drawn with true content.

    record.py URL SAVE            SAVE must stand before its rewards: a won contract whose find is not chosen yet,
                                  at level 3 or more, so that captains are on the board, and with people called at the altar;
                                  something lies on the ground, and the third fight since the last peddler is over, so
                                  that one is here; and somebody who is bound has lost heart, so that a rite would help them.

It reads every page, takes the first find, and reads what follows. The result is src/fixture/recorded.json, and beside it
the pages that are read by a part of the fixture of their own."""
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
if call("read", page="wounds")["new"]:
    # Nobody waits for a farewell, or it would be shown before every other page.
    call("send", command="wound.farewell")
call("send", command="drop.take", give={"item": pages["drop"]["items"][0]["item"]["id"]})
pages |= {page: call("read", page=page) for page in ("camp", "contracts")}
parts = {page: call("read", page=page) for page in ("compendium", "legion", "altar", "people", "burden", "market", "hauls")}
parts["bond"] = {page: call("read", page=page) for page in ("wounds", "pacts", "renown", "patron", "captures")}
parts["fusion"] = call("read", page="fusion")
fixture = pathlib.Path(__file__).resolve().parent.parent / "src" / "fixture"
# What one save cannot show stands by hand beside what is recorded, and is kept: who was lost and who stepped forward, and
# a standard that flies and one the enemy has.
kept = {name: json.loads((fixture / f"{name}.json").read_text(encoding="utf-8")) for name in ("company", "standard")}
parts["company"] = {page: call("read", page=page) for page in ("companies", "outfits")}
parts["company"]["companies"] |= {key: kept["company"]["companies"][key] for key in ("lost", "stepped")}
parts["standard"] = kept["standard"] | {"page": call("read", page="standard")}
parts["someone"] = call("read", page=f"hero/{next(p['id'] for p in parts['people'] if p['rarity'] and p['marches'])}")
target = fixture / "recorded.json"
target.write_text(json.dumps(pages, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
for name, page in parts.items():
    (target.parent / f"{name}.json").write_text(json.dumps(page, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"wrote {target}, and beside it {', '.join(parts)}")
