# Add these imports at the top
import requests
from pypdf import PdfReader
import io

# Add your API key (get from scaledown.xyz)
API_KEY = "your-scaledown-api-key-here"  # ⚠️ Replace this!

# Add these routes AFTER your existing routes:
@app.route('/compress', methods=['POST', 'OPTIONS'])
def compress():
    if request.method == 'OPTIONS': return '', 200
    
    data = request.get_json() or {}
    text = data.get("text", "")[:10000]
    
    try:
        url = "https://api.scaledown.xyz/compress"
        headers = {"x-api-key": API_KEY, "Content-Type": "application/json"}
        payload = {
            "prompt": "Extract key skills and qualifications from this job description.",
            "context": text,
            "ratio": 0.8
        }
        response = requests.post(url, headers=headers, json=payload, timeout=30)
        response.raise_for_status()
        return jsonify(response.json())
    except:
        return jsonify({"response": {"skills": [], "summary": "Service temporarily unavailable"}})

@app.route('/upload-resume', methods=['POST'])
def upload_resume():
    try:
        if 'file' not in request.files: return jsonify({"error": "No file"}), 400
        file = request.files['file']
        if file.filename == "": return jsonify({"error": "No file selected"}), 400
        
        reader = PdfReader(io.BytesIO(file.read()))
        text = ""
        for page in reader.pages[:5]:
            text += page.extract_text() + "\n"
            
        return jsonify({"resume_text": text[:10000]})
    except:
        return jsonify({"error": "PDF processing failed"}), 500

@app.route('/resume-tips', methods=['POST'])
def resume_tips():
    try:
        data = request.get_json()
        resume_text = data.get("text", "")[:10000]
        
        url = "https://api.scaledown.xyz/compress"
        headers = {"x-api-key": API_KEY, "Content-Type": "application/json"}
        payload = {
            "prompt": "Give improvement tips to make this resume stronger and more ATS-friendly.",
            "context": resume_text,
            "ratio": 0.8
        }
        response = requests.post(url, headers=headers, json=payload, timeout=30)
        response.raise_for_status()
        return jsonify(response.json())
    except:
        return jsonify({"error": "API service unavailable"}), 502
