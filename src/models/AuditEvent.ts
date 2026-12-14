import { Schema, model, models } from "mongoose";

/**
 * AuditEvent — Immutable security & governance event log recording actor, action,
 * target resource, workspace scope, outcome, and timestamp.
 */
const AuditEventSchema = new Schema(
  {
    workspaceType: { type: String, enum: ["org", "venture", "account"], default: "account" },
    workspaceId: { type: Schema.Types.ObjectId, default: null, index: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    action: { type: String, required: true, trim: true, maxlength: 100, index: true },
    resourceType: { type: String, required: true, trim: true, maxlength: 60 },
    resourceId: { type: String, default: "", trim: true, maxlength: 120 },
    outcome: { type: String, enum: ["allowed", "denied"], default: "allowed" },
    reason: { type: String, default: "", trim: true, maxlength: 240 },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

AuditEventSchema.index({ workspaceId: 1, createdAt: -1 });

const AuditEvent = models.AuditEvent || model("AuditEvent", AuditEventSchema);
export default AuditEvent;
