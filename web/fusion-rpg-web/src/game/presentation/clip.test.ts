import { describe, expect, it } from "vitest";
import { clipApngPath, clipKey, clipPlayPath } from "./clip";

describe("clip contract", () => {
  it("builds a stable key and source-agnostic URLs", () => {
    const request = { source: "vcmi", assetId: "CPKMAN", group: 2 };
    expect(clipKey(request)).toBe("vcmi:CPKMAN:2");
    expect(clipPlayPath(request)).toBe("/assets/vcmi/animations/CPKMAN/groups/2/play");
    expect(clipApngPath({ source: "keepverse", assetId: "unit.pikeman" })).toBe(
      "/assets/keepverse/animations/unit.pikeman/groups/0/play.apng",
    );
    expect(clipPlayPath({ source: "vcmi", assetId: "SPRITES/CPKMAN", group: 2 })).toBe(
      "/assets/vcmi/animations/SPRITES%2FCPKMAN/groups/2/play",
    );
  });
});
