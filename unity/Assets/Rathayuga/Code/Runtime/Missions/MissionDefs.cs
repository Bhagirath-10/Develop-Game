using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;

namespace Rathayuga.Missions
{
    // Typed views of one mission file (game/schema/mission.schema.json, doc 02 B15).
    // The parts the runner steps through often (stages, objectives, fails) are typed.
    // Conditions and actions stay JObjects: ConditionEval and ActionExec read them.
    // Raw keeps the whole file for anything else.

    /// <summary>One mission file.</summary>
    public sealed class MissionDef
    {
        public string Id;
        /// <summary>story, deed, prep, wanderer, job, activity, random_event.</summary>
        public string Kind;
        /// <summary>1..18, or 0 when the file has no chapter.</summary>
        public int Chapter;
        public string Kingdom;
        public JObject Title;

        public GiverDef Giver = new GiverDef();
        public AvailabilityDef Availability = new AvailabilityDef();
        public TriggerDef Trigger = new TriggerDef();
        public PlayerDef Player = new PlayerDef();
        public RetryDef Retry = new RetryDef();
        public KingsMenDef KingsMen = new KingsMenDef();
        public ReplayDef Replay = new ReplayDef();
        /// <summary>One or more acts of one big mission (doc 26 N1), or null: an ordinary mission.</summary>
        public BigDef Big;

        public string StartStage;
        /// <summary>Stages in file order.</summary>
        public readonly List<StageDef> Stages = new List<StageDef>();
        public readonly Dictionary<string, StageDef> StageById = new Dictionary<string, StageDef>(StringComparer.Ordinal);

        public readonly List<FailDef> GlobalFail = new List<FailDef>();
        public readonly Dictionary<string, ConversationDef> Conversations = new Dictionary<string, ConversationDef>(StringComparer.Ordinal);
        public readonly List<MedalDef> Medals = new List<MedalDef>();
        public JObject Rewards;
        public readonly List<OutcomeDef> Outcomes = new List<OutcomeDef>();
        /// <summary>Remembered choices of earlier missions paid off here, by name (doc 18 CE2; may be empty).</summary>
        public readonly List<PayoffDef> Payoffs = new List<PayoffDef>();
        /// <summary>Approach ids of a deed (may be empty).</summary>
        public readonly List<string> Approaches = new List<string>();
        /// <summary>Crew roles of a deed (may be empty).</summary>
        public readonly List<string> CrewRoles = new List<string>();

        public bool CleanupDespawn = true;
        public readonly HashSet<string> CleanupKeep = new HashSet<string>(StringComparer.Ordinal);

        /// <summary>Every item_ id named anywhere in the file (for checkpoints).</summary>
        public readonly HashSet<string> ItemsUsed = new HashSet<string>(StringComparer.Ordinal);

        /// <summary>The whole file. Shared: do not change it.</summary>
        public JObject Raw;

        public StageDef GetStage(string id) => id != null && StageById.TryGetValue(id, out StageDef s) ? s : null;

        public ConversationDef GetConversation(string id) => id != null && Conversations.TryGetValue(id, out ConversationDef c) ? c : null;

        public override string ToString() => Id;
    }

    public sealed class GiverDef
    {
        public string Npc;
        public string Office;
        public string Location;
        /// <summary>story, deed, job ...</summary>
        public string BlipIcon;
        public string BlipLetter;
        public string BlipColor;
    }

    /// <summary>
    /// "big": this file is one or more acts of ONE big mission (doc 26 N1). The browser game plays the files
    /// one after the other (preview/src/game/acts_chain.js); here the field is read and kept.
    /// </summary>
    public sealed class BigDef
    {
        public string Id;
        /// <summary>The number of the first act in this file, from 1.</summary>
        public int Act;
        /// <summary>How many acts the whole big mission has.</summary>
        public int Of;
        /// <summary>The files that may come next; the first that is open is taken. Empty in the last file.</summary>
        public readonly List<string> Next = new List<string>();
        public JObject Title;
        public JObject Hook;
        /// <summary>Stages of this file where a further act begins, with the act's title.</summary>
        public readonly List<KeyValuePair<string, JObject>> Acts = new List<KeyValuePair<string, JObject>>();
    }

