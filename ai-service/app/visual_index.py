"""Read-only, local product photo retrieval. No DB migration or remote image fetching."""
import base64
import hashlib
import io
import json
import os
import threading
import time
from collections import OrderedDict
from pathlib import Path
from urllib.parse import unquote, urlsplit

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
CLIP_DIR = Path(__file__).resolve().parents[1] / ".visual-model"
MAX_BYTES = 8 * 1024 * 1024
MAX_PIXELS = 24_000_000
_CACHE = OrderedDict()
_CLIP_CACHE = OrderedDict()
_LOCK = threading.RLock()
_CLIP = None
_CLIP_FAILED = False


def _open(data):
    if len(data) > MAX_BYTES:
        raise ValueError("Image exceeds 8 MB")
    with Image.open(io.BytesIO(data)) as source:
        if source.width * source.height > MAX_PIXELS:
            raise ValueError("Image dimensions too large")
        source = ImageOps.exif_transpose(source)
        if "A" in source.getbands() or "transparency" in source.info:
            rgba = source.convert("RGBA")
            background = Image.new("RGBA", rgba.size, "white")
            background.alpha_composite(rgba)
            return background.convert("RGB")
        return source.convert("RGB")


def decode_image(url):
    if not isinstance(url, str) or not url.startswith("data:image/"):
        raise ValueError("Invalid image")
    header, sep, encoded = url.partition(",")
    if not sep or not header.lower().endswith(";base64") or len(encoded) > MAX_BYTES * 4 // 3 + 10:
        raise ValueError("Invalid image encoding or size")
    raw = base64.b64decode(encoded, validate=True)
    return _open(raw), hashlib.sha256(raw).hexdigest()


def _local_path(value, root):
    if not isinstance(value, str) or not value:
        return None
    try:
        url = urlsplit(value)
        if url.netloc and url.hostname not in ("localhost", "127.0.0.1", "::1"):
            return None
        if url.scheme and url.scheme not in ("http", "https"):
            return None
        path = unquote(url.path)
        if "\\" in path or "\x00" in path:
            return None
        for prefix, directory in (("/uploads/", root / "apps/api/uploads"), ("/assets/", root / "apps/web/public/assets")):
            if path.startswith(prefix):
                directory = directory.resolve()
                result = (directory / path[len(prefix):]).resolve()
                if result.is_relative_to(directory) and result.is_file():
                    return result
    except (ValueError, OSError):
        pass
    return None


def _photos(product):
    images = product.get("images_json") or product.get("images") or []
    if isinstance(images, str):
        try:
            images = json.loads(images)
        except ValueError:
            images = []
    if not isinstance(images, list):
        images = []
    return list(dict.fromkeys(x for x in [product.get("image_url"), *images] if isinstance(x, str)))[:8]


def _features(image, digest):
    rgb = np.asarray(image.resize((64, 64), Image.Resampling.LANCZOS), dtype=np.float32) / 255
    gray = rgb @ np.array([.299, .587, .114], dtype=np.float32)
    small = np.asarray(image.convert("L").resize((9, 8), Image.Resampling.LANCZOS))
    dhash = small[:, 1:] > small[:, :-1]
    # Contrast-independent structure and edge layout. These are heuristics, not semantic recognition.
    centered = gray - gray.mean()
    edges = np.concatenate((np.diff(gray, axis=0).ravel(), np.diff(gray, axis=1).ravel()))
    return digest, rgb, dhash, centered.ravel(), edges, image.width / image.height


def _cos(a, b):
    denominator = float(np.linalg.norm(a) * np.linalg.norm(b))
    return float(np.dot(a, b) / denominator) if denominator > 1e-9 else 0.0


def _compare(a, b):
    if a[0] == b[0]:
        return "exact_image", 1.0
    aspect = abs(np.log(a[5] / b[5]))
    hash_distance = np.count_nonzero(a[2] != b[2])
    pixel_error = float(np.abs(a[1] - b[1]).mean())
    structure = max(0.0, _cos(a[3], b[3]))
    edge = max(0.0, _cos(a[4], b[4]))
    if aspect < .035 and hash_distance <= 5 and pixel_error < .025 and structure > .985 and edge > .92:
        return "near_duplicate", .99
    score = .65 * structure + .35 * edge
    if aspect < .22 and structure >= .78 and edge >= .58 and score >= .76:
        return "visual_structure", min(.97, score)
    return None, 0.0


def _remember(cache, key, value, maxsize):
    with _LOCK:
        cache[key] = value
        cache.move_to_end(key)
        while len(cache) > maxsize:
            cache.popitem(last=False)


