import express from "express";
import multer from "multer";
import mongoose from "mongoose";
import cors from "cors";
import path from "path";
import fs from "fs";
import axios from "axios";
import pdfjs from "pdfjs-dist/legacy/build/pdf.js";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import authRoutes from "./routes/auth.js";
import Resume from "./models/Resume.js";
import InterviewSession from "./models/InterviewSession.js";

dotenv.config();

const { getDocument } = pdfjs;
const app = express();
const uploadDir = "./uploads";
const API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;
const PORT = process.env.PORT || 4000;

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
  console.log("'uploads' directory created");
}

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use("/api/auth", authRoutes);

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB connection error:", err.message));

const optionalAuth = (req, res, next) => {
  const authHeader = req.header("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;

  if (!token || !process.env.JWT_SECRET) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: decoded.id || decoded.user?.id, ...decoded };
  } catch (error) {
    req.user = null;
  }

  next();
};

const getRequestUserId = (req) => req.user?.id || req.body.userId || req.query.userId || "guest";

const requireGeminiKey = () => {
  if (!API_KEY) {
    const error = new Error("GEMINI_API_KEY is not configured");
    error.status = 500;
    throw error;
  }
};

const normalizeScore = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(10, Math.round(number)));
};

const buildFallbackScores = (answer = "") => {
  const wordCount = answer.trim().split(/\s+/).filter(Boolean).length;
  const hasStructure = /\b(first|second|finally|result|because|therefore|situation|task|action)\b/i.test(answer);
  const hasEvidence = /\d|percent|%|increased|reduced|improved|saved|built|created|led/i.test(answer);
  const base = wordCount > 90 ? 7 : wordCount > 45 ? 6 : wordCount > 15 ? 5 : 3;

  return {
    structure: normalizeScore(base + (hasStructure ? 1 : 0)),
    relevance: normalizeScore(base),
    technicalDepth: normalizeScore(base + (hasEvidence ? 1 : 0)),
    clarity: normalizeScore(wordCount > 140 ? base - 1 : base + 1),
    confidence: normalizeScore(base),
  };
};

const withOverallScore = (scores) => {
  const completeScores = {
    structure: normalizeScore(scores?.structure),
    relevance: normalizeScore(scores?.relevance),
    technicalDepth: normalizeScore(scores?.technicalDepth),
    clarity: normalizeScore(scores?.clarity),
    confidence: normalizeScore(scores?.confidence),
  };
  const average = Object.values(completeScores).reduce((sum, score) => sum + score, 0) / 5;
  return { ...completeScores, overall: Math.round(average * 10) / 10 };
};

const extractJsonObject = (text = "") => {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    return JSON.parse(match[0]);
  } catch (error) {
    return null;
  }
};

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["application/pdf"];
    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("Only PDF resumes are supported right now"));
    }
    cb(null, true);
  },
});

async function extractTextFromPDF(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      console.warn(`File not found: ${filePath}`);
      return "";
    }

    const dataBuffer = fs.readFileSync(filePath);
    const pdf = await getDocument({ data: new Uint8Array(dataBuffer) }).promise;
    let extractedText = "";

    for (let i = 1; i <= pdf.numPages; i += 1) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      extractedText += `${textContent.items.map((item) => item.str).join(" ")}\n`;
    }

    return extractedText;
  } catch (error) {
    console.error("PDF parsing error:", error.message);
    return "PDF Parsing Failed";
  }
}

app.post("/upload-resume", optionalAuth, upload.single("resume"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const filePath = path.join(uploadDir, req.file.filename);
    const userId = getRequestUserId(req);
    const extractedText = await extractTextFromPDF(filePath);
    const newResume = new Resume({ userId, filePath, extractedText });
    await newResume.save();

    res.json({ message: "Resume processed successfully", resume: newResume });
  } catch (error) {
    console.error("Upload error:", error.message);
    res.status(500).json({ error: error.message || "Failed to upload resume" });
  }
});

