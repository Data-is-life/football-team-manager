"""Deterministic versioned offseason drafts, replayed from user choices.
"""

from dataclasses import asdict, replace
from functools import lru_cache
import random
import json

from . import cpu_identity
from .attributes import generate_attributes
from .league import TEAMS, TEAM_BY_ID
from .names import FIRST_NAMES, LAST_NAMES
from .ratings import rating_payload
from .player_contracts import (
    public_player_fields,
    rookie_contract,
    contract_payload,
    rookie_offer_payload,
)
from .playoffs import postseason_snapshot
from .simulation import (
    Player,
    ROSTER_RULES,
    ROSTER_SLOTS,
    _run_number,
    roster_for,
    roster_rules,
)
from .standings import standings_through_week

ROUNDS = 6
CLASS_SIZE = 200
READY_PROSPECTS = 30


def player_payload(
    player: Player,
    roster_context=(),
    *,
    rating_fields=None,
    development_states=None,
) -> dict:
    result = {
        **public_player_fields(
            player, roster_context, development_states=development_states
        ),
        **(
            rating_fields
            if rating_fields is not None
            else rating_payload(player, roster_context, development_states)
        ),
    }
    result['attributes'] = {
        key: value
        for key, value in result['attributes'].items()
        if value is not None
    }
    return result


@lru_cache(maxsize=32)
def draft_class(
    season: int, run_seed: int, lineup_rules: int = 1
) -> tuple[Player, ...]:
    """Independent of selections/order: every replay has the same
    permanent rookie IDs.
    """
    if lineup_rules >= 46:
        original = draft_class(season, run_seed, 45)
        # Shift the whole distribution, then split ties at the 30-player
        # boundary.
        shift = max(0, original[READY_PROSPECTS - 1].rating - 70)
        players = []
        for index, player in enumerate(original):
            rating = player.rating - shift
            rating = (
                max(70, rating) if index < READY_PROSPECTS else min(69, rating)
            )
            rating = max(45, min(90, rating))
            players.append(
                replace(
                    player,
                    rating=rating,
                    attributes=generate_attributes(
                        player.id, player.position, rating, run_seed
                    ),
                )
            )
        return tuple(
            sorted(players, key=lambda player: (-player.rating, player.id))
        )
    rng = random.Random(_run_number(f'draft-class:{season + 1}', run_seed))
    positions = [
        ROSTER_SLOTS[i % len(ROSTER_SLOTS)][0] for i in range(CLASS_SIZE)
    ]
    rng.shuffle(positions)
    names = {
        player.name
        for team in TEAMS
        for player in roster_for(team.id, run_seed).values()
    }
    players = []
    for index, position in enumerate(positions):
        while True:
            name = f'{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}'
            if name not in names:
                names.add(name)
                break
        player_id = f'rookie-{run_seed}-{season + 1}-{index + 1}'
        rating = max(45, min(90, round(rng.gauss(65, 10))))
        players.append(
            Player(
                id=player_id,
                name=name,
                position=position,
                rating=rating,
                depth=0,
                experience=0,
                age=rng.randint(21, 24),
                attributes=generate_attributes(
                    player_id, position, rating, run_seed
                ),
            )
        )
    if lineup_rules >= 40:
        # Keep the legacy generation stream intact: only entry ages
        # change.
        ages = random.Random(
            _run_number(f'draft-entry-ages-v1:{season + 1}', run_seed)
        )
        players = [
            replace(player, age=ages.randint(21, 23)) for player in players
        ]
    return tuple(
        sorted(players, key=lambda player: (-player.rating, player.id))
    )


def draft_development_states(season, run_seed, lineup_rules):
    """Preserve potential while using the adjusted class as development
    baseline.
    """
    from .development import initial_state

    players = draft_class(season, run_seed, lineup_rules)
    original = (
        {p.id: p for p in draft_class(season, run_seed, 45)}
        if lineup_rules >= 46
        else {}
    )
    return {
        p.id: replace(
            initial_state(original.get(p.id, p), run_seed, True),
            baseline=p.rating,
        )
        for p in players
    }


