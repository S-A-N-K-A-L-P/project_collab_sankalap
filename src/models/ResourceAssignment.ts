import { Schema, model, models } from "mongoose";
import { RESOURCE_TYPES, WORKSPACE_TYPES } from "@/lib/workspaceRbac";

/**
 * ResourceAssignment — Fine-grained assignment scoping a member to specific projects,
 * hiring campaigns, interviews, cohorts, or dashboards within a workspace.
 */
const ResourceAssignmentSchema = new Schema(
  {
    workspaceType: { type: String, enum: WORKSPACE_TYPES, required: true },
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    resourceType: { type: String, enum: RESOURCE_TYPES, required: true },
    resourceId: { type: String, required: true, trim: true, maxlength: 120 },
    resourceLabel: { type: String, default: "", trim: true, maxlength: 120 },
    accessLevel: {
      type: String,
      enum: ["read", "comment", "review", "manage"],
      default: "read",
    },
    status: { type: String, enum: ["active", "revoked"], default: "active", index: true },
    expiresAt: { type: Date, default: null },
    assignedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    revokedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ResourceAssignmentSchema.index(
  { workspaceType: 1, workspaceId: 1, userId: 1, resourceType: 1, resourceId: 1 },
  { unique: true }
);

const ResourceAssignment =
  models.ResourceAssignment || model("ResourceAssignment", ResourceAssignmentSchema);
export default ResourceAssignment;
