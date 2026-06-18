import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../api";
import { useAuth } from "../context/AuthContext";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await api.post("/api/auth/login", { email, password });
      login(response.data.token, response.data.user);
      navigate("/");
    } catch (error) {
      setError(error.response?.data?.msg || "Failed to log in");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 pt-32 pb-16">
      <section className="mx-auto grid max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm md:grid-cols-[0.9fr_1.1fr]">
        <div className="bg-gray-950 p-8 text-white md:p-10">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-teal-300">Welcome back</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight">Continue improving your interview score.</h1>
          <p className="mt-5 leading-8 text-gray-300">
            Sign in to keep your session history, recommendations, and score trends in one place.
          </p>
          <div className="mt-8 grid gap-3">
            {["Saved interview sessions", "Answer-by-answer scoring", "Personal recommendations"].map((item) => (
              <div key={item} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold">
                {item}
              </div>
            ))}
          </div>
        </div>

        <motion.div className="p-8 md:p-10" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <h2 className="text-3xl font-extrabold text-gray-950">Sign In</h2>
          <p className="mt-2 text-gray-600">Use the account you created for InterviewAI.</p>

          <form onSubmit={handleLogin} className="mt-8 space-y-5">
            {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">Email address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-gray-700">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl bg-gray-900 px-5 py-4 text-lg font-bold text-white transition hover:bg-gray-800 disabled:bg-gray-400"
            >
              {isLoading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-6 text-center text-gray-600">
            New here? <Link to="/register" className="font-bold text-indigo-600 hover:text-indigo-700">Create an account</Link>
          </p>
        </motion.div>
      </section>
    </main>
  );
};

export default Login;
