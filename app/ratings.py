"""Expose deterministic current and potential player ratings."""

from hashlib import sha256


def rating_payload(
    player, roster_context=(), development_states=None
) -> dict[str, int | str]:
    if getattr(roster_context, "lineup_rules", 1) >= 3:
        from .development import rating_view

        return rating_view(player, roster_context, development_states)
    current = player.rating
    # Legacy potential uses age bands shared by every position.
    if player.age >= 30:
        headroom = 0
    else:
        maximum = 18 if player.age <= 24 else 2 * (30 - player.age)
        minimum = 6 if player.age <= 24 else 0
        number = int.from_bytes(
            sha256(f"potential:{player.id}".encode()).digest()[:8],
            "big",
        )
        headroom = minimum + number % (maximum - minimum + 1)
    return {
        "current_rating": current,
        "potential_rating": min(99, current + headroom),
    }
