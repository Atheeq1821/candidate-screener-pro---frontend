import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Pie, PieChart, PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronDown, ChevronUp, Moon, Sun } from "lucide-react";

import { askChat, clearCache, createJob, getRun, listJobs, processCandidate, updateJob } from "@/lib/api";
import { ChatMessage, JobSpec } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToastItem, ToastStack } from "@/components/ui/toast";

type JobForm = Omit<JobSpec, "id" | "created_at" | "updated_at">;

const emptyJobForm: JobForm = {
  role_name: "",
  experience_needed: "",
  immediate_joiner: 0,
  skills_required: [],
  job_description: ""
};

export function App() {
  const queryClient = useQueryClient();
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobForm, setJobForm] = useState<JobForm>(emptyJobForm);
  const [skillsInputText, setSkillsInputText] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [runId, setRunId] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [chatCollapsed, setChatCollapsed] = useState(false);
  const [formErrors, setFormErrors] = useState<{ resume?: string; job?: string; linkedin?: string; role?: string; jobdesc?: string }>({});
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const jobsQuery = useQuery({ queryKey: ["jobs"], queryFn: listJobs });
  const runQuery = useQuery({
    queryKey: ["run", runId],
    queryFn: () => getRun(runId),
    enabled: Boolean(runId),
    refetchInterval: (query) => (query.state.data?.status === "completed" || query.state.data?.status === "failed" ? false : 2000)
  });

  const jobMutation = useMutation({
    mutationFn: async () => {
      if (editingJobId) {
        return updateJob(editingJobId, jobForm);
      }
      return createJob(jobForm);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      setJobModalOpen(false);
      setEditingJobId(null);
      setJobForm(emptyJobForm);
      setSkillsInputText("");
      pushToast("success", editingJobId ? "Job updated" : "Job created", "Saved successfully.");
    },
    onError: (error: Error) => {
      pushToast("error", "Job save failed", error.message);
    }
  });

  const processMutation = useMutation({
    mutationFn: async () => {
      if (!resumeFile) throw new Error("Resume file is required");
      if (!selectedJobId) throw new Error("Select a job");
      const formData = new FormData();
      formData.append("resume", resumeFile);
      formData.append("job_id", selectedJobId);
      if (linkedinUrl.trim()) formData.append("linkedin_url", linkedinUrl.trim());
      return processCandidate(formData);
    },
    onSuccess: (data) => {
      setRunId(data.run_id);
      setChat([]);
      pushToast("success", "Candidate submitted", `Run ID: ${data.run_id}`);
    },
    onError: (error: Error) => {
      pushToast("error", "Processing failed", error.message);
    }
  });

  const chatMutation = useMutation({
    mutationFn: async (question: string) => askChat(runId, question),
    onSuccess: (data, question) => {
      setChat((prev) => [...prev, { role: "user", content: question }, { role: "assistant", content: data.answer, evidence: data.evidence }]);
      setChatInput("");
      setChatCollapsed(false);
    },
    onError: (error: Error) => {
      pushToast("error", "Chat failed", error.message);
    }
  });

  const clearCacheMutation = useMutation({
    mutationFn: clearCache,
    onSuccess: () => {
      pushToast("success", "Cache Cleared", "Backend data cache successfully erased.");
    },
    onError: (error: Error) => {
      pushToast("error", "Failed to clear cache", error.message);
    }
  });

  const pushToast = (variant: ToastItem["variant"], title: string, message?: string) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, title, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3500);
  };

  const closeToast = (id: string) => setToasts((prev) => prev.filter((toast) => toast.id !== id));

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    const preferred = stored === "dark" || stored === "light" ? stored : "light";
    setTheme(preferred);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
    localStorage.setItem("theme", theme);
  }, [theme]);

  const runData = runQuery.data;
  const fit = runData?.fit_result;
  const scoreBars = useMemo(
    () =>
      fit
        ? [
            { name: "Overall", value: fit.overall_score },
            { name: "Skills", value: fit.skills_fit_score },
            { name: "Experience", value: fit.experience_fit_score },
            { name: "Joiner", value: fit.joiner_fit_score }
          ]
        : [],
    [fit]
  );

  const skillPie = useMemo(() => {
    if (!fit) return [];
    return [
      { name: "Matched", value: fit.skills_fit_score },
      { name: "Missing", value: Math.max(0, 100 - fit.skills_fit_score) }
    ];
  }, [fit]);

  const radarData = useMemo(() => {
    if (!fit) return [];
    return [
      { metric: "Overall", value: fit.overall_score },
      { metric: "Skills", value: fit.skills_fit_score },
      { metric: "Experience", value: fit.experience_fit_score },
      { metric: "Joiner", value: fit.joiner_fit_score }
    ];
  }, [fit]);

  const editJob = (job: JobSpec) => {
    setEditingJobId(job.id);
    setJobForm({
      role_name: job.role_name,
      experience_needed: job.experience_needed,
      immediate_joiner: job.immediate_joiner,
      skills_required: job.skills_required,
      job_description: job.job_description
    });
    setSkillsInputText(job.skills_required.join(", "));
    setJobModalOpen(true);
  };

  const validateCandidateForm = () => {
    const errors: { resume?: string; job?: string; linkedin?: string } = {};
    if (!resumeFile) errors.resume = "Resume file is required.";
    if (!selectedJobId) errors.job = "Please select a job.";
    if (linkedinUrl.trim() && !/^https:\/\/(www\.)?linkedin\.com\/(in|pub)\//i.test(linkedinUrl.trim())) {
      errors.linkedin = "LinkedIn URL should start with linkedin.com/in or linkedin.com/pub.";
    }
    setFormErrors((prev) => ({ ...prev, ...errors }));
    return Object.keys(errors).length === 0;
  };

  const validateJobForm = () => {
    const errors: { role?: string; jobdesc?: string } = {};
    if (!jobForm.role_name.trim()) errors.role = "Role name is required.";
    if (!jobForm.job_description.trim()) errors.jobdesc = "Job description is required.";
    setFormErrors((prev) => ({ ...prev, ...errors }));
    return Object.keys(errors).length === 0;
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-40 dark:bg-slate-950">
      <ToastStack items={toasts} onClose={closeToast} />
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-semibold dark:text-slate-100">Candidate Screening Studio</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">Vectorless RAG screening with role-fit analytics</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
              aria-label="Toggle theme"
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </Button>
            <Button
              variant="outline"
              onClick={() => clearCacheMutation.mutate()}
              disabled={clearCacheMutation.isPending}
            >
              {clearCacheMutation.isPending ? "Clearing..." : "Clear Cache"}
            </Button>
            <Button onClick={() => {
              setEditingJobId(null);
              setJobForm(emptyJobForm);
              setSkillsInputText("");
              setJobModalOpen(true);
            }}>Job Creation</Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 px-6 py-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Candidate Intake</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 dark:text-slate-100">
            <div>
              <label className="mb-2 block text-sm font-medium">Resume (PDF)</label>
              <Input type="file" accept=".pdf" onChange={(e) => setResumeFile(e.target.files?.[0] || null)} />
              {formErrors.resume ? <p className="mt-1 text-xs text-red-600">{formErrors.resume}</p> : null}
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">LinkedIn URL (Optional)</label>
              <Input placeholder="https://www.linkedin.com/in/..." value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} />
              {formErrors.linkedin ? <p className="mt-1 text-xs text-red-600">{formErrors.linkedin}</p> : null}
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">Select Job</label>
              <Select
                value={selectedJobId}
                onChange={setSelectedJobId}
                options={(jobsQuery.data || []).map((job) => ({ label: job.role_name, value: job.id }))}
                placeholder="Choose a saved role"
              />
              {formErrors.job ? <p className="mt-1 text-xs text-red-600">{formErrors.job}</p> : null}
            </div>
            <Button
              className="w-full"
              onClick={() => {
                if (!validateCandidateForm()) return;
                setRunId("");
                setChat([]);
                processMutation.mutate();
              }}
              disabled={processMutation.isPending}
            >
              {processMutation.isPending ? "Processing..." : "Process Candidate"}
            </Button>
            {processMutation.isPending ? <p className="text-xs text-slate-500">Parsing resume, fetching LinkedIn, and calculating fit...</p> : null}
            {runData && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200">
                <div>Status: {runData.status}</div>
                {runData.error && <div className="mt-1 text-red-600">{runData.error}</div>}
                {runData.status === "failed" ? (
                  <div className="mt-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (!validateCandidateForm()) return;
                        setRunId("");
                        setChat([]);
                        processMutation.mutate();
                      }}
                    >
                      Retry Processing
                    </Button>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Saved Jobs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(jobsQuery.data || []).map((job) => (
                <div key={job.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900/50">
                  <div>
                    <div className="font-medium dark:text-slate-100">{job.role_name}</div>
                    <div className="text-sm text-slate-600 dark:text-slate-300">{job.experience_needed} | Immediate Joiner: {job.immediate_joiner === 0 ? "Yes" : "No"}</div>
                  </div>
                  <Button variant="outline" onClick={() => editJob(job)}>
                    Edit
                  </Button>
                </div>
              ))}
              {jobsQuery.isFetching ? <p className="text-xs text-slate-500">Refreshing jobs...</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Analytics Dashboard</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {fit ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-4">
                    {scoreBars.map((item) => (
                      <div key={item.name} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-900/60">
                        <div className="text-xs text-slate-500 dark:text-slate-400">{item.name}</div>
                        <div className="text-xl font-semibold dark:text-slate-100">{item.value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="h-64 rounded-xl border border-slate-200 p-2 dark:border-slate-700 dark:bg-slate-900/60">
                      <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Score Breakdown
                      </div>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={scoreBars} margin={{ top: 20, right: 12, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.95} />
                              <stop offset="100%" stopColor="#2563eb" stopOpacity={0.75} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                          <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} axisLine={false} />
                          <YAxis domain={[0, 110]} />
                          <Tooltip
                            contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 12, color: "#e2e8f0" }}
                            cursor={{ fill: "rgba(96,165,250,0.08)" }}
                            formatter={(value: number) => [`${value}`, "Score"]}
                            labelStyle={{ color: "#cbd5e1" }}
                            itemStyle={{ color: "#e2e8f0" }}
                          />
                          <Bar dataKey="value" fill="url(#scoreGradient)" radius={[8, 8, 0, 0]}>
                            <LabelList dataKey="value" position="top" offset={6} fill="#94a3b8" fontSize={11} />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="h-64 rounded-xl border border-slate-200 p-2 dark:border-slate-700 dark:bg-slate-900/60">
                      <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Skill Coverage
                      </div>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={skillPie} dataKey="value" nameKey="name" outerRadius={90} innerRadius={56} strokeWidth={0}>
                            <Cell fill="#22c55e" />
                            <Cell fill="#f59e0b" />
                          </Pie>
                          <Tooltip
                            contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 12, color: "#e2e8f0" }}
                            formatter={(value: number, name: string) => [`${value}`, name]}
                            labelStyle={{ color: "#cbd5e1" }}
                            itemStyle={{ color: "#e2e8f0" }}
                          />
                          <Legend verticalAlign="bottom" height={30} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="h-72 rounded-xl border border-slate-200 p-2 dark:border-slate-700 dark:bg-slate-900/60">
                    <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Fit Shape Radar
                    </div>
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                        <PolarGrid stroke="rgba(148,163,184,0.35)" />
                        <PolarAngleAxis dataKey="metric" tick={{ fill: "#94a3b8", fontSize: 12 }} />
                        <Radar name="Fit" dataKey="value" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.28} />
                        <Tooltip
                          contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 12, color: "#e2e8f0" }}
                          formatter={(value: number) => [`${value}`, "Fit Score"]}
                          labelStyle={{ color: "#cbd5e1" }}
                          itemStyle={{ color: "#e2e8f0" }}
                        />
                        <Legend verticalAlign="bottom" />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/60">
                    <h4 className="mb-3 font-semibold dark:text-slate-100">Skill Alignment Matrix</h4>
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
                        <div className="mb-2 text-sm font-semibold text-emerald-800 dark:text-emerald-200">Aligned Skills</div>
                        {fit.matched_skills && fit.matched_skills.length > 0 ? (
                          <ul className="space-y-1 text-sm text-emerald-900 dark:text-emerald-200">
                            {fit.matched_skills.map((skill, idx) => (
                              <li key={`${skill}-${idx}`} className="flex items-center gap-2">
                                <span aria-hidden>✔</span>
                                <span>{skill}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-emerald-700 dark:text-emerald-300">No strong aligned skills detected.</p>
                        )}
                      </div>
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-900 dark:bg-rose-950/30">
                        <div className="mb-2 text-sm font-semibold text-rose-800 dark:text-rose-200">Not Aligned Skills</div>
                        {fit.missing_skills && fit.missing_skills.length > 0 ? (
                          <ul className="space-y-1 text-sm text-rose-900 dark:text-rose-200">
                            {fit.missing_skills.map((skill, idx) => (
                              <li key={`${skill}-${idx}`} className="flex items-center gap-2">
                                <span aria-hidden>✖</span>
                                <span className="line-through decoration-2 decoration-rose-500/70">{skill}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-rose-700 dark:text-rose-300">No missing required skills.</p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
                      <h4 className="mb-2 font-semibold text-emerald-800">Alignments</h4>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-emerald-900 dark:text-emerald-200">
                        {fit.top_alignments.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
                      <h4 className="mb-2 font-semibold text-amber-800">Gaps</h4>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-amber-900 dark:text-amber-200">
                        {fit.top_gaps.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/60">
                    <h4 className="font-semibold dark:text-slate-100">Notes</h4>
                    <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{fit.notes}</p>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  {processMutation.isPending || runData?.status === "processing"
                    ? "Generating analytics... please wait."
                    : "Process a candidate and select a job to see analytics."}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <div className="fixed bottom-0 left-0 right-0 border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto max-w-7xl px-6 pt-2 pb-3">
          {/* Chat header with collapse toggle */}
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Candidate Chat {chat.length > 0 && `· ${Math.ceil(chat.length / 2)} message${Math.ceil(chat.length / 2) !== 1 ? "s" : ""}`}
            </span>
            <button
              onClick={() => setChatCollapsed((c) => !c)}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label={chatCollapsed ? "Expand chat" : "Collapse chat"}
            >
              {chatCollapsed ? <><ChevronUp size={14} /> Show</>  : <><ChevronDown size={14} /> Hide</>}
            </button>
          </div>

          {/* Collapsible message history */}
          {!chatCollapsed && (
            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
              {chat.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">Ask questions about candidate fit, skills, and role alignment.</p>
              ) : (
                <div className="space-y-3">
                  {chat.map((message, index) => (
                    <div key={index} className={message.role === "user" ? "text-right" : "text-left"}>
                      <div
                        className={`inline-block max-w-3xl rounded-xl px-3 py-2 text-sm ${
                          message.role === "user"
                            ? "bg-slate-900 text-white dark:bg-blue-500"
                            : "bg-white border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {message.content}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Input row — always visible */}
          <div className="mt-2 flex gap-2">
            <Input
              placeholder="Ask anything about candidate alignment with selected job..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && chatInput.trim() && runId) {
                  chatMutation.mutate(chatInput.trim());
                }
              }}
            />
            <Button onClick={() => runId && chatInput.trim() && chatMutation.mutate(chatInput.trim())} disabled={!runId || chatMutation.isPending || runData?.status !== "completed"}>
              {chatMutation.isPending ? "Sending..." : "Send"}
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={jobModalOpen} onClose={() => setJobModalOpen(false)} title={editingJobId ? "Edit Job" : "Create Job"}>
        <div className="space-y-3">
          <Input placeholder="Role Name" value={jobForm.role_name} onChange={(e) => setJobForm((prev) => ({ ...prev, role_name: e.target.value }))} />
          {formErrors.role ? <p className="text-xs text-red-600">{formErrors.role}</p> : null}
          <Input
            placeholder="Experience Needed (e.g. 4+ years)"
            value={jobForm.experience_needed}
            onChange={(e) => setJobForm((prev) => ({ ...prev, experience_needed: e.target.value }))}
          />
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">Immediate Joiner</label>
            <Select
              value={jobForm.immediate_joiner === 0 ? "yes" : "no"}
              onChange={(value) =>
                setJobForm((prev) => ({
                  ...prev,
                  immediate_joiner: value === "yes" ? 0 : 1
                }))
              }
              options={[
                { label: "Yes", value: "yes" },
                { label: "No", value: "no" }
              ]}
              placeholder="Choose yes or no"
            />
          </div>
          <Input
            placeholder="Skills (comma separated)"
            value={skillsInputText}
            onChange={(e) => {
              setSkillsInputText(e.target.value);
              setJobForm((prev) => ({
                ...prev,
                skills_required: e.target.value
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean)
              }));
            }}
          />
          <Textarea
            placeholder="Job Description"
            rows={7}
            value={jobForm.job_description}
            onChange={(e) => setJobForm((prev) => ({ ...prev, job_description: e.target.value }))}
          />
          {formErrors.jobdesc ? <p className="text-xs text-red-600">{formErrors.jobdesc}</p> : null}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setJobModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!validateJobForm()) return;
                jobMutation.mutate();
              }}
              disabled={jobMutation.isPending}
            >
              {jobMutation.isPending ? "Saving..." : editingJobId ? "Save Changes" : "Create Job"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
