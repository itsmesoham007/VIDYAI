"""
VidyAI — GSEB English Medium RAG Pipeline (Standards 1 to 12)
Strict Metadata: {"board": "GSEB", "medium": "English", "standard": int(grade), "subject": str(subject)}
Strict Standard-First Filtering in ChromaDB & Gemini text-embedding-004 Integration
"""

import os
import re
import hashlib
import threading
from pathlib import Path
from typing import List, Dict, Any, Optional
from config import CURRICULUM_DIR, CHROMA_DB_DIR, GEMINI_API_KEY, EMBEDDING_MODEL
from gseb_downloader import ingest_pdf_file

# Disable ChromaDB telemetry noise and posthog signature mismatches
os.environ["ANONYMIZED_TELEMETRY"] = "False"
os.environ["CHROMA_TELEMETRY"] = "False"
try:
    import posthog
    posthog.capture = lambda *args, **kwargs: None
except Exception:
    pass

_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "chapter", "class",
    "define", "describe", "did", "do", "does", "explain", "for", "from", "give",
    "gseb", "how", "i", "in", "into", "is", "it", "its", "me", "my", "of", "on",
    "or", "please", "short", "solve", "standard", "std", "tell", "that", "the",
    "their", "there", "these", "this", "to", "topic", "us", "was", "we", "were",
    "what", "when", "where", "which", "who", "whom", "whose", "why", "will", "with",
    "write", "you", "your"
}

def _has_keyword(text_lower: str, keyword: str) -> bool:
    """Whole-word/phrase boundary match so 'wto' never matches 'Newton' or 'king' never matches 'working'."""
    pattern = r'(?<![a-z0-9])' + re.escape(keyword.lower()) + r'(?![a-z0-9])'
    return bool(re.search(pattern, text_lower))

