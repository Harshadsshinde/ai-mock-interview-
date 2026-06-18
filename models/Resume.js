import mongoose from "mongoose";

const ResumeSchema = new mongoose.Schema({
  userId: { type: String, index: true },
  filePath: String,
  extractedText: String,
  uploadedAt: { type: Date, default: Date.now },
});

export default mongoose.model("Resume", ResumeSchema);
