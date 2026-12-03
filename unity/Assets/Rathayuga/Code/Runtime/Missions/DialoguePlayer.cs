using System;
using System.Collections.Generic;
using Rathayuga.Core;

namespace Rathayuga.Missions
{
    /// <summary>
    /// Plays mission conversations (actions play_cutscene / play_dialogue; objectives
    /// watch_cutscene / choose). One conversation at a time; others wait in a queue.
    /// When a conversation ends it is added to ctx.FinishedConversations and a DialogueFinished
    /// event is sent. A choice conversation waits for a PlayerChoseOption event, applies the
    /// choice's effects, sends ChoiceMade and then plays the choice's "then" conversation.
    /// </summary>
    public interface IDialoguePlayer
    {
        /// <summary>Queues a conversation (or returns the handle of the same one already queued).</summary>
        ActionHandle Play(ConversationDef conv, MissionCtx ctx);

        /// <summary>True while this conversation plays or waits in the queue.</summary>
        bool IsQueuedOrPlaying(string conversationId);

        /// <summary>The conversation playing now, or null.</summary>
        string Current { get; }

        void Tick(float realDt);

        /// <summary>Stops everything (mission failed or ended). No events are sent.</summary>
        void StopAll();
    }

    /// <summary>
    /// The simple engine-neutral player (lane C2): each line is shown as a subtitle through
    /// IHud for a time that grows with the number of words. The Unity glue may replace it with a
    /// player that also moves cameras and plays audio; the rules stay the same.
    /// Not done here: "interrupt" (restart_line) and "max_distance_m" pauses.
    /// </summary>
    public sealed class SubtitleDialoguePlayer : IDialoguePlayer, IDisposable
    {
        public float MinLineSeconds = 2f;
        public float MaxLineSeconds = 8f;
        public float SecondsPerWord = 0.3f;
        public float LineBaseSeconds = 1.5f;

        private readonly EventBus _bus;
        private readonly List<Entry> _queue = new List<Entry>();
        private readonly IDisposable _choiceSub;
        private readonly IDisposable _skipSub;
        private Entry _cur;
        private int _line;
        private float _lineLeft;
        private bool _waitingChoice;

        private sealed class Entry
        {
            public ConversationDef Conv;
            public MissionCtx Ctx;
            public ActionHandle Handle;
        }

        public SubtitleDialoguePlayer(EventBus bus)
        {
            _bus = bus ?? throw new ArgumentNullException(nameof(bus));
            _choiceSub = bus.Subscribe<PlayerChoseOption>(OnChoice);
            _skipSub = bus.Subscribe<SkipConversation>(OnSkip);
        }

        public string Current => _cur?.Conv.Id;

        /// <summary>True while a choice conversation waits for the player's reply.</summary>
        public bool WaitingForChoice => _waitingChoice;

        public ActionHandle Play(ConversationDef conv, MissionCtx ctx)
        {
            if (_cur != null && _cur.Conv.Id == conv.Id) return _cur.Handle;
            foreach (Entry e in _queue) if (e.Conv.Id == conv.Id) return e.Handle;
            var entry = new Entry { Conv = conv, Ctx = ctx, Handle = new ActionHandle(false) };
            _queue.Add(entry);
            if (_cur == null) StartNext();
            return entry.Handle;
        }

        public bool IsQueuedOrPlaying(string conversationId)
        {
            if (_cur != null && _cur.Conv.Id == conversationId) return true;
            foreach (Entry e in _queue) if (e.Conv.Id == conversationId) return true;
            return false;
        }

        public void Tick(float realDt)
        {
            if (_cur == null)
            {
                if (_queue.Count > 0) StartNext();
                return;
            }
            if (_waitingChoice) return;
            _lineLeft -= realDt;
            while (_cur != null && !_waitingChoice && _lineLeft <= 0)
            {
                _line++;
                if (_line < _cur.Conv.Lines.Count) ShowLine();
                else EndLines();
            }
        }

        public void StopAll()
        {
            _queue.Clear();
            _cur = null;
            _waitingChoice = false;
        }

        public void Dispose()
        {
            _choiceSub.Dispose();
            _skipSub.Dispose();
        }

