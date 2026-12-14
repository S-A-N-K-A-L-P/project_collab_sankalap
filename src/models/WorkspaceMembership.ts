import { Schema, model, models } from "mongoose";
import {
  MEMBERSHIP_STATUSES,
  PERMISSIONS,
  WORKSPACE_ROLES,
  WORKSPACE_TYPES,
} from "@/lib/workspaceRbac";

/**
 * WorkspaceMembership — Scoped RBAC assignment inside a specific Organization or Venture.
 * Checked live on every backend request so removing/revoking a member takes effect
 * immediately across all existing sessions.
 */
const WorkspaceMembershipSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    workspaceType: { type: String, enum: WORKSPACE_TYPES, required: true },
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },
    role: { type: String, enum: WORKSPACE_ROLES, required: true, default: "member" },
    /** Additive least-privilege permissions (e.g. billing without admin, BI export) */
    extraPermissions: {
      type: [String],
      enum: PERMISSIONS,
      default: [],
    },
    deniedPermissions: {
      type: [String],
      enum: PERMISSIONS,
      default: [],
    },
    status: {
      type: String,
      enum: MEMBERSHIP_STATUSES,
      default: "active",
      index: true,
    },
    expiresAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    revokedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

WorkspaceMembershipSchema.index(
  { userId: 1, workspaceType: 1, workspaceId: 1 },
  { unique: true }
);
WorkspaceMembershipSchema.index({ workspaceType: 1, workspaceId: 1, status: 1 });

const WorkspaceMembership =
  models.WorkspaceMembership || model("WorkspaceMembership", WorkspaceMembershipSchema);
export default WorkspaceMembership;
