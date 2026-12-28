"""Aggregate defensive and line production, allocated after game
outcomes.
"""

DEFENSIVE_UNIT = {"DL": 4, "LB": 3, "CB": 2, "S": 2}


def _allocate(total, weights, capacities):
    """Integer weighted shares with a per-player participation limit."""
    counts = [0] * len(weights)
    eligible = [
        i
        for i, weight in enumerate(weights)
        if weight > 0 and capacities[i] > 0
    ]
    if total < 0 or total > sum(capacities[i] for i in eligible):
        raise ValueError("Production exceeds available participation")
    remaining = total
    while remaining:
        weight_sum = sum(weights[i] for i in eligible)
        shares = {i: remaining * weights[i] / weight_sum for i in eligible}
        capped = [
            i for i in eligible if shares[i] >= capacities[i] - counts[i]
        ]
        if capped:
            for i in capped:
                amount = capacities[i] - counts[i]
                counts[i] += amount
                remaining -= amount
            eligible = [i for i in eligible if i not in capped]
            continue
        for i in eligible:
            amount = int(shares[i])
            counts[i] += amount
            remaining -= amount
        for i in sorted(
            eligible, key=lambda i: shares[i] - int(shares[i]), reverse=True
        )[:remaining]:
            counts[i] += 1
        break
    return counts


def _identity(player):
    return {
        "player_id": player.id,
        "player": player.name,
        "position": player.position,
    }


def add_defense_and_blocking(box, opponent, roster, rng, *, credits=None):
    """Use snap credits when supplied and estimate the remaining
    production.

    Legacy rules use five starting linemen; modern rules use allocated
    OL roles. Defenders rotate through a 4-DL/3-LB/2-CB/2-S unit.
    Tackles assume one credit for each non-scoring completion/rush and
    each sack; sacks are included in tackles. All sacks allowed are
    assigned within linemen’s pass-blocking participation.
    These are aggregate estimates,
    not observed plays, pressures, assists, or pass-protection grades.
    """
    players = list(roster.values())
    linemen = sorted(
        (p for p in players if p.position == "OL"), key=lambda p: p.depth
    )
    pass_snaps = (
        box["team_stats"]["pass_attempts"] + box["team_stats"]["sacks_allowed"]
    )
    run_snaps = box["team_stats"]["rush_attempts"]
    modern = 'participation' in box
    if modern:
        from .rotation import position_snaps

        pass_work = position_snaps(players, 'OL', pass_snaps)
        run_work = position_snaps(players, 'OL', run_snaps)
    else:
        pass_work = {p.id: pass_snaps if p.depth <= 5 else 0 for p in linemen}
        run_work = {p.id: run_snaps if p.depth <= 5 else 0 for p in linemen}
    sacks_allowed = _allocate(
        box["team_stats"]["sacks_allowed"],
        [
            (100 - p.rating)
            * rng.uniform(0.75, 1.25)
            * (pass_work[p.id] if modern else 1)
            for p in linemen
        ],
        [pass_work[p.id] for p in linemen],
    )
    box["blocking"] = [
        {
            **_identity(p),
            "pass_block_snaps": pass_work[p.id],
            "run_block_snaps": run_work[p.id],
            "sacks_allowed": sacks_allowed[i],
        }
        for i, p in enumerate(linemen)
    ]

    defenders = [p for p in players if p.position in DEFENSIVE_UNIT]
    rows = [
        {
            **_identity(p),
            "snaps": 0,
            "tackles": 0,
            "sacks": 0,
            "interceptions": 0,
        }
        for p in defenders
    ]
    opponent_stats = opponent["team_stats"]
    opponent_sacks = opponent_stats["sacks_allowed"]
    snaps = opponent_stats["total_plays"] + opponent_sacks
    for position, count in DEFENSIVE_UNIT.items():
        indexes = [
            i for i, p in enumerate(defenders) if p.position == position
        ]
        weights = [
            defenders[i].rating
            * (1 if defenders[i].depth <= count else 0.35)
            * rng.uniform(0.8, 1.2)
            for i in indexes
        ]
        if modern:
            participation = {
                row['player_id']: row['snaps'] for row in box['participation']
            }
            allocated = [participation[defenders[i].id] for i in indexes]
        else:
            allocated = _allocate(
                snaps * count, weights, [snaps] * len(indexes)
            )
        for i, value in zip(indexes, allocated):
            rows[i]["snaps"] = value

    def distribute(total, field, position_weights):
        weights = [
            row["snaps"]
            * p.rating
            * position_weights[p.position]
            * rng.uniform(0.75, 1.25)
            for p, row in zip(defenders, rows)
        ]
        capacities = [
            row["snaps"] - row["tackles"] - row["interceptions"]
            for row in rows
        ]
        allocated = _allocate(total, weights, capacities)
        for row, value in zip(rows, allocated):
            row[field] += value
            if field == "sacks":
                row["tackles"] += value

    if credits is None:
        distribute(
            opponent_sacks, "sacks", {"DL": 6, "LB": 3, "CB": 0.5, "S": 0.5}
        )
        distribute(
            sum(p["interceptions"] for p in opponent["passing"]),
            "interceptions",
            {"DL": 0, "LB": 1, "CB": 3, "S": 3},
        )
    else:
        sacks, interceptions = credits
        participation = {row["player_id"]: row for row in box["participation"]}
        for row in rows:
            identity = row["player_id"]
            row["sacks"] = row["tackles"] = sacks[identity]
            row["interceptions"] = interceptions[identity]
        # An observed credit implies a snap. Move estimated snaps within
        # the same position.
        for position in DEFENSIVE_UNIT:
            group = [row for row in rows if row["position"] == position]
            for row in group:
                minimum = row["sacks"] + row["interceptions"]
                need = minimum - row["snaps"]
                if need <= 0:
                    continue
                for donor in group:
                    spare = (
                        donor["snaps"]
                        - donor["sacks"]
                        - donor["interceptions"]
                    )
                    moved = min(max(0, spare), need)
                    donor["snaps"] -= moved
                    row["snaps"] += moved
                    need -= moved
                    if not need:
                        break
            for row in group:
                participation[row["player_id"]]["snaps"] = row["snaps"]
    tackles = max(
        0,
        opponent_stats["rush_attempts"]
        - sum(p["touchdowns"] for p in opponent["rushing"]),
    )
    tackles += max(
        0, sum(p["completions"] - p["touchdowns"] for p in opponent["passing"])
    )
    distribute(tackles, "tackles", {"DL": 2, "LB": 4, "CB": 2, "S": 2})
    box["defense"] = rows
