"""Вырезать агломерацию Москвы из среза OpenStreetMap 30.12.2009 без распаковки на диск."""
from pathlib import Path
import subprocess, sys
import indexed_bzip2

cache = Path(".cache")
cache.mkdir(exist_ok=True)
binary = cache / "extract"
subprocess.run(["c++", "-std=c++17", "-O3", "scripts/extract.cpp", "-o", binary], check=True)
out = cache / "moscow-091230.osm"
with indexed_bzip2.open(sys.argv[1], parallelization=3) as data, out.with_suffix(".part").open("wb") as file:
    with subprocess.Popen([binary], stdin=subprocess.PIPE, stdout=file) as extractor:
        while chunk := data.read(4 << 20):
            extractor.stdin.write(chunk)
        extractor.stdin.close()
        if extractor.wait() != 0:
            raise RuntimeError("Неполная вырезка из planet-091230")
out.with_suffix(".part").replace(out)
print(out, out.stat().st_size)
