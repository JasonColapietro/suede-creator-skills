#!/usr/bin/env python3
"""Render the social card with the exact approved Suede S asset."""

from __future__ import annotations

import base64
import hashlib
import json
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SVG = ROOT / "docs/assets/og-image-v2.svg"
OUTPUT = ROOT / "docs/assets/og-image-v2.png"
PUBLIC_OUTPUT = ROOT / "docs/assets/og-image-cypherpunk.png"
APPROVED_MARK = ROOT / "docs/assets/suede-ai-logo-transparent.png"
APPROVED_SHA256 = "83a7ee0317e4debe2e7b076c20ba067feb76a587f9e829dc6310ae4be4b44dfa"
MARK_BOX = (76, 70, 64, 64)


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> None:
    actual_hash = sha256(APPROVED_MARK)
    if actual_hash != APPROVED_SHA256:
        raise SystemExit(
            "Refusing to render: approved Suede mark hash mismatch "
            f"({actual_hash})."
        )

    with TemporaryDirectory() as work:
        render(Path(work))


def render(work: Path) -> None:
    # sips shows a red placeholder for external SVG images. Inline the two local assets.
    source = SVG.read_text()
    for asset in (APPROVED_MARK, SVG.with_name("cipher-knot.png")):
        data = base64.b64encode(asset.read_bytes()).decode("ascii")
        source = source.replace(f'href="{asset.name}"', f'href="data:image/png;base64,{data}"')
    svg = work / SVG.name
    svg.write_text(source)
    png = work / OUTPUT.name
    if shutil.which("sips"):
        render_command = ["sips", "-s", "format", "png", str(svg), "--out", str(png)]
    elif shutil.which("inkscape"):
        render_command = [
            "inkscape", str(svg), "--export-type=png", "--export-area-page",
            f"--export-filename={png}",
        ]
    else:
        raise SystemExit("Install Inkscape or use macOS sips to render the social card.")

    subprocess.run(
        render_command,
        check=True,
        stdout=subprocess.DEVNULL,
    )

    card = Image.open(png).convert("RGBA")
    mark = Image.open(APPROVED_MARK).convert("RGBA")
    x, y, width, height = MARK_BOX
    mark = mark.resize((width, height), Image.Resampling.LANCZOS)
    card.paste((12, 21, 25, 255), (x, y, x + width, y + height))
    card.alpha_composite(mark, (x, y))
    for output in (OUTPUT, PUBLIC_OUTPUT):
        card.convert("RGB").save(output, format="PNG", optimize=True)

    # Keep the source and both published aliases tied to this render.
    inputs = (SVG, APPROVED_MARK, SVG.with_name("cipher-knot.png"), OUTPUT, PUBLIC_OUTPUT)
    hashes = {p.relative_to(ROOT / "docs").as_posix(): sha256(p) for p in inputs}
    (ROOT / "scripts/social-card-digests.json").write_text(json.dumps(hashes, indent=2) + "\n")


if __name__ == "__main__":
    main()
