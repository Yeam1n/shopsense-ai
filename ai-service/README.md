# ShopSense AI Service

FastAPI service used by the Express API for:

- Natural-language product search (`POST /search`)
- Personalised recommendations (`POST /recommendations`)
- Weighted product comparison (`POST /compare`)
- Review sentiment/aspect summary (`POST /reviews/summarize`)
- Shop-policy customer support and confidence-based handoff (`POST /support/answer`)

Run from this directory:

```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8001
```

Open `http://localhost:8001/docs` for the API schema. Run tests with `python -m pytest -q`.
