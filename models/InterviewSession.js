import mongoose from "mongoose";

const ScoreSchema = new mongoose.Schema(
  {
    structure: { type: Number, default: 0 },
    relevance: { type: Number, default: 0 },
    technicalDepth: { type: Number, default: 0 },
    clarity: { type: Number, default: 0 },
    confidence: { type: Number, default: 0 },
    overall: { type: Number, default: 0 },
  },
  { _id: false }
);

const InterviewAnswerSchema = new mongoose.Schema(
  {
    question: String,
    answer: String,
    feedback: String,
    example: String,
    recommendation: String,
    scores: { type: ScoreSchema, default: () => ({}) },
  },
  { _id: false }
);

const InterviewSessionSchema = new mongoose.Schema({
  userId: { type: String, index: true },
  role: { type: String, default: "Interview Practice" },
  description: String,
  resume: String,
  overallFeedback: String,
  averageScore: { type: Number, default: 0 },
  recommendations: [String],
  answers: [InterviewAnswerSchema],
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("InterviewSession", InterviewSessionSchema);
