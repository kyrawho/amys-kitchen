#!/usr/bin/env python3
"""Build the album and serve only its generated files on loopback."""

import argparse
from datetime import date
from functools import partial
from html import escape
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parent


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def render_page(source, copy):
    def substitute(match):
        value = copy
        for key in match.group(1).split("."):
            value = value[key]
        return escape(value)

    return re.sub(r"{{([\w.]+)}}", substitute, source)


def build(destination):
    if destination.exists() and (not destination.is_dir() or any(destination.iterdir())):
        raise ValueError(f"Choose a new or empty output directory: {destination}")

    kitchen = read_json(ROOT / "data" / "kitchen.json")
    copy = read_json(ROOT / "data" / "copy.json")
    entries = []
    photos = {}
    for path in sorted((ROOT / "data" / "dishes").glob("*.json")):
        dish = read_json(path)
        for observation in dish["observations"]:
            if not observation.get("includeInAlbum", True):
                continue
            filename = observation["photo"]
            if Path(filename).name != filename or Path(filename).suffix.lower() != ".jpg":
                raise ValueError(f"Use an original JPG filename in {path.name}: {filename}")
            original = ROOT / filename
            if not original.is_file():
                raise ValueError(f"Missing photo in {path.name}: {filename}")

            number = observation["photoNumber"]
            if type(number) is not int or number <= 0 or number in photos:
                raise ValueError(f"Use a unique positive photo number in {path.name}: {number}")
            photo_date = date.fromisoformat(observation["date"])
            if not re.fullmatch(r"\d{8}", filename[:8]) or photo_date.strftime("%Y%m%d") != filename[:8]:
                raise ValueError(f"The date must match the original filename in {path.name}")
            photos[number] = original
            entries.append({
                **observation,
                "dish": dish["dish"],
                "salad": dish["salad"],
                "image": f"photos/{number}.jpg",
            })

    shutil.copytree(ROOT / "site", destination, dirs_exist_ok=True)
    for page in destination.glob("*.html"):
        page.write_text(render_page(page.read_text(encoding="utf-8"), copy), encoding="utf-8")
    (destination / "photos").mkdir()
    sips = shutil.which("sips")
    for number, source in photos.items():
        target = destination / "photos" / f"{number}.jpg"
        if sips:
            subprocess.run(
                [sips, "-Z", "1400", "-s", "formatOptions", "85", str(source), "--out", str(target)],
                check=True, stdout=subprocess.DEVNULL,
            )
        else:
            shutil.copyfile(source, target)

    entries.sort(key=lambda entry: entry["photoNumber"])
    (destination / "catalog.json").write_text(
        json.dumps({"copy": copy, "kitchen": kitchen, "entries": entries}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


class LocalHandler(SimpleHTTPRequestHandler):
    def list_directory(self, path):
        self.send_error(404)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--build", type=Path, metavar="DIRECTORY", help="write static files and exit")
    args = parser.parse_args()

    try:
        if args.build:
            build(args.build)
            print(f"Built album in {args.build.resolve()}")
            return

        with tempfile.TemporaryDirectory(prefix="amys-kitchen-") as temp:
            build(Path(temp))
            handler = partial(LocalHandler, directory=temp)
            with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
                print(f"Amy’s Kitchen is open at http://127.0.0.1:{server.server_port}/", flush=True)
                try:
                    server.serve_forever()
                except KeyboardInterrupt:
                    pass
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Amy’s Kitchen: {error}\n")


if __name__ == "__main__":
    main()
