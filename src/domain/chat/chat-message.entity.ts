import BattleId from "../battle/value-objects/battle-id.vo";
import ProfileId from "../profile/value-objects/profile-id.vo";
import ChatText from "./value-objects/chat-text.vo";

export interface ChatMessageProps {
    battleId: BattleId;
    authorProfileId: ProfileId;
    text: ChatText;
    sentAt: Date;
}

export class ChatMessage {
    private constructor(
        readonly battleId: BattleId,
        readonly authorProfileId: ProfileId,
        readonly text: ChatText,
        readonly sentAt: Date,
    ) {
    }

    static create(props: ChatMessageProps): ChatMessage {
        return new ChatMessage(props.battleId, props.authorProfileId, props.text, props.sentAt);
    }
}

export default ChatMessage;
