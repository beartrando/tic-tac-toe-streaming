import ChatCooldown from "./chat-cooldown";
import ProfileId from "../../profile/value-objects/profile-id.vo";
import BattleId from "../../battle/value-objects/battle-id.vo";

describe("ChatCooldown", () => {
    const profile = new ProfileId("profile-1");
    const battle = new BattleId("battle-1");

    test("первая отправка разрешена, повтор раньше 5с — нет", () => {
        const cooldown = new ChatCooldown();

        expect(cooldown.tryAcquire(profile, battle, 0)).toBe(true);
        expect(cooldown.tryAcquire(profile, battle, ChatCooldown.COOLDOWN_MS - 1)).toBe(false);
    });

    test("через 5с снова разрешено", () => {
        const cooldown = new ChatCooldown();

        cooldown.tryAcquire(profile, battle, 0);

        expect(cooldown.tryAcquire(profile, battle, ChatCooldown.COOLDOWN_MS)).toBe(true);
    });

    test("отказ не сдвигает окно кулдауна", () => {
        const cooldown = new ChatCooldown();

        cooldown.tryAcquire(profile, battle, 0);
        cooldown.tryAcquire(profile, battle, 4000);

        expect(cooldown.tryAcquire(profile, battle, 5000)).toBe(true);
    });

    test("кулдаун независим для другого боя и другого профиля (сравнение по значению)", () => {
        const cooldown = new ChatCooldown();

        cooldown.tryAcquire(profile, battle, 0);

        expect(cooldown.tryAcquire(new ProfileId("profile-1"), new BattleId("battle-1"), 1)).toBe(false);
        expect(cooldown.tryAcquire(profile, new BattleId("battle-2"), 1)).toBe(true);
        expect(cooldown.tryAcquire(new ProfileId("profile-2"), battle, 1)).toBe(true);
    });

    test("forgetBattle сбрасывает кулдаун боя", () => {
        const cooldown = new ChatCooldown();

        cooldown.tryAcquire(profile, battle, 0);
        cooldown.forgetBattle(battle);

        expect(cooldown.tryAcquire(profile, battle, 1)).toBe(true);
    });
});
