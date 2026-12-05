import ChatText from "./chat-text.vo";

describe("ChatText", () => {
    test("принимает ключ эмоции", () => {
        expect(new ChatText("hello").value).toBe("hello");
    });

    test("принимает ровно 32 символа", () => {
        expect(new ChatText("a".repeat(32)).value).toHaveLength(32);
    });

    test.each(["", "   "])("пустой текст %p — ошибка", (value) => {
        expect(() => new ChatText(value)).toThrow();
    });

    test("длиннее 32 — ошибка", () => {
        expect(() => new ChatText("a".repeat(33))).toThrow();
    });
});
