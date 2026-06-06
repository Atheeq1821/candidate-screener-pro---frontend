export type JobSpec = {
  id: string;
  role_name: string;
  experience_needed: string;
  immediate_joiner: number;
  skills_required: string[];
  job_description: string;
  created_at: string;
  updated_at: string;
};

export type FitResult = {
  role_name: string;
  overall_score: number;
  skills_fit_score: number;
  experience_fit_score: number;
  joiner_fit_score: number;
  top_alignments: string[];
  top_gaps: string[];
  notes: string;
  matched_skills: string[];
  missing_skills: string[];
};

export type CandidateRun = {
  run_id: string;
  status: "queued" | "processing" | "completed" | "failed";
  job_id: string;
  resume_file: string;
  linkedin_url?: string | null;
  error?: string | null;
  fit_result?: FitResult | null;
  created_at: string;
  updated_at: string;
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  evidence?: { source: string; path: string; text: string }[];
};
