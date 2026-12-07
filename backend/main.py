import io
import re
import pdfplumber
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
from fastapi import Form
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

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
SKILLS = [
    "python", "java", "javascript", "typescript", "c", "c++", "c#", "sql", "mysql",
    "postgresql", "mongodb", "html", "css", "react", "angular", "vue", "node.js",
    "django", "flask", "fastapi", "rest", "api", "json", "ajax", "git", "github",
    "docker", "kubernetes", "aws", "azure", "linux", "postman", "jwt",
    "authentication", "oop", "data structures", "algorithms", "dbms", "agile",
    "unit testing", "pandas", "numpy", "scikit-learn", "machine learning",
    "deep learning", "nlp", "tensorflow", "pytorch", "power bi", "tableau",
    "bootstrap", "orm", "mvc", "ci/cd", "redis", "graphql",
]


def find_skills(text: str) -> set:
    text = text.lower()
    found = set()
    for skill in SKILLS:
        pattern = r"(?<![a-z0-9])" + re.escape(skill) + r"(?![a-z0-9])"
        if re.search(pattern, text):
            found.add(skill)
    return found


def match_score(resume_clean: str, jd_clean: str) -> float:
    vec = TfidfVectorizer()
    matrix = vec.fit_transform([resume_clean, jd_clean])
    return float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])


def check_sections(text: str) -> dict:
    t = text.lower()
    return {
        "email": bool(re.search(r"[\w\.-]+@[\w\.-]+\.\w+", t)),
        "phone": bool(re.search(r"\+?\d[\d\s\-]{8,}\d", t)),
        "summary": "summary" in t or "objective" in t,
        "skills": "skills" in t,
        "projects": "project" in t,
        "education": "education" in t,
        "experience": "experience" in t or "internship" in t,
    }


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
@app.post("/analyze")
async def analyze(resume: UploadFile = File(...), job_description: str = Form(...)):
    if not resume.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed.")
    if len(job_description.split()) < 10:
        raise HTTPException(status_code=400, detail="Job description is too short.")

    data = await resume.read()
    if len(data) > MAX_SIZE:
        raise HTTPException(status_code=400, detail="File too large (max 5 MB).")

    try:
        raw_text = extract_text_from_pdf(data)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read this PDF: {e}")
    if not raw_text:
        raise HTTPException(status_code=400, detail="No text found. The PDF may be a scanned image.")

    resume_skills = find_skills(raw_text)
    jd_skills = find_skills(job_description)
    matched = sorted(resume_skills & jd_skills)
    missing = sorted(jd_skills - resume_skills)

    skill_score = (len(matched) / len(jd_skills) * 100) if jd_skills else 0
    text_score = match_score(clean_text(raw_text), clean_text(job_description)) * 100
    final_score = round(0.7 * skill_score + 0.3 * text_score, 1)

    sections = check_sections(raw_text)
    suggestions = []
    if missing:
        suggestions.append("Add these skills if you have used them: " + ", ".join(missing))
    for name, present in sections.items():
        if not present:
            suggestions.append(f"Your resume seems to be missing a '{name}' section or detail.")

    return {
        "match_score": final_score,
        "skill_match_percent": round(skill_score, 1),
        "text_similarity_percent": round(text_score, 1),
        "matched_skills": matched,
        "missing_skills": missing,
        "sections": sections,
        "suggestions": suggestions,
    }