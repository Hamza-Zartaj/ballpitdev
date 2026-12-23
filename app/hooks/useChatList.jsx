import { useEffect, useState } from "react";
import { isDemoMode } from "@/app/utils/demoMode";
import { SAMPLE_CHATS } from "@/app/utils/sampleData";

/** The host's guest chats, newest first. Updates live. */
export default function useChatList(userId) {
	const [chats, setChats] = useState([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!userId) return;

		if (isDemoMode) {
			setChats(
				SAMPLE_CHATS.map(({ messages, ...chat }) => ({
					...chat,
					lastMessage: messages.at(-1).content,
					timestamp: messages.at(-1).time,
				}))
			);
			setLoading(false);
			return;
		}

		let active = true;
		let unsubscribe;

		const listen = async () => {
			const { collection, onSnapshot, query, where } = await import("firebase/firestore");
			const { firestore } = await import("@/app/config/firebase");
			if (!active) return;

			unsubscribe = onSnapshot(
				query(collection(firestore, "demochats"), where("creatorId", "==", userId)),
				(snapshot) => {
					const list = snapshot.docs.map((doc) => {
						const chat = doc.data();
						return {
							id: doc.id,
							name: chat.demoId || doc.id,
							lastMessage: chat.lastMessage,
							timestamp: chat.lastMessageTime?.toMillis?.() ?? 0,
							unreadCount: chat.unread || 0,
							isAI: chat.lastMessageIsAI === true,
						};
					});
					setChats(list.sort((a, b) => b.timestamp - a.timestamp));
					setLoading(false);
				},
				(err) => {
					console.error("Error loading the chat list:", err);
					setLoading(false);
				}
			);
		};

		listen();

		return () => {
			active = false;
			unsubscribe?.();
		};
	}, [userId]);

	return { chats, loading };
}
