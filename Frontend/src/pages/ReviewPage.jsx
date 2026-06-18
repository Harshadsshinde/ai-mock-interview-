import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "react-hot-toast";
import api from "../api";

const scoreLabels = [
  ["structure", "Structure"],
  ["relevance", "Relevance"],
  ["technicalDepth", "Depth"],
  ["clarity", "Clarity"],
  ["confidence", "Confidence"],
];

const MiniScore = ({ label, value }) => (
  <div>
    <div className="mb-1 flex justify-between text-xs font-bold text-gray-500">
      <span>{label}</span>
      <span>{value || 0}/10</span>
    </div>
    <div className="h-2 rounded-full bg-gray-200">
      <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-500" style={{ width: `${Math.min((value || 0) * 10, 100)}%` }} />
    </div>
  </div>
);

const InterviewReviewPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { role, description, interviewData = [], resume, userId } = location.state || {};
  const [overallFeedback, setOverallFeedback] = useState("");
  const [savedSession, setSavedSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const averageScore = useMemo(() => {
    if (!interviewData.length) return 0;
    const average = interviewData.reduce((sum, item) => sum + Number(item.scores?.overall || 0), 0) / interviewData.length;
    return Math.round(average * 10) / 10;
  }, [interviewData]);

  useEffect(() => {
    const generateOverallFeedback = async () => {
      try {
        const response = await api.post("/generate-review", {
          interviewData,
          role,
          description,
          userId,
          resume,
        });

        setOverallFeedback(response.data.feedback?.replace(/\*+/g, "") || "No overall feedback generated.");
        setSavedSession(response.data.session || null);
      } catch (error) {
        toast.error("Failed to generate overall feedback.");
        setOverallFeedback("The AI model is currently unavailable. Please refer to your individual question feedback below.");
      } finally {
        setLoading(false);
      }
    };

    if (interviewData.length) {
      generateOverallFeedback();
    } else {
      navigate("/");
    }
  }, [interviewData, navigate, role, description, resume]);

  return (
    <main className="min-h-screen bg-slate-50 px-4 pt-32 pb-16">
      <section className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-gray-950">Interview Review</h1>
            <p className="mt-2 text-gray-600">{role || "Practice Interview"}{description ? ` - ${description}` : ""}</p>
          </div>
          <div className="rounded-2xl bg-gray-900 px-6 py-4 text-center text-white shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-gray-300">Average Score</p>
            <p className="text-3xl font-extrabold">{savedSession?.averageScore || averageScore}/10</p>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
            <p className="mt-5 text-lg font-bold text-gray-800">Generating comprehensive evaluation...</p>
          </div>
        ) : (
          <motion.div className="space-y-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
              <h2 className="text-2xl font-bold text-gray-950">Overall Performance Summary</h2>
              <p className="mt-4 whitespace-pre-line leading-8 text-gray-700">{overallFeedback}</p>
              {savedSession && <p className="mt-4 text-sm font-semibold text-teal-700">Saved to your interview history.</p>}
            </div>

            <div className="space-y-5">
              <h2 className="text-2xl font-bold text-gray-950">Detailed Question Feedback</h2>
              {interviewData.map((item, index) => (
                <motion.article
                  key={`${item.question}-${index}`}
                  className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * index }}
                >
                  <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700">Question {index + 1}</span>
                      <h3 className="mt-3 text-xl font-bold text-gray-950">{item.question}</h3>
                    </div>
                    <span className="rounded-xl bg-gray-900 px-4 py-2 text-sm font-bold text-white">{item.scores?.overall || 0}/10</span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
                    {scoreLabels.map(([key, label]) => (
                      <MiniScore key={key} label={label} value={item.scores?.[key]} />
                    ))}
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl bg-gray-50 p-4">
                      <h4 className="font-bold text-gray-900">Your Answer</h4>
                      <p className="mt-2 text-gray-700">{item.answer}</p>
                    </div>
                    <div className="rounded-xl bg-teal-50 p-4">
                      <h4 className="font-bold text-teal-900">Suggested Answer</h4>
                      <p className="mt-2 text-gray-700">{item.example}</p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl bg-blue-50 p-4">
                    <h4 className="font-bold text-blue-900">Feedback</h4>
                    <p className="mt-2 text-gray-800">{item.feedback}</p>
                  </div>
                </motion.article>
              ))}
            </div>

            <div className="flex flex-col gap-4 border-t border-gray-200 pt-6 sm:flex-row">
              <button onClick={() => navigate("/")} className="flex-1 rounded-xl border border-gray-200 bg-white py-4 text-lg font-bold text-gray-800 hover:bg-gray-50">
                New Interview
              </button>
              <button onClick={() => navigate("/history")} className="flex-1 rounded-xl bg-gray-900 py-4 text-lg font-bold text-white hover:bg-gray-800">
                View History Dashboard
              </button>
            </div>
          </motion.div>
        )}
      </section>
    </main>
  );
};

export default InterviewReviewPage;
