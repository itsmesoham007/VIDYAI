"""
VidyAI — GSEB English Medium Student Portal Database Engine
Lightweight, zero-config SQLite persistence layer for:
- Student Profiles & Learning Streaks
- Chapter Mastery & Syllabus Progress (Standard 1 to 12)
- Saved Study Notes & LaTeX Formula Sheets
- Quiz & Examination History with Diagnostic Tracking
"""

import os
import json
import sqlite3
import datetime
from pathlib import Path
from typing import List, Dict, Any, Optional

from gseb_catalog_data import GSEB_ENGLISH_CATALOG
from config import get_subjects_for_grade

DB_DIR = Path(__file__).resolve().parent / "data"
DB_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DB_DIR / "portal.db"

def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn

def init_portal_db():
    """Initializes the SQLite database tables and indexes."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.executescript("""
    CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        standard INTEGER NOT NULL,
        stream TEXT DEFAULT 'General',
        school_name TEXT DEFAULT '',
        target_score INTEGER DEFAULT 90,
        daily_target_minutes INTEGER DEFAULT 45,
        streak_count INTEGER DEFAULT 1,
        last_active_date TEXT,
        created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS chapter_mastery (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id TEXT NOT NULL,
        standard INTEGER NOT NULL,
        subject TEXT NOT NULL,
        chapter_no INTEGER NOT NULL,
        chapter_title TEXT NOT NULL,
        concepts TEXT DEFAULT '',
        status TEXT DEFAULT 'not_started',
        confidence_score INTEGER DEFAULT 0,
        last_reviewed_at TEXT,
        FOREIGN KEY(student_id) REFERENCES students(id),
        UNIQUE(student_id, standard, subject, chapter_no)
    );

    CREATE INDEX IF NOT EXISTS idx_mastery_student_std ON chapter_mastery(student_id, standard);
    CREATE INDEX IF NOT EXISTS idx_mastery_subject ON chapter_mastery(student_id, standard, subject);

    CREATE TABLE IF NOT EXISTS study_notes (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        standard INTEGER NOT NULL,
        subject TEXT NOT NULL,
        chapter_title TEXT DEFAULT '',
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        tags TEXT DEFAULT '[]',
        is_pinned INTEGER DEFAULT 0,
        created_at TEXT,
        updated_at TEXT,
        FOREIGN KEY(student_id) REFERENCES students(id)
    );

    CREATE INDEX IF NOT EXISTS idx_notes_student ON study_notes(student_id, standard);

    CREATE TABLE IF NOT EXISTS quiz_attempts (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        standard INTEGER NOT NULL,
        subject TEXT NOT NULL,
        topic TEXT NOT NULL,
        score INTEGER NOT NULL,
        total INTEGER NOT NULL,
        time_taken_seconds INTEGER DEFAULT 0,
        mistakes_summary TEXT DEFAULT '[]',
        created_at TEXT,
        FOREIGN KEY(student_id) REFERENCES students(id)
    );

    CREATE INDEX IF NOT EXISTS idx_quizzes_student ON quiz_attempts(student_id, standard);

    CREATE TABLE IF NOT EXISTS whatsapp_sessions (
        wa_id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        name TEXT NOT NULL,
        standard INTEGER DEFAULT 10,
        subject TEXT DEFAULT 'General Science & Math',
        onboarding_step TEXT DEFAULT 'new',
        context_data TEXT DEFAULT '{}',
        last_interaction_at TEXT,
        created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS whatsapp_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        wa_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_wa_messages_wa_id ON whatsapp_messages(wa_id);

    CREATE TABLE IF NOT EXISTS user_subscriptions (
        uid TEXT PRIMARY KEY,
        email TEXT DEFAULT '',
        is_pro INTEGER NOT NULL DEFAULT 0,
        plan_id TEXT DEFAULT '',
        razorpay_subscription_id TEXT DEFAULT '',
        razorpay_order_id TEXT DEFAULT '',
        razorpay_payment_id TEXT DEFAULT '',
        subscription_status TEXT DEFAULT 'free',
        pro_expires_at TEXT,
        created_at TEXT,
        updated_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_user_subs_rzp_sub ON user_subscriptions(razorpay_subscription_id);
    CREATE INDEX IF NOT EXISTS idx_user_subs_rzp_order ON user_subscriptions(razorpay_order_id);

    CREATE TABLE IF NOT EXISTS billing_events (
        event_id TEXT PRIMARY KEY,
        event_type TEXT NOT NULL,
        razorpay_subscription_id TEXT DEFAULT '',
        uid TEXT DEFAULT '',
        payload_json TEXT DEFAULT '{}',
        created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_feedback (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT 'anonymous',
        user_name TEXT DEFAULT '',
        user_email TEXT DEFAULT '',
        rating INTEGER NOT NULL DEFAULT 5,
        category TEXT DEFAULT 'general',
        message TEXT NOT NULL,
        created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shared_chats (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        standard TEXT DEFAULT 'Standard 10',
        subject TEXT DEFAULT '',
        messages_json TEXT NOT NULL,
        created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_shared_chats_user ON shared_chats(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS usage_counters (
        user_id TEXT NOT NULL,
        day TEXT NOT NULL,
        chat_count INTEGER NOT NULL DEFAULT 0,
        image_search_count INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, day)
    );
    """)

    conn.commit()
    conn.close()

# Initialize DB on module import
init_portal_db()

def _get_today_str() -> str:
    return datetime.date.today().isoformat()

def get_or_create_student(name: str = "Student", standard: int = 10, stream: str = "General") -> Dict[str, Any]:
    """Retrieves or registers a student, updating learning streak."""
    clean_name = (name or "Student").strip()
    student_id = f"stu_{clean_name.lower().replace(' ', '_')}"
    today = _get_today_str()

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM students WHERE id = ?", (student_id,))
    row = cursor.fetchone()

    if row is None:
        # Create new student profile
        cursor.execute("""
            INSERT INTO students (id, name, standard, stream, school_name, target_score, daily_target_minutes, streak_count, last_active_date, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (student_id, clean_name, standard, stream, "GSEB English Medium School", 90, 45, 1, today, datetime.datetime.now().isoformat()))
        conn.commit()
        cursor.execute("SELECT * FROM students WHERE id = ?", (student_id,))
        row = cursor.fetchone()
    else:
        # Update streak
        last_date = row["last_active_date"]
        current_streak = row["streak_count"] or 1
        if last_date:
            try:
                last_dt = datetime.date.fromisoformat(last_date)
                today_dt = datetime.date.today()
                diff_days = (today_dt - last_dt).days
                if diff_days == 1:
                    current_streak += 1
                elif diff_days > 1:
                    current_streak = 1
            except Exception:
                current_streak = 1

        cursor.execute("""
            UPDATE students 
            SET streak_count = ?, last_active_date = ?, standard = ?
            WHERE id = ?
        """, (current_streak, today, standard, student_id))
        conn.commit()
        cursor.execute("SELECT * FROM students WHERE id = ?", (student_id,))
        row = cursor.fetchone()

    student_data = dict(row)
    conn.close()

    # Pre-seed curriculum chapters for the student's standard
    ensure_chapters_seeded(student_id, standard)
    return student_data

def update_student_profile(
    student_id: str,
    name: Optional[str] = None,
    standard: Optional[int] = None,
    stream: Optional[str] = None,
    school_name: Optional[str] = None,
    target_score: Optional[int] = None,
    daily_target_minutes: Optional[int] = None
) -> Dict[str, Any]:
    conn = get_db_connection()
    cursor = conn.cursor()

    updates = []
    params = []
    if name is not None:
        updates.append("name = ?")
        params.append(name.strip())
    if standard is not None:
        updates.append("standard = ?")
        params.append(int(standard))
    if stream is not None:
        updates.append("stream = ?")
        params.append(stream.strip())
    if school_name is not None:
        updates.append("school_name = ?")
        params.append(school_name.strip())
    if target_score is not None:
        updates.append("target_score = ?")
        params.append(int(target_score))
    if daily_target_minutes is not None:
        updates.append("daily_target_minutes = ?")
        params.append(int(daily_target_minutes))

    if updates:
        params.append(student_id)
        query = f"UPDATE students SET {', '.join(updates)} WHERE id = ?"
        cursor.execute(query, params)
        conn.commit()

    cursor.execute("SELECT * FROM students WHERE id = ?", (student_id,))
    row = cursor.fetchone()
    conn.close()

    if row and standard is not None:
        ensure_chapters_seeded(student_id, standard)

    return dict(row) if row else {}

def ensure_chapters_seeded(student_id: str, standard: int):
    """Populates chapter mastery records from GSEB_ENGLISH_CATALOG for the given student & grade."""
    catalog_grade = GSEB_ENGLISH_CATALOG.get(standard)
    if not catalog_grade or not isinstance(catalog_grade, dict):
        return

    books = catalog_grade.get("books", [])
    primary_subjects = get_subjects_for_grade(standard)

    conn = get_db_connection()
    cursor = conn.cursor()

    for book in books:
        subject = book.get("subject", "")
        # Filter to core subjects matching student syllabus
        is_relevant = any(ps.lower() in subject.lower() or subject.lower() in ps.lower() for ps in primary_subjects)
        if not is_relevant and len(books) > 6:
            continue

        chapters = book.get("chapters", [])
        for ch in chapters:
            ch_no = ch.get("no", 1)
            ch_title = ch.get("en", f"Chapter {ch_no}")
            concepts = ch.get("concepts", "")

            cursor.execute("""
                INSERT OR IGNORE INTO chapter_mastery 
                (student_id, standard, subject, chapter_no, chapter_title, concepts, status, confidence_score, last_reviewed_at)
                VALUES (?, ?, ?, ?, ?, ?, 'not_started', 0, NULL)
            """, (student_id, standard, subject, ch_no, ch_title, concepts))

    conn.commit()
    conn.close()

def get_chapter_mastery(student_id: str, standard: int, subject: Optional[str] = None) -> List[Dict[str, Any]]:
    """Fetches chapter mastery for a student, optionally filtered by subject."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute(
        "SELECT COUNT(*) as cnt FROM chapter_mastery WHERE student_id = ? AND standard = ?",
        (student_id, standard)
    )
    existing_cnt = cursor.fetchone()["cnt"]
    conn.close()

    if existing_cnt == 0:
        # Ensure student row exists before seeding chapters
        conn2 = get_db_connection()
        c2 = conn2.cursor()
        c2.execute("SELECT id FROM students WHERE id = ?", (student_id,))
        if c2.fetchone() is None:
            display_name = student_id.replace("stu_", "").replace("_", " ").title() or "Student"
            c2.execute("""
                INSERT OR IGNORE INTO students (id, name, standard, stream, school_name, target_score, daily_target_minutes, streak_count, last_active_date, created_at)
                VALUES (?, ?, ?, 'General', 'GSEB English Medium School', 90, 45, 1, ?, ?)
            """, (student_id, display_name, standard, _get_today_str(), datetime.datetime.now().isoformat()))
            conn2.commit()
        conn2.close()
        ensure_chapters_seeded(student_id, standard)

    conn = get_db_connection()
    cursor = conn.cursor()

    if subject and subject.strip():
        cursor.execute("""
            SELECT * FROM chapter_mastery 
            WHERE student_id = ? AND standard = ? AND (subject = ? OR subject LIKE ?)
            ORDER BY subject, chapter_no ASC
        """, (student_id, standard, subject.strip(), f"%{subject.strip()}%"))
    else:
        cursor.execute("""
            SELECT * FROM chapter_mastery 
            WHERE student_id = ? AND standard = ?
            ORDER BY subject, chapter_no ASC
        """, (student_id, standard))

    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def update_chapter_status(
    student_id: str,
    standard: int,
    subject: str,
    chapter_no: int,
    status: str,
    confidence_score: Optional[int] = None
) -> Dict[str, Any]:
    """Updates the status and confidence score of a specific chapter."""
    now_str = datetime.datetime.now().isoformat()
    conn = get_db_connection()
    cursor = conn.cursor()

    if confidence_score is not None:
        cursor.execute("""
            UPDATE chapter_mastery
            SET status = ?, confidence_score = ?, last_reviewed_at = ?
            WHERE student_id = ? AND standard = ? AND (subject = ? OR subject LIKE ?) AND chapter_no = ?
        """, (status, max(0, min(100, confidence_score)), now_str, student_id, standard, subject, f"%{subject}%", chapter_no))
    else:
        cursor.execute("""
            UPDATE chapter_mastery
            SET status = ?, last_reviewed_at = ?
            WHERE student_id = ? AND standard = ? AND (subject = ? OR subject LIKE ?) AND chapter_no = ?
        """, (status, now_str, student_id, standard, subject, f"%{subject}%", chapter_no))

    conn.commit()
    cursor.execute("""
        SELECT * FROM chapter_mastery 
        WHERE student_id = ? AND standard = ? AND (subject = ? OR subject LIKE ?) AND chapter_no = ?
    """, (student_id, standard, subject, f"%{subject}%", chapter_no))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else {}

def get_study_notes(
    student_id: str,
    standard: Optional[int] = None,
    subject: Optional[str] = None,
    search: Optional[str] = None
) -> List[Dict[str, Any]]:
    """Fetches saved notes with KaTeX and Markdown, supporting subject and keyword search."""
    conn = get_db_connection()
    cursor = conn.cursor()

    query = "SELECT * FROM study_notes WHERE student_id = ?"
    params: List[Any] = [student_id]

    if standard is not None:
        query += " AND standard = ?"
        params.append(standard)
    if subject and subject.strip():
        query += " AND (subject = ? OR subject LIKE ?)"
        params.extend([subject.strip(), f"%{subject.strip()}%"])
    if search and search.strip():
        query += " AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)"
        kw = f"%{search.strip()}%"
        params.extend([kw, kw, kw])

    query += " ORDER BY is_pinned DESC, created_at DESC"
    cursor.execute(query, params)
    rows = cursor.fetchall()
    conn.close()

    result = []
    for r in rows:
        d = dict(r)
        try:
            d["tags"] = json.loads(d["tags"])
        except Exception:
            d["tags"] = []
        result.append(d)
    return result

def create_study_note(
    student_id: str,
    standard: int,
    subject: str,
    title: str,
    content: str,
    chapter_title: str = "",
    tags: Optional[List[str]] = None,
    is_pinned: bool = False
) -> Dict[str, Any]:
    """Saves a revision note or formula sheet into the student's notebook."""
    note_id = f"note_{int(datetime.datetime.now().timestamp() * 1000)}"
    now_str = datetime.datetime.now().isoformat()
    tags_json = json.dumps(tags or ["Revision", subject])

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO study_notes 
        (id, student_id, standard, subject, chapter_title, title, content, tags, is_pinned, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (note_id, student_id, standard, subject, chapter_title, title.strip(), content.strip(), tags_json, 1 if is_pinned else 0, now_str, now_str))
    conn.commit()

    cursor.execute("SELECT * FROM study_notes WHERE id = ?", (note_id,))
    row = cursor.fetchone()
    conn.close()

    res = dict(row)
    res["tags"] = tags or ["Revision", subject]
    return res

def delete_study_note(note_id: str, student_id: str) -> bool:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM study_notes WHERE id = ? AND student_id = ?", (note_id, student_id))
    affected = cursor.rowcount
    conn.commit()
    conn.close()
    return affected > 0

def toggle_pin_study_note(note_id: str, student_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT is_pinned FROM study_notes WHERE id = ? AND student_id = ?", (note_id, student_id))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return None

    new_pin = 0 if row["is_pinned"] else 1
    cursor.execute("UPDATE study_notes SET is_pinned = ? WHERE id = ? AND student_id = ?", (new_pin, note_id, student_id))
    conn.commit()

    cursor.execute("SELECT * FROM study_notes WHERE id = ?", (note_id,))
    updated_row = cursor.fetchone()
    conn.close()
    if not updated_row:
        return None
    res = dict(updated_row)
    try:
        res["tags"] = json.loads(res["tags"])
    except Exception:
        res["tags"] = []
    return res

def record_quiz_attempt(
    student_id: str,
    standard: int,
    subject: str,
    topic: str,
    score: int,
    total: int,
    time_taken_seconds: int = 0,
    mistakes_summary: Optional[List[Any]] = None
) -> Dict[str, Any]:
    """Records a completed quiz or test attempt."""
    attempt_id = f"quiz_{int(datetime.datetime.now().timestamp() * 1000)}"
    now_str = datetime.datetime.now().isoformat()
    mistakes_json = json.dumps(mistakes_summary or [])

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO quiz_attempts
        (id, student_id, standard, subject, topic, score, total, time_taken_seconds, mistakes_summary, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (attempt_id, student_id, standard, subject, topic, score, total, time_taken_seconds, mistakes_json, now_str))

    # Also update confidence score in chapter mastery if matching topic found
    pct = int((score / total) * 100) if total > 0 else 0
    cursor.execute("""
        UPDATE chapter_mastery
        SET confidence_score = MAX(confidence_score, ?),
            status = CASE 
                WHEN ? >= 80 THEN 'mastered' 
                WHEN ? >= 40 THEN 'in_progress' 
                ELSE status 
            END,
            last_reviewed_at = ?
        WHERE student_id = ? AND standard = ? AND (chapter_title LIKE ? OR subject LIKE ?)
    """, (pct, pct, pct, now_str, student_id, standard, f"%{topic}%", f"%{subject}%"))

    conn.commit()
    cursor.execute("SELECT * FROM quiz_attempts WHERE id = ?", (attempt_id,))
    row = cursor.fetchone()
    conn.close()

    res = dict(row)
    res["mistakes_summary"] = mistakes_summary or []
    return res

def get_quiz_attempts(student_id: str, standard: Optional[int] = None) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()

    if standard is not None:
        cursor.execute("""
            SELECT * FROM quiz_attempts 
            WHERE student_id = ? AND standard = ?
            ORDER BY created_at DESC LIMIT 20
        """, (student_id, standard))
    else:
        cursor.execute("""
            SELECT * FROM quiz_attempts 
            WHERE student_id = ? 
            ORDER BY created_at DESC LIMIT 20
        """, (student_id,))

    rows = cursor.fetchall()
    conn.close()

    result = []
    for r in rows:
        d = dict(r)
        try:
            d["mistakes_summary"] = json.loads(d["mistakes_summary"])
        except Exception:
            d["mistakes_summary"] = []
        result.append(d)
    return result

def get_portal_stats(student_id: str, standard: int) -> Dict[str, Any]:
    """Computes comprehensive syllabus mastery stats for the student dashboard."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute(
        "SELECT COUNT(*) as cnt FROM chapter_mastery WHERE student_id = ? AND standard = ?",
        (student_id, standard)
    )
    if cursor.fetchone()["cnt"] == 0:
        conn.close()
        ensure_chapters_seeded(student_id, standard)
        conn = get_db_connection()
        cursor = conn.cursor()

    cursor.execute("SELECT * FROM students WHERE id = ?", (student_id,))
    student_row = cursor.fetchone()
    student = dict(student_row) if student_row else {
        "id": student_id,
        "name": "Student",
        "standard": standard,
        "streak_count": 1,
        "target_score": 90,
        "daily_target_minutes": 45
    }

    # Subject breakdown
    cursor.execute("""
        SELECT subject,
               COUNT(*) as total_chapters,
               SUM(CASE WHEN status = 'mastered' THEN 1 ELSE 0 END) as mastered_chapters,
               SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_chapters,
               AVG(confidence_score) as avg_confidence
        FROM chapter_mastery
        WHERE student_id = ? AND standard = ?
        GROUP BY subject
    """, (student_id, standard))
    subject_rows = cursor.fetchall()

    subjects_stats = []
    total_chapters_all = 0
    mastered_chapters_all = 0

    for sr in subject_rows:
        total = sr["total_chapters"] or 0
        mastered = sr["mastered_chapters"] or 0
        in_prog = sr["in_progress_chapters"] or 0
        conf = round(sr["avg_confidence"] or 0, 1)

        total_chapters_all += total
        mastered_chapters_all += mastered

        pct = int((mastered / total) * 100) if total > 0 else 0
        subjects_stats.append({
            "subject": sr["subject"],
            "total_chapters": total,
            "mastered_chapters": mastered,
            "in_progress_chapters": in_prog,
            "completion_percentage": pct,
            "average_confidence": conf
        })

    # Total notes count
    cursor.execute("SELECT COUNT(*) as count FROM study_notes WHERE student_id = ?", (student_id,))
    notes_count = cursor.fetchone()["count"]

    # Quizzes taken & average score
    cursor.execute("SELECT COUNT(*) as count, AVG(score * 100.0 / total) as avg_score FROM quiz_attempts WHERE student_id = ?", (student_id,))
    quiz_stat = cursor.fetchone()
    quizzes_count = quiz_stat["count"] or 0
    avg_quiz_score = round(quiz_stat["avg_score"] or 0, 1)

    overall_pct = int((mastered_chapters_all / total_chapters_all) * 100) if total_chapters_all > 0 else 0

    conn.close()

    return {
        "student": student,
        "standard": standard,
        "overall_completion_percentage": overall_pct,
        "total_chapters": total_chapters_all,
        "mastered_chapters": mastered_chapters_all,
        "subjects": subjects_stats,
        "notes_count": notes_count,
        "quizzes_taken": quizzes_count,
        "average_quiz_score": avg_quiz_score,
        "daily_streak": student.get("streak_count", 1)
    }


# -------------------------------------------------------------
# WhatsApp Student Session & Message Persistence
# -------------------------------------------------------------

def get_or_create_whatsapp_session(wa_id: str, profile_name: Optional[str] = None) -> Dict[str, Any]:
    """Retrieves or creates a WhatsApp student session."""
    clean_wa_id = str(wa_id).strip()
    student_id = f"wa_{clean_wa_id}"
    fallback_name = profile_name.strip() if profile_name and profile_name.strip() else "Student"
    now_str = datetime.datetime.now().isoformat()

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM whatsapp_sessions WHERE wa_id = ?", (clean_wa_id,))
    row = cursor.fetchone()

    if row is None:
        # Also ensure student exists in students table
        cursor.execute("SELECT * FROM students WHERE id = ?", (student_id,))
        stu_row = cursor.fetchone()
        if stu_row is None:
            cursor.execute("""
                INSERT INTO students (id, name, standard, stream, school_name, target_score, daily_target_minutes, streak_count, last_active_date, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (student_id, fallback_name, 10, "General", "GSEB English Medium (WhatsApp)", 90, 45, 1, _get_today_str(), now_str))

        cursor.execute("""
            INSERT INTO whatsapp_sessions (wa_id, student_id, name, standard, subject, onboarding_step, context_data, last_interaction_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (clean_wa_id, student_id, fallback_name, 10, "General Science & Math", "new", "{}", now_str, now_str))
        conn.commit()
        cursor.execute("SELECT * FROM whatsapp_sessions WHERE wa_id = ?", (clean_wa_id,))
        row = cursor.fetchone()
    else:
        # Update last interaction timestamp
        cursor.execute("UPDATE whatsapp_sessions SET last_interaction_at = ? WHERE wa_id = ?", (now_str, clean_wa_id))
        conn.commit()
        cursor.execute("SELECT * FROM whatsapp_sessions WHERE wa_id = ?", (clean_wa_id,))
        row = cursor.fetchone()

    session_data = dict(row)
    conn.close()

    # Ensure chapters are seeded
    ensure_chapters_seeded(student_id, session_data.get("standard", 10))
    return session_data


def update_whatsapp_session(
    wa_id: str,
    name: Optional[str] = None,
    standard: Optional[int] = None,
    subject: Optional[str] = None,
    onboarding_step: Optional[str] = None,
    context_data: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """Updates WhatsApp student session state and synchronizes student profile."""
    clean_wa_id = str(wa_id).strip()
    now_str = datetime.datetime.now().isoformat()

    conn = get_db_connection()
    cursor = conn.cursor()

    updates = ["last_interaction_at = ?"]
    params = [now_str]

    if name is not None:
        updates.append("name = ?")
        params.append(name.strip())
    if standard is not None:
        updates.append("standard = ?")
        params.append(int(standard))
    if subject is not None:
        updates.append("subject = ?")
        params.append(subject.strip())
    if onboarding_step is not None:
        updates.append("onboarding_step = ?")
        params.append(onboarding_step)
    if context_data is not None:
        updates.append("context_data = ?")
        params.append(json.dumps(context_data))

    params.append(clean_wa_id)
    cursor.execute(f"UPDATE whatsapp_sessions SET {', '.join(updates)} WHERE wa_id = ?", tuple(params))
    conn.commit()

    # Also keep student table in sync
    cursor.execute("SELECT * FROM whatsapp_sessions WHERE wa_id = ?", (clean_wa_id,))
    row = cursor.fetchone()
    if row:
        session_data = dict(row)
        student_id = session_data["student_id"]
        cursor.execute("""
            UPDATE students SET name = ?, standard = ?, last_active_date = ? WHERE id = ?
        """, (session_data["name"], session_data["standard"], _get_today_str(), student_id))
        conn.commit()
        conn.close()
        ensure_chapters_seeded(student_id, session_data["standard"])
        return session_data

    conn.close()
    return {}


def save_whatsapp_message(wa_id: str, role: str, content: str):
    """Saves a conversation turn into SQLite for WhatsApp history context."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO whatsapp_messages (wa_id, role, content, created_at)
        VALUES (?, ?, ?, ?)
    """, (str(wa_id).strip(), role, content, datetime.datetime.now().isoformat()))
    conn.commit()
    conn.close()


def get_whatsapp_conversation_history(wa_id: str, limit: int = 6) -> List[Dict[str, str]]:
    """Retrieves recent conversation history for a student on WhatsApp."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT role, content FROM whatsapp_messages
        WHERE wa_id = ?
        ORDER BY id DESC LIMIT ?
    """, (str(wa_id).strip(), limit))
    rows = cursor.fetchall()
    conn.close()
    return [{"role": r["role"], "content": r["content"]} for r in reversed(rows)]


def clear_whatsapp_conversation_history(wa_id: str):
    """Clears history for a student to reset context."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM whatsapp_messages WHERE wa_id = ?", (str(wa_id).strip(),))
    conn.commit()
    conn.close()


# ============================================================================
# VIDYAI PRO SUBSCRIPTION STORAGE (Linked to Firebase UID)
# ============================================================================

def _utc_now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def _parse_iso_utc(value: Optional[str]) -> Optional[datetime.datetime]:
    if not value or not isinstance(value, str):
        return None
    try:
        dt = datetime.datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        return dt.astimezone(datetime.timezone.utc)
    except Exception:
        return None


def _normalize_subscription_row(row: sqlite3.Row) -> Dict[str, Any]:
    data = dict(row)
    raw_is_pro = bool(data.get("is_pro", 0))
    expires_at = data.get("pro_expires_at")
    exp_dt = _parse_iso_utc(expires_at)
    now_utc = datetime.datetime.now(datetime.timezone.utc)

    # Enforce expiration automatically if pro_expires_at is set and in the past
    is_expired = bool(raw_is_pro and exp_dt is not None and exp_dt <= now_utc)
    if is_expired:
        data["is_pro"] = False
        if data.get("subscription_status") == "active":
            data["subscription_status"] = "expired"
    else:
        data["is_pro"] = raw_is_pro

    data["plan_id"] = data.get("plan_id") or ""
    data["razorpay_subscription_id"] = data.get("razorpay_subscription_id") or ""
    data["razorpay_order_id"] = data.get("razorpay_order_id") or ""
    data["razorpay_payment_id"] = data.get("razorpay_payment_id") or ""
    data["subscription_status"] = data.get("subscription_status") or ("active" if data["is_pro"] else "free")
    return data


def get_user_subscription(uid: str, email: str = "") -> Dict[str, Any]:
    """Retrieves subscription state for a Firebase UID, defaulting new users to is_pro=False."""
    clean_uid = str(uid or "").strip()
    if not clean_uid:
        return {
            "uid": "",
            "email": "",
            "is_pro": False,
            "plan_id": "",
            "razorpay_subscription_id": "",
            "razorpay_order_id": "",
            "razorpay_payment_id": "",
            "subscription_status": "free",
            "pro_expires_at": None,
        }

    now_iso = _utc_now_iso()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM user_subscriptions WHERE uid = ?", (clean_uid,))
    row = cursor.fetchone()

    if row is None:
        cursor.execute("""
            INSERT INTO user_subscriptions (
                uid, email, is_pro, plan_id, razorpay_subscription_id, razorpay_order_id,
                razorpay_payment_id, subscription_status, pro_expires_at, created_at, updated_at
            ) VALUES (?, ?, 0, '', '', '', '', 'free', NULL, ?, ?)
        """, (clean_uid, (email or "").strip(), now_iso, now_iso))
        conn.commit()
        cursor.execute("SELECT * FROM user_subscriptions WHERE uid = ?", (clean_uid,))
        row = cursor.fetchone()
    elif email and not (row["email"] or "").strip():
        cursor.execute(
            "UPDATE user_subscriptions SET email = ?, updated_at = ? WHERE uid = ?",
            (email.strip(), now_iso, clean_uid)
        )
        conn.commit()
        cursor.execute("SELECT * FROM user_subscriptions WHERE uid = ?", (clean_uid,))
        row = cursor.fetchone()

    sub = _normalize_subscription_row(row)

    # Persist auto-expiry if it just elapsed
    if bool(row["is_pro"]) and not sub["is_pro"]:
        cursor.execute(
            "UPDATE user_subscriptions SET is_pro = 0, subscription_status = 'expired', updated_at = ? WHERE uid = ?",
            (now_iso, clean_uid)
        )
        conn.commit()

    conn.close()
    return sub


def set_pending_razorpay_reference(
    uid: str,
    email: str = "",
    plan_id: str = "",
    razorpay_subscription_id: str = "",
    razorpay_order_id: str = ""
) -> Dict[str, Any]:
    """Stores a newly created Razorpay subscription/order ID linked to a Firebase UID without granting Pro."""
    get_user_subscription(uid, email)
    now_iso = _utc_now_iso()

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT is_pro, subscription_status FROM user_subscriptions WHERE uid = ?", (uid,))
    current = cursor.fetchone()
    keep_status = current["subscription_status"] if (current and current["is_pro"]) else "pending"

    updates = ["updated_at = ?", "subscription_status = ?"]
    params: List[Any] = [now_iso, keep_status]
    if email:
        updates.append("email = ?")
        params.append(email.strip())
    if plan_id:
        updates.append("plan_id = ?")
        params.append(plan_id.strip())
    if razorpay_subscription_id:
        updates.append("razorpay_subscription_id = ?")
        params.append(razorpay_subscription_id.strip())
    if razorpay_order_id:
        updates.append("razorpay_order_id = ?")
        params.append(razorpay_order_id.strip())

    params.append(uid)
    cursor.execute(f"UPDATE user_subscriptions SET {', '.join(updates)} WHERE uid = ?", tuple(params))
    conn.commit()
    cursor.execute("SELECT * FROM user_subscriptions WHERE uid = ?", (uid,))
    row = cursor.fetchone()
    conn.close()
    return _normalize_subscription_row(row)


def get_subscription_by_razorpay_id(
    razorpay_subscription_id: str = "",
    razorpay_order_id: str = ""
) -> Optional[Dict[str, Any]]:
    """Looks up a subscription record by Razorpay subscription ID or order ID."""
    conn = get_db_connection()
    cursor = conn.cursor()
    row = None
    if razorpay_subscription_id:
        cursor.execute(
            "SELECT * FROM user_subscriptions WHERE razorpay_subscription_id = ?",
            (razorpay_subscription_id.strip(),)
        )
        row = cursor.fetchone()
    if row is None and razorpay_order_id:
        cursor.execute(
            "SELECT * FROM user_subscriptions WHERE razorpay_order_id = ?",
            (razorpay_order_id.strip(),)
        )
        row = cursor.fetchone()
    conn.close()
    return _normalize_subscription_row(row) if row else None


def activate_user_pro(
    uid: str,
    email: str = "",
    plan_id: str = "",
    razorpay_subscription_id: str = "",
    razorpay_order_id: str = "",
    razorpay_payment_id: str = "",
    pro_expires_at: Optional[str] = None
) -> Dict[str, Any]:
    """Marks a Firebase UID as VidyAI Pro active with expiry timestamp."""
    get_user_subscription(uid, email)
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    now_iso = now_utc.isoformat()
    effective_expiry = pro_expires_at or (now_utc + datetime.timedelta(days=31)).isoformat()

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE user_subscriptions
        SET
            email = COALESCE(NULLIF(?, ''), email),
            is_pro = 1,
            plan_id = COALESCE(NULLIF(?, ''), plan_id),
            razorpay_subscription_id = COALESCE(NULLIF(?, ''), razorpay_subscription_id),
            razorpay_order_id = COALESCE(NULLIF(?, ''), razorpay_order_id),
            razorpay_payment_id = COALESCE(NULLIF(?, ''), razorpay_payment_id),
            subscription_status = 'active',
            pro_expires_at = ?,
            updated_at = ?
        WHERE uid = ?
    """, (
        (email or "").strip(),
        (plan_id or "").strip(),
        (razorpay_subscription_id or "").strip(),
        (razorpay_order_id or "").strip(),
        (razorpay_payment_id or "").strip(),
        effective_expiry,
        now_iso,
        uid.strip()
    ))
    conn.commit()
    cursor.execute("SELECT * FROM user_subscriptions WHERE uid = ?", (uid.strip(),))
    row = cursor.fetchone()
    conn.close()
    return _normalize_subscription_row(row)


def revoke_user_pro(
    uid: str,
    subscription_status: str = "cancelled",
    razorpay_subscription_id: str = ""
) -> Optional[Dict[str, Any]]:
    """Revokes Pro access for a user (used on cancelled/halted webhooks)."""
    clean_uid = (uid or "").strip()
    if not clean_uid:
        return None
    now_iso = _utc_now_iso()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT uid FROM user_subscriptions WHERE uid = ?", (clean_uid,))
    if cursor.fetchone() is None:
        conn.close()
        return None

    cursor.execute("""
        UPDATE user_subscriptions
        SET
            is_pro = 0,
            subscription_status = ?,
            razorpay_subscription_id = COALESCE(NULLIF(?, ''), razorpay_subscription_id),
            updated_at = ?
        WHERE uid = ?
    """, (subscription_status, (razorpay_subscription_id or "").strip(), now_iso, clean_uid))
    conn.commit()
    cursor.execute("SELECT * FROM user_subscriptions WHERE uid = ?", (clean_uid,))
    row = cursor.fetchone()
    conn.close()
    return _normalize_subscription_row(row)


def record_billing_event(
    event_id: str,
    event_type: str,
    razorpay_subscription_id: str = "",
    uid: str = "",
    payload_json: str = "{}"
) -> bool:
    """Records a Razorpay webhook event ID. Returns False if it was already processed."""
    clean_id = (event_id or "").strip()
    if not clean_id:
        return True
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO billing_events (event_id, event_type, razorpay_subscription_id, uid, payload_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (clean_id, event_type, razorpay_subscription_id, uid, payload_json[:20000], _utc_now_iso()))
        conn.commit()
        return True
    except sqlite3.IntegrityError:
        return False
    finally:
        conn.close()


# ==========================================
# Settings, Usage, Feedback & Share Links
# ==========================================

def save_user_feedback(
    message: str,
    rating: int = 5,
    category: str = "general",
    user_id: str = "anonymous",
    user_name: str = "",
    user_email: str = "",
) -> Dict[str, Any]:
    import uuid
    fb_id = f"fb_{uuid.uuid4().hex[:12]}"
    now_iso = _utc_now_iso()
    clamped_rating = max(1, min(5, int(rating or 5)))
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO user_feedback (id, user_id, user_name, user_email, rating, category, message, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        fb_id,
        (user_id or "anonymous").strip(),
        (user_name or "").strip(),
        (user_email or "").strip(),
        clamped_rating,
        (category or "general").strip()[:40],
        message.strip()[:4000],
        now_iso,
    ))
    conn.commit()
    conn.close()
    return {
        "id": fb_id,
        "rating": clamped_rating,
        "category": (category or "general").strip()[:40],
        "message": message.strip()[:4000],
        "created_at": now_iso,
    }


def increment_usage_counter(user_id: str, metric: str = "chat") -> None:
    clean_uid = (user_id or "anonymous").strip()
    today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    col = "image_search_count" if metric == "image_search" else "chat_count"
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO usage_counters (user_id, day, chat_count, image_search_count)
        VALUES (?, ?, 0, 0)
        ON CONFLICT(user_id, day) DO NOTHING
    """, (clean_uid, today))
    cursor.execute(f"""
        UPDATE usage_counters
        SET {col} = {col} + 1
        WHERE user_id = ? AND day = ?
    """, (clean_uid, today))
    conn.commit()
    conn.close()


def get_usage_today(user_id: str) -> Dict[str, Any]:
    clean_uid = (user_id or "anonymous").strip()
    today = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT chat_count, image_search_count FROM usage_counters WHERE user_id = ? AND day = ?",
        (clean_uid, today),
    )
    row = cursor.fetchone()
    conn.close()
    return {
        "day": today,
        "chat_count": int(row["chat_count"]) if row else 0,
        "image_search_count": int(row["image_search_count"]) if row else 0,
    }


def create_shared_link(
    user_id: str,
    title: str,
    standard: str,
    subject: str,
    messages: List[Dict[str, Any]],
) -> Dict[str, Any]:
    import uuid
    share_id = uuid.uuid4().hex[:12]
    now_iso = _utc_now_iso()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO shared_chats (id, user_id, title, standard, subject, messages_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (
        share_id,
        user_id.strip(),
        (title or "Shared VidyAI Chat").strip()[:120],
        (standard or "Standard 10").strip()[:40],
        (subject or "").strip()[:80],
        json.dumps(messages[:200]),
        now_iso,
    ))
    conn.commit()
    conn.close()
    return {
        "id": share_id,
        "title": (title or "Shared VidyAI Chat").strip()[:120],
        "standard": (standard or "Standard 10").strip()[:40],
        "subject": (subject or "").strip()[:80],
        "message_count": len(messages[:200]),
        "created_at": now_iso,
    }


def list_user_shared_links(user_id: str) -> List[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, title, standard, subject, messages_json, created_at
        FROM shared_chats
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 50
    """, (user_id.strip(),))
    rows = cursor.fetchall()
    conn.close()
    out = []
    for r in rows:
        try:
            msgs = json.loads(r["messages_json"] or "[]")
        except Exception:
            msgs = []
        out.append({
            "id": r["id"],
            "title": r["title"],
            "standard": r["standard"],
            "subject": r["subject"],
            "message_count": len(msgs),
            "created_at": r["created_at"],
        })
    return out


def get_shared_link(share_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, title, standard, subject, messages_json, created_at
        FROM shared_chats
        WHERE id = ?
    """, (share_id.strip(),))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return None
    try:
        messages = json.loads(row["messages_json"] or "[]")
    except Exception:
        messages = []
    return {
        "id": row["id"],
        "title": row["title"],
        "standard": row["standard"],
        "subject": row["subject"],
        "messages": messages,
        "created_at": row["created_at"],
    }


def delete_user_shared_link(user_id: str, share_id: str) -> bool:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "DELETE FROM shared_chats WHERE id = ? AND user_id = ?",
        (share_id.strip(), user_id.strip()),
    )
    deleted = cursor.rowcount > 0
    conn.commit()
    conn.close()
    return deleted