        // ------------------------------------------------------------ inner steps

        private void StartNext()
        {
            if (_queue.Count == 0) return;
            _cur = _queue[0];
            _queue.RemoveAt(0);
            _line = 0;
            _waitingChoice = false;
            _bus.Publish(new DialogueStarted { Conversation = _cur.Conv.Id, Kind = _cur.Conv.Kind });
            if (_cur == null) return; // a handler stopped the dialogue
            if (_cur.Conv.Lines.Count == 0) EndLines();
            else ShowLine();
        }

        private void ShowLine()
        {
            LineDef line = _cur.Conv.Lines[_line];
            MissionCtx ctx = _cur.Ctx;
            string text = ctx.Text(line.Text);
            float secs = LineSeconds(text);
            _lineLeft += secs;
            if (_lineLeft <= 0) _lineLeft = secs;
            string speaker = line.Speaker == "hero" ? ctx.HeroId : line.Speaker;
            ctx.Hub.Hud?.ShowSubtitle(speaker, text, secs);
        }

        /// <summary>How long a line stays: a base time plus a time per word, kept between min and max.</summary>
        public float LineSeconds(string text)
        {
            int words = 0;
            bool inWord = false;
            foreach (char c in text ?? "")
            {
                bool space = char.IsWhiteSpace(c);
                if (!space && !inWord) words++;
                inWord = !space;
            }
            float s = LineBaseSeconds + SecondsPerWord * words;
            return Math.Max(MinLineSeconds, Math.Min(MaxLineSeconds, s));
        }

        private void EndLines()
        {
            if (_cur.Conv.Choices.Count > 0)
            {
                _waitingChoice = true;
                var ids = new List<string>();
                foreach (ChoiceDef c in _cur.Conv.Choices)
                {
                    if (c.Requires == null || _cur.Ctx.Eval(c.Requires)) ids.Add(c.Id);
                }
                _bus.Publish(new ChoiceOffered { Conversation = _cur.Conv.Id, ChoiceIds = ids.ToArray() });
                return;
            }
            Finish();
        }

        private void Finish()
        {
            Entry done = _cur;
            _cur = null;
            _waitingChoice = false;
            _lineLeft = 0;
            done.Ctx.FinishedConversations.Add(done.Conv.Id);
            done.Handle.Complete();
            _bus.Publish(new DialogueFinished { Conversation = done.Conv.Id });
            if (_cur == null && _queue.Count > 0) StartNext();
        }

        private void OnChoice(PlayerChoseOption evt)
        {
            if (_cur == null || _cur.Conv.Id != evt.Conversation) return;
            ChoiceDef choice = null;
            foreach (ChoiceDef c in _cur.Conv.Choices) if (c.Id == evt.ChoiceId) choice = c;
            MissionCtx ctx = _cur.Ctx;
            if (choice == null)
            {
                ctx.Info("no choice " + evt.ChoiceId + " in " + evt.Conversation);
                return;
            }
            if (choice.Requires != null && !ctx.Eval(choice.Requires))
            {
                ctx.Info("choice " + choice.Id + " is not allowed now");
                return;
            }
            ConversationDef conv = _cur.Conv;
            ctx.Actions.RunAll(choice.Effects, ctx);
            ctx.Choices[conv.Id] = choice.Id;

            // The "then" conversation goes first in the queue, right after this one.
            if (choice.Then != null)
            {
                ConversationDef next = ctx.Def.GetConversation(choice.Then);
                if (next != null && !IsQueuedOrPlaying(next.Id))
                {
                    _queue.Insert(0, new Entry { Conv = next, Ctx = ctx, Handle = new ActionHandle(false) });
                }
            }
            _bus.Publish(new ChoiceMade { Conversation = conv.Id, ChoiceId = choice.Id });
            if (_cur != null && _cur.Conv == conv) Finish();
        }

        private void OnSkip(SkipConversation evt)
        {
            if (_cur == null || _waitingChoice) return;
            if (evt.Conversation != null && evt.Conversation != _cur.Conv.Id) return;
            _line = _cur.Conv.Lines.Count;
            EndLines();
        }
    }
}
