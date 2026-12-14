import { Schema, model, models } from "mongoose";

/**
 * Venture — Independent startup venture workspace (optionally linked to an incubator Org).
 * Ownership and operational permissions are governed strictly via WorkspaceMembership.
 */
const VentureSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 60,
    },
    orgId: { type: Schema.Types.ObjectId, ref: "Org", default: null },
    primaryVertical: { type: String, default: "AI & SaaS", trim: true, maxlength: 50 },
    stage: { type: String, default: "Validating Problem", trim: true, maxlength: 50 },
    summary: { type: String, default: "", trim: true, maxlength: 400 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["active", "archived"], default: "active" },
  },
  { timestamps: true }
);

const Venture = models.Venture || model("Venture", VentureSchema);
export default Venture;