def detect_subject_from_query(
    query: str,
    grade: int,
    current_subject: Optional[str] = None,
    allow_override: bool = False
) -> str:
    """
    Determines the GSEB subject for a query.
    STRICT ISOLATION RULE:
    - If `current_subject` is explicitly set (and not 'General') and `allow_override` is False,
      it strictly preserves `current_subject` unless the user explicitly commands a switch
      (e.g. 'switch to Mathematics' / 'change subject to Social Science').
    - Whole-word boundary matching is always enforced so substrings like 'wto' in 'Newton'
      or 'king' in 'working' NEVER cause cross-subject hijacking.
    """
    q = (query or "").lower()
    q_strip = (query or "").strip()

    clean_current = (current_subject or "").strip()
    has_explicit_subject = bool(clean_current and clean_current.lower() != "general")

    # Explicit user switch command check (e.g. "switch subject to physics", "change to mathematics")
    explicit_switch_m = re.search(
        r'\b(?:switch|change)(?:\s+(?:the\s+)?subject)?\s+to\s+([a-z\s&]+)',
        q
    )
    if explicit_switch_m or not has_explicit_subject or allow_override:
        search_target = explicit_switch_m.group(1) if explicit_switch_m else q
    else:
        return clean_current

    # 0. Direct Mathematics / Arithmetic query check
    if (
        re.search(r'^\s*[-+]?\(?\d+(\.\d+)?\)?\s*[\+\-\*\/\^\%]\s*\(?[-+]?\d+(\.\d+)?\)?', q_strip) or
        re.search(r'\b(solve|calculate|evaluate|compute|simplify)\b.*(\d+\s*[\+\-\*\/\^\%]\s*\d+|[a-zA-Z]\s*[\+\-\*\/=])', search_target) or
        re.search(r'\b\d+\s*(plus|minus|times|multiplied by|divided by)\s*\d+\b', search_target) or
        re.search(r'\b\d*[a-zA-Z]\s*[\+\-\*\/]\s*\d+\s*=\s*[-+]?\d+\b', q_strip) or
        re.search(r'\b\d+[a-zA-Z]\s*=\s*[-+]?\d+\b', q_strip)
    ):
        return "Mathematics"

    # 1. Social Science / History / Geography / Civics keywords (whole-word matched)
    social_keywords = [
        "social science", "shah jahan", "shahjahan", "mughal", "taj mahal", "red fort", "lal qila", "jama masjid",
        "peacock throne", "takht-i-taus", "babur", "humayun", "akbar", "jahangir", "aurangzeb",
        "sultan", "sultanate", "lodi", "khilji", "tughlaq", "slave dynasty", "qutb", "rajput",
        "chauhan", "prithviraj", "solanki", "siddharaj", "rani ki vav", "patan", "modhera",
        "sun temple", "lothal", "dholavira", "harappa", "indus valley", "heritage", "monument",
        "sculpture", "temple", "stupa", "sanchi", "ajanta", "ellora", "konark", "chola",
        "brihadeshwara", "british rule", "east india company", "1857", "freedom struggle",
        "gandhi", "satyagraha", "dandi", "constitution", "ambedkar", "parliament", "lok sabha",
        "rajya sabha", "democracy", "judiciary", "fundamental rights", "alluvial soil",
        "monsoon", "agriculture", "minerals", "economic liberalization", "lpg 1991",
        "wto", "primary sector", "secondary sector", "tertiary sector", "dynasty", "emperor",
        "reign", "archaeological", "ancient india", "medieval india", "ashoka", "world war"
    ]
    for kw in social_keywords:
        if _has_keyword(search_target, kw):
            if grade in [6, 7, 8, 9, 10]:
                return "Social Science"
            elif 3 <= grade <= 5:
                return "Environmental Studies (EVS)"
            elif grade in [11, 12]:
                return "History"

    # 2. Physics keywords (whole-word matched)
    physics_keywords = [
        "physics", "coulomb", "electrostatic", "electric field", "electric flux", "gauss's law", "gauss law",
        "potential difference", "voltage", "capacitance", "capacitor", "dielectric", "drift velocity",
        "ohm's law", "ohms law", "ohm law", "kirchhoff", "wheatstone", "resistor", "circuit",
        "magnetic field", "lorentz", "biot savart", "ampere's law", "solenoid", "faraday",
        "lenz", "electromagnetic induction", "alternating current", "transformer", "reflection",
        "refraction", "snell", "focal length", "lens", "mirror", "prism", "dispersion",
        "interference", "diffraction", "photoelectric", "de broglie", "radioactivity", "half life",
        "newton", "laws of motion", "friction", "projectile", "gravitation", "kepler",
        "thermodynamics", "isothermal", "adiabatic", "carnot", "torque", "angular momentum"
    ]
    for kw in physics_keywords:
        if _has_keyword(search_target, kw):
            if grade in [11, 12]:
                return "Physics"
            elif grade in [6, 7, 8, 9, 10]:
                return "Science & Technology"

    # 3. Chemistry keywords (whole-word matched)
    chemistry_keywords = [
        "chemistry", "mole concept", "avogadro", "molarity", "molality", "stoichiometry", "bohr",
        "quantum number", "aufbau", "hund", "periodic table", "ionization enthalpy", "electronegativity",
        "vsepr", "hybridization", "chemical bonding", "enthalpy", "entropy",
        "equilibrium", "le chatelier", "redox", "oxidation", "reduction", "acid", "base", "salt",
        "ph scale", "chlor-alkali", "bleaching powder", "baking soda", "washing soda", "plaster of paris",
        "covalent", "catenation", "homologous", "hydrocarbon", "alkane", "alkene", "alkyne",
        "alcohol", "aldehyde", "ketone", "carboxylic", "saponification", "ester", "raoult",
        "colligative", "nernst", "electrochemistry", "galvanic", "chemical kinetics", "arrhenius",
        "rate of reaction", "d block", "f block", "coordination compound", "ligand", "haloalkane", "benzene"
    ]
    for kw in chemistry_keywords:
        if _has_keyword(search_target, kw):
            if grade in [11, 12]:
                return "Chemistry"
            elif grade in [6, 7, 8, 9, 10]:
                return "Science & Technology"

    # 4. Biology keywords (whole-word matched)
    biology_keywords = [
        "biology", "cell", "mitochondria", "chloroplast", "tissue", "photosynthesis", "stomata", "chlorophyll",
        "nutrition", "autotrophic", "heterotrophic", "digestion", "respiration", "aerobic",
        "anaerobic", "circulation", "heart", "artery", "vein", "excretion", "kidney", "nephron",
        "neuron", "nervous system", "hormone", "reproduction", "gamete", "fertilization",
        "menstrual", "embryo", "genetics", "mendel", "monohybrid", "dihybrid", "dna", "rna",
        "replication", "transcription", "translation", "mutation", "evolution", "natural selection",
        "ecosystem", "food chain", "biodiversity", "species", "biotechnology", "plasmid", "pcr", "mitosis", "meiosis"
    ]
    for kw in biology_keywords:
        if _has_keyword(search_target, kw):
            if grade in [11, 12]:
                return "Biology"
            elif grade in [6, 7, 8, 9, 10]:
                return "Science & Technology"
            elif 1 <= grade <= 5:
                return "Environmental Studies (EVS)"

    # 5. Mathematics keywords (whole-word matched)
    math_keywords = [
        "mathematics", "maths", "solve for x", "find x", "quadratic equation", "polynomial", "bpt", "thales",
        "pythagoras", "similar triangle", "tangent to circle", "trigonometry",
        "sin theta", "cos theta", "tan theta", "arithmetic progression",
        "coordinate geometry", "probability", "mean median mode", "matrix multiplication",
        "inverse of matrix", "derivative", "differentiation", "integral", "integration",
        "differential equation", "limits", "continuity", "dot product", "cross product"
    ]
    for kw in math_keywords:
        if _has_keyword(search_target, kw):
            return "Mathematics"

    # 6. Computer Studies keywords
    computer_keywords = [
        "computer", "html", "css", "java oop", "python", "heading tag", "table tag",
        "ordered list", "unordered list", "firewall", "it act 2000", "sql",
        "primary key", "binary numeral", "recursion"
    ]
    for kw in computer_keywords:
        if _has_keyword(search_target, kw):
            return "Computer Studies"

    # 7. Commerce Stream keywords
    commerce_keywords = [
        "accounts", "journal entry", "trial balance", "balance sheet", "profit and loss",
        "partnership deed", "goodwill", "revaluation account", "realization account",
        "share capital", "debenture", "cash flow statement", "depreciation", "slm", "wdv",
        "subsidiary books", "petty cash", "bank reconciliation", "gst", "cgst", "sgst", "igst"
    ]
    for kw in commerce_keywords:
        if _has_keyword(search_target, kw):
            if grade in [11, 12]:
                return "Elements of Accounts"
            elif grade in [9, 10]:
                return "Elements of Book Keeping"

    stats_keywords = [
        "statistics", "index number", "laspeyres", "paasche", "fisher ideal", "linear correlation",
        "karl pearson", "spearman rank", "linear regression", "time series", "normal distribution",
        "binomial distribution", "standard deviation", "coefficient of variation"
    ]
    for kw in stats_keywords:
        if _has_keyword(search_target, kw):
            if grade in [11, 12]:
                return "Statistics"

    ocm_keywords = [
        "ocm", "principles of management", "henri fayol", "fw taylor", "scientific management",
        "planning process", "organizational structure", "staffing", "directing", "controlling",
        "capital structure", "marketing mix"
    ]
    for kw in ocm_keywords:
        if _has_keyword(search_target, kw):
            if grade in [11, 12]:
                return "Organization of Commerce & Management (OCM)"

    # 8. Arts & Humanities Stream keywords
    arts_keywords = [
        "psychology", "classical conditioning", "pavlov", "operant conditioning", "skinner",
        "gestalt", "gardner multiple intelligences", "freud", "id ego superego", "sociology",
        "social stratification", "sanskritization", "human geography", "political science",
        "political theory", "rawls", "berlin liberty", "philosophy", "epistemology", "pramana", "darshanas"
    ]
    for kw in arts_keywords:
        if _has_keyword(search_target, kw):
            if "psycholog" in search_target:
                return "Psychology"
            elif "sociolog" in search_target or "sanskritization" in search_target:
                return "Sociology"
            elif "darshana" in search_target or "pramana" in search_target or "epistemology" in search_target or "philosophy" in search_target:
                return "Philosophy"
            elif "political" in search_target or "liberty" in search_target:
                return "Political Science"
            elif "geograph" in search_target:
                return "Geography"

    return clean_current or ("Science & Technology" if 6 <= grade <= 10 else ("Physics" if grade >= 11 else "Mathematics"))

