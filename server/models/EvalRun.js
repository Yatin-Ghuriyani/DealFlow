import mongoose from 'mongoose';

const EvalRunSchema = new mongoose.Schema(
  {
    ran_at: { type: Date, default: Date.now },
    metrics: {
      constraint_accuracy: Number,
      precision_at_5: Number,
      intake_accuracy: Number,
      median_match_ms: Number,
      query_count: Number,
      intake_sample_count: Number,
      total_pairs_checked: Number
    },
    per_query: { type: [mongoose.Schema.Types.Mixed], default: [] },
    per_intake: { type: [mongoose.Schema.Types.Mixed], default: [] },
    note: { type: String, default: 'Hand-labelled queries and intake samples evaluated against synthetic company dataset.' }
  },
  {
    timestamps: false
  }
);

export const EvalRun = mongoose.models.EvalRun || mongoose.model('EvalRun', EvalRunSchema);