def late_round_prospect(player, run_seed, lineup_rules=43):
    """Versioned entry ceiling for rounds 2–6 and undrafted rookies."""
    ceiling = 69 if lineup_rules >= 46 else 70
    if player.rating <= ceiling:
        return player
    return replace(
        player,
        rating=ceiling,
        attributes=generate_attributes(
            player.id, player.position, ceiling, run_seed
        ),
    )


def draft_order(
    season: int,
    run_seed: int,
    prior_standings: tuple = (),
    roster_context: tuple = (),
) -> list[dict]:
    tables = standings_through_week(
        season, 17, run_seed, prior_standings, roster_context
    )
    rows = {
        row['team']['id']: row
        for group in tables['groups']
        for row in group['teams']
    }
    postseason = postseason_snapshot(
        season, 4, run_seed, prior_standings, roster_context
    )
    playoff_ids = {row['team']['id'] for row in postseason['field']}

    # Worst regular-season record first within each finish group.
    # Explicit draft tiebreakers
    # avoid reversing group-winner seeding, which is not an overall
    # league ranking.
    def worst_first(team_id):
        row = rows[team_id]
        return (
            row['wins'] * 2 + row['ties'],
            row['point_differential'],
            row['points_for'],
            _run_number(f'draft-order:{season}:{team_id}', run_seed),
            team_id,
        )

    groups = [sorted(set(rows) - playoff_ids, key=worst_first)]
    for round_ in postseason['rounds']:
        losers = [
            (
                game['away']['team']['id']
                if game['winner']['team']['id'] == game['home']['team']['id']
                else game['home']['team']['id']
            )
            for game in round_['games']
        ]
        groups.append(sorted(losers, key=worst_first))
    groups.append([postseason['champion']['team']['id']])
    return [
        {
            'team': asdict(TEAM_BY_ID[team_id]),
            'record': rows[team_id]['record'],
        }
        for group in groups
        for team_id in group
    ]


# Game-design preferences, not an estimate of real-world positional
# value.
DRAFT_POSITION_BONUS = {
    'QB': 8,
    'S': 6,
    'RB': 6,
    'WR': 6,
    'CB': 6,
    'TE': 2,
    'DL': 2,
    'LB': 2,
    'OL': 0,
    'K': -12,
}


def draft_value(player):
    """Current ability adjusted by position; average breaks equal-value
    ties.
    """
    return player.rating + DRAFT_POSITION_BONUS[player.position]


def _starter_ratings(players, rules):
    groups = {position: [] for position in rules}
    for player in players:
        groups[player.position].append(player.rating)
    return {
        (position, slot): rating
        for position, (_, count) in rules.items()
        for slot, rating in enumerate(
            sorted(groups[position], reverse=True)[:count]
        )
    }


def draft_needs_filled(rosters, opening_sizes, context):
    """Measure how much of the original starter deficit the picks
    closed.
    """
    rules = roster_rules(context)
    opening = {
        owner: _starter_ratings(players[: opening_sizes[owner]], rules)
        for owner, players in rosters.items()
    }
    starters_by_slot = {}
    for ratings in opening.values():
        for slot, rating in ratings.items():
            starters_by_slot.setdefault(slot, []).append(rating)
    targets = {}
    for position, (_, count) in rules.items():
        for index in range(count):
            slot = (position, index)
            ratings = starters_by_slot.get(slot)
            targets[slot] = sum(ratings) / len(ratings) if ratings else 60

    needs_filled = {}
    for owner, players in rosters.items():
        before = opening[owner]
        after = _starter_ratings(players, rules)
        deficit = sum(
            max(0, target - before.get(slot, 0))
            for slot, target in targets.items()
        )
        remaining = sum(
            max(0, target - after.get(slot, 0))
            for slot, target in targets.items()
        )
        needs_filled[owner] = (
            round(100 * (deficit - remaining) / deficit) if deficit else None
        )
    return needs_filled


