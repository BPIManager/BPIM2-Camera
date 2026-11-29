import { describe, expect, it } from "vitest";
import { looseChartHints, resolveChart } from "@/lib/songs/resolver";
import type { SongMasterEntry } from "@/types/songs";

let id = 0;
const chart = (title: string, difficulty: SongMasterEntry["difficulty"], level: number, notes: number, artist?: string): SongMasterEntry => ({ songId: ++id, title, artist, playStyle: "SP", difficulty, level, notes });

const MASTER: SongMasterEntry[] = [
  chart("Broken", "HYPER", 10, 1103, "dj TAKA feat. AIMEE"),
  chart("Broken", "ANOTHER", 12, 1598, "dj TAKA feat. AIMEE"),
  chart("Idola", "HYPER", 10, 1300, "Iconoclasm feat. GUMI"),
  chart("Idola", "ANOTHER", 12, 1826, "Iconoclasm feat. GUMI"),
  chart("REVOLVER", "ANOTHER", 12, 1617, "Ryu☆"),
  chart("REVOLVER", "LEGGENDARIA", 12, 1731, "Ryu☆"),
  chart("Idol Rush", "ANOTHER", 2, 210, "someone"),
  chart("Broken Sky", "ANOTHER", 9, 1100, "another artist"),
];

describe("総合点の照合", () => {
  it("崩れた難易度・レベル・ノーツ数の読みを拾う", () => {
    expect(looseChartHints(["ANOTHER IE SP 159B NOT"])).toMatchObject({ difficulty: "ANOTHER", notesText: "1598" });
    expect(looseChartHints(["WEGGENDARIA 12"])).toMatchObject({ difficulty: "LEGGENDARIA", levelText: "12" });
    expect(looseChartHints(["ANOTHER 2"])).toMatchObject({ difficulty: "ANOTHER", levelText: "2" });
  });

  it("レベル 12 を 2 と読んでも、正しい譜面を選ぶ（Idola）", () => {
    const r = resolveChart(["Idola", "lconoclasm feat GUMI", "ANOTHER 2"], MASTER);
    expect(r.confident).toBe(true);
    expect(r.entry).toMatchObject({ title: "Idola", difficulty: "ANOTHER", notes: 1826 });
  });

  it("ノーツ数を読み違え、アーティスト名が崩れていても選ぶ（Broken）", () => {
    const r = resolveChart(["Broken", "dITAKAfoatAIMEE", "ANOTHER IE SP 159B NOT"], MASTER);
    expect(r.confident).toBe(true);
    expect(r.entry).toMatchObject({ title: "Broken", difficulty: "ANOTHER", notes: 1598 });
  });

  it("ノーツ数の桁落ち（1731 を 173）でも選ぶ（REVOLVER）", () => {
    const r = resolveChart(["REVOLVER", "LEGGENDARIA 12", "SPI73"], MASTER);
    expect(r.confident).toBe(true);
    expect(r.entry).toMatchObject({ title: "REVOLVER", difficulty: "LEGGENDARIA" });
  });

  it("曲名が読めなければ、難易度などだけでは確定しない", () => {
    expect(resolveChart(["ANOTHER 12", "SP 1598 NOTES"], MASTER).confident).toBe(false);
  });

  it("同じ曲の 2 つの譜面を区別できる手がかりがなければ、確定しない", () => {
    expect(resolveChart(["Idola"], MASTER).confident).toBe(false);
  });
});
