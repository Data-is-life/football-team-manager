"""Exclude additive display metadata from pre-existing gameplay
snapshots.
"""

DISPLAY_METADATA = {
    "rookie_origin",
    "draft_pick",
    "height_inches",
    "weight_lbs",
}


def without_display_metadata(fields):
    gameplay = {
        key: value
        for key, value in fields.items()
        if key not in DISPLAY_METADATA
    }
    if "draft_season" in fields and "picks" in fields:
        gameplay.pop("grades", None)
    return gameplay
