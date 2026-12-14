import { Schema, model, models } from "mongoose";

const FounderPitchSchema = new Schema(
  {
    fromUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    toUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    vertical: { type: String, required: true, trim: true },
    whyAlign: { type: String, required: true, trim: true, maxlength: 400 },
    whatIBring: { type: String, required: true, trim: true, maxlength: 400 },
    agenda: { type: String, default: "", trim: true, maxlength: 240 },
    compatibilityScore: { type: Number, default: 0, min: 0, max: 100 },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "withdrawn"],
      default: "pending",
      index: true,
    },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

FounderPitchSchema.index({ fromUserId: 1, toUserId: 1 }, { unique: true });

const FounderPitch = models.FounderPitch || model("FounderPitch", FounderPitchSchema);
export default FounderPitch;