def draft_grades(picks, prospects, opening_ratings, needs_filled):
    """Grade draft-board value and the team's starter needs filled."""
    ordered = sorted(
        prospects,
        key=lambda player: (
            -draft_value(player),
            -opening_ratings[player.id]['current_rating']
            - opening_ratings[player.id]['potential_rating'],
            player.id,
        ),
    )
    ranks = {player.id: rank for rank, player in enumerate(ordered, 1)}
    classes = {}
    for pick in picks:
        classes.setdefault(pick['team']['id'], []).append(pick)

    grades = []
    thresholds = ((10, 'A'), (-5, 'B'), (-15, 'C'), (-30, 'D'))
    for owner, selections in classes.items():
        weight = sum(1 / pick['round'] for pick in selections)
        value = round(
            sum(
                (pick['overall'] - ranks[pick['player']['id']]) / pick['round']
                for pick in selections
            )
            / weight,
            1,
        )
        filled = needs_filled[owner]
        # Closing a quarter of the deficit is neutral. Every additional
        # 2.5 percentage points closed adds one point to the grade
        # score.
        score = round(
            value + (filled / 2.5 - 10 if filled is not None else 0), 1
        )
        grade = next(
            (letter for floor, letter in thresholds if score >= floor), 'F'
        )
        grades.append({
            'team': selections[0]['team'],
            'grade': grade,
            'value': value,
            'needs_filled': filled,
            'score': score,
        })
    return sorted(grades, key=lambda row: (-row['score'], row['team']['city']))


def need_aware_pick(
    available,
    current,
    additions,
    context,
    *,
    prospect_ratings=None,
    owner=None,
):
    policy = cpu_identity.for_team(context, owner, context.season + 1)
    if policy is not None and policy.kind == 'talent_hoarder':
        states = (
            dict(context.development) if prospect_ratings is None else None
        )

        def talent_key(p):
            potential = (
                prospect_ratings[p.id]
                if prospect_ratings is not None
                else rating_payload(p, context, states)
            )['potential_rating']
            return p.rating, potential, p.id

        available = tuple(available)
        return max(available, key=talent_key)
    groups = {position: [] for position in ROSTER_RULES}
    for player in current:
        groups[player.position].append(player.rating)
    strength = {}
    for position, ratings in groups.items():
        starters = roster_rules(context)[position][1]
        top = sorted(ratings, reverse=True)[:starters]
        strength[position] = (
            sum(top) / starters,
            min(top) if len(top) == starters else 0,
            starters,
        )
    available = tuple(available)
    shortages = [
        p
        for p in available
        if len(groups[p.position]) < strength[p.position][2]
    ]
    if shortages:
        available = shortages
    states = dict(context.development) if prospect_ratings is None else None

    def key(player):
        quality, weakest, slots = strength[player.position]
        gain = max(0, player.rating - weakest) / slots
        view = (
            prospect_ratings[player.id]
            if prospect_ratings is not None
            else rating_payload(player, context, states)
        )
        potential = view['potential_rating']
        # Measure starters rather than the full room: a weak QB2 does
        # not
        # turn an excellent QB1 into an early-round need. Recompute
        # after picks.
        gain_weight = 0.25 if player.position == 'K' else 1.5
        score = (
            draft_value(player)
            - 0.6 * quality
            + gain_weight * gain
            - 12 * additions.get(player.position, 0)
        )
        if policy is not None and policy.kind != 'expensive_peaks':
            score += cpu_identity.draft_adjustment(
                policy,
                player,
                potential,
                context.run_seed,
                owner,
                context.season + 1,
            )
        return score, (player.rating + potential) / 2, player.rating, player.id

    return max(available, key=key)


def cpu_pick(
    available,
    current,
    additions,
    retirement_rules=False,
    *,
    context=None,
    prospect_ratings=None,
    owner=None,
):
    """Shared quality/need/repeat-position policy for CPU and user
    auto-picks.
    """
    if context is not None and context.lineup_rules >= 30:
        return need_aware_pick(
            available,
            current,
            additions,
            context,
            prospect_ratings=prospect_ratings,
            owner=owner,
        )
    counts = dict.fromkeys(ROSTER_RULES, 0)
    totals = dict.fromkeys(ROSTER_RULES, 0)
    for player in current:
        counts[player.position] += 1
        totals[player.position] += player.rating
    position_quality = {
        position: totals[position] / max(1, counts[position])
        for position in ROSTER_RULES
    }
    if retirement_rules:
        shortages = [
            p
            for p in available
            if counts[p.position] < ROSTER_RULES[p.position][1]
        ]
        if shortages:
            available = shortages
    return max(
        available,
        key=lambda p: (
            p.rating
            - 0.25 * position_quality[p.position]
            - 12 * additions.get(p.position, 0),
            p.rating,
            p.id,
        ),
    )


