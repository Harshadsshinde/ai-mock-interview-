import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { motion } from "framer-motion";
import api from "../api";
import { useAuth } from "../context/AuthContext";

const roles = [
  "Custom Job Role",
  "Business Analyst",
  "Product Manager",
  "Software Engineer",
  "Marketing Specialist",
  "Customer Service Representative",
  "Sales Representative",
  "Human Resources Specialist",
  "Data Analyst",
  "UX/UI Designer",
  "QA Engineer",
];

const LandingPage = () => {
  const [selectedRole, setSelectedRole] = useState(null);
  const [customRole, setCustomRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [questionCount, setQuestionCount] = useState(10);
  const [resume, setResume] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [guestUserId] = useState(() => localStorage.getItem("guestUserId") || crypto.randomUUID());
  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id || guestUserId;

  const activeRole = selectedRole === "Custom Job Role" ? customRole.trim() : selectedRole;

  const handleResumeUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      toast.error("Please upload a PDF resume.");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("resume", file);
    localStorage.setItem("guestUserId", userId);
    formData.append("userId", userId);

    try {
      const response = await api.post("/upload-resume", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (response.data.resume?.filePath) {
        setResume(response.data.resume.filePath);
        toast.success("Resume uploaded successfully.");
      }
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to upload resume. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const generateQuestions = async () => {
    const count = Number(questionCount);

    if (!resume && !activeRole) {
      toast.error("Select a role or upload your resume first.");
      return;
    }

    if (!resume && !jobDescription.trim()) {
      toast.error("Add a short job description for better questions.");
      return;
    }

    if (!Number.isFinite(count) || count < 1) {
      toast.error("Question count must be at least 1.");
      return;
    }

    try {
      setGenerating(true);
      localStorage.setItem("guestUserId", guestUserId);
      const response = await api.post("/get-questions", {
        role: resume && !activeRole ? "Resume-Based" : activeRole,
        userId,
        description: jobDescription,
        questionCount: count,
      });

      if (response.data.questions?.length) {
        navigate("/interview", {
          state: {
            role: resume && !activeRole ? "Resume-Based Position" : activeRole,
            description: resume && !jobDescription ? "Based on uploaded resume" : jobDescription,
            questions: response.data.questions,
            questionCount: count,
            userId,
            resume,
          },
        });
      } else {
        toast.error("No questions were generated. Try a smaller count or more context.");
      }
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to generate interview questions.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 pt-32 pb-16">
      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <motion.div
          className="flex flex-col justify-center"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-teal-600">Practice with feedback</p>
          <h1 className="text-5xl font-extrabold tracking-tight text-gray-950 md:text-6xl">AI Interview Coach</h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-gray-600">
            Generate a custom interview, answer each question, get scored feedback, and save the full session to your history dashboard.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-3 text-center">
            {["Custom count", "Resume aware", "Saved scores"].map((item) => (
              <div key={item} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                <p className="text-sm font-bold text-gray-800">{item}</p>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.section
          className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.45, delay: 0.1 }}
        >
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-gray-950">Build Your Interview</h2>
            <p className="mt-1 text-gray-600">Choose a role, add context, and decide how many questions you want.</p>
          </div>

          <div className="space-y-6">
            <div>
              <label className="mb-3 block text-sm font-bold text-gray-700">Target role</label>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {roles.map((role) => (
                  <button
                    key={role}
                    type="button"
                    className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                      selectedRole === role
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : "border-gray-200 bg-white text-gray-700 hover:border-indigo-200"
                    }`}
                    onClick={() => setSelectedRole(role)}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            {selectedRole === "Custom Job Role" && (
              <div>
                <label className="mb-2 block text-sm font-bold text-gray-700">Custom role name</label>
                <input
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                  placeholder="Example: MERN Stack Developer"
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value)}
                />
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">Job description</label>
              <textarea
                className="min-h-[130px] w-full rounded-xl border border-gray-200 px-4 py-3 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                placeholder="Paste responsibilities, required skills, seniority, tech stack, or company expectations."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-[180px_1fr]">
              <div>
                <label className="mb-2 block text-sm font-bold text-gray-700">Questions</label>
                <input
                  type="number"
                  min="1"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(e.target.value)}
                />
              </div>

              <label className={`block cursor-pointer rounded-xl border border-dashed px-4 py-3 transition ${resume ? "border-teal-400 bg-teal-50" : "border-gray-300 hover:border-indigo-300"}`}>
                <span className="block text-sm font-bold text-gray-800">{resume ? "Resume uploaded" : "Upload resume PDF"}</span>
                <span className="mt-1 block text-sm text-gray-500">Optional, used to personalize questions.</span>
                <input type="file" className="hidden" onChange={handleResumeUpload} accept=".pdf,application/pdf" />
              </label>
            </div>

            {uploading && <p className="text-sm font-semibold text-indigo-600">Analyzing resume...</p>}

            <button
              type="button"
              className={`w-full rounded-xl px-5 py-4 text-lg font-bold text-white shadow-sm transition ${
                generating || uploading ? "bg-gray-400" : "bg-gray-900 hover:bg-gray-800"
              }`}
              onClick={generateQuestions}
              disabled={generating || uploading}
            >
              {generating ? "Generating questions..." : "Start Interview"}
            </button>
          </div>
        </motion.section>
      </section>
    </main>
  );
};

export default LandingPage;
