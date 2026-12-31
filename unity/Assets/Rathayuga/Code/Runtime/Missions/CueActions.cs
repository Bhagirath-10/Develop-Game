using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>
    /// The mission calls the music (action set_music). Optional: without it a MissionMusic event is published.
    /// The same call is made with "auto" when the mission ends, fails, is tried again or skipped.
    /// </summary>
    public interface IMusicDirector
    {
        /// <summary>mood: one of CueActions.Moods, or null for "only the sting"; sting: one of CueActions.Stings, or null;
        /// seconds: how long a silence lasts (0 = the game's own).</summary>
        void Call(string mood, string sting, float seconds);
    }

    /// <summary>
    /// The camera shows a place or somebody once (action look). Optional: without it the look is left out.
    /// The service ends it early by a tap, leaves it out in a fight or where it sees nothing clearly, and keeps the player
    /// from harm meanwhile. The handle it gives back is blocking: the next action waits for it.
    /// </summary>
    public interface ILookCamera
    {
        ActionHandle Look(WorldPos at, string entityId, float seconds, float metres);
        /// <summary>The mission ended, failed, is tried again or skipped: the camera is the player's again at once.</summary>
        void Stop();
    }

    /// <summary>A mission calls a mood of the music or gives it back ("auto"), when no IMusicDirector is registered.</summary>
    public struct MissionMusic
    {
        public string Mood;
        public string Sting;
        public float Seconds;
    }

    /// <summary>The cues of a mission: "set_music" and "look" (docs/design/26-big-missions.md, N2 and N6). The preview: mission_cues.js.</summary>
    public static class CueActions
    {
        public static readonly string[] Moods = { "calm", "explore", "tension", "chase", "combat", "silence", "auto" };
        public static readonly string[] Stings = { "victory", "defeat", "conch", "swell" };

        /// <summary>Adds the cues to an ActionExec (one line in its constructor).</summary>
        public static void Register(ActionExec exec)
        {
            exec.Register("set_music", SetMusic, "value|sting");
            exec.Register("look", Look, "location|target");
        }

        private static ActionHandle SetMusic(JObject a, MissionCtx ctx)
        {
            string mood = MissionParser.Str(a, "value"), sting = MissionParser.Str(a, "sting");
            if (mood != null && Array.IndexOf(Moods, mood) < 0) { ctx.WarnOnce("set_music: unknown mood '" + mood + "'"); mood = null; }
            if (sting != null && Array.IndexOf(Stings, sting) < 0) { ctx.WarnOnce("set_music: unknown sting '" + sting + "'"); sting = null; }
            if (mood == null && sting == null) return ActionHandle.Done;
            Call(ctx.Hub, mood, sting, a["seconds"] != null ? a.Value<float>("seconds") : 0f);
            if (mood != null) ctx.MusicCalled = mood != "auto";
            return ActionHandle.Done;
        }

        private static void Call(ServiceHub hub, string mood, string sting, float seconds)
        {
            if (hub.TryGet(out IMusicDirector music)) music.Call(mood, sting, seconds);
            else hub.Bus.Publish(new MissionMusic { Mood = mood, Sting = sting, Seconds = seconds });
        }

        private static ActionHandle Look(JObject a, MissionCtx ctx)
        {
            // Shown once in a run of the mission: not again at every Retry.
            if (!ctx.Looked.Add(a)) return ActionHandle.Done;
            if (!ctx.Hub.TryGet(out ILookCamera camera)) return ActionHandle.Done;
            string id = MissionParser.Str(a, "target") ?? MissionParser.Str(a, "location");
            if (!ctx.TryGetPositionOf(id, out WorldPos at)) { ctx.Info("look: no place known for " + id); return ActionHandle.Done; }
            string entity = id.StartsWith("loc_", StringComparison.Ordinal) ? null : ctx.EntityIdOf(id);
            return camera.Look(at, entity, a["seconds"] != null ? a.Value<float>("seconds") : 2f, a["m"] != null ? a.Value<float>("m") : 0f) ?? ActionHandle.Done;
        }

        /// <summary>The mood and the camera go back to the player: at the end, a fail, a retry, a skip and when a save is loaded.</summary>
        public static void GiveBack(MissionCtx ctx)
        {
            if (ctx == null) return;
            if (ctx.MusicCalled) { ctx.MusicCalled = false; Call(ctx.Hub, "auto", null, 0f); }
            if (ctx.Hub.TryGet(out ILookCamera camera)) camera.Stop();
        }
    }

    /// <summary>An action or an objective with "if" (N4): left out when its condition is false.</summary>
    public static class Conditional
    {
        public static bool Has(JObject raw) => raw?["if"] is JObject;

        /// <summary>True when there is no "if", or it holds now.</summary>
        public static bool Holds(JObject raw, MissionCtx ctx) => !(raw?["if"] is JObject c) || ctx.Eval(c);

        /// <summary>
        /// The stage as it is played now: without the objectives whose "if" is false (the same object when none is left out).
        /// </summary>
        public static StageDef Played(StageDef stage, MissionCtx ctx)
        {
            if (stage == null || !stage.Objectives.Exists(o => Has(o.Raw))) return stage;
            var s = new StageDef { Id = stage.Id, Checkpoint = stage.Checkpoint, OnEnter = stage.OnEnter, OnExit = stage.OnExit, CompleteWhen = stage.CompleteWhen, Next = stage.Next };
            s.Fail.AddRange(stage.Fail);
            s.Branches.AddRange(stage.Branches);
            foreach (ObjectiveDef o in stage.Objectives)
            {
                if (Holds(o.Raw, ctx)) { s.Objectives.Add(o); ctx.LeftOut.Remove(o.Id); }
                else ctx.LeftOut.Add(o.Id);
            }
            return s;
        }
    }
}
