import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../api";
import { useAuth } from "../context/AuthContext";

const Register = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
    dob: "",
  });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const validateForm = () => {
    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return false;
    }
    if (formData.phone && !/^\d{10}$/.test(formData.phone)) {
      setError("Phone number must contain 10 digits.");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validateForm()) return;

    setIsLoading(true);
    try {
      const response = await api.post("/api/auth/register", formData);
      login(response.data.token, response.data.user);
      navigate("/");
    } catch (error) {
      setError(error.response?.data?.msg || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 pt-32 pb-16">
      <section className="mx-auto grid max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm md:grid-cols-[1fr_0.9fr]">
        <motion.div className="p-8 md:p-10" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-3xl font-extrabold text-gray-950">Create Account</h1>
          <p className="mt-2 text-gray-600">Save your interview feedback, scores, and progress history.</p>

          <form className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2" onSubmit={handleSubmit}>
            {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 md:col-span-2">{error}</div>}

            <InputField label="Full Name" type="text" name="name" value={formData.name} onChange={handleChange} required />
            <InputField label="Email" type="email" name="email" value={formData.email} onChange={handleChange} required />
            <InputField label="Password" type="password" name="password" value={formData.password} onChange={handleChange} required />
            <InputField label="Confirm Password" type="password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} required />
            <InputField label="Phone Number" type="tel" name="phone" value={formData.phone} onChange={handleChange} pattern="[0-9]{10}" />
            <InputField label="Date of Birth" type="date" name="dob" value={formData.dob} onChange={handleChange} max={new Date().toISOString().split("T")[0]} />

            <button
              type="submit"
              className="rounded-xl bg-gray-900 px-5 py-4 text-lg font-bold text-white transition hover:bg-gray-800 disabled:bg-gray-400 md:col-span-2"
              disabled={isLoading}
            >
              {isLoading ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <p className="mt-6 text-center text-gray-600">
            Already have an account? <Link to="/login" className="font-bold text-indigo-600 hover:text-indigo-700">Sign in</Link>
          </p>
        </motion.div>

        <div className="bg-gray-950 p-8 text-white md:p-10">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-teal-300">Your practice archive</p>
          <h2 className="mt-4 text-4xl font-extrabold tracking-tight">Every interview gets saved with scores.</h2>
          <p className="mt-5 leading-8 text-gray-300">
            Build a record of your answers, see where you are improving, and return to recommendations before the real interview.
          </p>
          <div className="mt-8 space-y-3">
            {["Structure", "Relevance", "Technical depth", "Clarity", "Confidence"].map((item) => (
              <div key={item} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold">
                {item} scoring
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};

const InputField = ({ label, type, name, value, onChange, ...props }) => (
  <div>
    <label className="mb-2 block text-sm font-bold text-gray-700">{label}</label>
    <input
      type={type}
      name={name}
      value={value}
      onChange={onChange}
      className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
      {...props}
    />
  </div>
);

export default Register;
