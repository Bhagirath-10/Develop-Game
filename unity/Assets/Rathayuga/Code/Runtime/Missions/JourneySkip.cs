using System;
using System.Collections.Generic;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>
    /// "Skip journey" on a long travel leg of a mission (doc 16 M6: "every travel leg over 60 s has
    /// talk or an event, and 'skip journey' after the first play"; doc 11 C7 fast travel).
    ///
    /// A travel objective (go_to, deliver, drive_chariot, escort, follow) with
    /// <c>params.fast_travel_after_km: N</c> lets the player fast travel to the end of the leg
    /// (the objective's location) once:
    ///
    /// - the player has really travelled N km on this leg (the path the hero rode, walked or drove
    ///   since the objective started; jumps longer than <see cref="MaxStepM"/> in one tick are
    ///   teleports or cut scenes and do not count), or
    /// - the mission was passed before (a replay, or the leg was played in an earlier pass): the
    ///   journey is known, so it can be skipped at once.
    ///
    /// Never while the king's men are after the hero (level 1 or more, like map fast travel in
    /// doc 11), and never on the last few metres (the player is already inside the radius).
    ///
    /// When the skip opens the first time, JourneySkipOffered is sent and the HUD shows a hint.
    /// MissionRunner.SkipJourney (or the JourneySkipRequested event) does the skip: the player is
    /// put at the end of the leg, game time passes for the road left (at <see cref="MountedKmh"/> or
    /// <see cref="OnFootKmh"/>), JourneySkipped tells the world which entities travel with the
    /// player (the escorted or followed target, the vehicle), and the objective counts as done.
    /// </summary>
    public sealed class JourneyLeg
    {
        /// <summary>The objective param that turns the rule on.</summary>
        public const string Param = "fast_travel_after_km";

        /// <summary>Objective types that are travel legs.</summary>
        public static readonly string[] LegTypes = { "go_to", "deliver", "drive_chariot", "escort", "follow" };

        /// <summary>A move longer than this in one tick is a teleport, not travel.</summary>
        public static double MaxStepM = 250;

        /// <summary>Speed of the skipped road on a horse or a vehicle (doc 09: a chariot on the king's road).</summary>
        public static double MountedKmh = 25;

        /// <summary>Speed of the skipped road on foot.</summary>
        public static double OnFootKmh = 5;

        public readonly ObjectiveDef Def;

        /// <summary>Kilometres the player must travel on this leg before the skip opens.</summary>
        public readonly double AfterKm;

        /// <summary>Metres the player has travelled since the objective started.</summary>
        public double TravelledM { get; private set; }

        /// <summary>True once JourneySkipOffered was sent for this leg.</summary>
        public bool Offered { get; private set; }

        /// <summary>True after the skip was used.</summary>
        public bool Skipped { get; internal set; }

        private WorldPos _last;
        private bool _hasLast;

        private JourneyLeg(ObjectiveDef def, double afterKm)
        {
            Def = def;
            AfterKm = afterKm;
        }

        /// <summary>True when the objective type is a travel leg.</summary>
        public static bool IsLegType(string type) => type != null && Array.IndexOf(LegTypes, type) >= 0;

        /// <summary>The leg rule of an objective, or null when it has no fast_travel_after_km (or is not a travel leg).</summary>
        public static JourneyLeg For(ObjectiveDef def)
        {
            if (def == null || !IsLegType(def.Type) || def.Params[Param] == null) return null;
            double km = def.PNum(Param, -1);
            return km > 0 ? new JourneyLeg(def, km) : null;
        }

        /// <summary>Load-time check of the param (MissionDb): a positive number, on a travel leg with a place.</summary>
        public static void Validate(ObjectiveDef o, string where, List<string> errors)
        {
            if (o?.Params?[Param] == null) return;
            if (!IsLegType(o.Type))
            {
                errors.Add(where + ": params." + Param + " is only for travel legs (" + string.Join(", ", LegTypes) + "), not " + o.Type);
                return;
            }
            if (o.PNum(Param, -1) <= 0) errors.Add(where + ": params." + Param + " must be a number above 0");
            if (o.Location == null && (o.Target == null || !o.Target.StartsWith("loc_", StringComparison.Ordinal)))
                errors.Add(where + ": params." + Param + " needs a 'location' (where the skipped journey ends)");
        }

        /// <summary>The loc_ id the leg ends at.</summary>
        public string Destination => Def.Location ?? (Def.Target != null && Def.Target.StartsWith("loc_", StringComparison.Ordinal) ? Def.Target : null);

        /// <summary>Adds the player's movement since the last tick (teleports do not count).</summary>
        public void Track(MissionCtx ctx)
        {
            WorldPos now = ctx.PlayerPosition;
            if (_hasLast)
            {
                double step = now.FlatDistanceM(_last);
                if (step <= MaxStepM) TravelledM += step;
            }
            _last = now;
            _hasLast = true;
        }

        /// <summary>Why the skip is not open now, or null when it is.</summary>
        public string WhyClosed(MissionCtx ctx)
        {
            if (Skipped) return "already skipped";
            if (ctx.Progress != null && ctx.Progress.KingsMenLevel(ctx.HeroId) > 0) return "the king's men are after you";
            if (!ctx.TryResolveLocation(Destination, out WorldPos goal)) return "the end of the leg is unknown";
            double radius = Def.RadiusM > 0 ? Def.RadiusM : 5;
            if (ctx.PlayerPosition.FlatDistanceM(goal) <= radius) return "already there";
            if (PlayedBefore(ctx)) return null;
            if (TravelledM < AfterKm * 1000.0) return "travel " + AfterKm + " km first";
            return null;
        }

        /// <summary>True when the skip can be used now.</summary>
        public bool IsOpen(MissionCtx ctx) => WhyClosed(ctx) == null;

        /// <summary>"After the first play": a replay, or the mission is in the log as passed.</summary>
        public static bool PlayedBefore(MissionCtx ctx) => ctx.IsReplay || (ctx.Def != null && ctx.Log.IsPassed(ctx.Def.Id));

        /// <summary>Sends JourneySkipOffered (and a HUD hint) the first time the skip opens.</summary>
        internal void OfferIfOpen(MissionCtx ctx)
        {
            if (Offered || !IsOpen(ctx)) return;
            Offered = true;
            ctx.Hub.Hud?.ShowHint("Skip the journey: hold the fast travel button.", 6f);
            ctx.Hub.Bus.Publish(new JourneySkipOffered { MissionId = ctx.Def.Id, ObjectiveId = Def.Id, LocationId = Destination });
        }

        /// <summary>Game minutes the skipped road takes.</summary>
        public double GameMinutesFor(double km, bool mounted) => km / (mounted ? MountedKmh : OnFootKmh) * 60.0;

        /// <summary>True when the hero rides or drives on this leg (drive_chariot, a vehicle, params.mount).</summary>
        public bool IsMounted(MissionCtx ctx) =>
            Def.Type == "drive_chariot" || !string.IsNullOrEmpty(ctx.PlayerVehicle) || Def.P("mount") != null || Def.P("vehicle") != null;
    }

    /// <summary>The skip-journey of a travel leg can be used now (show the prompt).</summary>
    public struct JourneySkipOffered
    {
        public string MissionId;
        public string ObjectiveId;
        public string LocationId;
    }

    /// <summary>The player asks to skip the journey (UI -> missions). ObjectiveId null = the open leg.</summary>
    public struct JourneySkipRequested
    {
        public string ObjectiveId;
    }

    /// <summary>
    /// A journey was skipped: the player is now at LocationId. The world puts the Carry entities
    /// (the escorted or followed target, the vehicle) next to the player.
    /// </summary>
    public struct JourneySkipped
    {
        public string MissionId;
        public string ObjectiveId;
        public string LocationId;
        public string[] Carry;
        public double GameMinutes;
        public double SkippedKm;
    }
}
