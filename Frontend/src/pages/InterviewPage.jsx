import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { motion } from "framer-motion";
import api from "../api";
import { useAuth } from "../context/AuthContext";

const scoreLabels = [
  ["structure", "Structure"],
  ["relevance", "Relevance"],
  ["technicalDepth", "Technical Depth"],
  ["clarity", "Clarity"],
  ["confidence", "Confidence"],
];

const ScorePill = ({ label, value }) => (
  <div className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm">
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs font-bold uppercase tracking-wide text-gray-500">{label}</span>
      <span className="text-lg font-extrabold text-gray-950">{value || 0}/10</span>
    </div>
    <div className="mt-2 h-2 rounded-full bg-gray-200">
      <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-500" style={{ width: `${Math.min((value || 0) * 10, 100)}%` }} />
    </div>
  </div>
);

const InterviewPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { role, description, questions: initialQuestions, questionCount, resume, userId: stateUserId } = location.state || {};
  const [guestUserId] = useState(() => localStorage.getItem("guestUserId") || crypto.randomUUID());
  const userId = user?.id || stateUserId || guestUserId;

  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [exampleAnswer, setExampleAnswer] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [scores, setScores] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [questions, setQuestions] = useState(initialQuestions || []);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [interviewData, setInterviewData] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [recognitionStatus, setRecognitionStatus] = useState("Click to start speaking");
  const recognitionRef = useRef(null);
  const finalTranscriptRef = useRef("");

  useEffect(() => {
    if (!initialQuestions?.length && role) {
      api
        .post("/get-questions", {
          role,
          description,
          questionCount: questionCount || 10,
          userId,
        })
        .then((response) => setQuestions(response.data.questions || []))
        .catch(() => toast.error("Error fetching questions."));
    }
  }, [role, description, initialQuestions, questionCount, userId]);

  useEffect(() => {
    if (questions.length > 0) {
      handleTextToSpeech(questions[questionIndex]);
    }

    return () => window.speechSynthesis.cancel();
  }, [questionIndex, questions]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setRecognitionStatus("Speech recognition is not supported in this browser");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let interimTranscript = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (finalTranscript) {
        finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalTranscript}`.trim();
      }

      setAnswer(`${finalTranscriptRef.current} ${interimTranscript}`.trim());
    };

    recognition.onerror = (event) => {
      setRecognitionStatus(`Microphone error: ${event.error}`);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      setRecognitionStatus("Click to start speaking");
    };

    recognitionRef.current = recognition;

    return () => recognition.stop();
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      toast.error("Speech recognition is not available in this browser.");
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      setRecognitionStatus("Click to start speaking");
      return;
    }

    finalTranscriptRef.current = answer;
    recognitionRef.current.start();
    setIsListening(true);
    setRecognitionStatus("Listening...");
  };

  const handleTextToSpeech = (text) => {
    if (!text) return;
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.rate = 1;
    speech.onstart = () => setIsSpeaking(true);
    speech.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(speech);
  };

  const submitAnswer = async () => {
    if (questions.length === 0 || !answer.trim()) return;

    try {
      setIsSubmitting(true);
      const response = await api.post("/submit-answer", {
        answers: [answer],
        questions: [questions[questionIndex]],
      });

      const result = response.data?.results?.[0] || {};
      const nextEntry = {
        question: questions[questionIndex],
        answer,
        feedback: result.feedback || "No feedback available.",
        example: result.exampleAnswer || "No sample response available.",
        recommendation: result.recommendation || "Use the STAR format and add one measurable result.",
        scores: result.scores || null,
      };

      setFeedback(nextEntry.feedback);
      setExampleAnswer(nextEntry.example);
      setRecommendation(nextEntry.recommendation);
      setScores(nextEntry.scores);
      setInterviewData((prev) => [...prev, nextEntry]);
      setShowFeedback(true);
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to get feedback from AI server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const finishInterview = (data = interviewData) => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
    }

    navigate("/generate-review", {
      state: {
        role,
        description,
        interviewData: data,
        userId,
        resume,
      },
    });
  };

  const handleNextQuestion = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    if (questionIndex < questions.length - 1) {
      setQuestionIndex((prev) => prev + 1);
    } else {
      finishInterview();
    }

    finalTranscriptRef.current = "";
    setAnswer("");
    setFeedback("");
    setExampleAnswer("");
    setRecommendation("");
    setScores(null);
    setShowFeedback(false);
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 pt-32 pb-16">
      <section className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-gray-950">Interview Session</h1>
            <p className="mt-2 text-gray-600">{role || "Practice Interview"}</p>
          </div>
          <button
            className="rounded-xl border border-gray-200 bg-white px-5 py-3 font-semibold text-gray-800 shadow-sm hover:bg-gray-50"
            onClick={() => finishInterview()}
            disabled={interviewData.length === 0}
          >
            Finish & Review
          </button>
        </div>

        <motion.div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          {questions.length > 0 ? (
            <div className="space-y-6">
              <div className="flex flex-col gap-4 rounded-xl bg-indigo-50 p-4 md:flex-row md:items-center md:justify-between">
                <span className="font-bold text-indigo-800">
                  Question {questionIndex + 1} of {questions.length}
                </span>
                <button
                  className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:bg-indigo-200"
                  onClick={() => handleTextToSpeech(questions[questionIndex])}
                  disabled={isSpeaking}
                >
                  {isSpeaking ? "Speaking..." : "Read Question"}
                </button>
              </div>

              <div className="rounded-xl border-l-4 border-indigo-500 bg-gray-50 p-5">
                <p className="text-lg font-semibold leading-8 text-gray-900">{questions[questionIndex]}</p>
              </div>

              <textarea
                className="min-h-[180px] w-full rounded-xl border border-gray-200 p-4 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                placeholder="Type your answer here or use the microphone."
                value={answer}
                onChange={(e) => {
                  finalTranscriptRef.current = e.target.value;
                  setAnswer(e.target.value);
                }}
              />

              <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr]">
                <button
                  onClick={toggleListening}
                  className={`rounded-xl px-5 py-4 font-bold text-white transition ${isListening ? "bg-red-600 hover:bg-red-700" : "bg-indigo-600 hover:bg-indigo-700"}`}
                >
                  {isListening ? "Stop Recording" : "Speak Your Answer"}
                </button>
                <button
                  className="rounded-xl border border-gray-200 bg-white px-5 py-4 font-bold text-gray-700 hover:bg-gray-50"
                  onClick={() => {
                    finalTranscriptRef.current = "";
                    setAnswer("");
                  }}
                  disabled={!answer}
                >
                  Clear Answer
                </button>
              </div>
              <p className="text-sm text-gray-500">{recognitionStatus}</p>

              {!showFeedback ? (
                <button
                  className={`w-full rounded-xl px-5 py-4 text-lg font-bold text-white transition ${
                    !answer.trim() || isSubmitting ? "bg-gray-400" : "bg-gray-900 hover:bg-gray-800"
                  }`}
                  onClick={submitAnswer}
                  disabled={!answer.trim() || isSubmitting}
                >
                  {isSubmitting ? "Analyzing answer..." : "Submit Answer & Get Score"}
                </button>
              ) : (
                <div className="space-y-5">
                  {scores && (
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-xl font-bold text-gray-950">Score Breakdown</h2>
                        <span className="rounded-full bg-gray-900 px-4 py-2 text-sm font-bold text-white">Overall {scores.overall || 0}/10</span>
                      </div>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
                        {scoreLabels.map(([key, label]) => (
                          <ScorePill key={key} label={label} value={scores[key]} />
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl bg-blue-50 p-5">
                    <h3 className="mb-2 text-lg font-bold text-blue-900">Feedback</h3>
                    <p className="whitespace-pre-line text-gray-800">{feedback}</p>
                  </div>

                  <div className="rounded-xl bg-teal-50 p-5">
                    <h3 className="mb-2 text-lg font-bold text-teal-900">Suggested Answer</h3>
                    <p className="whitespace-pre-line text-gray-800">{exampleAnswer}</p>
                  </div>

                  <div className="rounded-xl bg-amber-50 p-5">
                    <h3 className="mb-2 text-lg font-bold text-amber-900">Recommendation</h3>
                    <p className="text-gray-800">{recommendation}</p>
                  </div>

                  <button
                    className="w-full rounded-xl bg-gray-900 px-5 py-4 text-lg font-bold text-white hover:bg-gray-800"
                    onClick={handleNextQuestion}
                  >
                    {questionIndex < questions.length - 1 ? "Next Question" : "Complete Interview"}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center">
              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
              <p className="mt-4 text-lg font-semibold text-gray-700">Generating your questions...</p>
            </div>
          )}
        </motion.div>
      </section>
    </main>
  );
};

export default InterviewPage;
