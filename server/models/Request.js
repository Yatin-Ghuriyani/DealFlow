import mongoose from 'mongoose';

const TimelineEntrySchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    status: { type: String, required: true },
    note: { type: String, default: '' },
    actor_company: { type: String, default: '' }
  },
  { _id: false }
);

const RequestSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    from_company: { type: String, required: true, index: true },
    to_company: { type: String, required: true, index: true },
    direction: { type: String, enum: ['need', 'offer'], default: 'need' },
    need_id: { type: String, default: '' },
    offer_id: { type: String, default: '' },
    match_snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ['requested', 'in_discussion', 'closed_won', 'closed_lost', 'declined'],
      default: 'requested',
      index: true
    },
    timeline: { type: [TimelineEntrySchema], default: [] }
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
  }
);

export const DealRequest = mongoose.models.DealRequest || mongoose.model('DealRequest', RequestSchema);