app.post("/get-questions", optionalAuth, async (req, res) => {
  try {
    requireGeminiKey();

    const { role, description } = req.body;
    const requestedCount = Number.parseInt(req.body.questionCount, 10);
    const questionCount = Number.isFinite(requestedCount) && requestedCount > 0 ? requestedCount : 10;
    const userId = getRequestUserId(req);

    if (!role) return res.status(400).json({ error: "Role is required" });

    const resumeData = await Resume.findOne({ userId }).sort({ uploadedAt: -1 });
    const resumeText = resumeData?.extractedText || "";
    const contextBlocks = [
      `Target role: ${role}`,
      description ? `Job description: ${description}` : "",
      resumeText ? `Resume text: ${resumeText}` : "",
    ].filter(Boolean);

    const prompt = `Generate exactly ${questionCount} concise interview questions.
Use this candidate context:
${contextBlocks.join("\n\n")}

Return ONLY the questions, one question per line. Do not include numbering, bullets, introductions, or closing text.`;

    const response = await axios.post(GEMINI_URL, {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const questions = rawText
      .split("\n")
      .map((q) => q.replace(/^\d+[\.)]\s*|^[-*]\s*/, "").replace(/\*\*/g, "").trim())
      .filter((q) => q.length > 8)
      .slice(0, questionCount);

    res.json({ success: true, questions });
  } catch (error) {
    console.error("Question generation error:", error?.response?.data || error.message);
    const fallbackCount = Math.max(1, Number.parseInt(req.body.questionCount, 10) || 10);
    const mockQuestions = Array.from({ length: fallbackCount }, (_, index) => {
      const templates = [
        "Can you describe a challenging project you worked on and how you handled it?",
        "How do you approach learning a new tool or technology for a role?",
        "Tell me about a time you received difficult feedback and improved from it.",
        "How do you prioritize tasks when multiple deadlines compete?",
        "What strengths would help you succeed in this position?",
      ];
      return templates[index % templates.length];
    });
    res.json({ success: true, questions: mockQuestions, fallback: true });
  }
});

app.post("/submit-answer", async (req, res) => {
  try {
    requireGeminiKey();

    const { answers, questions } = req.body;

    if (!answers?.length || !questions?.length || answers.length !== questions.length) {
      return res.status(400).json({ error: "Invalid Q&A format" });
    }

    const results = await Promise.all(
      answers.map(async (answer, index) => {
        const question = questions[index];
        const fallbackScores = withOverallScore(buildFallbackScores(answer));

        try {
          const aiPrompt = `Evaluate this interview answer.
Question: ${question}
Answer: ${answer}

Return valid JSON only with this shape:
{
  "feedback": "specific feedback under 90 words",
  "exampleAnswer": "strong sample answer under 90 words",
  "recommendation": "one practical improvement recommendation",
  "scores": {
    "structure": 0-10,
    "relevance": 0-10,
    "technicalDepth": 0-10,
    "clarity": 0-10,
    "confidence": 0-10
  }
}`;

          const response = await axios.post(GEMINI_URL, {
            contents: [{ role: "user", parts: [{ text: aiPrompt }] }],
          });

          const responseText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const parsed = extractJsonObject(responseText);
          const scores = withOverallScore(parsed?.scores || fallbackScores);

          return {
            question,
            answer,
            feedback: parsed?.feedback || "Good start. Add clearer structure, stronger specifics, and measurable results.",
            exampleAnswer: parsed?.exampleAnswer || "A strong answer briefly explains the situation, the action you took, and the measurable outcome.",
            recommendation: parsed?.recommendation || "Use the STAR format and include one concrete result.",
            scores,
          };
        } catch (error) {
          console.error(`Error processing answer ${index + 1}:`, error?.response?.data || error.message);
          return {
            question,
            answer,
            feedback: "AI feedback is temporarily unavailable. Structure the answer with context, action, and result.",
            exampleAnswer: "A strong response names the challenge, explains your action, and closes with a clear result.",
            recommendation: "Use the STAR format and add one measurable outcome.",
            scores: fallbackScores,
          };
        }
      })
    );

    res.json({ results });
  } catch (error) {
    console.error("Submit answer error:", error.message);
    res.status(error.status || 500).json({ error: "Failed to process answers" });
  }
});

app.post("/generate-review", optionalAuth, async (req, res) => {
  try {
    const { interviewData = [], role, description, resume } = req.body;

    if (!interviewData.length) {
      return res.status(400).json({ error: "No interview data provided" });
    }

    requireGeminiKey();

    const averageScore =
      Math.round(
        (interviewData.reduce((sum, item) => sum + Number(item.scores?.overall || 0), 0) / interviewData.length) * 10
      ) / 10;
    const recommendations = interviewData
      .map((item) => item.recommendation)
      .filter(Boolean)
      .slice(0, 6);

    const prompt = `Analyze these interview responses for a ${role || "target"} position:
${interviewData
  .map(
    (item, index) => `
Question ${index + 1}: ${item.question}
Answer: ${item.answer}
Feedback: ${item.feedback}
Score: ${item.scores?.overall || "N/A"}/10`
  )
  .join("\n")}

Provide a concise review under 400 words covering strengths, improvement areas, technical depth, communication, and final recommendations.`;

    const response = await axios.post(GEMINI_URL, {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    });

    const feedback = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const session = await InterviewSession.create({
      userId: getRequestUserId(req),
      role,
      description,
      resume,
      overallFeedback: feedback,
      averageScore,
      recommendations,
      answers: interviewData,
    });

    res.json({ feedback, session });
  } catch (error) {
    console.error("Review generation error:", error?.response?.data || error.message);
    const { interviewData = [], role, description, resume } = req.body;
    const averageScore = interviewData.length
      ? Math.round(
          (interviewData.reduce((sum, item) => sum + Number(item.scores?.overall || 0), 0) / interviewData.length) * 10
        ) / 10
      : 0;
    const fallbackFeedback =
      "Your interview has been completed. A detailed AI review could not be generated, but your individual answer feedback and scores are saved.";

    let session = null;
    if (interviewData.length) {
      session = await InterviewSession.create({
        userId: getRequestUserId(req),
        role,
        description,
        resume,
        overallFeedback: fallbackFeedback,
        averageScore,
        recommendations: interviewData.map((item) => item.recommendation).filter(Boolean).slice(0, 6),
        answers: interviewData,
      });
    }

    res.json({ feedback: fallbackFeedback, session, fallback: true });
  }
});

app.get("/interview-sessions", optionalAuth, async (req, res) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ error: "Sign in to view interview history" });
    }

    const userId = getRequestUserId(req);
    const sessions = await InterviewSession.find({ userId }).sort({ createdAt: -1 }).limit(50);
    res.json({ sessions });
  } catch (error) {
    console.error("History fetch error:", error.message);
    res.status(500).json({ error: "Failed to fetch interview history" });
  }
});

app.use((error, req, res, next) => {
  if (error) {
    return res.status(400).json({ error: error.message || "Request failed" });
  }
  next();
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