    public sealed class AvailabilityDef
    {
        /// <summary>Conditions that must all be true. Never null.</summary>
        public readonly List<JObject> Requires = new List<JObject>();
        public bool HasHours;
        public double HoursFrom;
        public double HoursTo;
        public bool Repeatable;
        public double CooldownHours;
        /// <summary>-1 = no limit.</summary>
        public int MaxKingsMen = -1;
    }

    public sealed class TriggerDef
    {
        /// <summary>enter_blip, talk_to_npc, message_received, enter_area, time_of_day, pick_up_item, mission_passed, random_spawn.</summary>
        public string Type;
        public string Npc;
        public string Location;
        public double RadiusM;
        public string Mission;
        public string Item;
        public bool HasHours;
        public double HoursFrom;
        public double HoursTo;
        public double SpawnChance;
        public bool AskToStart = true;
    }

    public sealed class PlayerDef
    {
        /// <summary>"hero" or a hero id (p_sainik, p_bhanu, p_vasanti).</summary>
        public string StartAs = "hero";
        public string Outfit;
        public readonly List<string> Loadout = new List<string>();
        public bool KeepLoadoutAfter = true;
    }

    public sealed class RetryDef
    {
        /// <summary>checkpoint or start.</summary>
        public string From = "checkpoint";
        /// <summary>0 = never offer skip.</summary>
        public int SkipAfterFails;
        /// <summary>fail_mission or wake_at_healer.</summary>
        public string OnDeath = "fail_mission";
    }

    /// <summary>
    /// "replay": may the mission be played again from the journal (Smriti) after its first pass
    /// (doc 02 B11, doc 11 C8, doc 16 M4)? A replay runs in a sandbox (MissionRunner.StartReplay).
    /// No "replay" in the file = no replay: a mission must say it, so a one-time choice is never
    /// replayed by accident.
    /// </summary>
    public sealed class ReplayDef
    {
        /// <summary>True when the file has a "replay" object at all.</summary>
        public bool Given;
        public bool Allowed;
        /// <summary>Why it cannot be replayed (for allowed false), or null.</summary>
        public string Reason;
    }

    public sealed class KingsMenDef
    {
        public bool Allowed = true;
        /// <summary>-1 = no limit.</summary>
        public int MaxLevel = -1;
        public bool ClearOnStart;
    }

    public sealed class StageDef
    {
        public string Id;
        public bool Checkpoint;
        public JArray OnEnter = new JArray();
        public readonly List<ObjectiveDef> Objectives = new List<ObjectiveDef>();
        /// <summary>all or any.</summary>
        public string CompleteWhen = "all";
        public readonly List<FailDef> Fail = new List<FailDef>();
        public JArray OnExit = new JArray();
        /// <summary>Set when next is a plain string (a stage id, "pass" or "fail").</summary>
        public string Next;
        /// <summary>Set when next is a list of branches.</summary>
        public readonly List<BranchDef> Branches = new List<BranchDef>();

        public override string ToString() => Id;
    }

    public sealed class BranchDef
    {
        /// <summary>The condition, or null for "always".</summary>
        public JObject If;
        public string Goto;
    }

    public sealed class ObjectiveDef
    {
        public string Id;
        public string Type;
        public JObject Hud;
        public string Target;
        public string Location;
        /// <summary>0 = not given (the objective type uses its own default).</summary>
        public double RadiusM;
        /// <summary>0 = not given.</summary>
        public int Count;
        /// <summary>0 = not given.</summary>
        public double TimeLimitS;
        public bool Optional;
        public bool ShowBlip = true;
        public string Minigame;
        /// <summary>Free settings; never null (empty object when the file has none).</summary>
        public JObject Params = new JObject();
        public JObject DoneWhen;
        public JObject Raw;

        // Helpers to read params.
        public string P(string key) => Params[key]?.Type == JTokenType.String ? (string)Params[key] : null;

        public double PNum(string key, double fallback)
        {
            JToken t = Params[key];
            return t != null && (t.Type == JTokenType.Integer || t.Type == JTokenType.Float) ? (double)t : fallback;
        }

        public bool PBool(string key) => Params[key]?.Type == JTokenType.Boolean && (bool)Params[key];

        /// <summary>The first of these string params that is given (the names the files use for the same thing).</summary>
        public string PFirst(params string[] keys)
        {
            foreach (string k in keys)
            {
                string v = P(k);
                if (!string.IsNullOrEmpty(v)) return v;
            }
            return null;
        }

