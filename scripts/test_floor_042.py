#!/usr/bin/env python3
"""Unit tests for Floor 042 (Solglass) specification package and 3D demo integrity."""

from __future__ import annotations

import json
import unittest
from pathlib import Path

import validate_demos
import validate_floors

ROOT = Path(__file__).resolve().parent.parent
FLOOR_DIR = ROOT / "floors" / "floor-042"
DEMO_DIR = ROOT / "docs" / "demos" / "floor-042"


class Floor042IntegrityTests(unittest.TestCase):
    def test_required_spec_files_exist(self) -> None:
        expected = [
            FLOOR_DIR / "README.md",
            FLOOR_DIR / "environment.yaml",
            FLOOR_DIR / "map.yaml",
            FLOOR_DIR / "boss.md",
            FLOOR_DIR / "audio.md",
            FLOOR_DIR / "npcs" / "karlos.md",
            FLOOR_DIR / "npcs" / "sana.md",
            FLOOR_DIR / "npcs" / "gen.md",
            FLOOR_DIR / "npcs" / "ducknight.md",
            FLOOR_DIR / "quests" / "quest-f042-fractured-heliostat.md",
            FLOOR_DIR / "quests" / "quest-f042-broken-blade-reel.md",
            FLOOR_DIR / "quests" / "quest-f042-ducknight-homestead.md",
        ]
        for path in expected:
            self.assertTrue(path.is_file(), f"Missing Floor 042 spec file: {path}")

    def test_strict_progression_curve_zero_warnings(self) -> None:
        bands = validate_floors.parse_progression_curve()
        fm = validate_floors.extract_frontmatter((FLOOR_DIR / "README.md").read_text(encoding="utf-8"))
        findings = validate_floors.validate_progression_curve(FLOOR_DIR, 42, fm, bands, ROOT)
        self.assertEqual(findings, [], f"Floor 042 progression findings: {findings}")

    def test_npc_yaml_blocks_valid(self) -> None:
        errors = validate_floors.validate_npc_yaml_blocks(FLOOR_DIR)
        self.assertEqual(errors, [], f"Floor 042 NPC YAML errors: {errors}")

    def test_demo_files_and_sky_preset(self) -> None:
        for name in ("index.html", "main.js", "world-geometry.js", "paddies-and-foliage.js", "horizon-vista.js", "field-combat.js", "entities.js", "combat.js", "fishing.js", "farming.js", "textures.js", "audio.js", "sky-preset.json"):
            self.assertTrue((DEMO_DIR / name).is_file(), f"Missing Floor 042 demo file: {name}")

        preset = json.loads((DEMO_DIR / "sky-preset.json").read_text(encoding="utf-8"))
        self.assertEqual(preset.get("floor"), 42)
        self.assertEqual(preset.get("id"), "floor-042")

        demo_errors = [e for e in validate_demos.check_demos() if "floor-042" in e]
        self.assertEqual(demo_errors, [], f"Floor 042 demo validation errors: {demo_errors}")


if __name__ == "__main__":
    unittest.main()
