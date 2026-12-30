"""Install model weights locally once; never called during a search request."""
from pathlib import Path
from transformers import CLIPModel, CLIPProcessor
model_id = "openai/clip-vit-base-patch32"
target = Path(__file__).resolve().parent / ".visual-model"
target.mkdir(exist_ok=True)
CLIPProcessor.from_pretrained(model_id).save_pretrained(target)
CLIPModel.from_pretrained(model_id).save_pretrained(target)
print("Local CLIP model installed. Restart FastAPI.")
