import { NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import { requireFounderSession } from "@/lib/founderAuth";
import FounderPitch from "@/models/FounderPitch";
import FounderMessage, { founderConversationKey } from "@/models/FounderMessage";

async function requireAcceptedMatch(userA: string, userB: string) {
  const accepted = await FounderPitch.findOne({
    status: "accepted",
    $or: [
      { fromUserId: userA, toUserId: userB },
      { fromUserId: userB, toUserId: userA },
    ],
  }).lean();
  return Boolean(accepted);
}

export async function GET(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const otherId = new URL(req.url).searchParams.get("with") || "";
    if (!otherId) {
      return NextResponse.json({ message: "Missing 'with' userId" }, { status: 400 });
    }

    await dbConnect();
    if (!(await requireAcceptedMatch(session.id, otherId))) {
      return NextResponse.json({ message: "No accepted founder match found." }, { status: 403 });
    }

    const key = founderConversationKey(session.id, otherId);
    const messages = await FounderMessage.find({ conversationKey: key })
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    return NextResponse.json({
      messages: messages.map((m) => ({
        id: String(m._id),
        text: m.text,
        mine: String(m.fromUserId) === session.id,
        createdAt: m.createdAt,
      })),
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    return NextResponse.json({ message: msg }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireFounderSession(req);
    const body = await req.json();
    const toUserId = String(body.toUserId ?? "").trim();
    const text = String(body.text ?? "").trim().slice(0, 2000);
    if (!toUserId || !text) {
      return NextResponse.json({ message: "Recipient and message text are required." }, { status: 400 });
    }

    await dbConnect();
    if (!(await requireAcceptedMatch(session.id, toUserId))) {
      return NextResponse.json({ message: "Pitch must be accepted before messaging." }, { status: 403 });
    }

    const key = founderConversationKey(session.id, toUserId);
    const created = await FounderMessage.create({
      conversationKey: key,
      fromUserId: session.id,
      toUserId,
      text,
    });

    return NextResponse.json(
      {
        message: {
          id: String(created._id),
          text: created.text,
          mine: true,
          createdAt: created.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Could not send message";
    return NextResponse.json(
      { message: msg },
      { status: msg.includes("Authentication") ? 401 : 400 }
    );
  }
}
