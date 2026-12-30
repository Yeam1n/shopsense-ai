import base64
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image, ImageDraw
from app import visual_index, engine


def data_url(image, fmt="JPEG"):
    buf = io.BytesIO()
    image.save(buf, format=fmt, quality=83)
    return "data:image/" + fmt.lower() + ";base64," + base64.b64encode(buf.getvalue()).decode()


def garment(color):
    im = Image.new("RGB", (300, 400), "white")
    d = ImageDraw.Draw(im)
    d.polygon([(100, 75), (150, 50), (200, 75), (270, 140), (230, 210), (200, 175), (200, 345), (100, 345), (100, 175), (70, 210), (30, 140)], fill=color)
    d.line([(150, 90), (150, 335)], fill="black", width=3)
    d.ellipse((117, 53, 183, 108), outline="black", width=3)
    return im


class VisualSearchTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.folder = self.root / "apps/api/uploads"
        self.folder.mkdir(parents=True)
        self.green = garment((30, 90, 45))
        self.green.save(self.folder / "green.png")
        self.other = Image.new("RGB", (300, 400), "white")
        ImageDraw.Draw(self.other).rectangle((20, 160, 280, 220), fill="black")
        self.other.save(self.folder / "monitor.png")
        self.products = [
            {"id": 1, "title": "Trackside Fleece Hoodie", "image_url": "/uploads/green.png", "price": 2000, "category_slug": "clothing"},
            {"id": 2, "title": "Monitor", "image_url": "/uploads/monitor.png", "price": 10000, "category_slug": "electronics"},
        ]
        self.root_patch = patch.object(visual_index, "ROOT", self.root)
        self.root_patch.start()
        self.clip_patch = patch.object(visual_index, "_clip_model", return_value=None)
        self.clip_patch.start()

    def tearDown(self):
        self.clip_patch.stop()
        self.root_patch.stop()
        self.tmp.cleanup()

    def test_exact_image_no_groq(self):
        raw = (self.folder / "green.png").read_bytes()
        url = "data:image/png;base64," + base64.b64encode(raw).decode()
        with patch.object(engine, "_groq_request", side_effect=AssertionError("No API should be called")):
            result = engine.visual_search_products(url, self.products)
        self.assertEqual(result["results"][0]["id"], 1)
        self.assertEqual(result["results"][0]["visual_match_type"], "exact_image")
        self.assertEqual(result["exact_count"], 1)

    def test_resized_jpeg_near_duplicate(self):
        result = engine.visual_search_products(data_url(self.green.resize((180, 240))), self.products)
        self.assertEqual(result["results"][0]["id"], 1)
        self.assertEqual(result["results"][0]["visual_match_type"], "near_duplicate")

    def test_recolored_is_similar_not_exact(self):
        result = engine.visual_search_products(data_url(garment((120, 55, 35))), self.products)
        self.assertEqual(result["results"][0]["id"], 1)
        self.assertEqual(result["results"][0]["visual_match_type"], "visual_structure")
        self.assertEqual(result["exact_count"], 0)
        self.assertNotIn(2, [r["id"] for r in result["results"]])

    def test_gallery_match(self):
        p = {**self.products[0], "image_url": "/uploads/missing.jpg", "images_json": '["/uploads/green.png"]'}
        result = engine.visual_search_products(data_url(self.green), [p])
        self.assertEqual(result["results"][0]["id"], 1)

    def test_budget_is_honored(self):
        result = engine.visual_search_products(data_url(self.green), self.products, "under 1000")
        self.assertEqual(result["results"], [])
        self.assertEqual(result["visual_status"], "no_match")

    def test_invalid_image(self):
        result = engine.visual_search_products("data:image/jpeg;base64,invalid", self.products)
        self.assertEqual(result["visual_status"], "invalid_image")

    def test_no_model_and_groq_failure_honest_status(self):
        with patch.object(engine, "_groq_request", side_effect=TimeoutError("offline")):
            result = engine.visual_search_products(data_url(self.other), [self.products[0]])
        self.assertEqual(result["results"], [])
        self.assertEqual(result["visual_status"], "unavailable")

    def test_no_traversal_or_remote_fetch(self):
        self.assertIsNone(visual_index._local_path("/uploads/../../outside.png", self.root))
        self.assertIsNone(visual_index._local_path("https://example.com/uploads/green.png", self.root))

    def test_catalog_edit_refresh(self):
        first = engine.visual_search_products(data_url(self.green), self.products)
        self.assertEqual(first["results"][0]["id"], 1)
        self.other.save(self.folder / "green.png")
        with patch.object(engine, "_groq_request", return_value=None):
            second = engine.visual_search_products(data_url(self.green), self.products)
        self.assertFalse(second["results"])


if __name__ == "__main__":
    unittest.main()