def _catalog_features(path):
    stat = path.stat()
    key = (str(path), stat.st_mtime_ns, stat.st_size)
    with _LOCK:
        cached = _CACHE.get(key)
    if cached is not None:
        return key, cached
    if stat.st_size > MAX_BYTES:
        raise ValueError("Catalog image too large")
    raw = path.read_bytes()
    features = _features(_open(raw), hashlib.sha256(raw).hexdigest())
    _remember(_CACHE, key, features, 1600)
    return key, features


def _clip_model():
    global _CLIP, _CLIP_FAILED
    if _CLIP is not None:
        return _CLIP
    if _CLIP_FAILED or not (CLIP_DIR / "config.json").is_file():
        return None
    with _LOCK:
        if _CLIP is not None:
            return _CLIP
        try:
            import torch
            from transformers import CLIPModel, CLIPProcessor
            model = CLIPModel.from_pretrained(str(CLIP_DIR), local_files_only=True).eval()
            processor = CLIPProcessor.from_pretrained(str(CLIP_DIR), local_files_only=True)
            _CLIP = (torch, model, processor)
        except Exception as exc:
            print(f"[ShopSense AI] Local CLIP unavailable: {type(exc).__name__}")
            _CLIP_FAILED = True
        return _CLIP


def _encode(images, bundle):
    torch, model, processor = bundle
    with _LOCK, torch.inference_mode():
        data = processor(images=images, return_tensors="pt")
        vectors = model.get_image_features(pixel_values=data["pixel_values"])
        if not hasattr(vectors, "detach"):
            vectors = vectors.pooler_output
        vectors = vectors.detach().cpu().numpy()
    return vectors / np.maximum(1e-9, np.linalg.norm(vectors, axis=1, keepdims=True))


def retrieve(image, digest, products, root=None, clip=True):
    """Return ranked photo matches, count of readable photos, and coverage/method metadata."""
    root = root or ROOT
    start = time.monotonic()
    query = _features(image, digest)
    best = {}
    candidates = []
    scanned = 0
    complete = True

    def add(p, kind, score):
        pid = p.get("id")
        if pid is None:
            return
        order = {"exact_image": 4, "near_duplicate": 3, "clip": 2, "visual_structure": 1}
        prev = best.get(pid)
        if prev is None or (order[kind], score) > (order[prev[1]], prev[2]):
            best[pid] = (p, kind, score)

    for p in products:
        if time.monotonic() - start > 15:
            complete = False
            break
        for address in _photos(p):
            path = _local_path(address, root)
            if path is None:
                continue
            try:
                key, f = _catalog_features(path)
            except (OSError, ValueError, Image.DecompressionBombError):
                continue
            scanned += 1
            kind, score = _compare(query, f)
            if kind:
                add(p, kind, score)
            candidates.append((p, path, key))
    exact = any(k in ("exact_image", "near_duplicate") for _, k, _ in best.values())
    clip_used = False
    clip_complete = False
    if clip and not exact and candidates:
        try:
            model = _clip_model()
            if model:
                q = _encode([image], model)[0]
                for i in range(0, len(candidates), 8):
                    if time.monotonic() - start > 35:
                        complete = False
                        break
                    batch = candidates[i:i+8]
                    pending = []
                    for _, path, key in batch:
                        with _LOCK:
                            cached = _CLIP_CACHE.get(key)
                        if cached is None:
                            try:
                                pending.append((key, _open(path.read_bytes())))
                            except (OSError, ValueError, Image.DecompressionBombError):
                                continue
                    if pending:
                        for (key, _), v in zip(pending, _encode([im for _, im in pending], model)):
                            _remember(_CLIP_CACHE, key, v, 4096)
                    for p, _, key in batch:
                        with _LOCK:
                            vector = _CLIP_CACHE.get(key)
                        if vector is not None:
                            clip_used = True
                            sim = float(np.dot(q, vector))
                            if sim >= .72:
                                add(p, "clip", min(.98, sim))
                else:
                    clip_complete = True
        except Exception as exc:
            complete = False
            print(f"[ShopSense AI] CLIP retrieval failed: {type(exc).__name__}")
    order = {"exact_image": 4, "near_duplicate": 3, "clip": 2, "visual_structure": 1}
    results = []
    for p, kind, score in sorted(best.values(), key=lambda x: (order[x[1]], x[2]), reverse=True)[:40]:
        reason = {"exact_image": "Identical image file", "near_duplicate": "Near-identical image (resized or compressed)", "clip": "Similar image embedding", "visual_structure": "Similar image layout and edges"}[kind]
        results.append({**p, "visual_match_type": kind, "match_score": round(score*100, 1), "reasons": [reason]})
    return results, {"scanned_images": scanned, "clip_used": clip_used, "clip_complete": clip_complete, "complete": complete}
