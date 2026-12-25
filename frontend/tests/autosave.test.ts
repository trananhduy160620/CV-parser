import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAutosave, SAVE_DELAY_MS, type SaveStatus } from "../src/editor/autosave";

/** An autosave whose saves finish only when the test says so. */
function setup() {
    const saves: { value: string; finish: () => void; fail: () => void }[] = [];
    const statuses: SaveStatus["step"][] = [];
    const onSaved = vi.fn();
    const autosave = createAutosave<string, string>({
        save: (value) =>
            new Promise((resolve, reject) => {
                saves.push({
                    value,
                    finish: () => resolve(value),
                    fail: () => reject(new Error()),
                });
            }),
        onSaved,
        onStatus: ({ step }) => statuses.push(step),
    });
    return { autosave, saves, statuses, onSaved, sent: () => saves.map(({ value }) => value) };
}

const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("saves once after a pause, with the last value", async () => {
    const { autosave, saves, statuses, sent } = setup();
    autosave.change("a");
    await wait(SAVE_DELAY_MS - 1);
    autosave.change("ab");
    await wait(SAVE_DELAY_MS);
    expect(sent()).toEqual(["ab"]);
    expect(autosave.hasUnsaved()).toBe(true);
    saves[0]!.finish();
    await wait();
    expect(statuses.at(-1)).toBe("saved");
    expect(autosave.hasUnsaved()).toBe(false);
});

it("never runs two saves at once, and is saved only after the newest one", async () => {
    const { autosave, saves, statuses, onSaved, sent } = setup();
    autosave.change("old");
    await wait(SAVE_DELAY_MS);
    autosave.change("new");
    await wait(SAVE_DELAY_MS);
    expect(sent()).toEqual(["old"]);

    saves[0]!.finish();
    await wait();
    expect(sent()).toEqual(["old", "new"]);
    expect(statuses).not.toContain("saved");

    saves[1]!.finish();
    await wait();
    expect(onSaved.mock.calls).toEqual([["new"]]);
    expect(statuses.at(-1)).toBe("saved");
});

it("keeps the value after a failure and sends it again", async () => {
    const { autosave, saves, statuses, sent } = setup();
    autosave.change("a");
    const first = autosave.flush();
    saves[0]!.fail();
    expect(await first).toBe(false);
    expect(statuses.at(-1)).toBe("failed");
    expect(autosave.hasUnsaved()).toBe(true);

    const second = autosave.flush();
    await wait();
    saves[1]!.finish();
    expect(await second).toBe(true);
    expect(sent()).toEqual(["a", "a"]);
});

it("saves the newest value, not the failed one", async () => {
    const { autosave, saves, sent } = setup();
    autosave.change("old");
    await wait(SAVE_DELAY_MS);
    autosave.change("new");
    saves[0]!.fail();
    await wait(SAVE_DELAY_MS);
    expect(sent()).toEqual(["old", "new"]);
});

it("sends nothing after discard", async () => {
    const { autosave, sent } = setup();
    autosave.change("a");
    autosave.discard();
    await wait(SAVE_DELAY_MS);
    expect(await autosave.flush()).toBe(true);
    expect(sent()).toEqual([]);
});
