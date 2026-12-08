/**
 * Canonical GSEB English Medium Subject Lists (Standards 1 to 12)
 * Mirrors backend/config.py `get_subjects_for_grade` so UI selectors and backend RAG
 * stay 100% synchronized across Primary, Middle, Secondary, and Senior Streams
 * (Science, Commerce, and Arts).
 */

export function getCanonicalSubjectsForGrade(grade: number): string[] {
  if (grade <= 2) {
    return [
      'English (First Language)',
      'Mathematics',
      'Environmental Studies (EVS)',
      'Hindi (Second Language)',
      'Gujarati (Second Language)',
    ];
  }
  if (grade <= 5) {
    return [
      'English (First Language)',
      'Mathematics',
      'Environmental Studies (EVS)',
      'Computer Studies',
      'Hindi (Second Language)',
      'Gujarati (Second Language)',
    ];
  }
  if (grade <= 8) {
    return [
      'Mathematics',
      'Science & Technology',
      'Social Science',
      'English',
      'Computer Studies',
      'Hindi (Second Language)',
      'Gujarati (Second Language)',
      'Sanskrit (Second Language)',
    ];
  }
  if (grade <= 10) {
    return [
      'Mathematics',
      'Science & Technology',
      'Social Science',
      'English',
      'Computer Studies',
      'Elements of Book Keeping',
      'Hindi (Second Language)',
      'Gujarati (Second Language)',
      'Sanskrit (Second Language)',
    ];
  }
  return [
    'Physics',
    'Chemistry',
    'Biology',
    'Mathematics',
    'English',
    'Computer Studies',
    'Elements of Accounts',
    'Statistics',
    'Economics',
    'Organization of Commerce & Management (OCM)',
    'Commercial Correspondence & Secretarial Practice (CC & SP)',
    'History',
    'Geography',
    'Political Science',
    'Psychology',
    'Sociology',
    'Philosophy',
    'Hindi (Second Language)',
    'Gujarati (Second Language)',
    'Sanskrit (Second Language)',
  ];
}

/**
 * Normalizes legacy or variant subject labels (e.g., "Science" -> "Science & Technology",
 * "Physics Part 1" -> "Physics") onto the closest canonical subject for the active standard.
 */
export function resolveCanonicalSubject(grade: number, candidate?: string | null): string {
  const valid = getCanonicalSubjectsForGrade(grade);
  if (!candidate || !candidate.trim()) {
    return valid[0];
  }

  const trimmed = candidate.trim();
  if (valid.includes(trimmed)) {
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'science' && valid.includes('Science & Technology')) {
    return 'Science & Technology';
  }
  if (lower.startsWith('math') && valid.includes('Mathematics')) {
    return 'Mathematics';
  }
  if (lower.startsWith('english') && valid.includes('English')) {
    return 'English';
  }
  if (lower.startsWith('english') && valid.includes('English (First Language)')) {
    return 'English (First Language)';
  }
  if (lower.startsWith('physics') && valid.includes('Physics')) {
    return 'Physics';
  }
  if (lower.startsWith('chemistry') && valid.includes('Chemistry')) {
    return 'Chemistry';
  }
  if (lower.includes('account') && valid.includes('Elements of Accounts')) {
    return 'Elements of Accounts';
  }
  if (lower.startsWith('stat') && valid.includes('Statistics')) {
    return 'Statistics';
  }
  if (lower.startsWith('econom') && valid.includes('Economics')) {
    return 'Economics';
  }
  if (lower.includes('social') && valid.includes('Social Science')) {
    return 'Social Science';
  }
  if ((lower === 'evs' || lower.includes('environmental')) && valid.includes('Environmental Studies (EVS)')) {
    return 'Environmental Studies (EVS)';
  }

  const prefixMatch = valid.find(
    (s) => s.toLowerCase().startsWith(lower) || lower.startsWith(s.toLowerCase().split('(')[0].trim())
  );
  return prefixMatch || valid[0];
}
