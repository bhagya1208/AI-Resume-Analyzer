import io
import re
import pdfplumber
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

app = FastAPI(title="AI Resume Analyzer")

# Lets React call this API (development only)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_SIZE = 5 * 1024 * 1024  # 5 MB


def extract_text_from_pdf(data: bytes) -> str:
    text = ""
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for page in pdf.pages:
            text += (page.extract_text() or "") + "\n"
    return text.strip()


def clean_text(text: str) -> str:
    text = re.sub(r"[^a-z0-9\s\+\#\.]", " ", text.lower())  # keeps c++, c#, node.js
    words = [w for w in text.split() if w not in ENGLISH_STOP_WORDS and len(w) > 1]
    return " ".join(words)


@app.get("/")
def home():
    return {"message": "AI Resume Analyzer API is running"}


@app.post("/extract")
async def extract(resume: UploadFile = File(...)):
    if not resume.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed.")

    data = await resume.read()
    if len(data) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 5 MB).")

    try:
        raw_text = extract_text_from_pdf(data)
    except Exception as e:
        print("PDF ERROR:", repr(e))
        raise HTTPException(status_code=400, detail=f"Could not read this PDF: {e}")
    if not raw_text:
        raise HTTPException(status_code=400, detail="No text found. The PDF may be a scanned image.")

    return {
        "filename": resume.filename,
        "word_count": len(raw_text.split()),
        "raw_text": raw_text,
        "cleaned_text": clean_text(raw_text),
    }