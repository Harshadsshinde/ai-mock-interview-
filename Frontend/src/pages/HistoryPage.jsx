import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";

const ScoreBar = ({ label, value }) => (
  <div>
    <div className="mb-1 flex justify-between text-xs font-semibold text-gray-600">
      <span>{label}</span>
      <span>{value || 0}/10</span>
    </div>
    <div className="h-2 rounded-full bg-gray-200">
      <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-500" style={{ width: `${Math.min((value || 0) * 10, 100)}%` }} />
    </div>
  </div>
);

const HistoryPage = () => {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    const loadHistory = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.get("/interview-sessions");
        setSessions(response.data.sessions || []);
      } catch (error) {
        setSessions([]);
      } finally {
        setLoading(false);
      }
    };

    loadHistory();
  }, [user]);

  const stats = useMemo(() => {
    if (!sessions.length) return { total: 0, average: 0, best: 0 };
    const average = sessions.reduce((sum, session) => sum + Number(session.averageScore || 0), 0) / sessions.length;
    const best = Math.max(...sessions.map((session) => Number(session.averageScore || 0)));
    return { total: sessions.length, average: Math.round(average * 10) / 10, best };
  }, [sessions]);

  if (!user) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 pt-32 pb-16">
        <section className="mx-auto max-w-3xl rounded-2xl bg-white p-8 text-center shadow-sm border border-gray-100">
          <h1 className="text-3xl font-bold text-gray-900">Interview History</h1>
          <p className="mt-3 text-gray-600">Sign in to save sessions, scores, feedback, and recommendations.</p>
          <Link to="/login" className="mt-6 inline-flex rounded-xl bg-gray-900 px-6 py-3 font-semibold text-white">
            Sign In
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 pt-32 pb-16">
      <section className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-gray-950">Interview History</h1>
            <p className="mt-2 text-gray-600">Review every saved session, score trend, and recommendation.</p>
          </div>
          <Link to="/" className="rounded-xl bg-gray-900 px-5 py-3 text-center font-semibold text-white shadow-sm hover:bg-gray-800">
            New Interview
          </Link>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            ["Sessions", stats.total],
            ["Average Score", `${stats.average}/10`],
            ["Best Score", `${stats.best}/10`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-gray-500">{label}</p>
              <p className="mt-2 text-3xl font-extrabold text-gray-950">{value}</p>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white p-10 text-center text-gray-600 shadow-sm">Loading history...</div>
        ) : sessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
            <h2 className="text-2xl font-bold text-gray-900">No saved interviews yet</h2>
            <p className="mt-2 text-gray-600">Complete an interview to see feedback and scores here.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {sessions.map((session) => {
              const isExpanded = expandedId === session._id;
              return (
                <motion.article key={session._id} layout className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
                  <button type="button" className="w-full text-left" onClick={() => setExpandedId(isExpanded ? null : session._id)}>
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <h2 className="text-xl font-bold text-gray-950">{session.role || "Interview Practice"}</h2>
                        <p className="mt-1 text-sm text-gray-500">
                          {new Date(session.createdAt).toLocaleString()} - {session.answers?.length || 0} questions
                        </p>
                      </div>
                      <div className="rounded-xl bg-indigo-50 px-4 py-2 text-center">
                        <p className="text-xs font-bold uppercase text-indigo-500">Average</p>
                        <p className="text-2xl font-extrabold text-indigo-700">{session.averageScore || 0}/10</p>
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mt-6 space-y-5 border-t border-gray-100 pt-5">
                      <p className="whitespace-pre-line text-gray-700">{session.overallFeedback}</p>
                      {!!session.recommendations?.length && (
                        <div>
                          <h3 className="mb-2 font-bold text-gray-900">Recommendations</h3>
                          <ul className="space-y-2 text-sm text-gray-700">
                            {session.recommendations.map((item, index) => (
                              <li key={`${item}-${index}`} className="rounded-lg bg-teal-50 px-3 py-2">{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {session.answers?.map((item, index) => (
                        <div key={`${item.question}-${index}`} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                          <p className="font-bold text-gray-900">Q{index + 1}. {item.question}</p>
                          <p className="mt-2 text-sm text-gray-700">{item.feedback}</p>
                          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-5">
                            <ScoreBar label="Structure" value={item.scores?.structure} />
                            <ScoreBar label="Relevance" value={item.scores?.relevance} />
                            <ScoreBar label="Depth" value={item.scores?.technicalDepth} />
                            <ScoreBar label="Clarity" value={item.scores?.clarity} />
                            <ScoreBar label="Confidence" value={item.scores?.confidence} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};

export default HistoryPage;