        /// <summary>The first of these number params that is given, else the fallback.</summary>
        public double PNumFirst(double fallback, params string[] keys)
        {
            foreach (string k in keys)
            {
                JToken t = Params[k];
                if (t != null && (t.Type == JTokenType.Integer || t.Type == JTokenType.Float)) return (double)t;
            }
            return fallback;
        }

        /// <summary>Element i of a number-pair param ("keep_between_m": [8, 14]), else 0.</summary>
        public double PPair(string key, int i)
        {
            if (Params[key] is JArray a && a.Count > i && (a[i].Type == JTokenType.Integer || a[i].Type == JTokenType.Float)) return (double)a[i];
            return 0;
        }

        public override string ToString() => Id + " (" + Type + ")";
    }

    public sealed class FailDef
    {
        public string Id;
        public JObject When;
        public JObject Reason;
        /// <summary>Warning text shown first, or null.</summary>
        public JObject WarnFirst;
        public double WarnSeconds = 10;
    }

    public sealed class ConversationDef
    {
        public string Id;
        /// <summary>cutscene, scripted, choice, message.</summary>
        public string Kind;
        public string Interrupt;
        public double MaxDistanceM;
        public readonly List<LineDef> Lines = new List<LineDef>();
        public readonly List<ChoiceDef> Choices = new List<ChoiceDef>();
    }

    public sealed class LineDef
    {
        public string Speaker;
        public JObject Text;
        public string Mood;
        public string Audio;
    }

    public sealed class ChoiceDef
    {
        public string Id;
        public JObject Text;
        public JObject Requires;
        public JArray Effects = new JArray();
        public string Then;
        /// <summary>Who will remember this choice (an npc_ id), or null (doc 18 CE2).</summary>
        public string RememberWho;
        /// <summary>The payoffs (a later mission's Payoffs ids) this choice leads to.</summary>
        public readonly List<string> PayoffIds = new List<string>();
    }

    /// <summary>A remembered choice paid off by name at a stage of a later mission (doc 18 CE2).</summary>
    public sealed class PayoffDef
    {
        public string Id;
        public string Stage;
        public string Speaker;
        public JObject Text;
        public JArray Effects = new JArray();
    }

    public sealed class MedalDef
    {
        public string Id;
        public JObject Text;
        public JObject Check;
    }

    public sealed class OutcomeDef
    {
        public string Id;
        /// <summary>null = always.</summary>
        public JObject When;
        public JObject Rewards;
        public JArray Actions = new JArray();
    }

