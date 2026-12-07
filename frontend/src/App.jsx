import { useState, useEffect, useRef } from "react";
import "./App.css";

const API_URL = "http://127.0.0.1:8000/analyze";

const SAMPLE_JD = `We are looking for a Python Full Stack Developer with experience in Django, Flask, REST APIs, React.js, MySQL and Git. Knowledge of Docker, AWS and JWT authentication is a plus. Good understanding of OOP, data structures and Agile is required.`;

const SECTION_LABELS = {
  email: "Email address",
  phone: "Phone number",
  summary: "Summary / Objective",
  skills: "Skills section",
  projects: "Projects",
  education: "Education",
  experience: "Experience / Internship",
};

function verdict(score) {
  if (score >= 70) return { text: "Strong match", cls: "good" };
  if (score >= 40) return { text: "Good start, room to improve", cls: "ok" };
  return { text: "Needs work for this role", cls: "low" };
}

function ScoreRing({ score }) {
  const [progress, setProgress] = useState(0);
  const R = 54;
  const C = 2 * Math.PI * R;

  useEffect(() => {
    const t = setTimeout(() => setProgress(score), 100);
    return () => clearTimeout(t);
  }, [score]);

  const v = verdict(score);
  return (
    <div className="ring-wrap">
      <svg viewBox="0 0 140 140" className={`ring ${v.cls}`}>
        <circle cx="70" cy="70" r={R} className="ring-bg" />
        <circle
          cx="70"
          cy="70"
          r={R}
          className="ring-fg"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - progress / 100)}
          transform="rotate(-90 70 70)"
        />
        <text x="70" y="78" textAnchor="middle" className="ring-text">
          {Math.round(score)}%
        </text>
      </svg>
      <div className={`verdict ${v.cls}`}>{v.text}</div>
    </div>
  );
}

export default function App() {
  const [file, setFile] = useState(null);
  const [jd, setJd] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const resultRef = useRef(null);
  const inputRef = useRef(null);

  const pickFile = (f) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files are allowed.");
      return;
    }
    setError("");
    setFile(f);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    pickFile(e.dataTransfer.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);

    if (!file) return setError("Please choose a PDF resume.");
    if (jd.trim().split(/\s+/).length < 10)
      return setError("Please paste a longer job description (10+ words).");

    const formData = new FormData();
    formData.append("resume", file);
    formData.append("job_description", jd);

    try {
      setLoading(true);
      const res = await fetch(API_URL, { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Something went wrong.");
      setResult(data);
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Could not reach the server. Is the FastAPI backend running?"
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };
  const [theme, setTheme] = useState(() => {
  const saved = localStorage.getItem("theme");
  if (saved) return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
});

useEffect(() => {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
}, [theme]);

  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  const reset = () => {
    setFile(null);
    setJd("");
    setResult(null);
    setError("");
  };

  const wordCount = jd.trim() ? jd.trim().split(/\s+/).length : 0;

  return (
    <>
      <header className="hero">
       
  <button
    type="button"
    className="theme-toggle"
    onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
    aria-label="Toggle dark mode"
  >
    {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
  </button>
  <div className="hero-inner">
    
        <div className="hero-inner">
          
          <h1>AI Resume Analyzer</h1>
          <p>
            See how well your resume matches a job description, find the skills
            you are missing, and fix your resume before you apply.
          </p>
        </div>
  </div>
      </header>

      <main className="container">
        <form onSubmit={handleSubmit} className="card form-card">
          <div className="step">
            <span className="step-num">1</span>
            <h2>Upload your resume</h2>
          </div>

          <div
            className={`dropzone ${dragOver ? "over" : ""} ${file ? "has-file" : ""}`}
            onClick={() => inputRef.current.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf"
              hidden
              onChange={(e) => pickFile(e.target.files[0])}
            />
            {file ? (
              <>
                <div className="dz-icon">📄</div>
                <div className="dz-title">{file.name}</div>
                <div className="dz-sub">
                  {(file.size / 1024).toFixed(0)} KB · click to change
                </div>
              </>
            ) : (
              <>
                <div className="dz-icon">⬆️</div>
                <div className="dz-title">Drag and drop your PDF here</div>
                <div className="dz-sub">or click to browse (max 5 MB)</div>
              </>
            )}
          </div>

          <div className="step">
            <span className="step-num">2</span>
            <h2>Paste the job description</h2>
          </div>

          <textarea
            rows="8"
            placeholder="Paste the job description....."
            value={jd}
            onChange={(e) => setJd(e.target.value)}
          />
          <div className="jd-footer">
            <span className="small">{wordCount} words</span>
            <button
              type="button"
              className="link-btn"
              onClick={() => setJd(SAMPLE_JD)}
            >
              
            </button>
          </div>

          {error && <div className="error">⚠️ {error}</div>}

          <div className="actions">
            <button type="submit" className="primary" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" /> Analyzing...
                </>
              ) : (
                "Analyze my resume"
              )}
            </button>
            {(file || jd || result) && (
              <button type="button" className="ghost" onClick={reset}>
                Reset
              </button>
            )}
          </div>
        </form>

        {result && (
          <div ref={resultRef} className="results">
            <div className="card score-card">
              <ScoreRing score={result.match_score} />
              <div className="score-meta">
                <div className="meter">
                  <div className="meter-label">
                    <span>Skill match</span>
                    <b>{result.skill_match_percent}%</b>
                  </div>
                  <div className="bar">
                    <div style={{ width: `${result.skill_match_percent}%` }} />
                  </div>
                </div>
                <div className="meter">
                  <div className="meter-label">
                    <span>Text similarity</span>
                    <b>{result.text_similarity_percent}%</b>
                  </div>
                  <div className="bar alt">
                    <div style={{ width: `${result.text_similarity_percent}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid-2">
              <div className="card">
                <h3>✅ Matched skills ({result.matched_skills.length})</h3>
                <div className="chips">
                  {result.matched_skills.length ? (
                    result.matched_skills.map((s) => (
                      <span key={s} className="chip green">{s}</span>
                    ))
                  ) : (
                    <span className="small">No matching skills found</span>
                  )}
                </div>
              </div>

              <div className="card">
                <h3>❌ Missing skills ({result.missing_skills.length})</h3>
                <div className="chips">
                  {result.missing_skills.length ? (
                    result.missing_skills.map((s) => (
                      <span key={s} className="chip red">{s}</span>
                    ))
                  ) : (
                    <span className="small">None. Great match!</span>
                  )}
                </div>
              </div>
            </div>

            <div className="card">
              <h3>📋 Resume checklist</h3>
              <ul className="checklist">
                {Object.entries(result.sections).map(([key, ok]) => (
                  <li key={key} className={ok ? "ok" : "no"}>
                    <span>{ok ? "✔" : "✖"}</span> {SECTION_LABELS[key] || key}
                  </li>
                ))}
              </ul>
            </div>

            <div className="card">
              <h3>💡 Suggestions</h3>
              {result.suggestions.length ? (
                <ul className="suggestions">
                  {result.suggestions.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              ) : (
                <p className="small">Your resume looks complete for this job.</p>
              )}
              <p className="small note">
                Only add skills you have actually used. Interviewers will ask
                about them.
              </p>
            </div>
          </div>
        )}
      </main>

      <footer className="footer">
        Buit with ❤️
      </footer>
    </>
  );
}