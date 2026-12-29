"""Build the single-folder ZIP that Decky's installer expects."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json

version = json.loads(Path("package.json").read_text())["version"]
assert json.loads(Path("plugin.json").read_text())["name"] == "DeckyTide"
archive = Path(f"DeckyTide-{version}.zip")
files = ["plugin.json", "package.json", "dist/index.js", "README.md"]
with ZipFile(archive, "w") as out:
    for name in files:
        entry = ZipInfo(f"DeckyTide/{name}")
        entry.external_attr = 0o100644 << 16
        out.writestr(entry, Path(name).read_bytes(), compress_type=ZIP_DEFLATED)
with ZipFile(archive) as check:
    assert check.testzip() is None
    assert check.namelist() == [f"DeckyTide/{n}" for n in files]
print(archive)