    /// <summary>Reads a mission JObject into a MissionDef. Shape problems go into the error list.</summary>
    public static class MissionParser
    {
        public static MissionDef Parse(JObject o, string where, List<string> errors)
        {
            var m = new MissionDef { Raw = o };
            m.Id = Str(o, "id");
            m.Kind = Str(o, "kind");
            m.Chapter = Int(o, "chapter", 0);
            m.Kingdom = Str(o, "kingdom");
            m.Title = o["title"] as JObject;
            if (string.IsNullOrEmpty(m.Id)) errors.Add(where + ": no id");
            if (string.IsNullOrEmpty(m.Kind)) errors.Add(where + ": no kind");

            if (o["giver"] is JObject g)
            {
                m.Giver.Npc = Str(g, "npc");
                m.Giver.Office = Str(g, "office");
                m.Giver.Location = Str(g, "location");
                if (g["blip"] is JObject b)
                {
                    m.Giver.BlipIcon = Str(b, "icon");
                    m.Giver.BlipLetter = Str(b, "letter");
                    m.Giver.BlipColor = Str(b, "color");
                }
            }
            else errors.Add(where + ": no giver");

            if (o["availability"] is JObject av)
            {
                if (av["requires"] is JArray req)
                {
                    foreach (JToken c in req)
                    {
                        if (c is JObject co) m.Availability.Requires.Add(co);
                        else errors.Add(where + ": availability.requires has a non-object");
                    }
                }
                if (av["hours"] is JObject h)
                {
                    m.Availability.HasHours = true;
                    m.Availability.HoursFrom = Num(h, "from", 0);
                    m.Availability.HoursTo = Num(h, "to", 24);
                }
                m.Availability.Repeatable = Bool(av, "repeatable", false);
                m.Availability.CooldownHours = Num(av, "cooldown_hours", 0);
                m.Availability.MaxKingsMen = Int(av, "max_kings_men", -1);
            }

            if (o["trigger"] is JObject t)
            {
                m.Trigger.Type = Str(t, "type");
                m.Trigger.Npc = Str(t, "npc");
                m.Trigger.Location = Str(t, "location");
                m.Trigger.RadiusM = Num(t, "radius_m", 0);
                m.Trigger.Mission = Str(t, "mission");
                m.Trigger.Item = Str(t, "item");
                if (t["hours"] is JObject th)
                {
                    m.Trigger.HasHours = true;
                    m.Trigger.HoursFrom = Num(th, "from", 0);
                    m.Trigger.HoursTo = Num(th, "to", 24);
                }
                m.Trigger.SpawnChance = Num(t, "spawn_chance", 0);
                m.Trigger.AskToStart = Bool(t, "ask_to_start", true);
            }
            else errors.Add(where + ": no trigger");

            if (o["player"] is JObject p)
            {
                m.Player.StartAs = Str(p, "start_as") ?? "hero";
                m.Player.Outfit = Str(p, "outfit");
                if (p["loadout"] is JArray lo) foreach (JToken i in lo) m.Player.Loadout.Add((string)i);
                m.Player.KeepLoadoutAfter = Bool(p, "keep_loadout_after", true);
            }

            if (o["retry"] is JObject r)
            {
                m.Retry.From = Str(r, "from") ?? "checkpoint";
                m.Retry.SkipAfterFails = Int(r, "skip_after_fails", 0);
                m.Retry.OnDeath = Str(r, "on_death") ?? "fail_mission";
            }

            if (o["kings_men"] is JObject km)
            {
                m.KingsMen.Allowed = Bool(km, "allowed", true);
                m.KingsMen.MaxLevel = Int(km, "max_level", -1);
                m.KingsMen.ClearOnStart = Bool(km, "clear_on_start", false);
            }

            if (o["replay"] is JObject rp)
            {
                m.Replay.Given = true;
                m.Replay.Allowed = Bool(rp, "allowed", false);
                m.Replay.Reason = Str(rp, "reason");
            }
            else if (o["replay"] != null) errors.Add(where + ": replay is not an object");

            m.StartStage = Str(o, "start_stage");

            if (o["big"] is JObject bg)
            {
                m.Big = new BigDef { Id = Str(bg, "id"), Act = Int(bg, "act", 1), Of = Int(bg, "of", 1), Title = bg["title"] as JObject, Hook = bg["hook"] as JObject };
                if (bg["next"] is JArray nx) { foreach (JToken n in nx) if (n.Type == JTokenType.String) m.Big.Next.Add((string)n); }
                else if (Str(bg, "next") != null) m.Big.Next.Add(Str(bg, "next"));
                if (bg["acts"] is JArray ac) foreach (JToken a in ac) if (a is JObject ao && Str(ao, "stage") != null) m.Big.Acts.Add(new KeyValuePair<string, JObject>(Str(ao, "stage"), ao["title"] as JObject));
            }
            else if (o["big"] != null) errors.Add(where + ": big is not an object");

            if (o["stages"] is JArray stages)
            {
                foreach (JToken st in stages)
                {
                    if (!(st is JObject so))
                    {
                        errors.Add(where + ": a stage is not an object");
                        continue;
                    }
                    StageDef s = ParseStage(so, where, errors);
                    if (s.Id == null) continue;
                    if (m.StageById.ContainsKey(s.Id))
                    {
                        errors.Add(where + ": two stages are called '" + s.Id + "'");
                        continue;
                    }
                    m.Stages.Add(s);
                    m.StageById[s.Id] = s;
                }
            }
            else errors.Add(where + ": no stages");

            if (o["global_fail"] is JArray gf)
            {
                foreach (JToken f in gf) if (f is JObject fo) m.GlobalFail.Add(ParseFail(fo));
            }

            if (o["dialogue"] is JArray dl)
            {
                foreach (JToken d in dl)
                {
                    if (!(d is JObject dobj)) continue;
                    ConversationDef c = ParseConversation(dobj);
                    if (c.Id == null) { errors.Add(where + ": a conversation has no id"); continue; }
                    if (m.Conversations.ContainsKey(c.Id)) errors.Add(where + ": two conversations are called '" + c.Id + "'");
                    else m.Conversations[c.Id] = c;
                }
            }

            if (o["medals"] is JArray md)
            {
                foreach (JToken x in md)
                {
                    if (x is JObject mo) m.Medals.Add(new MedalDef { Id = Str(mo, "id"), Text = mo["text"] as JObject, Check = mo["check"] as JObject });
                }
            }

            m.Rewards = o["rewards"] as JObject ?? new JObject();

            if (o["outcomes"] is JArray oc)
            {
                foreach (JToken x in oc)
                {
                    if (!(x is JObject oo)) continue;
                    m.Outcomes.Add(new OutcomeDef
                    {
                        Id = Str(oo, "id"),
                        When = oo["when"] as JObject,
                        Rewards = oo["rewards"] as JObject,
                        Actions = oo["actions"] as JArray ?? new JArray(),
                    });
                }
            }

            if (o["payoffs"] is JArray po)
            {
                foreach (JToken x in po)
                {
                    if (!(x is JObject pay)) continue;
                    m.Payoffs.Add(new PayoffDef { Id = Str(pay, "id"), Stage = Str(pay, "stage"), Speaker = Str(pay, "speaker"), Text = pay["text"] as JObject, Effects = pay["effects"] as JArray ?? new JArray() });
                }
            }

            if (o["approaches"] is JArray ap)
            {
                foreach (JToken x in ap) if (x is JObject a && Str(a, "id") != null) m.Approaches.Add(Str(a, "id"));
            }
            if (o["crew"] is JArray cr)
            {
                foreach (JToken x in cr) if (x is JObject a && Str(a, "role") != null) m.CrewRoles.Add(Str(a, "role"));
            }

            if (o["cleanup"] is JObject cl)
            {
                m.CleanupDespawn = Bool(cl, "despawn_mission_entities", true);
                if (cl["keep"] is JArray keep) foreach (JToken k in keep) m.CleanupKeep.Add((string)k);
            }

            CollectItems(o, m.ItemsUsed);
            return m;
        }