def _canonical_subject_group(subj: str) -> str:
    """Maps subject names and textbook subtitles to a collision-free canonical key."""
    s = (subj or "").lower().strip()
    if not s:
        return ""
    if "social" in s:
        return "social_science"
    if "political" in s:
        return "political_science"
    if "computer" in s:
        return "computer_studies"
    if "environmental" in s or re.search(r'\bevs\b', s):
        return "evs"
    if "science" in s:
        return "science"
    if "math" in s:
        return "mathematics"
    if "phys" in s:
        return "physics"
    if "chem" in s:
        return "chemistry"
    if "bio" in s:
        return "biology"
    if "english" in s:
        return "english"
    if "hindi" in s:
        return "hindi"
    if "gujarati" in s:
        return "gujarati"
    if "sanskrit" in s:
        return "sanskrit"
    if "account" in s or "book keeping" in s:
        return "accounts"
    if "stat" in s:
        return "statistics"
    if "econom" in s:
        return "economics"
    if "commerce" in s or "ocm" in s:
        return "ocm"
    if "secretarial" in s or "cc & sp" in s or "cc&sp" in s:
        return "ccsp"
    if "history" in s:
        return "history"
    if "geograph" in s:
        return "geography"
    if "psycholog" in s:
        return "psychology"
    if "sociolog" in s:
        return "sociology"
    if "philosoph" in s:
        return "philosophy"
    if "art & value" in s:
        return "art_value"
    if "health" in s:
        return "health_pe"
    if "general knowledge" in s:
        return "gk"
    return re.sub(r'\(.*?\)', '', s).strip()

