"""Coach decisions based on down, yards to go, and field position."""

from bisect import bisect_left

from .drives import clamp

# Columns are 1, 2–3, 4–6, 7–10, and 11+ yards to go.
# Fit to close games with more than seven minutes left in the half.
OPEN_FIELD_PASS_SHARE = (
    (0.18, 0.28, 0.38, 0.44, 0.65),
    (0.24, 0.32, 0.47, 0.63, 0.79),
    (0.23, 0.67, 0.89, 0.91, 0.86),
    (0.23, 0.78, 0.85, 0.90, 0.91),
)
RED_ZONE_PASS_SHARE = (
    (0.13, 0.22, 0.28, 0.34, 0.45),
    (0.18, 0.30, 0.49, 0.67, 0.70),
    (0.23, 0.64, 0.87, 0.92, 0.85),
    (0.26, 0.76, 0.88, 0.90, 0.91),
)

# Rows run from deep in the offense's territory to the opponent's red
# zone.
FOURTH_DOWN_GO_SHARE = (
    (0.11, 0.03, 0.01, 0.005, 0.005),  # Own 1–29
    (0.34, 0.03, 0.02, 0.01, 0.005),  # Own 30–39
    (0.63, 0.13, 0.04, 0.02, 0.005),  # Own 40–49
    (0.91, 0.57, 0.18, 0.03, 0.005),  # Midfield to opponent's 41
    (0.84, 0.50, 0.16, 0.03, 0.01),  # Opponent's 40–21
    (0.85, 0.35, 0.06, 0.01, 0.005),  # Opponent's 20–1
)


DISTANCE_LIMITS = (1, 3, 6, 10)
FIELD_LIMITS = (29, 39, 49, 59, 79)


def fourth_down_call(
    state, edge, half, clock, margin, rng, band, *, short_yardage=False
):
    """Return a kick, punt, or None to keep the offense on the field."""
    kick_distance = 117 - state.spot - 0.24 * (edge.kick_power - 72)
    if half == 1 and clock <= 140 and margin < 0:
        if margin >= -3 and kick_distance <= 57:
            return "kick"
        return None

    field_band = bisect_left(FIELD_LIMITS, state.spot)
    go_share = FOURTH_DOWN_GO_SHARE[field_band][band]
    if short_yardage and band == 0:
        go_share += 0.30 * (1 - go_share)
    # Matchup shifts are bounded so they cannot swamp field position.
    conversion_edge = (
        edge.run if band == 0 else edge.passing + 0.35 * edge.protection
    )
    matchup_adjustment = clamp(0.02 * conversion_edge, -0.4, 0.4)
    go_share += go_share * (1 - go_share) * matchup_adjustment
    if margin < -8:
        if half == 0:
            aggression = 0.05
        else:
            aggression = 0.65 if clock <= 420 else 0.22
        go_share += aggression * (1 - go_share)
    elif half == 1 and clock <= 420:
        if margin < 0:
            go_share += 0.32 * (1 - go_share)
        elif margin > 0:
            go_share *= 0.65
    if rng.random() < go_share:
        return None

    # The kick probability drops sharply near the edge of field goal
    # range.
    if kick_distance <= 52:
        return "kick"
    if kick_distance <= 57 and rng.random() < 0.67:
        return "kick"
    if 57 < kick_distance <= 62 and rng.random() < 0.04:
        return "kick"
    return "punt"


def clock_strategy(clock, margin):
    """Return running-clock snap spacing and a pass-probability
    adjustment.
    """
    if clock <= 120:
        if margin < 0:
            return 19, 0.27
        if margin > 0:
            return 41, -0.34
    if clock <= 300:
        if margin < 0:
            return (19 if margin < -8 else 36), 0.14
        if margin > 0:
            return 41, -0.20
    if clock <= 600:
        if margin < 0:
            return (36 if margin < -8 else 39), 0.03
        if margin > 0:
            return 41, -0.08
    return 37, 0


def play_call(
    state,
    edge,
    half,
    clock,
    margin,
    rng,
    *,
    short_yardage=False,
    pass_adjustment=None,
):
    band = bisect_left(DISTANCE_LIMITS, state.to_go)
    if clock <= 8:
        if half == 1 and margin > 0:
            return "run"
        in_range = 117 - state.spot <= clamp(
            59 + 0.24 * (edge.kick_power - 72), 49, 66
        )
        if in_range and (half == 0 or margin >= -3):
            return "kick"
    if state.down == 4:
        decision = fourth_down_call(
            state,
            edge,
            half,
            clock,
            margin,
            rng,
            band,
            short_yardage=short_yardage,
        )
        if decision is not None:
            return decision

    pass_shares = (
        RED_ZONE_PASS_SHARE if state.spot >= 80 else OPEN_FIELD_PASS_SHARE
    )
    share = pass_shares[state.down - 1][band]
    share += 0.005 * (edge.passing + 0.35 * edge.protection - edge.run)
    if pass_adjustment is not None:
        share += pass_adjustment
    elif half == 1 and clock <= 420:
        share += 0.14 * (margin < 0) - 0.17 * (margin > 0)
    return "pass" if rng.random() < clamp(share, 0.08, 0.97) else "run"
