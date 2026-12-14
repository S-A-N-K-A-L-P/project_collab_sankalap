import { Schema, model, models } from "mongoose";

const FounderMessageSchema = new Schema(
  {
    conversationKey: { type: String, required: true, index: true },
    fromUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    toUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

FounderMessageSchema.index({ conversationKey: 1, createdAt: 1 });

export function founderConversationKey(a: string, b: string): string {
  return [a, b].sort().join("_");
}

const FounderMessage = models.FounderMessage || model("FounderMessage", FounderMessageSchema);
export default FounderMessage;