def is_matching_subject(req_subj: str, meta_subj: str) -> bool:
    """Strict canonical subject comparison — prevents 'Art' matching 'Part 1' or 'Science' matching 'Political Science'."""
    g1 = _canonical_subject_group(req_subj)
    g2 = _canonical_subject_group(meta_subj)
    return bool(g1 and g2 and g1 == g2)

class GSEBDocumentChunk:
    def __init__(self, doc_id: str, content: str, standard: int, subject: str, chapter: str, stream: str = "General"):
        self.doc_id = doc_id
        self.content = content
        self.standard = int(standard)
        self.grade = int(standard)
        self.subject = subject.strip()
        self.stream = stream.strip()
        self.chapter = chapter.strip()
        self.board = "GSEB"
        self.medium = "English"

    def to_dict(self) -> Dict[str, Any]:
        return {
            "id": self.doc_id,
            "content": self.content,
            "standard": self.standard,
            "grade": self.standard,
            "subject": self.subject,
            "stream": self.stream,
            "chapter": self.chapter,
            "board": self.board,
            "medium": self.medium
        }

class RAGPipeline:
    def __init__(self):
        self.curriculum_dir = Path(CURRICULUM_DIR)
        self.chroma_client = None
        self.collection = None
        self._chroma_ready = False
        self.in_memory_docs: List[GSEBDocumentChunk] = []
        self._init_vector_store()
        self.ingest_curriculum()

    def _init_vector_store(self):
        """Initializes ChromaDB persistent store with cosine similarity index."""
        try:
            import chromadb
            from chromadb.config import Settings
            os.makedirs(CHROMA_DB_DIR, exist_ok=True)
            self.chroma_client = chromadb.PersistentClient(
                path=CHROMA_DB_DIR,
                settings=Settings(anonymized_telemetry=False)
            )
            self.collection = self.chroma_client.get_or_create_collection(
                name="gseb_english_curriculum",
                metadata={"hnsw:space": "cosine"}
            )
            print(f"[RAG] ChromaDB persistent client initialized at: {CHROMA_DB_DIR}")
        except Exception as e:
            print(f"[RAG] ChromaDB initialization note: {e}. Resilient vector engine active.")
            self.chroma_client = None

    def _get_embedding_vector(self, text: str) -> Optional[List[float]]:
        """Generates embedding using Gemini text-embedding-004 if API key is provided."""
        if not GEMINI_API_KEY:
            return None
        try:
            from google import genai
            client = genai.Client(api_key=GEMINI_API_KEY)
            res = client.models.embed_content(
                model=EMBEDDING_MODEL,
                contents=text[:2000]
            )
            if hasattr(res, "embedding") and hasattr(res.embedding, "values"):
                return res.embedding.values
            elif hasattr(res, "embeddings") and len(res.embeddings) > 0:
                return res.embeddings[0].values
        except Exception:
            try:
                import google.generativeai as legacy_genai
                legacy_genai.configure(api_key=GEMINI_API_KEY)
                res = legacy_genai.embed_content(
                    model=f"models/{EMBEDDING_MODEL}",
                    content=text[:2000]
                )
                return res.get("embedding")
            except Exception:
                pass
        return None

    def ingest_curriculum(self):
        """
        Ingests all GSEB English Medium curriculum files (Standards 1 to 12).
        Strictly filters out any non-GSEB or Gujarati-medium files.
        Chunks text by standard, subject, and chapter, using batch upserts.
        """
        if not self.curriculum_dir.exists():
            print(f"[RAG] Curriculum dir not found: {self.curriculum_dir}")
            return

        gseb_folder = self.curriculum_dir / "gseb"
        target_dirs = [gseb_folder] if gseb_folder.exists() else [self.curriculum_dir]

        batch_ids = []
        batch_docs = []
        batch_metas = []

        for target_dir in target_dirs:
            # 1. Process structured .txt and .md files
            for file_path in target_dir.glob("*.txt"):
                filename = file_path.stem.lower()

                # Rule 1: Strictly ignore or skip Gujarati-medium files
                if filename == "gseb_class_1_gujarati" or "gujarati_medium" in filename or "kalarav" in filename:
                    continue

                # Parse standard (1-12) from filename e.g. gseb_class_10_math
                grade_match = re.search(r'class_(\d+)', filename)
                if not grade_match:
                    continue
                standard = int(grade_match.group(1))

                try:
                    with open(file_path, "r", encoding="utf-8") as f:
                        text = f.read()

                    # Extract file-level metadata
                    subj_m = re.search(r'\*\*Subject\*\*:\s*([^\n\r]+)', text)
                    stream_m = re.search(r'\*\*Stream\*\*:\s*([^\n\r]+)', text)
                    file_subject = subj_m.group(1).strip() if subj_m else "General"
                    file_stream = stream_m.group(1).strip() if stream_m else "General"

                    # Split text by Markdown chapter headers: ## Chapter
                    sections = re.split(r'\n(?=## )', text)
                    for idx, section in enumerate(sections):
                        clean_text = section.strip()
                        if not clean_text or clean_text.startswith("# GSEB"):
                            continue

                        # Extract chapter title
                        match = re.search(r'##\s*Chapter\s*\d*:\s*(.*)', clean_text)
                        chapter = match.group(1).split("\n")[0].strip() if match else f"Chapter {idx+1}"

                        # Extract chapter-specific subject and stream if specified
                        ch_subj_m = re.search(r'-\s*\*\*Subject\*\*:\s*([^\n\r]+)', clean_text)
                        ch_stream_m = re.search(r'-\s*\*\*Stream\*\*:\s*([^\n\r]+)', clean_text)
                        ch_subject = ch_subj_m.group(1).strip() if ch_subj_m else file_subject
                        ch_stream = ch_stream_m.group(1).strip() if ch_stream_m else file_stream

                        doc_id = f"{filename}_{idx}"
                        chunk = GSEBDocumentChunk(doc_id, clean_text, standard, ch_subject, chapter, ch_stream)
                        self.in_memory_docs.append(chunk)

                        batch_ids.append(doc_id)
                        batch_docs.append(clean_text)
                        batch_metas.append({
                            "board": "GSEB",
                            "medium": "English",
                            "standard": standard,
                            "subject": ch_subject,
                            "stream": ch_stream,
                            "chapter": chapter
                        })
                except Exception as e:
                    print(f"[RAG] Error reading file {file_path}: {e}")

            # 2. Process real PDF files if present in curriculum folder
            for pdf_path in target_dir.glob("*.pdf"):
                filename = pdf_path.stem.lower()
                if "gujarati" in filename:
                    continue
                grade_match = re.search(r'(?:class|std)_?(\d+)', filename)
                standard = int(grade_match.group(1)) if grade_match else 10
                subject = "General"
                for s in ["physics", "chemistry", "biology", "math", "science", "english", "computer", "social"]:
                    if s in filename:
                        subject = s.capitalize()
                        break

                pdf_chunks = ingest_pdf_file(pdf_path, standard, subject)
                for idx, pc in enumerate(pdf_chunks):
                    doc_id = f"gseb_pdf_std_{standard}_{subject}_{idx}"
                    chunk = GSEBDocumentChunk(doc_id, pc["content"], standard, subject, pc["chapter"])
                    self.in_memory_docs.append(chunk)

                    batch_ids.append(doc_id)
                    batch_docs.append(pc["content"])
                    batch_metas.append({
                        "board": "GSEB",
                        "medium": "English",
                        "standard": standard,
                        "subject": subject,
                        "chapter": pc["chapter"]
                    })

        # Batch upsert into ChromaDB (run sync check fast; embed in background thread so server binds port instantly)
        if self.collection and batch_ids:
            try:
                corpus_hash = hashlib.sha256("\n".join(batch_docs).encode("utf-8")).hexdigest()[:16]
                hash_file = Path(CHROMA_DB_DIR) / ".curriculum_hash"
                prev_hash = hash_file.read_text(encoding="utf-8").strip() if hash_file.exists() else ""
                existing_count = self.collection.count()
                if existing_count >= len(batch_ids) and existing_count > 0 and prev_hash == corpus_hash:
                    self._chroma_ready = True
                    print(f"[RAG] ChromaDB collection already loaded with {existing_count} synced chunks. Skipping re-embedding.")
                else:
                    def _background_upsert():
                        try:
                            print(f"[RAG] Background-upserting {len(batch_ids)} synced chunks into ChromaDB...")
                            for i in range(0, len(batch_ids), 50):
                                self.collection.upsert(
                                    ids=batch_ids[i:i+50],
                                    documents=batch_docs[i:i+50],
                                    metadatas=batch_metas[i:i+50]
                                )
                            hash_file.write_text(corpus_hash, encoding="utf-8")
                            self._chroma_ready = True
                            print(f"[RAG] Background ChromaDB sync complete ({len(batch_ids)} chunks).")
                        except Exception as bg_err:
                            print(f"[RAG] ChromaDB background upsert note: {bg_err}")

                    threading.Thread(target=_background_upsert, daemon=True).start()
            except Exception as ce:
                print(f"[RAG] ChromaDB batch upsert note: {ce}")

        print(f"[RAG] Ingested {len(self.in_memory_docs)} GSEB English Medium textbook chunks across Standard 1 to 12.")

    def query(self, grade: int, subject: str, query_text: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """
        Retrieves relevant GSEB English Medium curriculum chunks strictly scoped to
        the requested Standard (`grade`) and canonical Subject (`subject`).
        If zero matching chunks exist with meaningful non-stopword overlap, returns []
        rather than polluting the prompt with chunks from unrelated subjects or chapters.
        """
        standard = int(grade)
        clean_subj = (subject or "").strip()
        if not clean_subj or clean_subj.lower() == "general":
            effective_subj = detect_subject_from_query(query_text, standard, None, allow_override=True)
        else:
            effective_subj = detect_subject_from_query(query_text, standard, clean_subj, allow_override=False)

        raw_tokens = set(re.findall(r'[a-z0-9]+', (query_text or "").lower()))
        query_tokens = {t for t in raw_tokens if t not in _STOPWORDS and len(t) > 1}
        if not query_tokens:
            query_tokens = raw_tokens

        # 1. Query ChromaDB with strict Standard AND strict canonical Subject filter (once ready)
        if self.collection and self._chroma_ready:
            try:
                where_filter = {
                    "$and": [
                        {"board": {"$eq": "GSEB"}},
                        {"medium": {"$eq": "English"}},
                        {"standard": {"$eq": standard}}
                    ]
                }

                results = self.collection.query(
                    query_texts=[query_text],
                    n_results=max(top_k * 5, 15),
                    where=where_filter
                )

                if results and results.get("documents") and len(results["documents"][0]) > 0:
                    docs = results["documents"][0]
                    metas = results["metadatas"][0]
                    ids = results["ids"][0]
                    dists = results.get("distances", [[]])[0] if results.get("distances") else []

                    subj_matches = []
                    for idx_i, (doc, meta, doc_id) in enumerate(zip(docs, metas, ids)):
                        meta_subj = str(meta.get("subject", ""))
                        if not is_matching_subject(effective_subj, meta_subj):
                            continue

                        doc_tokens = set(re.findall(r'[a-z0-9]+', doc.lower()))
                        chapter_tokens = set(re.findall(r'[a-z0-9]+', str(meta.get("chapter", "")).lower()))
                        token_overlap = len(query_tokens.intersection(doc_tokens | chapter_tokens))
                        title_overlap = len(query_tokens.intersection(chapter_tokens))
                        dist = dists[idx_i] if idx_i < len(dists) and dists[idx_i] is not None else 1.0

                        # Require real relevance (avoid 1-word generic coincidence like 'law' or 'example')
                        min_needed = 2 if len(query_tokens) >= 3 else 1
                        if token_overlap < min_needed and dist > 0.38:
                            continue

                        item = {
                            "id": doc_id,
                            "content": doc,
                            "standard": meta.get("standard", standard),
                            "grade": meta.get("standard", standard),
                            "stream": meta.get("stream", "General"),
                            "subject": meta.get("subject", effective_subj),
                            "chapter": meta.get("chapter", "Curriculum"),
                            "board": meta.get("board", "GSEB"),
                            "medium": meta.get("medium", "English"),
                            "_score": token_overlap + (1.0 - min(dist, 1.0)),
                        }
                        subj_matches.append(item)

                    if subj_matches:
                        subj_matches.sort(key=lambda x: x["_score"], reverse=True)
                        top = subj_matches[:top_k]
                        for c in top:
                            c.pop("_score", None)
                        return top
            except Exception as e:
                print(f"[RAG] ChromaDB strict standard query notice: {e}")

        # 2. Resilient In-Memory Search strictly filtered by standard == grade AND matching subject ONLY
        candidates = [
            doc for doc in self.in_memory_docs
            if doc.standard == standard and is_matching_subject(effective_subj, doc.subject)
        ]

        if not candidates or not query_tokens:
            return []

        scored = []
        min_distinct = 2 if len(query_tokens) >= 3 else 1
        for doc in candidates:
            doc_tokens = re.findall(r'[a-z0-9]+', doc.content.lower())
            chapter_tokens = set(re.findall(r'[a-z0-9]+', doc.chapter.lower()))
            if not doc_tokens:
                continue
            doc_token_set = set(doc_tokens)
            distinct_matches = len(query_tokens.intersection(doc_token_set | chapter_tokens))
            title_matches = sum(2 for t in query_tokens if t in chapter_tokens)
            if distinct_matches < min_distinct:
                continue
            body_matches = sum(1 for t in query_tokens if t in doc_token_set)
            total_matches = body_matches + title_matches
            if total_matches <= 0:
                continue
            score = total_matches / (len(doc_tokens) ** 0.5)
            scored.append((score, doc))

        scored.sort(key=lambda x: x[0], reverse=True)
        return [d.to_dict() for s, d in scored[:top_k] if s > 0]

# Global pipeline instance
rag_pipeline = RAGPipeline()
