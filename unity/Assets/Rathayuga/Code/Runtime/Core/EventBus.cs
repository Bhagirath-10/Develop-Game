using System;
using System.Collections.Generic;

namespace Rathayuga.Core
{
    /// <summary>
    /// A simple typed message bus (doc 14 B9.2). One system publishes an event (a small struct
    /// or class), every system that subscribed to that type gets it at once, on the same thread
    /// ("synchronous"). Used for NpcHurt, ItemPicked, AreaEntered, OriginShifted and so on.
    ///
    /// Rules:
    /// - Subscribe returns a token; Dispose the token (or call Unsubscribe) to stop listening.
    /// - Handlers may subscribe, unsubscribe or publish while an event is being sent. A change
    ///   takes effect from the next Publish.
    /// - If a handler throws, the other handlers still run. The error goes to ErrorSink; when
    ///   ErrorSink is null, the errors are thrown again at the end of Publish.
    /// - Not thread safe: use it from the main thread only.
    /// </summary>
    public sealed class EventBus
    {
        /// <summary>Where handler errors go (Unity glue sets it to Debug.LogException). Null = throw.</summary>
        public Action<Exception> ErrorSink { get; set; }

        private readonly Dictionary<Type, Channel> _channels = new Dictionary<Type, Channel>();

        /// <summary>Starts listening for events of type T.</summary>
        public IDisposable Subscribe<T>(Action<T> handler)
        {
            if (handler == null) throw new ArgumentNullException(nameof(handler));
            Channel ch = GetChannel(typeof(T), true);
            var sub = new Subscription(this, typeof(T), handler);
            ch.Add(sub);
            return sub;
        }

        /// <summary>Stops a handler that was added with Subscribe. Returns false if it was not there.</summary>
        public bool Unsubscribe<T>(Action<T> handler)
        {
            Channel ch = GetChannel(typeof(T), false);
            return ch != null && ch.RemoveHandler(handler);
        }

        /// <summary>Sends an event to every handler of type T, now.</summary>
        public void Publish<T>(T evt)
        {
            Channel ch = GetChannel(typeof(T), false);
            if (ch == null) return;

            Subscription[] list = ch.Snapshot();
            List<Exception> errors = null;
            for (int i = 0; i < list.Length; i++)
            {
                Subscription sub = list[i];
                if (!sub.Active) continue; // removed during this Publish
                try
                {
                    ((Action<T>)sub.Handler)(evt);
                }
                catch (Exception ex)
                {
                    if (ErrorSink != null) ErrorSink(ex);
                    else (errors ??= new List<Exception>()).Add(ex);
                }
            }
            if (errors != null)
            {
                if (errors.Count == 1) throw new EventHandlerException(typeof(T), errors[0]);
                throw new AggregateException("Handlers of " + typeof(T).Name + " failed.", errors);
            }
        }

        /// <summary>How many handlers listen to type T (for tests and debug screens).</summary>
        public int CountHandlers<T>()
        {
            Channel ch = GetChannel(typeof(T), false);
            return ch == null ? 0 : ch.Count;
        }

        /// <summary>Removes every handler of every type (for example when the game goes back to the menu).</summary>
        public void Clear()
        {
            foreach (Channel ch in _channels.Values) ch.Clear();
            _channels.Clear();
        }

        private Channel GetChannel(Type t, bool create)
        {
            if (_channels.TryGetValue(t, out Channel ch)) return ch;
            if (!create) return null;
            ch = new Channel();
            _channels[t] = ch;
            return ch;
        }

        // ------------------------------------------------------------ inner types

        /// <summary>The handlers of one event type, with a cached copy for sending.</summary>
        private sealed class Channel
        {
            private readonly List<Subscription> _subs = new List<Subscription>();
            private Subscription[] _snapshot;

            public int Count => _subs.Count;

            public void Add(Subscription s)
            {
                _subs.Add(s);
                _snapshot = null;
            }

            public bool Remove(Subscription s)
            {
                if (!_subs.Remove(s)) return false;
                s.Active = false;
                _snapshot = null;
                return true;
            }

            public bool RemoveHandler(Delegate handler)
            {
                for (int i = 0; i < _subs.Count; i++)
                {
                    if (Equals(_subs[i].Handler, handler)) return Remove(_subs[i]);
                }
                return false;
            }

            public void Clear()
            {
                foreach (Subscription s in _subs) s.Active = false;
                _subs.Clear();
                _snapshot = null;
            }

            // The array is only rebuilt after a change, so a normal Publish makes no garbage.
            public Subscription[] Snapshot() => _snapshot ??= _subs.ToArray();
        }

        private sealed class Subscription : IDisposable
        {
            private readonly EventBus _bus;
            private readonly Type _type;
            public readonly Delegate Handler;
            public bool Active = true;

            public Subscription(EventBus bus, Type type, Delegate handler)
            {
                _bus = bus;
                _type = type;
                Handler = handler;
            }

            public void Dispose()
            {
                if (!Active) return;
                Channel ch = _bus.GetChannel(_type, false);
                if (ch != null) ch.Remove(this);
                Active = false;
            }
        }
    }

    /// <summary>Thrown by EventBus.Publish when one handler failed and no ErrorSink is set.</summary>
    public sealed class EventHandlerException : Exception
    {
        public EventHandlerException(Type eventType, Exception inner)
            : base("A handler of " + eventType.Name + " failed: " + inner.Message, inner) { }
    }
}
