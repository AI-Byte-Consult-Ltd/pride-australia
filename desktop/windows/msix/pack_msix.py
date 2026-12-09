#!/usr/bin/env python3
"""Pack an unsigned MSIX on any OS (the Microsoft Store signs it on upload).

usage: pack_msix.py STAGE_DIR OUT.msix

STAGE_DIR must hold AppxManifest.xml and the app files. Files are stored uncompressed;
AppxBlockMap.xml (SHA-256 per 64 KiB block) and [Content_Types].xml are written last.
"""
import base64, hashlib, os, sys, zipfile
from xml.sax.saxutils import quoteattr

BLOCK = 65536
MIME = {
    "exe": "application/x-msdownload", "dll": "application/x-msdownload",
    "png": "image/png", "jpg": "image/jpeg", "ico": "image/vnd.microsoft.icon",
    "xml": "text/xml",
    "pri": "application/octet-stream", "json": "application/json",
    "html": "text/html", "txt": "text/plain",
}

def main(stage, out):
    files = []
    for root, _, names in os.walk(stage):
        for n in names:
            full = os.path.join(root, n)
            rel = os.path.relpath(full, stage).replace(os.sep, "/")
            if rel in ("AppxBlockMap.xml", "[Content_Types].xml", "AppxSignature.p7x"):
                continue
            files.append((rel, full))
    # manifest first, then the rest in a stable order
    files.sort(key=lambda f: (f[0] != "AppxManifest.xml", f[0].lower()))
    if not files or files[0][0] != "AppxManifest.xml":
        sys.exit("AppxManifest.xml missing in stage dir")

    bm = ['<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
          '<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" '
          'HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">']
    exts = set()
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_STORED, allowZip64=False) as z:
        for rel, full in files:
            data = open(full, "rb").read()
            zi = zipfile.ZipInfo(rel, date_time=(2026, 1, 1, 0, 0, 0))
            zi.compress_type = zipfile.ZIP_STORED
            zi.create_system = 0
            z.writestr(zi, data)
            lfh = 30 + len(rel.encode("utf-8"))
            win = rel.replace("/", "\\")
            bm.append(f'<File Name={quoteattr(win)} Size="{len(data)}" LfhSize="{lfh}">')
            for i in range(0, max(len(data), 1), BLOCK):
                chunk = data[i:i + BLOCK]
                if not chunk and i:
                    break
                h = base64.b64encode(hashlib.sha256(chunk).digest()).decode()
                bm.append(f'<Block Hash="{h}"/>')
            bm.append("</File>")
            if "." in rel and rel != "AppxManifest.xml":
                exts.add(rel.rsplit(".", 1)[1].lower())
        bm.append("</BlockMap>")
        zi = zipfile.ZipInfo("AppxBlockMap.xml", date_time=(2026, 1, 1, 0, 0, 0))
        z.writestr(zi, "".join(bm).encode("utf-8"))

        ct = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">']
        for e in sorted(exts):
            ct.append(f'<Default Extension="{e}" ContentType="{MIME.get(e, "application/octet-stream")}"/>')
        ct.append('<Override PartName="/AppxManifest.xml" ContentType="application/vnd.ms-appx.manifest+xml"/>')
        ct.append('<Override PartName="/AppxBlockMap.xml" ContentType="application/vnd.ms-appx.blockmap+xml"/>')
        ct.append("</Types>")
        zi = zipfile.ZipInfo("[Content_Types].xml", date_time=(2026, 1, 1, 0, 0, 0))
        z.writestr(zi, "".join(ct).encode("utf-8"))
    print(f"packed {len(files)} files -> {out} ({os.path.getsize(out)} bytes)")

if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
