from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import requests
import os
from dotenv import load_dotenv

# PyPDF2 for PDF parsing - install with: pip install PyPDF2
try:
    import PyPDF2
    PDF_SUPPORT = True
except ImportError:
    PDF_SUPPORT = False
    print("Warning: PyPDF2 not installed. PDF upload will not work.")
    print("Run: pip install PyPDF2")

# -----------------------------
# Load environment variables
# -----------------------------
load_dotenv()
API_KEY = os.getenv("API_KEY")
if not API_KEY:
    raise ValueError("API_KEY not found. Please check your .env file.")

# -----------------------------
# Configure Flask App
# -----------------------------
app = Flask(__name__, static_folder="../frontend", static_url_path="")
CORS(app)

SCALEDOWN_URL = "https://api.scaledown.xyz/compress"

def scaledown_headers():
    return {
        "x-api-key": API_KEY,
        "Content-Type": "application/json"
    }

# -----------------------------
# Serve Frontend
# -----------------------------
@app.route("/")
def serve_frontend():
    return send_from_directory(app.static_folder, "index.html")

# -----------------------------
# ROUTE 1 — Analyze Job Description
# -----------------------------
@app.route("/compress", methods=["POST"])
def compress_text():
    data = request.get_json()
    if not data or "text" not in data:
        return jsonify({"error": "No text provided"}), 400

    text = data["text"]

    payload = {
        "prompt": "Extract key skills, tools, experience level, and resume keywords from this job description.",
        "context": text,
        "ratio": 0.7
    }

    try:
        response = requests.post(SCALEDOWN_URL, headers=scaledown_headers(), json=payload)
        response.raise_for_status()
        return jsonify(response.json()), response.status_code
    except requests.exceptions.RequestException as e:
        print(f"[/compress] API error: {e}")
        return jsonify({"error": "Failed to contact analysis service"}), 500

# -----------------------------
# ROUTE 2 — Resume Tips
# -----------------------------
@app.route("/resume-tips", methods=["POST"])
def resume_tips():
    data = request.get_json()
    if not data or "text" not in data:
        return jsonify({"error": "No resume text provided"}), 400

    resume_text = data["text"]

    payload = {
        "prompt": "Give clear, actionable improvement tips to make this resume stronger and more ATS-friendly. Focus on structure, keywords, and impact.",
        "context": resume_text,
        "ratio": 0.8
    }

    try:
        response = requests.post(SCALEDOWN_URL, headers=scaledown_headers(), json=payload)
        response.raise_for_status()
        return jsonify(response.json()), response.status_code
    except requests.exceptions.RequestException as e:
        print(f"[/resume-tips] API error: {e}")
        return jsonify({"error": "Failed to contact tips service"}), 500

# -----------------------------
# ROUTE 3 — ATS Match Score
# -----------------------------
@app.route("/match-score", methods=["POST"])
def match_score():
    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    job    = data.get("job", "").strip()
    resume = data.get("resume", "").strip()

    if not job:
        return jsonify({"error": "No job description provided"}), 400
    if not resume:
        return jsonify({"error": "No resume text provided"}), 400

    # Tokenize — filter out short/common stop words for better accuracy
    stop_words = {
        "a","an","the","and","or","but","in","on","at","to","for","of","with",
        "by","from","is","are","was","were","be","been","has","have","had",
        "will","would","could","should","may","might","do","does","did","this",
        "that","these","those","it","its","we","our","you","your","they","their",
        "as","if","so","not","no","can","all","any","more","also","than","then",
        "i","my","me","he","she","his","her","us","who","what","when","where","how"
    }

    def tokenize(text):
        import re
        words = re.findall(r'\b[a-zA-Z][a-zA-Z0-9+#.]*\b', text.lower())
        return set(w for w in words if w not in stop_words and len(w) > 2)

    job_words    = tokenize(job)
    resume_words = tokenize(resume)

    matched = job_words.intersection(resume_words)
    missing = job_words.difference(resume_words)

    score = round((len(matched) / len(job_words)) * 100, 1) if job_words else 0

    return jsonify({
        "score": score,
        "matched_keywords": sorted(list(matched)),
        "missing_keywords": sorted(list(missing))[:30],  # top 30 missing
        "total_job_keywords": len(job_words),
        "total_matched": len(matched)
    })

# -----------------------------
# ROUTE 4 — PDF Resume Upload
# -----------------------------
@app.route("/upload-resume", methods=["POST"])
def upload_resume():
    if not PDF_SUPPORT:
        return jsonify({"error": "PDF support not available. Run: pip install PyPDF2"}), 500

    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files["file"]

    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    if not file.filename.lower().endswith(".pdf"):
        return jsonify({"error": "Only PDF files are supported"}), 400

    try:
        reader = PyPDF2.PdfReader(file)
        text = ""
        for page in reader.pages:
            extracted = page.extract_text()
            if extracted:
                text += extracted + "\n"

        text = text.strip()

        if not text:
            return jsonify({"error": "Could not extract text from PDF. The file may be scanned or image-based."}), 400

        return jsonify({
            "resume_text": text,
            "pages": len(reader.pages),
            "characters": len(text)
        })

    except Exception as e:
        print(f"[/upload-resume] Error: {e}")
        return jsonify({"error": "Failed to parse PDF"}), 500

# -----------------------------
# Run App
# -----------------------------
if __name__ == "__main__":
    app.run(debug=True)