def build_draft(
    team_id: str,
    season: int,
    run_seed: int,
    choices: tuple[str, ...] = (),
    prior_standings: tuple = (),
    roster_context: tuple = (),
    return_league: bool = False,
    auto_pick: bool = False,
    draft_rounds: int = 4,
) -> tuple[dict, list[Player]]:
    """Return fresh response/roster containers around immutable cached
    draft work.
    """
    raw, rosters = _draft_result(
        team_id,
        season,
        run_seed,
        tuple(choices),
        prior_standings,
        roster_context,
        auto_pick,
        draft_rounds,
    )
    players = (
        {owner: list(players) for owner, players in rosters}
        if return_league
        else list(dict(rosters)[team_id])
    )
    return json.loads(raw), players


@lru_cache(maxsize=8)
def _draft_result(
    team_id: str,
    season: int,
    run_seed: int,
    choices: tuple[str, ...] = (),
    prior_standings: tuple = (),
    roster_context: tuple = (),
    auto_pick: bool = False,
    draft_rounds: int = 4,
) -> tuple[str, tuple]:
    """Auto-pick up to the user's next turn, or finish after their final
    pick.

    With auto_pick, fill remaining user turns using the same CPU policy
    and return
    all resolved user picks, so ordinary manual replay reproduces the
    whole draft.
    Replaying all choices validates availability at the actual pick,
    including CPU picks.
    Neither the cached class nor the base rosters is mutated.
    The omitted round count retains legacy four-round API behavior; new
    UI drafts pass six.
    """
    if (
        team_id not in TEAM_BY_ID
        or not 1 <= season < 999
        or draft_rounds not in (4, ROUNDS)
        or len(choices) > draft_rounds
    ):
        raise ValueError('Invalid draft context')
    if len(set(choices)) != len(choices):
        raise ValueError('A prospect cannot be selected twice')
    prospects = draft_class(
        season, run_seed, getattr(roster_context, "lineup_rules", 1)
    )
    states = (
        dict(roster_context.development)
        if getattr(roster_context, 'lineup_rules', 1) >= 3
        else None
    )
    if getattr(roster_context, 'lineup_rules', 1) >= 46:
        states.update(
            draft_development_states(
                season, run_seed, roster_context.lineup_rules
            )
        )
    # Prospect metadata is fixed for this draft; only team needs change
    # per pick.
    prospect_ratings = {
        p.id: rating_payload(p, roster_context, states) for p in prospects
    }
    opening_ratings = prospect_ratings

    def payload(player):
        return player_payload(
            player,
            roster_context,
            rating_fields=prospect_ratings.get(player.id),
            development_states=states,
        )

    available = {player.id: player for player in prospects}
    if any(choice not in available for choice in choices):
        raise ValueError('Unknown prospect')
    order = draft_order(season, run_seed, prior_standings, roster_context)
    rosters = {
        team.id: list(roster_for(team.id, run_seed, roster_context).values())
        for team in TEAMS
    }
    retirement_rules = getattr(roster_context, 'lineup_rules', 1) >= 10
    retired = {}
    if retirement_rules:
        from .retirement import retiring, retirement_payload

        for owner, players in rosters.items():
            retired[owner] = []
            retained = []
            for player in players:
                if retiring(player, roster_context):
                    retired[owner].append(retirement_payload(player))
                else:
                    retained.append(player)
            rosters[owner] = retained
    opening_sizes = {owner: len(players) for owner, players in rosters.items()}
    additions = {team.id: {} for team in TEAMS}
    picks = []
    resolved_choices = list(choices)
    consumed = 0
    for overall in range(1, draft_rounds * len(order) + 1):
        if (
            overall == len(order) + 1
            and getattr(roster_context, 'lineup_rules', 1) >= 43
        ):
            available = {
                identity: late_round_prospect(
                    player, run_seed, roster_context.lineup_rules
                )
                for identity, player in available.items()
            }
            # Potential is fixed before the ceiling; only entry current
            # changes.
            prospect_ratings = {
                **prospect_ratings,
                **{
                    identity: {
                        **prospect_ratings[identity],
                        'current_rating': player.rating,
                    }
                    for identity, player in available.items()
                },
            }
        owner = order[(overall - 1) % len(order)]['team']['id']
        if owner == team_id and consumed < len(choices):
            choice = choices[consumed]
            if choice not in available:
                raise ValueError(
                    'That prospect was already drafted before your turn'
                )
            prospect = available[choice]
            consumed += 1
        else:
            if owner == team_id and not auto_pick:
                break
            if getattr(roster_context, 'lineup_rules', 1) >= 30:
                policy_owner = (
                    {'owner': owner if owner != team_id else None}
                    if roster_context.lineup_rules >= 44
                    else {}
                )
                prospect = cpu_pick(
                    available.values(),
                    rosters[owner],
                    additions[owner],
                    retirement_rules,
                    context=roster_context,
                    prospect_ratings=prospect_ratings,
                    **policy_owner,
                )
            else:
                prospect = cpu_pick(
                    available.values(),
                    rosters[owner],
                    additions[owner],
                    retirement_rules,
                )
            if owner == team_id:
                resolved_choices.append(prospect.id)
        del available[prospect.id]
        depth = 1 + max(
            (
                p.depth
                for p in rosters[owner]
                if p.position == prospect.position
            ),
            default=0,
        )
        signed = replace(prospect, depth=depth, draft_pick=overall)
        if getattr(roster_context, 'lineup_rules', 1) >= 15:
            terms = rookie_contract(
                (overall - 1) // len(order) + 1,
                overall,
                season + 1,
                roster_context.lineup_rules,
                run_seed=run_seed,
            )
            signed = (
                replace(signed, rookie_offer=terms)
                if roster_context.lineup_rules >= 19
                else replace(signed, contract=terms)
            )
        rosters[owner].append(signed)
        additions[owner][signed.position] = (
            additions[owner].get(signed.position, 0) + 1
        )
        picks.append({
            'overall': overall,
            'round': (overall - 1) // len(order) + 1,
            'team': asdict(TEAM_BY_ID[owner]),
            'player': payload(signed),
        })
    complete = len(picks) == draft_rounds * len(order)
    grades = {}
    if complete:
        needs = draft_needs_filled(rosters, opening_sizes, roster_context)
        grades['grades'] = draft_grades(
            picks, prospects, opening_ratings, needs
        )
    if retirement_rules and complete:
        from .retirement import fill_roster

        rosters = {
            owner: list(
                fill_roster(
                    players, owner, season, run_seed, context=roster_context
                )
            )
            for owner, players in rosters.items()
        }
    contract_preview = {}
    if getattr(roster_context, 'lineup_rules', 1) >= 15:
        offer = None
        if not complete:
            terms = rookie_contract(
                len(resolved_choices) + 1,
                len(picks) + 1,
                season + 1,
                roster_context.lineup_rules,
                run_seed=run_seed,
            )
            offer = (
                rookie_offer_payload(terms)
                if roster_context.lineup_rules >= 19
                else contract_payload(terms, season)
            )
        contract_preview['next_contract'] = offer
    board = {
        'season': season,
        'draft_season': season + 1,
        'run_seed': run_seed,
        'team': asdict(TEAM_BY_ID[team_id]),
        'rounds': draft_rounds,
        'total_picks': draft_rounds * len(order),
        'class_size': CLASS_SIZE,
        'order': order,
        'picks': picks,
        'available': [
            {**payload(player), 'draft_value': draft_value(player)}
            for player in available.values()
        ],
        'manual_picks': resolved_choices,
        'complete': complete,
        **grades,
        **contract_preview,
        'next_pick': None if complete else len(picks) + 1,
        'next_round': None if complete else len(resolved_choices) + 1,
        **(
            {
                'retirements': retired[team_id],
                'replacements': [
                    payload(p)
                    for p in rosters[team_id]
                    if p.id.startswith(f'replacement-{run_seed}-{season+1}-')
                ],
            }
            if retirement_rules
            else {}
        ),
    }
    return json.dumps(board), tuple(
        (owner, tuple(players)) for owner, players in rosters.items()
    )
