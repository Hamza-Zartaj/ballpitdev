import { findContact } from "../lib/contact";

// Everything demo mode shows in place of real accounts, chats and AI replies.
const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000).toISOString();

export const SAMPLE_USER = {
  uid: "portfolio-demo-user",
  email: "demo@ballpitt.dev",
  displayName: "Alex Morgan",
  name: "Alex Morgan",
  emailVerified: true,
  isAnonymous: false,
  photoURL: null,
  businessUrl: "https://example.com",
  qualificationCriteria: "Type of project, budget and start date",
  phoneNumber: null,
  notificationstate: true,
  providerData: [],
  personaSetting: {
    name: "Alex's Assistant",
    personality: "friendly",
    extraPrompt: "We design and build websites for small businesses.",
    shareImage: true,
    images: [
      { url: "/assets/svgs/sample-bakery.svg", name: "Bakery website", type: "image" },
      { url: "/assets/svgs/sample-shop.svg", name: "Plant shop", type: "image" },
    ],
  },
};

const chat = (id, name, details, messages) => ({
  id,
  name,
  unreadCount: 0,
  isAI: false,
  ...details,
  messages: messages.map(([isMe, content, minutes], i) => ({
    id: `${id}-${i}`,
    isMe,
    content,
    isAI: isMe && Boolean(details.isAI),
    type: "text",
    time: minutesAgo(minutes),
  })),
});

export const SAMPLE_CHATS = [
  chat("sample-1", "Sarah Mitchell", { unreadCount: 1 }, [
    [false, "Hi! I need a new website for my bakery. Is that something you do?", 14],
    [true, "Yes, we build a lot of sites for small shops. Do you take orders online today?", 13],
    [false, "Not yet, only by phone. I'd like people to order cakes on the site.", 9],
    [true, "That's no problem. A shop like that usually takes three to four weeks.", 8],
    [false, "Thanks, that sounds perfect.", 4],
  ]),
  chat("sample-2", "Michael Chen", { isAI: true }, [
    [false, "I would like to learn more about pricing.", 1500],
    [true, "Happy to help! Is this a new website, or a redesign of one you already have?", 1499],
    [false, "A redesign. It's about ten pages.", 1496],
    [true, "Thanks. When would you like it to be ready?", 1495],
  ]),
  chat("sample-3", "Priya Shah", { isAI: true }, [
    [false, "Do you also look after the site once it's live?", 4400],
    [true, "Yes, there's a monthly care plan with updates and backups. Shall I send the details?", 4399],
    [false, "Please do: priya@example.com", 4390],
  ]),
];

export const SAMPLE_GREETING =
  "Hi! I'm Alex's AI assistant. We design and build websites for small businesses. What would you like to build?";

const REPLIES = [
  "Sounds good! Do you have a rough budget in mind?",
  "Thanks. When would you like to get started?",
  "Great. What's the best email address for Alex to reach you?",
  "Perfect, I'll pass all of this on to Alex. Is there anything else you'd like to know?",
];

const EMAIL_QUESTION = 2; // its place in REPLIES

const SCRIPT_NOTE =
  "This is a demo, so my replies are scripted. In the live app, Google Gemini writes them from the host's business details.";

/** Same shape as the live reply: some text, plus any photos. */
export const sampleReply = (messages, persona = SAMPLE_USER.personaSetting) => {
  const asked = messages.filter((message) => message.isMe);
  const text = String(asked.at(-1)?.content).toLowerCase().replace(/\S*@\S*/g, ""); // "@example.com" asks for nothing
  const photos = persona.shareImage ? persona.images : [];

  if (/photo|picture|image|video|example|show|\bsee\b/.test(text)) {
    if (!photos.length) return { content: "I don't have any photos to send right now, sorry!", images: [] };
    const match = photos.find(({ name }) => name.toLowerCase().split(/\s+/).some((word) => text.includes(word)));
    const photo = match ?? photos[0];
    return { content: `Sure! Here it is: ${photo.name}.`, images: [photo] };
  }

  // Someone who already left their contact details isn't asked for them again.
  const contactAt = asked.findIndex((message) => message.type === "text" && findContact([message.content]));
  const skipQuestion = contactAt >= 0 && contactAt <= EMAIL_QUESTION && asked.length > EMAIL_QUESTION;
  return { content: REPLIES[asked.length - 1 + (skipQuestion ? 1 : 0)] ?? SCRIPT_NOTE, images: [] };
};