        private static StageDef ParseStage(JObject so, string where, List<string> errors)
        {
            var s = new StageDef
            {
                Id = Str(so, "id"),
                Checkpoint = Bool(so, "checkpoint", false),
                OnEnter = so["on_enter"] as JArray ?? new JArray(),
                OnExit = so["on_exit"] as JArray ?? new JArray(),
                CompleteWhen = Str(so, "complete_when") ?? "all",
            };
            if (s.Id == null) errors.Add(where + ": a stage has no id");
            string sw = where + " stage " + s.Id;

            if (so["objectives"] is JArray objs)
            {
                var seen = new HashSet<string>(StringComparer.Ordinal);
                foreach (JToken x in objs)
                {
                    if (!(x is JObject oo)) continue;
                    ObjectiveDef od = ParseObjective(oo);
                    if (od.Id == null) { errors.Add(sw + ": an objective has no id"); continue; }
                    if (!seen.Add(od.Id)) errors.Add(sw + ": two objectives are called '" + od.Id + "'");
                    s.Objectives.Add(od);
                }
            }
            else errors.Add(sw + ": no objectives list");

            if (so["fail"] is JArray fl)
            {
                foreach (JToken f in fl) if (f is JObject fo) s.Fail.Add(ParseFail(fo));
            }

            JToken next = so["next"];
            if (next == null) errors.Add(sw + ": no next");
            else if (next.Type == JTokenType.String) s.Next = (string)next;
            else if (next is JArray br)
            {
                foreach (JToken b in br)
                {
                    if (!(b is JObject bo)) continue;
                    s.Branches.Add(new BranchDef { If = bo["if"] as JObject, Goto = Str(bo, "goto") });
                }
                if (s.Branches.Count == 0) errors.Add(sw + ": next is an empty list");
            }
            else errors.Add(sw + ": next is neither a string nor a list");
            return s;
        }

        private static ObjectiveDef ParseObjective(JObject oo)
        {
            return new ObjectiveDef
            {
                Raw = oo,
                Id = Str(oo, "id"),
                Type = Str(oo, "type"),
                Hud = oo["hud"] as JObject,
                Target = Str(oo, "target"),
                Location = Str(oo, "location"),
                RadiusM = Num(oo, "radius_m", 0),
                Count = Int(oo, "count", 0),
                TimeLimitS = Num(oo, "time_limit_s", 0),
                Optional = Bool(oo, "optional", false),
                ShowBlip = Bool(oo, "show_blip", true),
                Minigame = Str(oo, "minigame"),
                Params = oo["params"] as JObject ?? new JObject(),
                DoneWhen = oo["done_when"] as JObject,
            };
        }

