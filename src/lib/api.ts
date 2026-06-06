import axios from "axios";
import { CandidateRun, JobSpec } from "@/types";

// API base URL comes from .env — set VITE_API_BASE_URL=http://localhost:8000 for local dev
// or to the deployed backend URL for production
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000").replace(/\/+$/, "");

const api = axios.create({
  baseURL: apiBaseUrl,
});


export async function listJobs(): Promise<JobSpec[]> {
  const { data } = await api.get("/jobs");
  return data;
}

export async function createJob(payload: Omit<JobSpec, "id" | "created_at" | "updated_at">): Promise<JobSpec> {
  const { data } = await api.post("/jobs", payload);
  return data;
}

export async function updateJob(jobId: string, payload: Omit<JobSpec, "id" | "created_at" | "updated_at">): Promise<JobSpec> {
  const { data } = await api.put(`/jobs/${jobId}`, payload);
  return data;
}

export async function processCandidate(formData: FormData): Promise<{ run_id: string; status: string }> {
  const { data } = await api.post("/candidates/process", formData, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return data;
}

export async function getRun(runId: string): Promise<CandidateRun> {
  const { data } = await api.get(`/candidates/runs/${runId}`);
  return data;
}

export async function askChat(runId: string, question: string): Promise<{ answer: string; evidence: { source: string; path: string; text: string }[] }> {
  const { data } = await api.post("/chat", { run_id: runId, question });
  return data;
}

export const clearCache = async (): Promise<{ status: string }> => {
  const { data } = await api.post("/clear-cache");
  return data;
};