        private static FailDef ParseFail(JObject fo)
        {
            return new FailDef
            {
                Id = Str(fo, "id"),
                When = fo["when"] as JObject,
                Reason = fo["reason"] as JObject,
                WarnFirst = fo["warn_first"] as JObject,
                WarnSeconds = Num(fo, "warn_seconds", 10),
            };
        }

        private static ConversationDef ParseConversation(JObject d)
        {
            var c = new ConversationDef
            {
                Id = Str(d, "id"),
                Kind = Str(d, "kind") ?? "scripted",
                Interrupt = Str(d, "interrupt") ?? "restart_line",
                MaxDistanceM = Num(d, "max_distance_m", 0),
            };
            if (d["lines"] is JArray lines)
            {
                foreach (JToken l in lines)
                {
                    if (!(l is JObject lo)) continue;
                    c.Lines.Add(new LineDef { Speaker = Str(lo, "speaker"), Text = lo["text"] as JObject, Mood = Str(lo, "mood"), Audio = Str(lo, "audio") });
                }
            }
            if (d["choices"] is JArray choices)
            {
                foreach (JToken ch in choices)
                {
                    if (!(ch is JObject co)) continue;
                    var cd = new ChoiceDef
                    {
                        Id = Str(co, "id"),
                        Text = co["text"] as JObject,
                        Requires = co["requires"] as JObject,
                        Effects = co["effects"] as JArray ?? new JArray(),
                        Then = Str(co, "then"),
                        RememberWho = co["remember"] is JObject rw ? Str(rw, "who") : null,
                    };
                    if (co["payoff_ids"] is JArray pi) foreach (JToken t in pi) if (t.Type == JTokenType.String) cd.PayoffIds.Add((string)t);
                    c.Choices.Add(cd);
                }
            }
            return c;
        }

        /// <summary>Adds every string value that starts with "item_" (anywhere in the tree).</summary>
        private static void CollectItems(JToken t, HashSet<string> into)
        {
            switch (t.Type)
            {
                case JTokenType.Object:
                    foreach (JProperty p in ((JObject)t).Properties())
                    {
                        if (p.Name == "sources") continue;
                        CollectItems(p.Value, into);
                    }
                    break;
                case JTokenType.Array:
                    foreach (JToken c in (JArray)t) CollectItems(c, into);
                    break;
                case JTokenType.String:
                    string s = (string)t;
                    if (s.StartsWith("item_", StringComparison.Ordinal) && s.IndexOf(' ') < 0) into.Add(s);
                    break;
            }
        }

        // ------------------------------------------------------------ small readers

        public static string Str(JObject o, string key)
        {
            JToken t = o?[key];
            return t != null && t.Type == JTokenType.String ? (string)t : null;
        }

        public static double Num(JObject o, string key, double fallback)
        {
            JToken t = o?[key];
            return t != null && (t.Type == JTokenType.Integer || t.Type == JTokenType.Float) ? (double)t : fallback;
        }

        public static int Int(JObject o, string key, int fallback)
        {
            JToken t = o?[key];
            return t != null && (t.Type == JTokenType.Integer || t.Type == JTokenType.Float) ? (int)Math.Round((double)t) : fallback;
        }

        public static bool Bool(JObject o, string key, bool fallback)
        {
            JToken t = o?[key];
            return t != null && t.Type == JTokenType.Boolean ? (bool)t : fallback;
        }
    }

    /// <summary>Player-facing text objects {"key": ..., "en": ..., "hi": ...}.</summary>
    public static class MissionText
    {
        /// <summary>The text for the player: the Localization key if the lookup knows it, else "en", else the key.</summary>
        public static string Get(JToken text, ITextLookup lookup = null)
        {
            if (text == null) return "";
            if (text.Type == JTokenType.String) return (string)text;
            if (!(text is JObject o)) return "";
            string key = MissionParser.Str(o, "key");
            if (key != null && lookup != null && lookup.TryGet(key, out string found) && !string.IsNullOrEmpty(found)) return found;
            return MissionParser.Str(o, "en") ?? key ?? "";
        }
    }
}
